import { describe, expect, it } from 'vitest'
import { calcularBateria, validarCausas, formatarPct, formatarNumero } from '../src/index'

// SPEC 6.1 — Calculadora Cebraspe
describe('6.1 Calculadora Cebraspe', () => {
  it('EX-01: N=20, C=14, E=4, B=2 → equilibrado', () => {
    const r = calcularBateria({ certas: 14, erradas: 4, brancos: 2 })
    expect(r.N).toBe(20)
    expect(r.L).toBe(10)
    expect(r.AL).toBeCloseTo(0.5, 10)
    expect(r.TA).toBeCloseTo(14 / 18, 10)
    expect(r.IA).toBeCloseTo(0.9, 10)
    expect(r.classificacao).toBe('equilibrado')
  })

  it('EX-02: N=20, C=10, E=8, B=2 → agressivo demais', () => {
    const r = calcularBateria({ certas: 10, erradas: 8, brancos: 2 })
    expect(r.L).toBe(2)
    expect(r.AL).toBeCloseTo(0.1, 10)
    expect(r.TA).toBeCloseTo(10 / 18, 10)
    expect(r.IA).toBeCloseTo(0.9, 10)
    expect(r.classificacao).toBe('agressivo')
    expect(r.mensagem).toMatch(/^Seus 8 erros anularam 8 acertos\./)
  })

  it('EX-03: N=20, C=9, E=1, B=10 → conservador demais', () => {
    const r = calcularBateria({ certas: 9, erradas: 1, brancos: 10 })
    expect(r.L).toBe(8)
    expect(r.AL).toBeCloseTo(0.4, 10)
    expect(r.TA).toBeCloseTo(0.9, 10)
    expect(r.IA).toBeCloseTo(0.5, 10)
    expect(r.classificacao).toBe('conservador')
  })

  it('nota líquida pode ser negativa', () => {
    const r = calcularBateria({ certas: 3, erradas: 7, brancos: 0 })
    expect(r.L).toBe(-4)
    expect(r.AL).toBeCloseTo(-0.4, 10)
  })

  it('borda: N = 0 é bateria inválida', () => {
    expect(() => calcularBateria({ certas: 0, erradas: 0, brancos: 0 })).toThrow(/vazia/)
  })

  it('borda: números negativos ou fracionários são inválidos', () => {
    expect(() => calcularBateria({ certas: -1, erradas: 0, brancos: 5 })).toThrow()
    expect(() => calcularBateria({ certas: 1.5, erradas: 0, brancos: 5 })).toThrow()
  })

  it('borda: C + E = 0 com N ≥ nMin → TA indefinido e conservador', () => {
    const r = calcularBateria({ certas: 0, erradas: 0, brancos: 12 })
    expect(r.TA).toBeNull()
    expect(r.classificacao).toBe('conservador')
  })

  it('borda: C + E = 0 com N < nMin → sem classificação', () => {
    const r = calcularBateria({ certas: 0, erradas: 0, brancos: 4 })
    expect(r.TA).toBeNull()
    expect(r.classificacao).toBeNull()
  })

  it('limites exatos: IA = 0,80 e TA logo abaixo de 0,65 → agressivo', () => {
    // C + E = 16 de N = 20 (IA 0,80); TA = 10/16 = 0,625
    expect(calcularBateria({ certas: 10, erradas: 6, brancos: 4 }).classificacao).toBe('agressivo')
  })

  it('limites exatos: IA logo abaixo de 0,70 e TA = 0,85 → conservador', () => {
    // C + E = 20 de N = 30 (IA 0,667); TA = 17/20 = 0,85
    expect(calcularBateria({ certas: 17, erradas: 3, brancos: 10 }).classificacao).toBe('conservador')
  })
})

describe('4.3 Causas dos erros', () => {
  it('a soma das causas deve ser igual às erradas', () => {
    expect(validarCausas(4, { desconhecimento: 1, esquecimento: 1, confusao_conceitual: 1, falta_atencao: 1 })).toEqual({ ok: true, soma: 4, diferenca: 0 })
    expect(validarCausas(4, { desconhecimento: 3 })).toEqual({ ok: false, soma: 3, diferenca: -1 })
    expect(validarCausas(0, {})).toEqual({ ok: true, soma: 0, diferenca: 0 })
  })
})

describe('formatação pt-BR', () => {
  it('percentual com uma casa e vírgula', () => {
    expect(formatarPct(14 / 18)).toBe('77,8%')
    expect(formatarPct(0.5)).toBe('50%')
    expect(formatarPct(null)).toBe('—')
  })
  it('número com uma casa e vírgula', () => {
    expect(formatarNumero(54.6)).toBe('54,6')
    expect(formatarNumero(38)).toBe('38')
  })
})
