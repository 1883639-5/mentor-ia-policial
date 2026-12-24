// SPEC 6.4 — revisões marcadas no banco.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco, aplicarSeed, avaliarModoAtraso, encaixarNoDia, encerrarCronograma, gerarAvaliacao, gerarMetaSemanal, inserirRevisoes, lerAvaliacao, lerItemSemana, lerSemana, migrar, registrarTempo,
  adiarItem, briefingDoMotor, criarPlanejamento, lerCalendario, lerCiclo, concluirItem, desfazerRegistroBloco, detalheDoBloco, editarItem, editarSessao, excluirItem, excluirSessao, marcarRevisoes, moverItem, moverRevisao, preverEstorno, registrarBateria, registrarBloco, revisoesDaSessao,
  revisoesDoAssunto, salvarConfig, salvarDisponibilidade, salvarNiveis, schema, type Banco, type Edital, type EntradaBateria
} from '../src/index'

let b: Banco
const em = (dia: string, hora = 13) => `${dia}T${String(hora).padStart(2, '0')}:00:00.000Z`
const DOM = '2026-12-20'
const HOJE = '2026-12-23'

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 150, 150])
  await salvarConfig(b, { inicioUso: DOM, arenaMinDia: 30 })
  await b.orm.insert(schema.topics).values([1, 2, 3].map((n) => ({ id: `port-${n}`, disciplineId: 'portugues', ordem: n, titulo: `Tópico ${n}` })))
})
afterEach(() => b.fechar())

type Marca = { disciplinaId?: string; topicoId?: string | null; sessaoId?: string | null; minutos?: number; agora?: string }
const marcar = (datas: string[], m: Marca = {}) =>
  b.transacao(() =>
    inserirRevisoes(b, { disciplinaId: m.disciplinaId ?? 'portugues', topicoId: m.topicoId ?? null, sessaoId: m.sessaoId ?? null, pedido: { datas, minutos: m.minutos ?? 20 } }, m.agora ?? em(HOJE))
  )
const card = (id: string) =>
  b.raw
    .prepare('select meta_id as meta, kind, activity_type as tipo, scheduled_date as data, duration_min as min, status, origem_session_id as origem, revisao_marcada as marcada, day_order as ordem, topic_id as topico from meta_items where id = ?')
    .get(id) as { meta: string | null; kind: string; tipo: string; data: string; min: number; status: string; origem: string | null; marcada: number; ordem: number; topico: string | null }
const estudar = (dia: string, min = 30) => registrarTempo(b, { disciplinaId: 'portugues', tipo: 'teoria', duracaoMin: min, iniciadaEm: em(dia, 12) }, em(dia))

describe('6.4 marcar', () => {
  it('a revisão é um card de Revisão fora do cronograma, ligado ao registro que a criou', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const { id: sessaoId } = await estudar(HOJE)
    const [id] = await marcar(['2026-12-30'], { sessaoId, minutos: 15 })
    expect(card(id!)).toMatchObject({ meta: null, kind: 'activity', tipo: 'revisao', data: '2026-12-30', min: 15, status: 'pendente', origem: sessaoId, marcada: 1 })
    expect(lerItemSemana(b, id!)!.revisaoMarcada).toBe(true)
  })

  it('o assunto sem tópico é a matéria', async () => {
    const t = 'port-1'
    await marcar(['2026-12-24'], { topicoId: t })
    await marcar(['2026-12-30', '2026-12-24'])
    expect(revisoesDoAssunto(b, { disciplinaId: 'portugues', topicoId: t })).toEqual(['2026-12-24'])
    expect(revisoesDoAssunto(b, { disciplinaId: 'portugues', topicoId: null })).toEqual(['2026-12-24', '2026-12-30'])
    await expect(marcar(['2026-12-30'])).rejects.toThrow('Este assunto já tem revisão neste dia.')
  })
})

