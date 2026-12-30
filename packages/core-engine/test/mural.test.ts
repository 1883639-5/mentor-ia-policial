import { describe, expect, it } from 'vitest'
import { acaoAoSoltar, montarMural, travaParaComecar, type CardMural, type FiltroMural, type GrupoMural } from '../src/mural'

const card = (p: Partial<CardMural>): CardMural => ({
  id: 'c', kind: 'activity', activityType: 'teoria', nivelReforco: null, disciplinaId: 'd', disciplina: 'Matéria', topicoId: null, topico: null,
  previstoMin: 60, feitoMin: 0, data: '2026-12-29', ordem: 0, daVolta: false, concluidoEm: null, feitoEm: null, parcial: false, expiresAt: null,
  revisaoMarcada: false, daPessoa: false, temRegistro: false, temBateria: false, placar: null, trava: null,
  ...p
})
const chaves = (gs: GrupoMural[]) => gs.map((g) => [g.chave, g.cards.map((c) => c.id)])

describe('EX-360: filtro de A fazer', () => {
  const cards = [card({ id: 'atras', data: '2026-12-27' }), card({ id: 'hoje' }), card({ id: 'd6', data: '2027-01-04' }), card({ id: 'd7', data: '2027-01-05' }), card({ id: 'band', data: null })]
  const ver = (filtro: FiltroMural) => chaves(montarMural({ hoje: '2026-12-29', ciclo: false, filtro, cards, doCronometro: null }).aFazer)
  it('Hoje, 7 dias e Tudo', () => {
    expect(ver('hoje')).toEqual([['atrasados', ['atras']], ['2026-12-29', ['hoje']]])
    expect(ver('7dias')).toEqual([['atrasados', ['atras']], ['2026-12-29', ['hoje']], ['2027-01-04', ['d6']], ['bandeja', ['band']]])
    expect(ver('tudo').map(([c]) => c)).toEqual(['atrasados', '2026-12-29', '2027-01-04', '2027-01-05', 'bandeja'])
  })
  it('o total do grupo é o que falta', () => {
    const m = montarMural({ hoje: '2026-12-29', ciclo: false, filtro: '7dias', cards: [card({ id: 'a' }), card({ id: 'b', previstoMin: 30 })], doCronometro: null })
    expect(m.aFazer[0]!.minutos).toBe(90)
  })
})

describe('Fazendo sai do cronômetro e do tempo registrado', () => {
  const cards = [card({ id: 'parte', feitoMin: 30 }), card({ id: 'relogio' }), card({ id: 'pronto', concluidoEm: '2026-12-29T13:00:00.000Z', feitoEm: '2026-12-29', feitoMin: 60 })]
  const ver = (doCronometro: string | null) => montarMural({ hoje: '2026-12-29', ciclo: false, filtro: '7dias', cards, doCronometro }).fazendo.map((c) => c.id)
  it('o do cronômetro vem primeiro', () => expect(ver('relogio')).toEqual(['relogio', 'parte']))
  it('card do cronômetro que já foi concluído fica em Feito, e o que sumiu não aparece', () => {
    expect(ver('pronto')).toEqual(['parte'])
    expect(ver('sumiu')).toEqual(['parte'])
  })
  it('Feito vem por dia, do mais recente ao mais antigo, com o tempo estudado', () => {
    const feitos = [
      card({ id: 'ontem', concluidoEm: '2026-12-28T13:00:00.000Z', feitoEm: '2026-12-28', feitoMin: 32 }),
      card({ id: 'cedo', concluidoEm: '2026-12-29T11:00:00.000Z', feitoEm: '2026-12-29', feitoMin: 60 }),
      card({ id: 'tarde', concluidoEm: '2026-12-29T18:00:00.000Z', feitoEm: '2026-12-29', feitoMin: 45 })
    ]
    const m = montarMural({ hoje: '2026-12-29', ciclo: false, filtro: '7dias', cards: feitos, doCronometro: null })
    expect(chaves(m.feito)).toEqual([['2026-12-29', ['tarde', 'cedo']], ['2026-12-28', ['ontem']]])
    expect(m.feito[0]!.minutos).toBe(105)
  })
})

