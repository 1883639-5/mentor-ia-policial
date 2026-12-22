import { describe, expect, it } from 'vitest'
import { formatoDe, iniciarFormato, lerFormato, lerLarga } from '../src/renderer/src/formato-tela'

/** `matchMedia` de mentira: `mudar` troca o valor de uma consulta e avisa quem está ouvindo, como o navegador. */
function janelaFalsa(valores: Record<string, boolean>) {
  const ouvintes = new Map<string, (() => void)[]>()
  return {
    matchMedia: (consulta: string) =>
      ({
        get matches() {
          return valores[consulta] ?? false
        },
        addEventListener: (_: string, fn: () => void) => ouvintes.set(consulta, [...(ouvintes.get(consulta) ?? []), fn])
      }) as unknown as MediaQueryList,
    mudar(consulta: string, valor: boolean) {
      valores[consulta] = valor
      ouvintes.get(consulta)?.forEach((fn) => fn())
    }
  }
}

describe('formato da tela (SPEC 4.18)', () => {
  it.each([
    [{ estreita: true, toque: true }, 'celular'],
    [{ estreita: true, toque: false }, 'celular'],
    [{ estreita: false, toque: true }, 'tablet'],
    [{ estreita: false, toque: false }, 'computador']
  ] as const)('%o é %s', (m, f) => expect(formatoDe(m)).toBe(f))

  it('sem ser iniciado, é computador, e a tela é larga', () => {
    expect(lerFormato()).toBe('computador')
    expect(lerLarga()).toBe(true)
  })

  it('diz se a tela é larga, como o tablet deitado', () => {
    const j = janelaFalsa({ '(min-width: 1000px)': false, '(pointer: coarse)': true })
    iniciarFormato(j, { dataset: {} as DOMStringMap })
    expect(lerLarga()).toBe(false)
    j.mudar('(min-width: 1000px)', true)
    expect(lerLarga()).toBe(true)
  })

  it('acompanha a mudança e escreve na página', () => {
    const j = janelaFalsa({ '(max-width: 639.98px)': true, '(pointer: coarse)': true })
    const raiz = { dataset: {} as DOMStringMap }
    iniciarFormato(j, raiz)
    expect(raiz.dataset.formato).toBe('celular')
    j.mudar('(max-width: 639.98px)', false)
    expect(raiz.dataset.formato).toBe('tablet')
    expect(lerFormato()).toBe('tablet')
  })
})
