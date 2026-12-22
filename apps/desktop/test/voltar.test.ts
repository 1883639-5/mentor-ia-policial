import { beforeEach, describe, expect, it, vi } from 'vitest'
import { criarVoltar, type Voltar } from '../src/renderer/src/voltar'

/** Histórico de mentira. Como no navegador, o `popstate` de um `back()` chega depois: fica na fila até `entregarEventos`. */
function janelaFalsa() {
  let entradas = 0
  const ouvintes: (() => void)[] = []
  const fila: (() => void)[] = []
  const popstate = () => ouvintes.forEach((f) => f())
  return {
    get entradas() {
      return entradas
    },
    history: {
      pushState: () => void entradas++,
      back: () => {
        entradas--
        fila.push(popstate)
      }
    } as unknown as History,
    addEventListener: ((_: string, f: () => void) => ouvintes.push(f)) as unknown as Window['addEventListener'],
    /** a pessoa aperta voltar */
    voltar() {
      entradas--
      popstate()
    },
    entregarEventos() {
      while (fila.length) fila.shift()!()
    }
  }
}

describe('botão voltar do aparelho (SPEC 4.18)', () => {
  let j: ReturnType<typeof janelaFalsa>
  let v: Voltar
  beforeEach(() => {
    j = janelaFalsa()
    v = criarVoltar(j)
  })

  it('voltar fecha o que está aberto', () => {
    const fechar = vi.fn()
    v.abrir(fechar)
    j.voltar()
    expect(fechar).toHaveBeenCalledTimes(1)
    expect(j.entradas).toBe(0)
  })
  it('fechar pelo botão gasta a entrada e não fecha duas vezes', () => {
    const fechar = vi.fn()
    v.abrir(fechar)()
    expect(j.entradas).toBe(0)
    j.entregarEventos()
    expect(fechar).not.toHaveBeenCalled()
  })
  it('com dois abertos, fecha primeiro o de cima', () => {
    const [a, b] = [vi.fn(), vi.fn()]
    v.abrir(a)
    v.abrir(b)
    j.voltar()
    expect(b).toHaveBeenCalled()
    expect(a).not.toHaveBeenCalled()
  })
  it('fechar um e abrir outro em seguida não fecha o novo', () => {
    const [a, b] = [vi.fn(), vi.fn()]
    v.abrir(a)()
    v.abrir(b)
    j.entregarEventos()
    expect(b).not.toHaveBeenCalled()
    // e o novo tem a sua entrada: voltar fecha ele, sem sair do app
    expect(j.entradas).toBe(1)
    j.voltar()
    expect(b).toHaveBeenCalledTimes(1)
  })
  it('fechar dois de uma vez gasta as duas entradas, uma por vez', () => {
    const fecharA = v.abrir(vi.fn())
    const fecharB = v.abrir(vi.fn())
    fecharB()
    fecharA()
    j.entregarEventos()
    expect(j.entradas).toBe(0)
  })
  it('o mesmo fechar duas vezes conta como duas coisas abertas', () => {
    const fechar = vi.fn()
    v.abrir(fechar)
    v.abrir(fechar)()
    j.entregarEventos()
    expect(j.entradas).toBe(1)
  })
})
