// SPEC 4.4 — o que aparece em cada dia do calendário.
import { describe, expect, it } from 'vitest'
import { gradeDoMes, montarCalendario, type CardCal, type EntradaMontagem, type SessaoCal } from '../src/index'

const card = (id: string, extra: Partial<CardCal> = {}): CardCal => ({
  id, kind: 'activity', activityType: 'teoria', nivelReforco: null, disciplinaId: 'port', disciplina: 'Português', topico: null,
  previstoMin: 60, concluidoMin: null, data: '2026-12-21', ordem: 0, status: 'pendente', parcial: false, expiresAt: null, concluidoEm: null, emCurso: true, ...extra
})
const sessao = (id: string, dia: string, extra: Partial<SessaoCal> = {}): SessaoCal => ({
  id, source: 'manual', tipo: 'teoria', dia, inicio: `${dia}T13:00:00.000Z`, duracaoMin: 60, itemId: null, simuladoId: null, simulado: null,
  disciplinaId: 'port', disciplina: 'Português', topico: null, certas: null, erradas: null, brancos: null, formato: 'ce', ...extra
})
const montar = (e: Partial<EntradaMontagem>) =>
  montarCalendario({ de: '2026-12-20', ate: '2026-12-26', hoje: '2026-12-23', cronograma: { inicio: '2026-12-20', fim: '2026-12-26' }, disponibilidade: Array(7).fill(150) as number[], arenaMinDia: 30, cards: [], sessoes: [], projecao: [], ...e })
const onde = (e: Partial<EntradaMontagem>) => montar(e).flatMap((d) => d.entradas.map((x) => [d.data, x.situacao, x.previstoMin, x.feitoMin]))

