// SPEC 6.43 — quando um toque ou um clique vira arrasto, e sobre qual coluna o card está.
import { describe, expect, it } from 'vitest'
import { colunaEm, decidirPega } from '../src/renderer/src/componentes/mural/arrastar'

describe('6.43 arrastar', () => {
  it('mouse pega pelo movimento; toque, pelo tempo parado', () => {
    expect(decidirPega('mouse', 5, 900)).toBe('espera')
    expect(decidirPega('mouse', 6, 10)).toBe('pega')
    expect(decidirPega('touch', 2, 329)).toBe('espera')
    expect(decidirPega('touch', 2, 330)).toBe('pega')
    expect(decidirPega('touch', 9, 100)).toBe('desiste')
  })
  it('a coluna é a que está sob o ponteiro; fora delas não há destino', () => {
    const caixas = [
      { coluna: 'a_fazer' as const, caixa: { left: 0, top: 0, right: 9, bottom: 10 } },
      { coluna: 'feito' as const, caixa: { left: 10, top: 0, right: 20, bottom: 10 } }
    ]
    expect(colunaEm(15, 5, caixas)).toBe('feito')
    expect(colunaEm(5, 50, caixas)).toBeNull()
  })
})
