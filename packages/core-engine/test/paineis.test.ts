import { describe, expect, it } from 'vitest'
import { calorDoDia, diasEstudadosNaJanela, maiorSequencia, padraoDeErros, prontidao, serieSemanal, variacaoPP } from '../src/index'

// SPEC 6.12 — Índice de Prontidão
describe('6.12 Prontidão', () => {
  it('EX-18: cobertura 0,55, projetada 54,6 e corte 70 e constância 40/56 dão 67%', () => {
    const r = prontidao({ cobertura: 0.55, projetada: 54.6, corte: 70, diasEstudados: 40 })
    expect(r.desempenho).toBeCloseTo(0.78, 5)
    expect(r.constancia).toBeCloseTo(40 / 56, 5)
    expect(r.total).toBeCloseTo(0.675, 3)
    expect(Math.round((r.total ?? 0) * 100)).toBe(67)
  })
  it('desempenho não passa de 1 quando a projetada supera o corte', () => {
    expect(prontidao({ cobertura: 1, projetada: 90, corte: 70, diasEstudados: 56 }).total).toBeCloseTo(1, 5)
  })
  it('sem nota de corte cadastrada, o desempenho e a prontidão ficam sem valor (o app não inventa corte)', () => {
    const r = prontidao({ cobertura: 0.5, projetada: 54.6, corte: null, diasEstudados: 40 })
    expect(r.desempenho).toBeNull()
    expect(r.total).toBeNull()
  })
  it('sem nota projetada (sem baterias), a prontidão fica sem valor', () => {
    expect(prontidao({ cobertura: 0.5, projetada: null, corte: 70, diasEstudados: 40 }).total).toBeNull()
  })
  it('conta os dias estudados nas últimas 8 semanas (56 dias, hoje incluído)', () => {
    const min = { '2026-12-14': 30, '2026-12-13': 29, '2026-12-12': 60, '2026-10-19': 45, '2026-10-18': 90 }
    // janela: 2026-10-20 a 2026-12-14
    expect(diasEstudadosNaJanela(min, '2026-12-14')).toBe(2)
    expect(diasEstudadosNaJanela({ ...min, '2026-10-20': 30 }, '2026-12-14')).toBe(3)
  })
})

// SPEC 6.13 — Jornada
describe('6.13 Jornada', () => {
  it('maior sequência: acha o maior trecho de dias seguidos com 30 min ou mais', () => {
    const min = { '2026-09-01': 40, '2026-09-02': 40, '2026-09-03': 40, '2026-09-04': 10, '2026-09-05': 90, '2026-09-06': 30 }
    expect(maiorSequencia(min)).toEqual({ dias: 3, inicio: '2026-09-01', fim: '2026-09-03' })
  })
  it('sem nenhum dia estudado, a maior sequência é zero', () => {
    expect(maiorSequencia({ '2026-09-01': 10 })).toEqual({ dias: 0, inicio: null, fim: null })
  })
  it('em empate, vale a mais recente', () => {
    const min = { '2026-09-01': 40, '2026-09-02': 40, '2026-09-04': 40, '2026-09-05': 40 }
    expect(maiorSequencia(min).inicio).toBe('2026-09-04')
  })
  it('a cor do mapa de calor tem 5 faixas: 0, até 29, 30–89, 90–179 e 180 min ou mais', () => {
    expect([0, 1, 29, 30, 89, 90, 179, 180, 600].map(calorDoDia)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])
  })
})

// SPEC 4.9 — Desempenho por semana
describe('Desempenho', () => {
  const s = (dia: string, chave: string, liquida: number, n: number) => ({ dia, chave, liquida, n })
  it('agrupa por semana (segunda a domingo) e calcula o acerto líquido por chave', () => {
    const r = serieSemanal(
      [s('2026-12-07', 'I', 10, 20), s('2026-12-09', 'I', 20, 40), s('2026-12-10', 'II', 5, 20), s('2026-12-14', 'I', 30, 40)],
      '2026-12-14',
      3
    )
    expect(r.map((x) => x.inicio)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14'])
    expect(r[0]!.valores).toEqual({})
    expect(r[1]!.valores.I).toBeCloseTo(0.5, 5)
    expect(r[1]!.valores.II).toBeCloseTo(0.25, 5)
    expect(r[2]!.valores.I).toBeCloseTo(0.75, 5)
  })
  it('ignora o que cai fora das semanas pedidas', () => {
    const r = serieSemanal([s('2026-01-01', 'I', 10, 20)], '2026-12-14', 2)
    expect(r.every((x) => Object.keys(x.valores).length === 0)).toBe(true)
  })
  it('variação em pontos percentuais; sem base em um dos lados fica nula', () => {
    expect(variacaoPP(0.62, 0.57)).toBe(5)
    expect(variacaoPP(0.48, 0.52)).toBe(-4)
    expect(variacaoPP(0.5, null)).toBeNull()
    expect(variacaoPP(null, 0.5)).toBeNull()
  })
})

// SPEC 4.9 — Padrão de Erros
describe('Padrão de Erros', () => {
  const linhas = [
    { disciplina: 'Informática', causas: { desconhecimento: 18, esquecimento: 9, interpretacao: 4 } },
    { disciplina: 'Português', causas: { interpretacao: 14, desconhecimento: 3 } },
    { disciplina: 'Contabilidade', causas: { desconhecimento: 14, falta_tempo: 9 } }
  ]
  it('acha a causa que mais pesa e a maior concentração (a maior fatia de uma causa dentro de uma disciplina, com 5 erros ou mais)', () => {
    const r = padraoDeErros(linhas, {})
    expect(r.total).toBe(71)
    expect(r.causaPrincipal).toEqual({ causa: 'desconhecimento', n: 35, pct: 35 / 71 })
    expect(r.concentracao).toEqual({ disciplina: 'Português', causa: 'interpretacao', n: 14, totalDisciplina: 17 })
  })
  it('acha a causa que mais subiu em relação ao período anterior (só aumentos contam)', () => {
    const r = padraoDeErros(linhas, { falta_tempo: 8, desconhecimento: 30, interpretacao: 20 })
    // desconhecimento 30→35 (+5), esquecimento 0→9 (+9), interpretação 20→18 (−2), falta de tempo 8→9 (+1)
    expect(r.subiu).toEqual({ causa: 'esquecimento', de: 0, para: 9 })
  })
  it('se nada subiu, não há destaque de alta', () => {
    expect(padraoDeErros(linhas, { desconhecimento: 40, esquecimento: 10, interpretacao: 30, falta_tempo: 20 }).subiu).toBeNull()
  })
  it('sem erros, não há destaque', () => {
    const r = padraoDeErros([], {})
    expect(r).toEqual({ total: 0, causaPrincipal: null, concentracao: null, subiu: null })
  })
})
