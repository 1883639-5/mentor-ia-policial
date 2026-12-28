// O motor de verdade, com o SDK do Firebase de verdade e só a rede de mentira: nenhum teste gasta cota.
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { motorDoGemini } from '../src/edital/gemini'
import type { Motor } from '../src/edital/leitor'
import { ESQUEMA_DOS_CARGOS, MODELO } from '../src/edital/pedidos'

// o reCAPTCHA precisa de uma página
vi.mock('firebase/app-check', () => ({ initializeAppCheck: vi.fn(), ReCaptchaEnterpriseProvider: class {} }))

let app: FirebaseApp
let motor: Motor
const rede = vi.fn<typeof fetch>()
const sinal = new AbortController().signal
const pedir = (s = sinal) => motor.pedir({ instrucao: 'Copie.', esquema: ESQUEMA_DOS_CARGOS, texto: '=== PÁGINA 1 ===', sinal: s })
const pedacos = (...cs: object[]) => new Response(cs.map((c) => `data: ${JSON.stringify({ candidates: [{ index: 0, ...c }] })}\r\n\r\n`).join(''), { headers: { 'content-type': 'text/event-stream' } })
const parte = (text: string, thought?: boolean) => ({ content: { role: 'model', parts: [{ text, ...(thought && { thought }) }] } })
const recusa = (status: number, details: object[] = []) => new Response(JSON.stringify({ error: { message: 'não', details } }), { status })

beforeEach(() => {
  vi.stubGlobal('fetch', rede)
  rede.mockReset()
  app = initializeApp({ apiKey: 'chave-inventada', projectId: 'projeto-inventado', appId: '1:000:web:000' }, 'teste')
  motor = motorDoGemini(app, 'chave-do-site')
})
afterEach(async () => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  await deleteApp(app)
})

describe('motorDoGemini', () => {
  it('pede o modelo leve, em JSON, com pouco raciocínio, e junta os pedaços sem o raciocínio', async () => {
    rede.mockResolvedValue(pedacos(parte('pensando', true), parte('{"a"'), { ...parte(':1}'), finishReason: 'STOP' }))
    expect(await pedir()).toEqual({ texto: '{"a":1}', terminou: true })
    const [endereco, opcoes] = rede.mock.calls[0]!
    expect(String(endereco)).toMatch(new RegExp(`^https://firebasevertexai\\.googleapis\\.com/.*/${MODELO}:streamGenerateContent\\?alt=sse$`))
    expect(JSON.parse(opcoes!.body as string)).toMatchObject({
      contents: [{ role: 'user', parts: [{ text: 'Copie.\n\n=== PÁGINA 1 ===' }] }],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 65536, thinkingConfig: { thinkingLevel: 'LOW' }, responseSchema: ESQUEMA_DOS_CARGOS }
    })
  })
  it('funciona no iPhone antigo, que não tem AbortSignal.any', async () => {
    const any = AbortSignal.any
    Object.defineProperty(AbortSignal, 'any', { value: undefined, configurable: true, writable: true })
    try {
      rede.mockResolvedValue(pedacos({ ...parte('{}'), finishReason: 'STOP' }))
      expect(await pedir()).toEqual({ texto: '{}', terminou: true })
      // e cancelar continua cancelando
      const cancelar = new AbortController()
      rede.mockImplementation((_, o) => new Promise((_ok, falha) => o!.signal!.addEventListener('abort', () => falha(o!.signal!.reason))))
      const pedido = pedir(cancelar.signal)
      await vi.waitFor(() => expect(rede).toHaveBeenCalledTimes(2))
      cancelar.abort()
      await expect(pedido).rejects.toThrow()
    } finally {
      Object.defineProperty(AbortSignal, 'any', { value: any, configurable: true, writable: true })
    }
  })
  it('parou no meio: não terminou', async () => {
    rede.mockResolvedValue(pedacos({ ...parte('{"a"'), finishReason: 'MAX_TOKENS' }))
    expect(await pedir()).toEqual({ texto: '{"a"', terminou: false })
    rede.mockResolvedValue(pedacos(parte('{"a"')))
    expect((await pedir()).terminou).toBe(false)
  })
  it('diz o que houve', async () => {
    rede.mockResolvedValue(recusa(429, [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }]))
    await expect(pedir()).rejects.toMatchObject({ tipo: 'cota-do-dia' })
    rede.mockResolvedValue(recusa(429, [{ retryDelay: '12s' }]))
    await expect(pedir()).rejects.toMatchObject({ tipo: 'ocupado', esperarMs: 12_000 })
    rede.mockResolvedValue(recusa(503))
    await expect(pedir()).rejects.toMatchObject({ tipo: 'ocupado' })
    rede.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(pedir()).rejects.toMatchObject({ tipo: 'sem-internet' })
    rede.mockResolvedValue(recusa(403))
    await expect(pedir()).rejects.toThrow('A IA do Google não atendeu. Tente de novo mais tarde.')
  })
  it('90 segundos sem novidade: desiste, e quem pediu pode tentar de novo na hora', async () => {
    vi.useFakeTimers()
    rede.mockImplementation((_, o) => new Promise((_ok, falha) => o!.signal!.addEventListener('abort', () => falha(o!.signal!.reason))))
    const r = expect(pedir()).rejects.toMatchObject({ tipo: 'ocupado', esperarMs: 0 })
    await vi.advanceTimersByTimeAsync(90_000)
    await r
  })
})