describe('as revisões ficam fora do cronograma', () => {
  it.each([['ligadas a um registro', true], ['sem o registro', false]])('EX-114 refazer e encerrar o cronograma não mexe nas revisões (%s)', async (_nome, comSessao) => {
    const agora = em(HOJE)
    await gerarMetaSemanal(b, agora)
    const sessaoId = comSessao ? (await estudar(HOJE)).id : null
    const ids = await marcar(['2026-12-24', '2027-02-21'], { sessaoId })
    const confere = () => expect(ids.map((id) => [card(id).data, card(id).status, card(id).meta])).toEqual([['2026-12-24', 'pendente', null], ['2027-02-21', 'pendente', null]])
    await gerarMetaSemanal(b, agora, true)
    confere()
    await encerrarCronograma(b, agora)
    await gerarMetaSemanal(b, agora)
    confere()
  })

  it('EX-111 não liga o Modo Atraso, nem o tempo gasto nela gasta a capacidade', async () => {
    const agora = em(HOJE)
    await gerarMetaSemanal(b, agora)
    const antes = await avaliarModoAtraso(b, agora)
    const ids = [] as string[]
    for (const topicoId of ['port-1', 'port-2', 'port-3']) ids.push(...(await marcar([HOJE], { topicoId })))
    expect(await avaliarModoAtraso(b, agora)).toEqual(antes)
    const { id } = await estudar(HOJE, 20)
    b.raw.prepare('update study_sessions set meta_item_id = ? where id = ?').run(ids[0]!, id)
    expect(await avaliarModoAtraso(b, agora)).toEqual(antes)
    expect((await lerSemana(b, agora)).capacidadeMin).toBe(antes.capacidade)
  })

  it('EX-115 no banco: tópico com revisão marcada pendente não ganha a automática', async () => {
    const agora = em(HOJE)
    const t = 'port-1'
    b.raw
      .prepare("insert into meta_items (id, kind, activity_type, discipline_id, topic_id, duration_min, status, created_at, completed_at) values ('visto', 'activity', 'teoria', 'portugues', ?, 60, 'concluido', ?, ?)")
      .run(t, em('2026-12-10'), em('2026-12-10'))
    const automaticas = () => (b.raw.prepare("select count(*) as n from meta_items where meta_id is not null and activity_type = 'revisao' and topic_id = ?").get(t) as { n: number }).n
    await gerarMetaSemanal(b, agora, true)
    expect(automaticas()).toBeGreaterThan(0)
    await marcar(['2026-12-30'], { topicoId: t })
    await gerarMetaSemanal(b, agora, true)
    expect(automaticas()).toBe(0)
  })

  it('pôr um card no dia não renumera a revisão marcada', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const [id] = await marcar([HOJE])
    b.raw.prepare('update meta_items set day_order = 99 where id = ?').run(id!)
    const outro = (b.raw.prepare("select id from meta_items where meta_id is not null and kind = 'activity' and scheduled_date = ?").get(HOJE) as { id: string }).id
    await encaixarNoDia(b, outro, HOJE, em(HOJE))
    expect(card(id!)).toMatchObject({ ordem: 99, data: HOJE, meta: null })
  })

  it('na avaliação não conta como prevista, e o tempo estudado nela entra como Revisão', async () => {
    const agora = em(HOJE)
    await gerarMetaSemanal(b, agora)
    const periodo = { inicio: DOM, fim: '2026-12-26' }
    const medir = async () => {
      const id = await gerarAvaliacao(b, em('2026-12-27'), periodo)
      return lerAvaliacao(b, id)!.avaliacao
    }
    await estudar(HOJE, 20)
    const antes = await medir()
    const [pendente, feita] = await marcar(['2026-12-24', '2026-12-25'])
    const { id: sessao } = await estudar(HOJE, 25)
    b.raw.prepare('update study_sessions set meta_item_id = ? where id = ?').run(feita!, sessao)
    b.raw.prepare("update meta_items set status = 'concluido', completed_at = ? where id = ?").run(agora, feita!)
    const depois = await medir()
    expect(pendente).toBeDefined()
    expect([depois.desempenho.atividades, depois.desempenho.previstas, depois.desempenho.ignoradas, depois.desempenho.planoMin]).toEqual([antes.desempenho.atividades, antes.desempenho.previstas, antes.desempenho.ignoradas, antes.desempenho.planoMin])
    expect(depois.desempenho.minutos).toBe(45)
    expect(depois.eficiencia.linhas.find((l) => l.tipo === 'revisao')).toMatchObject({ reaisMin: 25, previstoMin: 0 })
  })
})

