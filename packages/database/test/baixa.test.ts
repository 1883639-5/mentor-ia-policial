import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  avaliarModoAtraso,
  baixarEstudo,
  baixarEstudoMisto,
  criarPlanejamento,
  desfazerBaixaDoEstudo,
  desfazerRegistroBloco,
  editarSessao,
  detalheDoBloco,
  registrarBloco,
  excluirSessao,
  lerCiclo,
  migrar,
  planejamentoAtivo,
  registrarBateria,
  registrarEstudoMisto,
  registrarTempo,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  topicosParaMeta,
  parametrosDe,
  type Banco,
  type Edital
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço' }
  ]
}
let b: Banco
const AGORA = '2026-12-14T23:00:00.000Z' // segunda, 20:00 em São Paulo
const HOJE = '2026-12-14'
const ONTEM = '2026-12-13'
const CONT = 'contabilidade'
const INF = 'informatica'

type Linha = { id: string; status: string; concluido_min: number | null; topic_id: string | null; activity_type: string; scheduled_date: string | null; duration_min: number; completed_at: string | null; volta: number | null }
const card = (id: string): Linha => b.raw.prepare('select * from meta_items where id = ?').get(id) as Linha
const sessoes = () => (b.raw.prepare('select id, meta_item_id as item, duration_min as min, topic_id as topico, correct from study_sessions order by id').all() as { id: string; item: string | null; min: number; topico: string | null; correct: number | null }[]).map((s) => ({ ...s }))
let ordem = 0
/** Um bloco no dia, como o Mentor criaria. */
function bloco(id: string, min: number, mais: { tipo?: string; topico?: string | null; materia?: string; dia?: string | null; status?: string; kind?: string; grupo?: number; marcada?: number; desafio?: string } = {}): void {
  const kind = mais.kind ?? 'activity'
  b.raw
    .prepare(
      `insert into meta_items (id, meta_id, kind, activity_type, reinforcement_level, discipline_id, topic_id, duration_min, scheduled_date, day_order, status, created_at, grupo, revisao_marcada, desafio_id, expires_at)
       values (?, (select id from weekly_metas order by week_start desc limit 1), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, kind, kind === 'activity' ? (mais.tipo ?? 'teoria') : null, kind === 'reinforcement' ? 'padrao' : null, mais.materia ?? CONT, mais.topico ?? null, min, mais.dia === undefined ? HOJE : mais.dia, ordem++, mais.status ?? 'pendente', '2026-12-10T12:00:00.000Z', mais.grupo ?? null, mais.marcada ?? 0, mais.desafio ?? null, kind === 'reinforcement' ? '2026-12-20T12:00:00.000Z' : null)
}
const estudar = async (min: number, mais: { materia?: string; topico?: string; tipo?: 'teoria' | 'questoes' | 'revisao' | 'reforco'; inicio?: string } = {}) =>
  (await registrarTempo(b, { disciplinaId: mais.materia ?? CONT, topicoId: mais.topico ?? null, duracaoMin: min, iniciadaEm: mais.inicio ?? '2026-12-14T18:00:00.000Z', tipo: mais.tipo ?? 'teoria' }, AGORA)).id
const bateria = async (min: number, inicio = '2026-12-14T18:00:00.000Z') =>
  (await registrarBateria(b, { disciplinaId: CONT, certas: 8, erradas: 2, brancos: 0, revisouAntes: true, causas: { conteudo: 2, interpretacao: 0, distracao: 0, branco: 0 }, duracaoMin: min, iniciadaEm: inicio } as unknown as Parameters<typeof registrarBateria>[1], AGORA)).id

beforeEach(async () => {
  ordem = 0
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [240, 240, 240, 240, 240, 240, 240])
  await salvarConfig(b, { inicioUso: '2026-12-10' })
  await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: [CONT, INF] }, '2026-12-10T12:00:00.000Z')
  b.raw.prepare('delete from meta_items').run()
})
afterEach(() => b.fechar())

describe('SPEC 6.38: o estudo dá baixa no previsto (Por dia)', () => {
  it('EX-262: conclui o bloco, mesmo com outro tipo de estudo', async () => {
    bloco('a', 60, { topico: 'cont-1' })
    const s = await estudar(60, { tipo: 'questoes' })
    expect(await baixarEstudo(b, s, AGORA)).toEqual({
      sessaoIds: [s],
      blocos: [{ itemId: 'a', disciplina: 'Contabilidade', topicoId: 'cont-1', topico: 'Escrituração', data: HOJE, concluido: true, feitoMin: 60, previstoMin: 60 }]
    })
    expect(card('a')).toMatchObject({ status: 'concluido', concluido_min: 60, activity_type: 'teoria', completed_at: '2026-12-14T19:00:00.000Z' })
  })

  it('EX-263: metade deixa aberto e a outra conclui', async () => {
    bloco('a', 60)
    const r = await baixarEstudo(b, await estudar(30), AGORA)
    expect(r!.blocos[0]).toMatchObject({ concluido: false, feitoMin: 30, previstoMin: 60 })
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: 30 })
    await baixarEstudo(b, await estudar(30, { inicio: '2026-12-14T21:00:00.000Z' }), AGORA)
    expect(card('a')).toMatchObject({ status: 'concluido', concluido_min: 60 })
  })

  it('EX-265: o que passa vai para o próximo, e o total do dia não muda', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    const r = await baixarEstudo(b, await estudar(60), AGORA)
    expect(r!.sessaoIds).toHaveLength(2)
    expect([card('t'), card('q')].map((c) => [c.status, c.concluido_min])).toEqual([['concluido', 40], ['concluido', 20]])
    expect(sessoes().reduce((a, s) => a + s.min, 0)).toBe(60)
  })

  it('EX-266: sem bloco da matéria no dia, fica avulso', async () => {
    bloco('a', 60)
    bloco('amanha', 60, { materia: INF, dia: '2026-12-15' })
    expect(await baixarEstudo(b, await estudar(60, { materia: INF }), AGORA)).toBeNull()
    expect(sessoes()[0]!.item).toBeNull()
  })

  it('EX-267: estudo com data de ontem conclui o bloco de ontem, também o não cumprido', async () => {
    bloco('hoje', 60)
    bloco('ontem', 60, { dia: ONTEM, status: 'nao_cumprido' })
    await baixarEstudo(b, await estudar(60, { inicio: '2026-12-13T18:00:00.000Z' }), AGORA)
    expect(card('ontem')).toMatchObject({ status: 'concluido', scheduled_date: ONTEM })
    expect(card('hoje').status).toBe('pendente')
  })

  it('o estudo que passa da meia-noite conclui o bloco do dia em que começou', async () => {
    bloco('ontem', 60, { dia: ONTEM })
    bloco('hoje', 60)
    await baixarEstudo(b, await estudar(60, { inicio: '2026-12-14T02:40:00.000Z' }), AGORA)
    expect([card('ontem').status, card('hoje').status]).toEqual(['concluido', 'pendente'])
  })

  it('EX-268: com outro tópico informado, conclui com ele, e o previsto continua não visto', async () => {
    bloco('a', 60, { topico: 'cont-1' })
    await baixarEstudo(b, await estudar(60, { topico: 'cont-2' }), AGORA)
    expect(card('a')).toMatchObject({ status: 'concluido', topic_id: 'cont-2' })
    const t = await topicosParaMeta(b, await parametrosDe(b))
    expect(t.find((x) => x.id === 'cont-1')!.teoriaConcluidaEm).toBeNull()
    expect(t.find((x) => x.id === 'cont-2')!.teoriaConcluidaEm).toBe(HOJE)
  })

  it('EX-270: o bloco pelo qual o cronômetro foi aberto recebe primeiro, mesmo de outro dia', async () => {
    bloco('a', 60)
    bloco('b', 60, { dia: '2026-12-15' })
    await baixarEstudo(b, await estudar(60), AGORA, 'b')
    expect([card('a').status, card('b').status]).toEqual(['pendente', 'concluido'])
  })

  it('bloco escolhido que já foi concluído ou é de outra matéria: vale a regra comum', async () => {
    bloco('feito', 60, { status: 'concluido' })
    bloco('inf', 60, { materia: INF })
    bloco('a', 60)
    bloco('c', 60)
    await baixarEstudo(b, await estudar(60), AGORA, 'feito')
    await baixarEstudo(b, await estudar(60), AGORA, 'inf')
    expect(['a', 'c', 'inf'].map((x) => card(x).status)).toEqual(['concluido', 'concluido', 'pendente'])
  })

  it('EX-271: reforço e revisão marcada não recebem', async () => {
    bloco('r', 60, { kind: 'reinforcement' })
    bloco('m', 60, { marcada: 1, tipo: 'revisao' })
    expect(await baixarEstudo(b, await estudar(60, { tipo: 'revisao' }), AGORA)).toBeNull()
    expect(card('r').concluido_min).toBeNull()
  })

  it('tempo de reforço não conclui bloco comum', async () => {
    bloco('a', 60)
    expect(await baixarEstudo(b, await estudar(60, { tipo: 'reforco' }), AGORA)).toBeNull()
  })

  it('o bloco de desafio só recebe questões', async () => {
    bloco('d', 60, { tipo: 'questoes', desafio: 'x' })
    expect(await baixarEstudo(b, await estudar(60), AGORA)).toBeNull()
    expect((await baixarEstudo(b, await estudar(60, { tipo: 'questoes' }), AGORA))!.blocos[0]!.itemId).toBe('d')
  })

  it('a bateria abate um bloco só e não se divide', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    await baixarEstudo(b, await bateria(60), AGORA)
    expect([card('t').status, card('q').status]).toEqual(['pendente', 'concluido'])
    expect(sessoes()).toHaveLength(1)
  })

  it('o bloco Estudo livre conclui com o tipo e o tópico do estudo, e volta a ser livre', async () => {
    bloco('l', 60, { tipo: 'livre' })
    const s = await estudar(60, { topico: 'cont-1' })
    await baixarEstudo(b, s, AGORA)
    expect(card('l')).toMatchObject({ activity_type: 'teoria', topic_id: 'cont-1' })
    await desfazerBaixaDoEstudo(b, [s], AGORA)
    expect(card('l')).toMatchObject({ status: 'pendente', activity_type: 'livre', topic_id: null })
  })

  it('no Modo Atraso, o bloco pela metade pesa só o que falta', async () => {
    bloco('a', 60)
    await baixarEstudo(b, await estudar(30), AGORA)
    expect((await avaliarModoAtraso(b, AGORA)).pendente).toBe(30)
  })
})

describe('SPEC 6.38: "Não era esse" e o Histórico', () => {
  it('EX-269: o bloco volta a aberto, e o estudo fica avulso inteiro', async () => {
    bloco('a', 60, { topico: 'cont-1' })
    const s = await estudar(60, { topico: 'cont-2' })
    await baixarEstudo(b, s, AGORA)
    await desfazerBaixaDoEstudo(b, [s], AGORA)
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: null, topic_id: 'cont-1', scheduled_date: HOJE })
    expect(sessoes()).toEqual([{ id: s, item: null, min: 60, topico: 'cont-2', correct: null }])
  })

  it('dividido em dois blocos, as partes voltam a ser um estudo só', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    const s = await estudar(60)
    const r = await baixarEstudo(b, s, AGORA)
    await desfazerBaixaDoEstudo(b, r!.sessaoIds, AGORA)
    expect(sessoes()).toEqual([{ id: s, item: null, min: 60, topico: null, correct: null }])
    expect([card('t').status, card('q').status]).toEqual(['pendente', 'pendente'])
  })

  it('dois estudos diferentes no mesmo bloco não se juntam', async () => {
    bloco('a', 60)
    const s1 = await estudar(30)
    const s2 = await estudar(30, { inicio: '2026-12-14T21:00:00.000Z' })
    await baixarEstudo(b, s1, AGORA)
    await baixarEstudo(b, s2, AGORA)
    await desfazerBaixaDoEstudo(b, [s2], AGORA)
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: 30 })
    await desfazerBaixaDoEstudo(b, [s1], AGORA)
    expect(sessoes().map((x) => x.min)).toEqual([30, 30])
  })

  it('excluir no Histórico a parte de um bloco reabre só ele', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    await baixarEstudo(b, await estudar(60), AGORA)
    await excluirSessao(b, sessoes().find((x) => x.item === 'q')!.id, AGORA)
    expect([card('t').status, card('q').status]).toEqual(['concluido', 'pendente'])
  })

  it('excluir metade do estudo reabre o bloco com a outra metade', async () => {
    bloco('a', 60)
    const s1 = await estudar(30)
    await baixarEstudo(b, s1, AGORA)
    await baixarEstudo(b, await estudar(30, { inicio: '2026-12-14T21:00:00.000Z' }), AGORA)
    await excluirSessao(b, s1, AGORA)
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: 30 })
  })
})

describe('SPEC 6.38: no Ciclo', () => {
  const pendentes = () => b.raw.prepare("select id, discipline_id as d, volta, created_at as em from meta_items where volta is not null and status = 'pendente' order by volta, day_order").all() as { id: string; d: string; volta: number; em: string }[]
  beforeEach(async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'livre', disciplinas: [CONT, INF], voltaMin: { [CONT]: 60, [INF]: 60 }, blocoMin: 60 }, '2026-12-14T12:00:00.000Z')
  })

  it('conclui a primeira sessão pendente da matéria', async () => {
    const alvo = pendentes().find((x) => x.d === INF)!
    const r = await baixarEstudo(b, await estudar(60, { materia: INF }), AGORA)
    expect(r!.blocos[0]).toMatchObject({ itemId: alvo.id, data: null, concluido: true })
    expect(card(alvo.id)).toMatchObject({ status: 'concluido', scheduled_date: HOJE })
  })

  it('estudo de antes de a volta existir não entra', async () => {
    expect(await baixarEstudo(b, await estudar(60, { inicio: '2026-12-13T18:00:00.000Z' }), AGORA)).toBeNull()
  })

  it('fechar a última sessão começa a volta seguinte, e desfazer volta atrás', async () => {
    await baixarEstudo(b, await estudar(60), AGORA)
    const s = await estudar(60, { materia: INF })
    await baixarEstudo(b, s, AGORA)
    expect((await planejamentoAtivo(b))!.voltaAtual).toBe(2)
    await desfazerBaixaDoEstudo(b, [s], AGORA)
    expect((await planejamentoAtivo(b))!.voltaAtual).toBe(1)
    expect(pendentes().map((x) => [x.d, x.volta])).toEqual([[INF, 1]])
  })

  it('desfazer quando a volta seguinte já tem estudo põe a sessão no começo dela', async () => {
    await baixarEstudo(b, await estudar(60), AGORA)
    const s = await estudar(60, { materia: INF })
    const r = await baixarEstudo(b, s, AGORA)
    await baixarEstudo(b, await estudar(30), AGORA)
    await desfazerBaixaDoEstudo(b, [s], AGORA)
    const c = (await lerCiclo(b, AGORA))!
    expect(c.volta).toBe(2)
    expect(c.sequencia[0]).toMatchObject({ itemId: r!.blocos[0]!.itemId, status: 'proxima' })
  })
})

describe('SPEC 6.38: tirar o estudo que fechou a volta, por qualquer caminho', () => {
  const pendentes = () => b.raw.prepare("select id, volta from meta_items where volta is not null and status = 'pendente' order by volta, day_order").all() as { id: string; volta: number }[]
  beforeEach(async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'livre', disciplinas: [CONT, INF], voltaMin: { [CONT]: 60, [INF]: 60 }, blocoMin: 60 }, '2026-12-14T12:00:00.000Z')
  })
  const caminhos: [string, (s: string, item: string) => Promise<unknown>][] = [
    ['excluir no Histórico', (s) => excluirSessao(b, s, AGORA)],
    ['encurtar no Histórico', (s) => editarSessao(b, s, { duracaoMin: 10 }, AGORA)],
    ['Desfazer registro', (_, item) => desfazerRegistroBloco(b, item, AGORA)]
  ]
  const fecharVolta = async () => {
    await baixarEstudo(b, await estudar(60), AGORA)
    const s = await estudar(60, { materia: INF })
    const item = (await baixarEstudo(b, s, AGORA))!.blocos[0]!.itemId
    expect((await planejamentoAtivo(b))!.voltaAtual).toBe(2)
    return { s, item }
  }

  it.each(caminhos)('%s: sem estudo na volta nova, a anterior volta com a sessão aberta', async (_, tirar) => {
    const { s, item } = await fecharVolta()
    await tirar(s, item)
    const c = (await lerCiclo(b, AGORA))!
    expect(c.volta).toBe(1)
    expect(c.sequencia[0]).toMatchObject({ itemId: item, status: 'proxima' })
    expect(b.raw.prepare('select count(*) as n from meta_items where volta > 1').get()).toEqual({ n: 0 })
  })

  it.each(caminhos)('%s: com estudo na volta nova, a sessão entra nela, e o ciclo segue até a volta 3', async (_, tirar) => {
    const { s, item } = await fecharVolta()
    await baixarEstudo(b, await estudar(30), AGORA)
    await tirar(s, item)
    expect((await lerCiclo(b, AGORA))!.sequencia[0]).toMatchObject({ itemId: item, status: 'proxima' })
    // o que passa de uma sessão abate a próxima da mesma matéria: por isso, uma pendente de cada vez
    for (let x = pendentes()[0]; x?.volta === 2; x = pendentes()[0]) await registrarBloco(b, { itemId: x.id, minutos: 60, terminou: true }, AGORA)
    expect((await planejamentoAtivo(b))!.voltaAtual).toBe(3)
  })

  it('a volta nova que a pessoa já editou não é apagada', async () => {
    const { s } = await fecharVolta()
    b.raw.prepare('update meta_items set da_pessoa = 1 where volta = 2 and discipline_id = ?').run(CONT)
    await excluirSessao(b, s, AGORA)
    expect((await lerCiclo(b, AGORA))!.volta).toBe(2)
  })
})

describe('SPEC 6.38: corrigir o estudo no Histórico', () => {
  it('trocar a matéria reabre o bloco errado e conclui o da matéria certa', async () => {
    bloco('a', 60, { topico: 'cont-1' })
    bloco('i', 60, { materia: INF })
    const s = await estudar(60)
    await baixarEstudo(b, s, AGORA)
    await editarSessao(b, s, { disciplinaId: INF }, AGORA)
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: null })
    expect(card('i')).toMatchObject({ status: 'concluido', concluido_min: 60 })
    expect(sessoes()).toMatchObject([{ item: 'i', min: 60 }])
  })

  it('trocar o dia leva o estudo para o bloco daquele dia; sem bloco lá, fica avulso', async () => {
    bloco('a', 60)
    const s = await estudar(60)
    await baixarEstudo(b, s, AGORA)
    await editarSessao(b, s, { iniciadaEm: '2026-12-13T18:00:00.000Z', duracaoMin: 50 }, AGORA)
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: null })
    expect(sessoes()).toMatchObject([{ item: null, min: 50 }])
  })

  it('bloco pela metade perde só os minutos do estudo corrigido', async () => {
    bloco('a', 60)
    await baixarEstudo(b, await estudar(20), AGORA)
    const s = await estudar(30)
    await baixarEstudo(b, s, AGORA)
    await editarSessao(b, s, { disciplinaId: INF }, AGORA)
    expect(card('a')).toMatchObject({ status: 'pendente', concluido_min: 20 })
  })

  it('o registro feito no próprio bloco continua nele', async () => {
    bloco('a', 60)
    await registrarBloco(b, { itemId: 'a', minutos: 60, terminou: true }, AGORA)
    await editarSessao(b, sessoes()[0]!.id, { disciplinaId: INF }, AGORA)
    expect(card('a').status).toBe('concluido')
    expect(sessoes()[0]!.item).toBe('a')
  })
})

describe('o painel sabe se o bloco veio da baixa', () => {
  const comBaixa = async () => (await detalheDoBloco(b, 'a', AGORA)).comBaixa
  it('com baixa, inteira ou pela metade, sim; registrado no próprio card, não', async () => {
    bloco('a', 60)
    expect(await comBaixa()).toBe(false)
    const r = await baixarEstudo(b, await estudar(30), AGORA)
    expect(await comBaixa()).toBe(true)
    await baixarEstudo(b, await estudar(30), AGORA)
    expect(await comBaixa()).toBe(true)
    await desfazerBaixaDoEstudo(b, r!.sessaoIds, AGORA)
    expect(await comBaixa()).toBe(true)
    bloco('z', 60, { materia: INF })
    await registrarBloco(b, { itemId: 'z', minutos: 60, terminou: true }, AGORA)
    expect((await detalheDoBloco(b, 'z', AGORA)).comBaixa).toBe(false)
  })
})

describe('SPEC 6.42: a baixa do estudo misto', () => {
  async function misto(teoriaMin: number, questoesMin: number, mais: { blocoId?: string; topico?: string } = {}) {
    const r = await registrarEstudoMisto(
      b,
      { disciplinaId: CONT, topicoId: mais.topico ?? null, teoriaMin, duracaoMin: questoesMin, certas: 8, erradas: 2, brancos: 0, revisouAntes: true, gabarito: 'ao_final', causas: { desconhecimento: 2 }, iniciadaEm: '2026-12-14T18:00:00.000Z' },
      AGORA
    )
    return { ...r, baixa: await baixarEstudoMisto(b, { questoesId: r.id, teoriaId: r.teoriaId }, AGORA, mais.blocoId) }
  }
  const estados = (...ids: string[]) => ids.map((x) => [card(x).status, card(x).concluido_min])

  it('falhando a segunda parte, nenhum bloco é abatido', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    b.raw.exec("create trigger falha before update on meta_items when old.id = 't' begin select raise(abort, 'falha'); end")
    await expect(misto(40, 20)).rejects.toThrow('falha')
    expect(estados('t', 'q')).toEqual([['pendente', null], ['pendente', null]])
    expect(sessoes().map((s) => s.item)).toEqual([null, null])
  })

  it('EX-341: cada parte vai para o bloco do seu tipo', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    const r = await misto(40, 20)
    expect(estados('t', 'q')).toEqual([['concluido', 40], ['concluido', 20]])
    expect(r.baixa!.sessaoIds).toEqual([r.id, r.teoriaId])
    expect(r.baixa!.blocos.map((x) => x.itemId)).toEqual(['q', 't'])
  })

  it('EX-342: só há o bloco de Teoria, e ele recebe o tempo todo, uma vez no aviso', async () => {
    bloco('t', 60)
    const r = await misto(60, 30)
    expect(estados('t')).toEqual([['concluido', 90]])
    expect(r.baixa!.blocos).toHaveLength(1)
    expect(r.baixa!.blocos[0]).toMatchObject({ itemId: 't', concluido: true, feitoMin: 90 })
  })

  it('EX-343: só há o bloco de Questões: recebe o tempo todo, e o assunto não conta como visto', async () => {
    bloco('q', 30, { tipo: 'questoes', topico: 'cont-1' })
    await misto(30, 15, { topico: 'cont-1' })
    expect(estados('q')).toEqual([['concluido', 45]])
    const t = await topicosParaMeta(b, await parametrosDe(b))
    expect(t.find((x) => x.id === 'cont-1')!.teoriaConcluidaEm).toBeNull()
  })

  it('EX-344: o que passa da teoria vai para o bloco de Questões', async () => {
    bloco('t', 60)
    bloco('q', 60, { tipo: 'questoes' })
    await misto(80, 40)
    expect(estados('t', 'q')).toEqual([['concluido', 60], ['concluido', 60]])
  })

  it('EX-345: "Não era esse" reabre os dois blocos, e ficam dois estudos, sem juntar teoria com questões', async () => {
    bloco('t', 40)
    bloco('q', 20, { tipo: 'questoes' })
    const r = await misto(40, 20)
    await desfazerBaixaDoEstudo(b, r.baixa!.sessaoIds, AGORA)
    expect(estados('t', 'q')).toEqual([['pendente', null], ['pendente', null]])
    expect(sessoes().map((x) => [x.item, x.min, x.correct]).sort((a, z) => Number(a[1]) - Number(z[1]))).toEqual([[null, 20, 8], [null, 40, null]])
  })

  it('desfazer junta as partes da teoria que se dividiu', async () => {
    bloco('t', 60)
    const r = await misto(60, 30)
    await desfazerBaixaDoEstudo(b, r.baixa!.sessaoIds, AGORA)
    expect(estados('t')).toEqual([['pendente', null]])
    expect(sessoes().map((x) => x.min).sort((a, z) => a - z)).toEqual([30, 60])
  })

  it('o bloco escolhido recebe a parte do tipo dele, e a outra segue a regra comum', async () => {
    bloco('t', 60, { dia: ONTEM })
    bloco('q', 30, { tipo: 'questoes' })
    await misto(60, 30, { blocoId: 't' })
    expect(estados('t', 'q')).toEqual([['concluido', 60], ['concluido', 30]])
    bloco('qOntem', 30, { tipo: 'questoes', dia: ONTEM })
    bloco('t2', 60)
    await misto(60, 30, { blocoId: 'qOntem' })
    expect(estados('qOntem', 't2')).toEqual([['concluido', 30], ['concluido', 60]])
  })

  it('sem bloco no dia, não há baixa', async () => {
    expect((await misto(30, 15)).baixa).toBeNull()
  })

  describe('no Ciclo', () => {
    const daVolta = (n: number) => b.raw.prepare('select count(*) as n from meta_items where volta = ? and concluido_min is not null').get(n)
    beforeEach(async () => {
      await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'livre', disciplinas: [CONT, INF], voltaMin: { [CONT]: 60, [INF]: 60 }, blocoMin: 60 }, '2026-12-14T12:00:00.000Z')
      b.raw.prepare('delete from meta_items').run()
    })
    const naVolta = (id: string, min: number, tipo = 'teoria') => {
      bloco(id, min, { tipo, dia: null })
      b.raw.prepare('update meta_items set volta = 1 where id = ?').run(id)
    }

    it('conclui o de Teoria e o de Questões que faltavam, e a volta avança uma vez', async () => {
      naVolta('t', 40)
      naVolta('q', 20, 'questoes')
      await misto(60, 20)
      expect([card('t').status, card('q').status]).toEqual(['concluido', 'concluido'])
      expect((await planejamentoAtivo(b))!.voltaAtual).toBe(2)
      expect(daVolta(2)).toEqual({ n: 0 })
    })

    it('a volta só avança depois das duas partes: a teoria não cai na volta seguinte', async () => {
      naVolta('q', 20, 'questoes')
      const r = await misto(60, 20)
      expect((await planejamentoAtivo(b))!.voltaAtual).toBe(2)
      expect(daVolta(2)).toEqual({ n: 0 })
      expect(r.baixa!.sessaoIds).toEqual([r.id])
    })
  })
})
