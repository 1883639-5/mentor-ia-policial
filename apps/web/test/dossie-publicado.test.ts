// O dossiê publicado pelo administrador vai da nuvem para o banco do concurso aberto (desenho da etapa 2, 5.1).
import type { PerfisVisao, Resposta } from '@pf/servicos/canais'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { esperarNoMaximo, sincronizarDossie } from '../src/acesso/dossie'
import { ErroDaNuvem, type Publicado } from '../src/acesso/nuvem'

const PUBLICADO: Publicado = { arquivo: '{}', publicadoEm: '2026-12-20T12:00:00.000Z' }

let perfisLer: ReturnType<typeof vi.fn<() => Promise<Resposta<PerfisVisao>>>>
let dossie: ReturnType<typeof vi.fn<(concurso: string) => Promise<Publicado | null>>>
let entregarDossie: ReturnType<typeof vi.fn<(concurso: string, p: Publicado | null) => Promise<{ mudou: boolean }>>>
const sincronizar = () => sincronizarDossie({ dossie }, { api: { perfisLer } as never, entregarDossie })

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  perfisLer = vi.fn(async () => ({ ok: true as const, valor: { ativo: 'prf', disponiveis: [], instituicoes: [] } }))
  dossie = vi.fn(async () => PUBLICADO)
  entregarDossie = vi.fn(async () => ({ mudou: true }))
})
afterEach(() => vi.restoreAllMocks())

describe('sincronizarDossie', () => {
  it('pede o dossiê do concurso aberto e entrega o que veio', async () => {
    await sincronizar()
    expect(dossie.mock.calls).toEqual([['prf']])
    expect(entregarDossie.mock.calls).toEqual([['prf', PUBLICADO]])
  })

  it('entrega null quando o servidor confirma que não há', async () => {
    dossie.mockResolvedValue(null)
    await sincronizar()
    expect(entregarDossie.mock.calls).toEqual([['prf', null]])
  })

  it('sem resposta da nuvem, vale o guardado: nada é entregue', async () => {
    dossie.mockRejectedValue(new ErroDaNuvem('sem-resposta'))
    await expect(sincronizar()).resolves.toBeUndefined()
    expect(entregarDossie).not.toHaveBeenCalled()
  })

  it('app que não está aberto nesta aba nem pergunta à nuvem', async () => {
    perfisLer.mockResolvedValue({ ok: false, erro: 'O DelogoCon não está aberto nesta aba.' })
    await sincronizar()
    expect(dossie).not.toHaveBeenCalled()
  })

  it('nunca rejeita, nem quando gravar falha', async () => {
    entregarDossie.mockRejectedValue(new Error('o espaço acabou'))
    await expect(sincronizar()).resolves.toBeUndefined()
    perfisLer.mockRejectedValue(new Error('porta fechada'))
    await expect(sincronizar()).resolves.toBeUndefined()
  })
})

describe('esperarNoMaximo', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('termina junto com o trabalho, ou no prazo se ele demorar', async () => {
    await esperarNoMaximo(Promise.resolve(), 3000)
    const fim = vi.fn()
    void esperarNoMaximo(new Promise(() => undefined), 3000).then(fim)
    await vi.advanceTimersByTimeAsync(2999)
    expect(fim).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(fim).toHaveBeenCalled()
  })
})
