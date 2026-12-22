// A barra da janela instalada acompanha o tema e a cor (SPEC 4.17).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pintarBarra } from '../src/barra-da-janela'

/** O pacote não tem DOM nos testes: um documento e um observador falsos, com o `--sf` de cada combinação. */
function montar() {
  const SF: Record<string, string> = { 'escuro/amarelo': '#1a', 'claro/amarelo': '#2b', 'escuro/azul': '#3c', 'claro/azul': '#4d' }
  const raiz = { dataset: { tema: 'escuro', cor: 'amarelo' } as Record<string, string> }
  const meta = { content: '' }
  const observadores: { avisar(atributo: string): void }[] = []
  vi.stubGlobal(
    'MutationObserver',
    class {
      private filtro: string[] | null = null
      constructor(private fn: () => void) {}
      observe(alvo: unknown, opcoes: { attributeFilter: string[] }) {
        expect(alvo).toBe(raiz)
        this.filtro = opcoes.attributeFilter
        observadores.push(this as never)
      }
      disconnect() {
        this.filtro = null
      }
      avisar(atributo: string) {
        if (this.filtro?.includes(atributo)) this.fn()
      }
    }
  )
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (nome: string) => (nome === '--sf' ? ` ${SF[`${raiz.dataset.tema}/${raiz.dataset.cor ?? 'amarelo'}`]}` : '') }))
  const documento = { documentElement: raiz, querySelector: (s: string) => (s === 'meta[name="theme-color"]' ? meta : null) }
  const mudar = (atributo: 'tema' | 'cor', valor: string) => {
    raiz.dataset[atributo] = valor
    for (const o of observadores) o.avisar(`data-${atributo}`)
  }
  return { documento: documento as unknown as Document, meta, mudar }
}

afterEach(() => vi.unstubAllGlobals())

describe('pintarBarra', () => {
  it('pinta ao começar, ao trocar o tema e ao trocar só a cor; parada, não muda mais', () => {
    const { documento, meta, mudar } = montar()
    const parar = pintarBarra(documento)
    expect(meta.content).toBe('#1a')
    mudar('tema', 'claro')
    expect(meta.content).toBe('#2b')
    mudar('cor', 'azul')
    expect(meta.content).toBe('#4d')
    parar()
    mudar('tema', 'escuro')
    expect(meta.content).toBe('#4d')
  })
})