describe('EX-361: no Ciclo', () => {
  it('a volta na ordem dela, sem filtro; reforços e revisões antes', () => {
    const cards = [card({ id: 's2', daVolta: true, data: null, ordem: 2 }), card({ id: 's1', daVolta: true, data: null, ordem: 1 }), card({ id: 's3', daVolta: true, data: null, ordem: 3 }), card({ id: 'ref', kind: 'reinforcement', data: '2026-12-31' })]
    const m = montarMural({ hoje: '2026-12-29', ciclo: true, filtro: 'hoje', cards, doCronometro: 's3' })
    expect(chaves(m.aFazer)).toEqual([['reforcos', ['ref']], ['volta', ['s1', 's2']]])
    expect(m.fazendo.map((c) => c.id)).toEqual(['s3'])
  })
  it('reforço sem dia entra junto; revisão marcada para longe fica de fora', () => {
    const cards = [card({ id: 'solto', kind: 'reinforcement', data: null }), card({ id: 'longe', activityType: 'revisao', revisaoMarcada: true, data: '2027-02-01' })]
    const m = montarMural({ hoje: '2026-12-29', ciclo: true, filtro: '7dias', cards, doCronometro: null })
    expect(chaves(m.aFazer)).toEqual([['reforcos', ['solto']]])
  })
})

describe('B4: o que cada movimento faz', () => {
  const T = card({})
  const Q = card({ activityType: 'questoes' })
  it.each([
    [T, 'a_fazer', 'fazendo', false, 'comecar'],
    [card({ disciplinaId: null }), 'a_fazer', 'fazendo', false, 'escolher'],
    [T, 'fazendo', 'feito', true, 'concluir'],
    [Q, 'fazendo', 'feito', true, 'concluir'],
    [T, 'a_fazer', 'feito', false, 'registrar'],
    [Q, 'a_fazer', 'feito', false, 'bateria'],
    [card({ feitoMin: 30, temRegistro: true }), 'fazendo', 'feito', false, 'registrar'],
    [T, 'fazendo', 'a_fazer', true, 'largar'],
    [card({ feitoMin: 30, temRegistro: true }), 'fazendo', 'a_fazer', false, 'desfazer'],
    [card({ temRegistro: true }), 'feito', 'a_fazer', false, 'desfazer'],
    [card({ temRegistro: true, temBateria: true }), 'feito', 'a_fazer', false, 'tem_bateria'],
    [T, 'feito', 'a_fazer', false, 'reabrir'],
    [T, 'feito', 'fazendo', false, 'ja_feito'],
    [T, 'feito', 'feito', false, null]
  ] as const)('%#', (c, de, para, relogio, acao) => expect(acaoAoSoltar(c, de, para, relogio)).toBe(acao))
})

describe('6.5 ao começar', () => {
  const ctx = { prereqs: { dre: ['esc'] }, concluidos: [], nomes: { dre: 'DRE', esc: 'Escrituração' } }
  const teoria = { id: 't', topicoId: 'dre', activityType: 'teoria', data: '2026-12-30' } as const
  const questoes = { id: 'q', topicoId: 'dre', activityType: 'questoes', data: '2026-12-31' } as const
  it('questões antes da teoria do mesmo assunto', () => expect(travaParaComecar(questoes, [teoria], { ...ctx, prereqs: {} })).toBe('Trava didática: a teoria de DRE ainda não foi feita. Ela está na quarta, 30/12.'))
  it('assunto que exige outro', () => expect(travaParaComecar(teoria, [], ctx)).toBe('Trava didática: DRE exige Escrituração antes.'))
  it('já visto não avisa', () => expect(travaParaComecar(questoes, [teoria], { ...ctx, concluidos: ['dre', 'esc'] })).toBeNull())
})
