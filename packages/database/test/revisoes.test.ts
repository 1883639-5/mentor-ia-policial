// SPEC 6.4 — revisões marcadas no banco.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco, aplicarSeed, avaliarModoAtraso, encaixarNoDia, encerrarCronograma, gerarAvaliacao, gerarMetaSemanal, inserirRevisoes, lerAvaliacao, lerItemSemana, lerSemana, migrar, registrarTempo,
  revisoesDoAssunto, salvarConfig, salvarDisponibilidade, salvarNiveis, schema, type Banco, type Edital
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
    await encaixarNoDia(b, outro, HOJE)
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