const sessoes = () => b.raw.prepare('select id, duration_min as min, meta_item_id as item, topic_id as topico from study_sessions order by created_at, id').all() as { id: string; min: number; item: string | null; topico: string | null }[]
const estado = (id: string) => b.raw.prepare('select status, concluido_min as feito, completed_at as em, baixa_por as baixa, parcial, scheduled_date as data from meta_items where id = ?').get(id) as { status: string; feito: number | null; em: string | null; baixa: string | null; parcial: number; data: string }
const total = () => (b.raw.prepare('select count(*) as n from meta_items where revisao_marcada = 1').get() as { n: number }).n
const bateria: EntradaBateria = { disciplinaId: 'portugues', certas: 8, erradas: 2, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: 20 }
const PEDIDO = { datas: ['2026-12-24', '2026-12-30', '2027-01-13', '2027-02-21'], minutos: 20 }

describe('6.4 fazer uma revisão marcada', () => {
  it('EX-113 registrar dá baixa na atrasada do mesmo assunto e o tempo conta uma vez; desfazer devolve as duas', async () => {
    const [atrasada, de30] = await marcar(['2026-12-24', '2026-12-30'], { topicoId: 'port-1' })
    const [outroAssunto] = await marcar(['2026-12-24'], { topicoId: 'port-2' })
    const agora = em('2026-12-30')
    await registrarBloco(b, { itemId: de30!, minutos: 15, terminou: true }, agora)
    expect(estado(de30!)).toMatchObject({ status: 'concluido', feito: 15, baixa: null })
    expect(estado(atrasada!)).toMatchObject({ status: 'concluido', feito: 0, baixa: de30, data: '2026-12-24' })
    expect(estado(atrasada!).em).not.toBeNull()
    expect(estado(outroAssunto!).status).toBe('pendente')
    expect(sessoes().map((s) => [s.min, s.item])).toEqual([[15, de30]])
    await desfazerRegistroBloco(b, de30!, agora)
    for (const [id, data] of [[atrasada!, '2026-12-24'], [de30!, '2026-12-30']] as const) expect(estado(id)).toMatchObject({ status: 'pendente', feito: null, em: null, baixa: null, data })
  })

  it('revisão futura do mesmo assunto não leva baixa', async () => {
    const [de24, de30] = await marcar(['2026-12-24', '2026-12-30'])
    await registrarBloco(b, { itemId: de24!, minutos: 20, terminou: true }, em('2026-12-24'))
    expect(estado(de30!).status).toBe('pendente')
  })

  it.each([5, 35])('qualquer registro conclui, sem sobra (%i min)', async (minutos) => {
    const [id] = await marcar([HOJE])
    const r = await registrarBloco(b, { itemId: id!, minutos, terminou: false, tipo: 'questoes', topicoId: 'port-3' }, em(HOJE))
    expect(r).toMatchObject({ concluido: true, sobraId: null })
    expect(estado(id!)).toMatchObject({ status: 'concluido', parcial: 0, feito: minutos })
    expect(card(id!)).toMatchObject({ tipo: 'revisao', topico: null }) // o registro não muda o que a revisão é
    expect(sessoes().map((s) => s.min)).toEqual([minutos])
  })

  it('concluir sem tempo dá a mesma baixa, e reabrir devolve', async () => {
    const [atrasada, hoje] = await marcar(['2026-12-24', '2026-12-26'])
    await concluirItem(b, hoje!, em('2026-12-26'))
    expect(estado(atrasada!)).toMatchObject({ status: 'concluido', baixa: hoje })
    await concluirItem(b, hoje!, em('2026-12-26'), false)
    expect(estado(atrasada!)).toMatchObject({ status: 'pendente', baixa: null })
  })

  it('o registro de uma revisão marca a seguinte, e o detalhe conta de onde veio', async () => {
    const { id: origem } = await estudar(HOJE)
    const [id] = await marcar(['2026-12-24'], { sessaoId: origem })
    expect(await detalheDoBloco(b, id!, em(HOJE))).toMatchObject({ marcadaEm: HOJE, revisoesPendentes: 0, item: { revisaoMarcada: true } })
    await registrarBloco(b, { itemId: id!, minutos: 20, terminou: true, revisoes: { datas: ['2026-12-31'], minutos: 10 } }, em('2026-12-24'))
    expect(await detalheDoBloco(b, id!, em('2026-12-24'))).toMatchObject({ revisoesPendentes: 1 })
  })
})

