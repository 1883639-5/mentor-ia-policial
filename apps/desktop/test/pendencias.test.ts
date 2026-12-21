// Versão web — ao ceder a vez para outra aba, o texto que não gravou não pode sumir calado.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { gravarPendencias, registrarPendencia } from '../src/renderer/src/pendencias'
import { criarSalvador } from '../src/renderer/src/salvamento'

let tirar: (() => void)[] = []
afterEach(() => {
  for (const f of tirar) f()
  tirar = []
})

function escrita(gravar: (chave: string, texto: string) => Promise<void>) {
  const s = criarSalvador<string>({ gravar })
  let texto = ''
  const digitar = (t: string) => ((texto = t), s.mudou('p1', () => texto))
  tirar.push(registrarPendencia({ temPendencia: s.temPendencia, gravarJa: s.gravarJa, texto: () => texto }), s.descartar)
  return { digitar }
}

describe('gravarPendencias', () => {
  it('grava o que falta e não devolve nada quando deu certo', async () => {
    const gravar = vi.fn(async () => undefined)
    escrita(gravar).digitar('Crase')
    expect(await gravarPendencias()).toEqual([])
    expect(gravar).toHaveBeenCalledWith('p1', 'Crase')
  })

  it('devolve o texto que não deu para gravar', async () => {
    escrita(async () => Promise.reject(new Error('o espaço acabou'))).digitar('Crase')
    expect(await gravarPendencias()).toEqual(['Crase'])
  })

  it('o que foi digitado durante a gravação também é gravado', async () => {
    const gravados: string[] = []
    const e = escrita(async (_chave, t) => {
      gravados.push(t)
      if (gravados.length === 1) e.digitar('Crase e vírgula')
    })
    e.digitar('Crase')
    expect(await gravarPendencias()).toEqual([])
    expect(gravados).toEqual(['Crase', 'Crase e vírgula'])
  })

  it('sem nada por gravar, não chama a gravação; depois de cancelada, a janela não conta mais', async () => {
    const gravar = vi.fn(async () => undefined)
    const e = escrita(gravar)
    expect(await gravarPendencias()).toEqual([])
    tirar.shift()!()
    e.digitar('Crase')
    expect(await gravarPendencias()).toEqual([])
    expect(gravar).not.toHaveBeenCalled()
  })
})
