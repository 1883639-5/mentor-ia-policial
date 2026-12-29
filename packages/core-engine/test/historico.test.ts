import { describe, expect, it } from 'vitest'
import { deslocarPeriodo, periodoDoHistorico, resumirHistorico } from '../src/index'

// SPEC 4.10 — Histórico de estudos: períodos (semana, mês, ano, intervalo) e resumo
describe('4.10 períodos do Histórico', () => {
  it('semana vai de domingo a sábado (terça 15/12/2026 → 13 a 19 de dez)', () => {
    expect(periodoDoHistorico('semana', '2026-12-15')).toMatchObject({ de: '2026-12-13', ate: '2026-12-19', rotulo: '13 a 19 de dez' })
  })
  it('semana que atravessa o mês mostra os dois meses', () => {
    expect(periodoDoHistorico('semana', '2026-12-30')).toMatchObject({ de: '2026-12-27', ate: '2027-01-02', rotulo: '27 de dez a 2 de jan' })
  })
  it('mês e ano cobrem o calendário inteiro', () => {
    expect(periodoDoHistorico('mes', '2026-12-15')).toMatchObject({ de: '2026-12-01', ate: '2026-12-31', rotulo: 'dezembro de 2026' })
    expect(periodoDoHistorico('mes', '2028-02-10')).toMatchObject({ de: '2028-02-01', ate: '2028-02-29' })
    expect(periodoDoHistorico('ano', '2026-12-15')).toMatchObject({ de: '2026-01-01', ate: '2026-12-31', rotulo: '2026' })
  })
  it('intervalo livre usa as datas dadas, em ordem, e mostra o ano quando muda', () => {
    expect(periodoDoHistorico('intervalo', '2026-12-15', { de: '2026-12-01', ate: '2026-12-15' })).toMatchObject({ de: '2026-12-01', ate: '2026-12-15', rotulo: '01/12 → 15/12' })
    expect(periodoDoHistorico('intervalo', '2026-12-15', { de: '2026-12-15', ate: '2026-12-01' })).toMatchObject({ de: '2026-12-01', ate: '2026-12-15' })
    expect(periodoDoHistorico('intervalo', '2026-12-15', { de: '2026-11-20', ate: '2027-01-10' }).rotulo).toBe('20/11/2026 → 10/01/2027')
  })
  it('sem intervalo informado, o intervalo vale o mês da referência', () => {
    expect(periodoDoHistorico('intervalo', '2026-12-15')).toMatchObject({ de: '2026-12-01', ate: '2026-12-31' })
  })
  it('anterior e próximo: semana ±7 dias, mês e ano pelo calendário, intervalo pelo mesmo tamanho', () => {
    expect(deslocarPeriodo(periodoDoHistorico('semana', '2026-12-15'), -1)).toMatchObject({ de: '2026-12-06', ate: '2026-12-12' })
    expect(deslocarPeriodo(periodoDoHistorico('mes', '2026-01-15'), -1)).toMatchObject({ de: '2025-12-01', ate: '2025-12-31' })
    expect(deslocarPeriodo(periodoDoHistorico('mes', '2026-12-15'), 1)).toMatchObject({ de: '2027-01-01', ate: '2027-01-31' })
    expect(deslocarPeriodo(periodoDoHistorico('ano', '2026-12-15'), -1)).toMatchObject({ de: '2025-01-01', ate: '2025-12-31' })
    expect(deslocarPeriodo(periodoDoHistorico('intervalo', '2026-12-15', { de: '2026-12-01', ate: '2026-12-10' }), 1)).toMatchObject({ de: '2026-12-11', ate: '2026-12-20' })
  })
})

describe('4.10 resumo do período', () => {
  const itens = [
    { tipo: 'bateria' as const, dia: '2026-12-15', certas: 12, erradas: 8, brancos: 5, duracaoMin: 50, paginas: 16 },
    { tipo: 'tempo' as const, dia: '2026-12-15', certas: null, erradas: null, brancos: null, duracaoMin: 80, paginas: 30 },
    { tipo: 'simulado' as const, dia: '2026-12-14', certas: 79, erradas: 41, brancos: 0, duracaoMin: 240 }
  ]
  it('soma questões, acerto líquido (C−E)/N, tempo, dias e registros por tipo', () => {
    const r = resumirHistorico(itens)
    expect(r).toMatchObject({ questoes: 145, certas: 91, erradas: 49, brancos: 5, minutos: 370, dias: 2, registros: 3, baterias: 1, tempos: 1, simulados: 1, paginas: 46 })
    expect(r.al).toBeCloseTo((91 - 49) / 145, 6)
  })
  it('tempo de estudo sem placar não entra nas questões nem no acerto', () => {
    const r = resumirHistorico([itens[1]!])
    expect(r.questoes).toBe(0)
    expect(r.al).toBeNull()
    expect(r.minutos).toBe(80)
  })
  it('lista vazia dá zeros e acerto vazio', () => {
    expect(resumirHistorico([])).toMatchObject({ questoes: 0, al: null, minutos: 0, dias: 0, registros: 0, paginas: 0 })
  })
})