describe('marcar junto do registro', () => {
  it('os três registros marcam, ligadas à sessão e ao assunto estudado', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const t = await registrarTempo(b, { disciplinaId: 'portugues', topicoId: 'port-1', duracaoMin: 30, iniciadaEm: em(HOJE, 10), revisoes: { datas: ['2026-12-24'], minutos: 5 } }, em(HOJE, 11))
    const q = await registrarBateria(b, { ...bateria, topicoId: 'port-2', revisoes: { datas: ['2026-12-24'], minutos: 10 } }, em(HOJE, 12))
    const item = (b.raw.prepare("select id from meta_items where meta_id is not null and kind = 'activity' and discipline_id is not null and status = 'pendente' limit 1").get() as { id: string }).id
    const bloco = await registrarBloco(b, { itemId: item, minutos: 20, terminou: true, revisoes: { datas: ['2026-12-31'], minutos: 15 } }, em(HOJE, 14))
    expect([t.id, q.id, bloco.sessaoId].map((s) => revisoesDaSessao(b, s).length)).toEqual([1, 1, 1])
    expect(revisoesDoAssunto(b, { disciplinaId: 'portugues', topicoId: 'port-1' })).toEqual(['2026-12-24'])
    expect(revisoesDoAssunto(b, { disciplinaId: 'portugues', topicoId: 'port-2' })).toEqual(['2026-12-24'])
  })

  it('estudo e revisões juntos ou nada', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const item = (b.raw.prepare("select id from meta_items where meta_id is not null and kind = 'activity' and discipline_id is not null and status = 'pendente' limit 1").get() as { id: string }).id
    const passado = { datas: ['2026-12-22'], minutos: 20 }
    await expect(registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: em(HOJE, 10), revisoes: passado }, em(HOJE))).rejects.toThrow('Este dia já passou.')
    await expect(registrarBateria(b, { ...bateria, revisoes: passado }, em(HOJE))).rejects.toThrow('Este dia já passou.')
    await expect(registrarBloco(b, { itemId: item, minutos: 20, terminou: true, revisoes: passado }, em(HOJE))).rejects.toThrow('Este dia já passou.')
    expect([sessoes().length, total(), estado(item).status]).toEqual([0, 0, 'pendente'])
  })

  it('o dia é o de São Paulo: depois da meia-noite UTC ainda vale o dia anterior', async () => {
    await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: em(HOJE, 10), revisoes: { datas: [HOJE], minutos: 20 } }, '2026-12-24T02:30:00.000Z')
    expect(revisoesDoAssunto(b, { disciplinaId: 'portugues', topicoId: null })).toEqual([HOJE])
  })

  it('cronômetro: marca depois de gravar e o tópico escolhido vai para a sessão sem tópico', async () => {
    const semTopico = (await estudar(HOJE)).id
    expect(await marcarRevisoes(b, { sessaoId: semTopico, topicoId: 'port-1', pedido: { datas: ['2026-12-24', '2026-12-30'], minutos: 20 } }, em(HOJE))).toEqual({ marcadas: 2 })
    expect(sessoes()[0]!.topico).toBe('port-1')
    await marcarRevisoes(b, { sessaoId: semTopico, topicoId: 'port-2', pedido: { datas: ['2026-12-31'], minutos: 20 } }, em(HOJE))
    expect(sessoes()[0]!.topico).toBe('port-1')
    expect(revisoesDoAssunto(b, { disciplinaId: 'portugues', topicoId: 'port-1' })).toHaveLength(3)
    await b.orm.insert(schema.topics).values({ id: 'cont-1', disciplineId: 'contabilidade', ordem: 1, titulo: 'Escrituração' })
    const outra = (await estudar(HOJE)).id
    await expect(marcarRevisoes(b, { sessaoId: outra, topicoId: 'cont-1', pedido: { datas: ['2026-12-24'], minutos: 20 } }, em(HOJE))).rejects.toThrow('O tópico precisa ser da mesma disciplina.')
  })
})