describe('4.4 calendário', () => {
  it('a grade do mês tem semanas completas, de domingo a sábado', () => {
    expect(gradeDoMes('2026-12')).toEqual({ de: '2026-11-29', ate: '2027-01-02' })
    expect(gradeDoMes('2026-02')).toEqual({ de: '2026-02-01', ate: '2026-02-28' })
  })

  it('cada dia tem estado, disponibilidade sem a Arena e se está no cronograma', () => {
    const dias = montar({ ate: '2026-12-27' })
    expect(dias.map((d) => d.estado)).toEqual(['passado', 'passado', 'passado', 'hoje', 'futuro', 'futuro', 'futuro', 'futuro'])
    expect(dias.at(-1)).toMatchObject({ data: '2026-12-27', noCronograma: false, disponivelMin: 120, previstoMin: 0, feitoMin: 0, entradas: [] })
    expect(dias[0]!.noCronograma).toBe(true)
  })

  it('card de segunda feito na quarta aparece só na quarta', () => {
    const c = card('a', { status: 'concluido', concluidoMin: 50, concluidoEm: '2026-12-23' })
    expect(onde({ cards: [c], sessoes: [sessao('s', '2026-12-23', { itemId: 'a', duracaoMin: 50 })] })).toEqual([['2026-12-23', 'feito', 60, 50]])
    expect(onde({ cards: [c] })).toEqual([['2026-12-23', 'feito', 60, 50]]) // sem sessão: o dia da conclusão
  })

  it('sessões do mesmo card no mesmo dia somam numa entrada', () => {
    const c = card('a', { status: 'concluido', parcial: true, concluidoMin: 40, concluidoEm: '2026-12-22' })
    const ss = [sessao('s1', '2026-12-22', { itemId: 'a', duracaoMin: 15 }), sessao('s2', '2026-12-22', { itemId: 'a', duracaoMin: 25 })]
    expect(onde({ cards: [c], sessoes: ss })).toEqual([['2026-12-22', 'parcial', 60, 40]])
  })

  it('reforço com 20 min ontem e 10 hoje aparece nos dois dias; só o último conta o previsto', () => {
    const r = card('r', { kind: 'reinforcement', activityType: null, nivelReforco: 'intenso', previstoMin: 30, concluidoMin: 30, status: 'concluido', concluidoEm: '2026-12-23', data: '2026-12-22' })
    const ss = [sessao('s1', '2026-12-22', { itemId: 'r', duracaoMin: 20 }), sessao('s2', '2026-12-23', { itemId: 'r', duracaoMin: 10 })]
    expect(onde({ cards: [r], sessoes: ss })).toEqual([['2026-12-22', 'parcial', null, 20], ['2026-12-23', 'feito', 30, 10]])
    // ainda aberto: o que falta fica no dia previsto
    const aberto = { ...r, status: 'pendente' as const, concluidoMin: 20, concluidoEm: null, data: '2026-12-24' }
    expect(onde({ cards: [aberto], sessoes: [ss[0]!] })).toEqual([['2026-12-22', 'parcial', null, 20], ['2026-12-24', 'programado', 10, 0]])
    expect(onde({ cards: [{ ...aberto, data: '2026-12-22' }], sessoes: [ss[0]!] })).toEqual([['2026-12-22', 'parcial', 30, 20]])
  })

  it('pendente de dia passado é atrasado no cronograma em curso e não cumprido num que acabou', () => {
    expect(onde({ cards: [card('a')] })).toEqual([['2026-12-21', 'atrasado', 60, 0]])
    expect(onde({ cards: [card('a', { emCurso: false })] })).toEqual([['2026-12-21', 'nao_cumprido', 60, 0]])
    expect(onde({ cards: [card('a', { status: 'nao_cumprido' }), card('r', { kind: 'reinforcement', status: 'expirado' })] }).map((x) => x[1])).toEqual(['nao_cumprido', 'nao_cumprido'])
    expect(onde({ cards: [card('a', { data: '2026-12-23' }), card('b', { data: null })] })).toEqual([['2026-12-23', 'programado', 60, 0]])
  })

  it('lançamento avulso entra com o tipo dele', () => {
    const [x] = montar({ sessoes: [sessao('s', '2026-12-20', { tipo: 'lei_seca', duracaoMin: 35 })] })[0]!.entradas
    expect(x).toMatchObject({ origem: 'avulsa', tipo: 'lei_seca', situacao: 'feito', itemId: null, previstoMin: null, feitoMin: 35, placar: null })
  })

  it('sessão de um card que não existe mais vira avulsa', () => {
    expect(montar({ sessoes: [sessao('s', '2026-12-20', { itemId: 'sumiu' })] })[0]!.entradas).toMatchObject([{ origem: 'avulsa', itemId: null }])
  })

  it('as linhas de um simulado viram uma; a Arena é uma por dia', () => {
    const l = (id: string, disciplinaId: string, certas: number) => sessao(id, '2026-12-20', { source: 'simulado', tipo: null, simuladoId: 'sim', simulado: 'Simulado 3', disciplinaId, certas, erradas: 2, brancos: 1, duracaoMin: 40 })
    const a = (id: string, disciplinaId: string) => sessao(id, '2026-12-20', { source: 'arena', tipo: null, disciplinaId, duracaoMin: 10 })
    const dia = montar({ sessoes: [l('1', 'port', 5), l('2', 'cont', 6), l('3', 'info', 7), a('4', 'port'), a('5', 'cont')] })[0]!
    expect(dia.entradas).toMatchObject([
      { origem: 'simulado', tipo: 'simulado', titulo: 'Simulado 3', disciplinaId: null, feitoMin: 120, placar: { certas: 18, erradas: 6, brancos: 3, formato: 'ce' } },
      { origem: 'arena', tipo: 'arena', disciplinaId: null, feitoMin: 20 }
    ])
    expect(dia.feitoMin).toBe(140)
  })

  it('no dia: o que foi feito na ordem em que foi feito, depois o que falta, matéria em sequência com o reforço na frente', () => {
    const cards = [
      card('p1', { data: '2026-12-23', ordem: 0 }),
      card('c1', { data: '2026-12-23', ordem: 1, disciplinaId: 'cont' }),
      card('ap', { data: '2026-12-23', ordem: 2, kind: 'deepening', activityType: null, disciplinaId: null }),
      card('p2', { data: '2026-12-23', ordem: 3 }),
      card('rc', { data: '2026-12-23', ordem: 4, kind: 'reinforcement', activityType: null, disciplinaId: 'cont' })
    ]
    const dia = montar({ cards, sessoes: [sessao('tarde', '2026-12-23', { inicio: '2026-12-23T18:00:00Z' }), sessao('cedo', '2026-12-23')] })[3]!
    expect(dia.entradas.map((x) => x.itemId ?? x.chave)).toEqual(['s:cedo', 's:tarde', 'rc', 'c1', 'p1', 'p2', 'ap'])
    expect(dia.entradas.map((x) => x.ordem)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(dia.entradas.at(-1)!.tipo).toBe('aprofundamento')
    expect(dia.previstoMin).toBe(300)
  })

  it('a projeção do Ciclo entra de hoje em diante, com a matéria em sequência', () => {
    const p = (disciplinaId: string) => ({ itemId: null, disciplinaId, disciplina: disciplinaId, topico: null, tipo: 'teoria' as const, minutos: 60 })
    const dia = montar({ projecao: [{ data: '2026-12-24', sessoes: [p('port'), p('cont'), p('port')] }] })[4]!
    expect(dia.entradas.map((x) => [x.situacao, x.disciplinaId])).toEqual([['projecao', 'port'], ['projecao', 'port'], ['projecao', 'cont']])
    expect(new Set(dia.entradas.map((x) => x.chave)).size).toBe(3)
  })
})

describe('revisões marcadas no calendário', () => {
  const rev = (id: string, extra: Partial<CardCal> = {}) => card(id, { activityType: 'revisao', previstoMin: 20, marcada: true, emCurso: false, ...extra })
  it('EX-110 as revisões somam por cima do programado', () => {
    const blocos = [card('a', { data: '2026-12-23', previstoMin: 135 }), card('b', { data: '2026-12-23', previstoMin: 120 })]
    const dia = montar({ cards: [...blocos, rev('r1', { data: '2026-12-23' }), rev('r2', { data: '2026-12-23' })] })[3]!
    expect(dia).toMatchObject({ previstoMin: 255, revisoesMin: 40, disponivelMin: 120 })
    expect(dia.entradas.filter((e) => !e.marcada).map((e) => e.itemId)).toEqual(['a', 'b'])
    expect(dia.entradas.slice(-2).every((e) => e.marcada)).toBe(true) // depois dos blocos
  })
  it('EX-112 a atrasada aparece em hoje, e não no dia dela', () => {
    const dias = montar({ de: '2026-12-24', ate: '2026-12-26', hoje: '2026-12-26', cards: [rev('r', { data: '2026-12-24' })] })
    expect(dias[0]!.entradas).toEqual([])
    expect(dias[2]!.entradas).toMatchObject([{ itemId: 'r', situacao: 'atrasado', eraDe: '2026-12-24', previstoMin: 20 }])
  })
  it('as atrasadas vêm antes das de hoje, a mais antiga primeiro', () => {
    const dia = montar({ cards: [rev('hoje', { data: '2026-12-23' }), rev('b', { data: '2026-12-22' }), rev('a', { data: '2026-12-21' })] })[3]!
    expect(dia.entradas.map((e) => e.itemId)).toEqual(['a', 'b', 'hoje'])
  })
  it('revisão fora do cronograma é programada; a feita conta no dia em que foi feita', () => {
    expect(montar({ cronograma: null, cards: [rev('r', { data: '2026-12-25' })] })[5]!.entradas[0]!.situacao).toBe('programado')
    const feita = rev('f', { data: '2026-12-21', status: 'concluido', concluidoMin: 15, concluidoEm: '2026-12-23' })
    expect(montar({ cards: [feita] })[3]).toMatchObject({ feitoMin: 15, previstoMin: 0, revisoesMin: 20 })
  })
})

describe('4.4: o bloco da pessoa e o pela metade', () => {
  it('a marca Seu acompanha o card', () => {
    const [seu, outro] = montar({ cards: [card('a', { daPessoa: true, data: '2026-12-24' }), card('b', { data: '2026-12-24', ordem: 1 })] }).flatMap((d) => d.entradas)
    expect([seu!.daPessoa, outro!.daPessoa]).toEqual([true, false])
  })

  it('30 de 60 min só no bloco que continua aberto', () => {
    const em = (extra: Partial<CardCal>, dia = '2026-12-23') => montar({ cards: [card('a', { data: dia, concluidoMin: 30, ...extra })], sessoes: [sessao('s', dia, { itemId: 'a', duracaoMin: 30 })] }).flatMap((d) => d.entradas)
    expect(em({})).toMatchObject([{ situacao: 'parcial', aberto: true, feitoMin: 30, previstoMin: 60 }])
    expect(em({ status: 'concluido', parcial: true, concluidoEm: '2026-12-23' })).toMatchObject([{ situacao: 'parcial', aberto: false }])
  })
})
