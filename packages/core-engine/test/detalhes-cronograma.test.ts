// SPEC 6.41 — a conta da janela Detalhes do cronograma.
import { describe, expect, it } from 'vitest'
import { andamentoDaVolta, detalharCronograma, programadoDoCronograma } from '../src/index'

const base = { volta: null, registros: [], inicio: '2026-12-26', fim: '2027-01-09', hoje: '2026-12-29' }
const m = (id: string, ativa = true) => ({ id, nome: id.toUpperCase(), ativa, extra: false })
const bl = (disciplinaId: string, minutos: number, x = {}) => ({ disciplinaId, minutos, aParte: false, naBandeja: false, ...x })
const reg = (disciplinaId: string, dia: string, minutos: number, source = 'manual') => ({ disciplinaId, dia, minutos, source })

describe('detalhes do cronograma', () => {
  it('EX-315: a proporção é inteira, soma 100 e vai da maior para a menor', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
    const r = detalharCronograma({ ...base, materias: ids.map((i) => m(i)), blocos: [270, 255, 210, 210, 210, 210, 210].map((n, i) => bl(ids[i]!, n)) })
    expect(r.linhas.map((l) => l.pct)).toEqual([17, 16, 14, 14, 13, 13, 13])
    expect(r.previstoMin).toBe(1575)
  })

  it('EX-316: no Ciclo a proporção é a da volta, e o estudado soma todas as voltas', () => {
    const r = detalharCronograma({ ...base, materias: [m('a'), m('b')], blocos: [bl('a', 600)], volta: [{ disciplinaId: 'a', minutos: 120 }, { disciplinaId: 'b', minutos: 120 }], registros: [reg('a', '2026-12-26', 120), reg('a', '2026-12-28', 60)] })
    expect(r.linhas[0]).toMatchObject({ id: 'a', pct: 50, previstoMin: 120, estudadoMin: 180 })
  })

  it('EX-317: matéria em espera, Arena e simulado viram Outros estudos, e o total bate', () => {
    const r = detalharCronograma({ ...base, materias: [m('a'), m('z', false)], blocos: [bl('a', 60)], registros: [reg('a', '2026-12-26', 30), reg('z', '2026-12-26', 60), reg('a', '2026-12-28', 10, 'arena'), reg('a', '2026-12-28', 20, 'simulado')] })
    expect([r.linhas[0]!.estudadoMin, r.outrosMin, r.estudadoMin]).toEqual([30, 90, 120])
    expect(r.emEspera).toEqual(['Z'])
  })

  it('EX-318: reforço e revisão marcada ficam fora da proporção e são somados à parte', () => {
    const r = detalharCronograma({ ...base, materias: [m('a'), m('b')], blocos: [bl('a', 60), bl('b', 60), bl('a', 30, { aParte: true })] })
    expect(r.linhas.map((l) => l.pct)).toEqual([50, 50])
    expect(r.aParteMin).toBe(30)
  })

  it('EX-319: matéria em espera com bloco Seu ganha linha', () => {
    const r = detalharCronograma({ ...base, materias: [m('a'), m('z', false)], blocos: [bl('a', 60), bl('z', 60)], registros: [reg('z', '2026-12-29', 60)] })
    expect(r.linhas.map((l) => l.id)).toEqual(['a', 'z'])
    expect([r.emEspera, r.outrosMin]).toEqual([[], 0])
  })

  it('EX-320: dias com estudo, dias que faltam e média; sem estudo não há média', () => {
    const r = detalharCronograma({ ...base, materias: [m('a')], blocos: [bl('a', 60)], registros: [reg('a', '2026-12-26', 120), reg('a', '2026-12-28', 150), reg('a', '2026-12-29', 45)] })
    expect([r.diasComEstudo, r.diasPassados, r.diasRestantes, r.mediaMin]).toEqual([3, 4, 11, 105])
    expect(detalharCronograma({ ...base, materias: [m('a')], blocos: [] })).toMatchObject({ mediaMin: null, estudadoMin: 0, linhas: [{ pct: 0 }] })
  })

  it('o bloco na bandeja entra na proporção e é somado à parte', () => {
    const r = detalharCronograma({ ...base, materias: [m('a')], blocos: [bl('a', 60), bl('a', 30, { naBandeja: true })] })
    expect([r.previstoMin, r.bandejaMin]).toEqual([90, 30])
  })

  it('no Ciclo não há nada à parte nem na bandeja', () => {
    const r = detalharCronograma({ ...base, materias: [m('a')], blocos: [bl('a', 30, { aParte: true }), bl('a', 30, { naBandeja: true })], volta: [{ disciplinaId: 'a', minutos: 120 }] })
    expect([r.aParteMin, r.bandejaMin]).toEqual([0, 0])
  })

  it('programado: sem aprofundamento, e feito é só o concluído', () => {
    const i = (kind: string, status: string, duracaoMin: number) => ({ kind, status, duracaoMin })
    expect(programadoDoCronograma([i('activity', 'concluido', 60), i('reinforcement', 'pendente', 30), i('deepening', 'concluido', 90)])).toEqual({ feitoMin: 60, totalMin: 90 })
  })

  it('EX-322 no Ciclo, o alto mostra a volta, com as sessões que faltam', () => {
    expect(andamentoDaVolta([{ feitoMin: 120, previstoMin: 120 }, { feitoMin: 60, previstoMin: 360 }])).toEqual({ feitoMin: 180, totalMin: 480 })
  })
})
