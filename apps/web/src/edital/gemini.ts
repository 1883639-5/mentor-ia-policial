// O Gemini pelo Firebase AI Logic, no plano grátis. Só chega quando a pessoa sobe um edital: o SDK e o App Check não entram na abertura do app.
import type { FirebaseApp } from 'firebase/app'
import { AIError, getAI, getGenerativeModel, GoogleAIBackend, ThinkingLevel, type Part, type SchemaRequest } from 'firebase/ai'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { ErroDoMotor, erroDaResposta, type Motor } from './leitor'
import { GERACAO, MODELO } from './pedidos'

/** Sem nenhuma novidade neste tempo, a resposta não vem mais. */
const SILENCIO_MS = 90_000
const NAO_ATENDEU = 'A IA do Google não atendeu. Tente de novo mais tarde.'

/** O Safari só tem esta função desde o 17.4, e o SDK do Firebase também a usa: sem ela, todo pedido parecia falta de internet. */
function completarAbortSignal(): void {
  if (typeof AbortSignal.any === 'function') return
  AbortSignal.any = (sinais) => {
    const junto = new AbortController()
    for (const s of sinais) {
      if (s.aborted) {
        junto.abort(s.reason)
        break
      }
      s.addEventListener('abort', () => junto.abort(s.reason), { once: true, signal: junto.signal })
    }
    return junto.signal
  }
}

/** Uma vez por app do Firebase: o App Check não aceita ser ligado duas vezes com chaves diferentes. */
export function motorDoGemini(app: FirebaseApp, recaptcha: string): Motor {
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(recaptcha), isTokenAutoRefreshEnabled: false })
  const ai = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true })

  return {
    async pedir({ instrucao, esquema, texto, pdf, sinal }) {
      completarAbortSignal()
      const modelo = getGenerativeModel(ai, {
        model: MODELO,
        generationConfig: { ...GERACAO, responseSchema: esquema as SchemaRequest, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      })
      const partes: Part[] = pdf
        ? [{ type: 'inlineData', inlineData: { mimeType: 'application/pdf', data: await emBase64(pdf) } }, { type: 'text', text: instrucao }]
        : [{ type: 'text', text: `${instrucao}\n\n${texto ?? ''}` }]

      const silencio = new AbortController()
      let relogio: ReturnType<typeof setTimeout> | undefined
      const vivo = (): void => {
        clearTimeout(relogio)
        relogio = setTimeout(() => silencio.abort(), SILENCIO_MS)
      }
      try {
        vivo()
        const { stream, response } = await modelo.generateContentStream(partes, { signal: AbortSignal.any([sinal, silencio.signal]) })
        response.catch(() => undefined) // o mesmo erro chega pelo stream
        let resposta = ''
        let fim: string | undefined
        for await (const pedaco of stream) {
          vivo()
          const candidato = pedaco.candidates?.[0]
          fim = candidato?.finishReason ?? fim
          for (const p of candidato?.content?.parts ?? []) if ('text' in p && !p.thought) resposta += p.text
        }
        return { texto: resposta, terminou: fim === 'STOP' }
      } catch (e) {
        if (sinal.aborted) throw e
        if (silencio.signal.aborted) throw new ErroDoMotor('ocupado', 0)
        throw oQueHouve(e)
      } finally {
        clearTimeout(relogio)
      }
    }
  }
}

function oQueHouve(e: unknown): Error {
  const resposta = e instanceof AIError ? e.customErrorData : undefined
  // sem resposta do servidor, foi a conexão que falhou
  if (resposta?.status === undefined) return new ErroDoMotor('sem-internet')
  return erroDaResposta(resposta.status, resposta.errorDetails) ?? new Error(NAO_ATENDEU, { cause: e })
}

/** Pelo FileReader: `btoa` não aguenta 14 MB de uma vez. */
function emBase64(dados: Uint8Array): Promise<string> {
  return new Promise((ok, falha) => {
    const leitor = new FileReader()
    leitor.onload = () => ok((leitor.result as string).split(',')[1]!)
    leitor.onerror = () => falha(leitor.error!)
    leitor.readAsDataURL(new Blob([dados as Uint8Array<ArrayBuffer>]))
  })
}