describe('mover, excluir e desfazer', () => {
  it('EX-116 excluir o registro tira as revisões ainda não feitas, e a feita fica', async () => {
    const { id: origem } = await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: em(HOJE, 10), revisoes: PEDIDO }, em(HOJE))
    const feita = (b.raw.prepare("select id from meta_items where revisao_marcada = 1 and scheduled_date = '2026-12-24'").get() as { id: string }).id
    await registrarBloco(b, { itemId: feita, minutos: 20, terminou: true }, em('2026-12-24'))
    expect(await preverEstorno(b, origem, 10, em('2026-12-24'))).toMatchObject({ revisoes: 0 })
    expect(await preverEstorno(b, origem, null, em('2026-12-24'))).toMatchObject({ revisoes: 3 })
    await excluirSessao(b, origem, em('2026-12-24'))
    expect(total()).toBe(1)
    expect(estado(feita).status).toBe('concluido')
  })

  it('excluir ou editar o registro de uma revisão: excluir reabre, editar não', async () => {
    const [atrasada, id] = await marcar(['2026-12-24', '2026-12-26'])
    const { sessaoId } = await registrarBloco(b, { itemId: id!, minutos: 25, terminou: true }, em('2026-12-26'))
    expect(estado(atrasada!).status).toBe('concluido')
    await editarSessao(b, sessaoId, { duracaoMin: 5 }, em('2026-12-26'))
    expect(estado(id!)).toMatchObject({ status: 'concluido', feito: 5 })
    await excluirSessao(b, sessaoId, em('2026-12-26'))
    expect([estado(id!).status, estado(atrasada!).status]).toEqual(['pendente', 'pendente'])
  })

  it('editar a bateria não apaga as revisões, mesmo quando ela desfaz uma mudança de nível', async () => {
    const { id } = await registrarBateria(b, { ...bateria, revisoes: PEDIDO }, em(HOJE))
    b.raw.prepare("insert into level_changes (id, discipline_id, de, para, motivo, sessions_json, created_at) values ('l', 'portugues', 3, 2, 'x', ?, ?)").run(JSON.stringify([id]), em(HOJE))
    await editarSessao(b, id, { duracaoMin: 25 }, em(HOJE))
    expect(total()).toBe(4)
  })

  it('desfazer o registro de um bloco tira as revisões que ele marcou', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const item = (b.raw.prepare("select id from meta_items where meta_id is not null and kind = 'activity' and discipline_id is not null and status = 'pendente' limit 1").get() as { id: string }).id
    await registrarBloco(b, { itemId: item, minutos: 20, terminou: true, revisoes: PEDIDO }, em(HOJE))
    await desfazerRegistroBloco(b, item, em(HOJE))
    expect(total()).toBe(0)
  })

  it('mover aceita depois do fim do cronograma e recusa ontem, além de um ano e dia já marcado', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const [id] = await marcar(['2026-12-24', '2026-12-30'])
    await moverRevisao(b, id!, '2027-03-15', em(HOJE))
    expect(card(id!)).toMatchObject({ data: '2027-03-15', meta: null })
    expect(await moverItem(b, id!, HOJE, 0, em(HOJE))).toEqual({ ok: true })
    expect(card(id!).data).toBe(HOJE)
    await moverRevisao(b, id!, HOJE, em(HOJE))
    await expect(moverRevisao(b, id!, '2026-12-22', em(HOJE))).rejects.toThrow('Este dia já passou.')
    await expect(moverRevisao(b, id!, '2027-12-24', em(HOJE))).rejects.toThrow('Escolha até um ano à frente.')
    await expect(moverRevisao(b, id!, '2026-12-30', em(HOJE))).rejects.toThrow('Este assunto já tem revisão neste dia.')
    await expect(moverItem(b, id!, null, 0, em(HOJE))).rejects.toThrow('Revisão marcada não vai para a bandeja.')
    await concluirItem(b, id!, em(HOJE))
    await expect(moverRevisao(b, id!, '2026-12-27', em(HOJE))).rejects.toThrow('Só uma revisão pendente pode ser movida.')
  })

  it('a revisão marcada não se adia nem se edita, mas se exclui', async () => {
    const [id] = await marcar(['2026-12-24'])
    await expect(adiarItem(b, id!, em(HOJE))).rejects.toThrow('Revisão marcada não se edita: mova ou exclua.')
    await expect(editarItem(b, id!, { duracaoMin: 10 }, em(HOJE))).rejects.toThrow('Revisão marcada não se edita: mova ou exclua.')
    await excluirItem(b, id!, em(HOJE))
    expect(total()).toBe(0)
  })
})

