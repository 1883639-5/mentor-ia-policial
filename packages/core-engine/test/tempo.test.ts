import { describe, expect, it } from 'vitest'
import { diaDeEstudo, somarDias, inicioDaSemana, sequenciaDeEstudo, notaProjetada, progressoSemana } from '../src/index'

describe('datas no fuso de São Paulo', () => {
  it('converte um instante UTC para o dia de estudo', () => {
    expect(diaDeEstudo('2026-12-15T02:30:00Z')).toBe('2026-12-14') // 23:30 em São Paulo
    expect(diaDeEstudo('2026-12-15T03:00:00Z')).toBe('2026-12-15')
  })
  it('soma dias em datas de calendário', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('a semana começa na segunda-feira', () => {
    expect(inicioDaSemana('2026-12-14')).toBe('2026-12-14') // segunda
    expect(inicioDaSemana('2026-12-20')).toBe('2026-12-14') // domingo
    expect(inicioDaSemana('2026-12-17')).toBe('2026-12-14')
  })
})

// SPEC 6.13 — Jornada e sequência
describe('6.13 Sequência', () => {
  it('EX-16: hoje ainda sem estudo não quebra a sequência', () => {
    const minutos = { '2026-12-10': 45, '2026-12-11': 0, '2026-12-12': 35, '2026-12-13': 60, '2026-12-14': 0 }
    expect(sequenciaDeEstudo(minutos, '2026-12-14')).toBe(2)
  })
  it('hoje com 30 min ou mais conta na sequência', () => {
    const minutos = { '2026-12-12': 35, '2026-12-13': 60, '2026-12-14': 30 }
    expect(sequenciaDeEstudo(minutos, '2026-12-14')).toBe(3)
  })
  it('dia com menos de 30 min quebra a sequência', () => {
    expect(sequenciaDeEstudo({ '2026-12-12': 60, '2026-12-13': 29 }, '2026-12-14')).toBe(0)
  })
})

// SPEC 6.12 — Nota projetada
describe('6.12 Nota projetada', () => {
  it('EX-17: 55% · 60 + 40% · 36 + 30% · 24 = 54,6', () => {
    const r = notaProjetada([
      { id: 'I', itens: 60, liquida: 55, N: 100 },
      { id: 'II', itens: 36, liquida: 40, N: 100 },
      { id: 'III', itens: 24, liquida: 30, N: 100 }
    ])
    expect(r.total).toBeCloseTo(54.6, 10)
    expect(r.completa).toBe(true)
    expect(r.porBloco.map((b) => b.projetada)).toEqual([33, 14.4, 7.2].map((x) => expect.closeTo(x, 10)))
  })
  it('bloco sem dados fica de fora e a projeção é marcada como incompleta', () => {
    const r = notaProjetada([
      { id: 'I', itens: 60, liquida: 55, N: 100 },
      { id: 'II', itens: 36, liquida: 0, N: 0 }
    ])
    expect(r.total).toBeCloseTo(33, 10)
    expect(r.completa).toBe(false)
    expect(r.porBloco[1]!.AL).toBeNull()
  })
})

describe('progresso da semana', () => {
  it('minutos estudados sobre a soma da disponibilidade', () => {
    expect(progressoSemana(504, [150, 150, 150, 150, 150, 270, 180])).toBeCloseTo(0.42, 10)
    expect(progressoSemana(100, [0, 0, 0, 0, 0, 0, 0])).toBeNull()
  })
})
