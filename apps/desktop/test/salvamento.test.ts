// SPEC 4.8: o Bizu salva sozinho (docs/plano-bizu.md, etapa 2).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarSalvador, type EstadoSalvamento } from '../src/renderer/src/salvamento'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function montar(gravar = vi.fn(async (_chave: string, _dados: string) => undefined)) {
  const estados: [EstadoSalvamento, string | null][] = []
  const s = criarSalvador<string>({ gravar, aoMudar: (e, erro) => estados.push([e, erro]) })
  return { s, gravar, estado: () => estados.at(-1)?.[0] ?? 'salvo', erro: () => estados.at(-1)?.[1] ?? null }
}
const promessa = () => {
  let soltar!: () => void
  const p = new Promise<undefined>((ok) => (soltar = () => ok(undefined)))
  return { p, soltar }
}

describe('salvamento do Bizu', () => {
  it('grava 1 s depois da última tecla, uma vez, com o texto mais novo', async () => {
    const { s, gravar, estado } = montar()
    for (const texto of ['a', 'ab', 'abc']) {
      s.mudou('p1', () => texto)
      await vi.advanceTimersByTimeAsync(500)
    }
    expect(gravar).not.toHaveBeenCalled()
    expect(estado()).toBe('pendente')
    await vi.advanceTimersByTimeAsync(500)
    expect(gravar.mock.calls).toEqual([['p1', 'abc']])
    expect(estado()).toBe('salvo')
    expect(s.temPendencia()).toBe(false)
  })

  it('só lê o conteúdo na hora de gravar, não a cada tecla', async () => {
    const { s } = montar()
    const ler = vi.fn(() => 'x')
    s.mudou('p1', ler)
    s.mudou('p1', ler)
    expect(ler).not.toHaveBeenCalled()
    await s.gravarJa()
    expect(ler).toHaveBeenCalledTimes(1)
  })

  it('gravarJa lê na mesma hora: o editor pode ser desmontado em seguida', async () => {
    const { s, gravar } = montar()
    let editor = 'texto da página 1'
    s.mudou('p1', () => editor)
    const fim = s.gravarJa()
    editor = 'outra página'
    expect(await fim).toBe(true)
    expect(gravar.mock.calls).toEqual([['p1', 'texto da página 1']])
  })

  it('sem nada pendente, gravarJa não grava', async () => {
    const { s, gravar } = montar()
    expect(await s.gravarJa()).toBe(true)
    expect(gravar).not.toHaveBeenCalled()
  })

  it('uma gravação espera a outra terminar, e o que foi digitado no meio é gravado depois', async () => {
    const primeira = promessa()
    const gravar = vi.fn(async (_c: string, _d: string) => undefined).mockImplementationOnce(() => primeira.p)
    const { s, estado } = montar(gravar)
    s.mudou('p1', () => 'um')
    const a = s.gravarJa()
    await vi.advanceTimersByTimeAsync(0)
    s.mudou('p1', () => 'dois')
    const c = s.gravarJa()
    await vi.advanceTimersByTimeAsync(0)
    expect(gravar).toHaveBeenCalledTimes(1)
    expect(estado()).toBe('salvando')
    primeira.soltar()
    expect(await a).toBe(true)
    expect(await c).toBe(true)
    expect(gravar.mock.calls).toEqual([['p1', 'um'], ['p1', 'dois']])
    expect(estado()).toBe('salvo')
  })

  it('se falhar, mostra o erro, guarda o texto e tenta de novo', async () => {
    const gravar = vi.fn(async (_c: string, _d: string) => undefined).mockRejectedValueOnce(new Error('disco cheio'))
    const { s, estado, erro } = montar(gravar)
    s.mudou('p1', () => 'precioso')
    expect(await s.gravarJa()).toBe(false)
    expect([estado(), erro(), s.temPendencia()]).toEqual(['erro', 'disco cheio', true])
    expect(await s.gravarJa()).toBe(true)
    expect(gravar.mock.calls.at(-1)).toEqual(['p1', 'precioso'])
    expect([estado(), erro(), s.temPendencia()]).toEqual(['salvo', null, false])
  })

  it('descartar esquece o que falta gravar', async () => {
    const { s, gravar, estado } = montar()
    s.mudou('p1', () => 'x')
    s.descartar()
    await vi.advanceTimersByTimeAsync(2000)
    expect(gravar).not.toHaveBeenCalled()
    expect([estado(), s.temPendencia()]).toEqual(['salvo', false])
  })
})