const entradas = async (de: string, ate: string, agora: string) => (await lerCalendario(b, de, ate, agora)).dias.flatMap((d) => d.entradas.map((e) => ({ dia: d.data, ...e })))

describe('leituras com revisões marcadas', () => {
  it('o calendário traz para hoje a atrasada de semanas antes, só na semana que tem hoje', async () => {
    const [velha] = await marcar(['2026-12-09'], { agora: em('2026-12-08') })
    const dele = async (de: string, ate: string) => (await entradas(de, ate, em(HOJE))).filter((e) => e.itemId === velha).map((e) => [e.dia, e.eraDe, e.marcada])
    expect(await dele(DOM, '2026-12-26')).toEqual([[HOJE, '2026-12-09', true]])
    expect(await dele('2026-12-27', '2027-01-02')).toEqual([])
    expect(await dele('2026-12-06', '2026-12-12')).toEqual([])
  })

  it('a que teve baixa não aparece em nenhum dia', async () => {
    const [velha] = await marcar(['2026-12-09'], { agora: em('2026-12-08') })
    const [hoje] = await marcar([HOJE])
    await registrarBloco(b, { itemId: hoje!, minutos: 10, terminou: true }, em(HOJE))
    const todos = await entradas('2026-12-06', '2026-12-26', em(HOJE))
    expect(todos.filter((e) => e.itemId === velha)).toEqual([])
    expect(todos.filter((e) => e.itemId === hoje).map((e) => [e.dia, e.situacao, e.feitoMin])).toEqual([[HOJE, 'feito', 10]])
  })

  it('Hoje: a atrasada, depois a de hoje, depois a feita; os blocos ficam como estavam', async () => {
    await gerarMetaSemanal(b, em(HOJE))
    const antes = await briefingDoMotor(b, em(HOJE))
    const [atrasada] = await marcar(['2026-12-22'], { agora: em('2026-12-21'), topicoId: 'port-1' })
    const [deHoje] = await marcar([HOJE], { topicoId: 'port-2' })
    const [feita] = await marcar([HOJE], { topicoId: 'port-3' })
    await registrarBloco(b, { itemId: feita!, minutos: 10, terminou: true }, em(HOJE))
    await marcar(['2026-12-24'])
    const d = await briefingDoMotor(b, em(HOJE))
    expect(d.revisoesHoje.map((r) => [r.id, r.eraDe, r.status])).toEqual([[atrasada, '2026-12-22', 'pendente'], [deHoje, null, 'pendente'], [feita, null, 'concluido']])
    expect([d.totalHoje, d.blocosHoje.map((x) => x.id), d.feitosHoje.map((x) => x.id)]).toEqual([antes.totalHoje, antes.blocosHoje.map((x) => x.id), antes.feitosHoje.map((x) => x.id)])
    // o total do subtítulo de Hoje é o dos blocos, mesmo os que a lista não mostra
    const dosBlocos = (b.raw.prepare("select sum(duration_min) as t from meta_items where scheduled_date = ? and kind <> 'deepening' and revisao_marcada = 0").get(HOJE) as { t: number }).t
    expect(dosBlocos).toBeGreaterThan(0)
    expect([antes.minutosDosBlocos, d.minutosDosBlocos]).toEqual([dosBlocos, dosBlocos])
  })

  it('no Ciclo, a revisão tem data e o tempo dela não encurta as sessões do dia', async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['contabilidade', 'portugues', 'informatica'] }, em(HOJE))
    const [id] = await marcar([HOJE])
    const antes = (await lerCiclo(b, em(HOJE)))!.hoje
    await registrarBloco(b, { itemId: id!, minutos: 90, terminou: true }, em(HOJE))
    expect((await lerCiclo(b, em(HOJE)))!.hoje).toEqual(antes)
    expect((await entradas(HOJE, HOJE, em(HOJE))).map((e) => e.itemId)).toContain(id)
    // Hoje não lista as sessões da volta: o subtítulo não pode dizer um total de blocos que não é o do dia
    await registrarTempo(b, { disciplinaId: 'portugues', tipo: 'teoria', duracaoMin: 60, iniciadaEm: em(HOJE, 10) }, em(HOJE))
    expect((await briefingDoMotor(b, em(HOJE))).minutosDosBlocos).toBe(0)
  })
})

describe('o calendário diz até onde há revisão marcada', () => {
  it('a última pendente, ou nada', async () => {
    const ler = async () => (await lerCalendario(b, '2026-12-20', '2026-12-26', em(HOJE))).ultimaRevisao
    expect(await ler()).toBeNull()
    await marcar(['2026-12-24', '2027-02-21'])
    expect(await ler()).toBe('2027-02-21')
  })
})

describe('corrigir o assunto do estudo leva as revisões dele', () => {
  const doCard = (id: string) => b.raw.prepare('select discipline_id as d, topic_id as t, status from meta_items where id = ?').get(id) as { d: string; t: string | null; status: string } | undefined

  it('as pendentes vão para o assunto novo, a feita fica, e a data que ele já tem sai', async () => {
    const { id: sessao } = await estudar(HOJE)
    const [feita, repetida, segue] = await marcar([HOJE, '2026-12-24', '2026-12-30'], { sessaoId: sessao, topicoId: 'port-1' })
    const [jaTinha] = await marcar(['2026-12-24'], { disciplinaId: 'informatica' })
    await concluirItem(b, feita!, em(HOJE))
    await editarSessao(b, sessao, { disciplinaId: 'informatica', topicoId: null }, em(HOJE))
    expect(doCard(segue!)).toEqual({ d: 'informatica', t: null, status: 'pendente' })
    expect(doCard(feita!)).toMatchObject({ d: 'portugues', t: 'port-1' })
    expect(doCard(repetida!)).toBeUndefined()
    expect(doCard(jaTinha!)).toMatchObject({ d: 'informatica' })
  })

  it('mudar só a duração não mexe nelas', async () => {
    const { id: sessao } = await estudar(HOJE)
    const [r] = await marcar(['2026-12-24'], { sessaoId: sessao, topicoId: 'port-1' })
    await editarSessao(b, sessao, { duracaoMin: 45 }, em(HOJE))
    expect(doCard(r!)).toEqual({ d: 'portugues', t: 'port-1', status: 'pendente' })
  })
})
