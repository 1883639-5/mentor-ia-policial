import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  editarSessao,
  excluirSessao,
  ligarBateria,
  migrar,
  preverEstorno,
  registrarBateria,
  registrarBloco,
  type Banco,
  type Edital
} from '../src/index'

// SPEC 6.15: excluir ou editar uma sessão no Histórico estorna o tempo do card
let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const H = 3_600_000
const mais = (h: number) => new Date(Date.parse(AGORA) + h * H).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  b.raw.prepare("insert into topics (id, discipline_id, ordem, titulo) values ('t1', 'portugues', 1, 't1')").run()
})
afterEach(() => b.fechar())

let n = 0
function card(o: { kind?: 'activity' | 'reinforcement'; tipo?: string; min?: number; grupo?: number; volta?: number; ordem?: number } = {}): string {
  const id = `card-${++n}`
  const kind = o.kind ?? 'activity'
  b.raw
    .prepare(
      'insert into meta_items (id, kind, activity_type, reinforcement_level, discipline_id, topic_id, duration_min, status, created_at, expires_at, grupo, volta, day_order) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      id,
      kind,
      kind === 'activity' ? (o.tipo ?? 'teoria') : null,
      kind === 'reinforcement' ? 'intenso' : null,
      'portugues',
      't1',
      o.min ?? 30,
      'pendente',
      AGORA,
      kind === 'reinforcement' ? mais(48) : null,
      o.grupo ?? null,
      o.volta ?? null,
      o.ordem ?? 0
    )
  return id
}
const reforco = () => card({ kind: 'reinforcement' })

const ler = (id: string) =>
  b.raw.prepare('select status, concluido_min as feito, completed_at as concluidoEm, duration_min as previsto, expires_at as expira, infracao, parcial from meta_items where id = ?').get(id) as {
    status: string
    feito: number | null
    concluidoEm: string | null
    previsto: number
    expira: string | null
    infracao: number
    parcial: number
  }
const infracoes = () => (b.raw.prepare("select count(*) as n from alerts where tipo = 'infracao'").get() as { n: number }).n
const registrar = async (itemId: string, minutos: number, terminou = false) => (await registrarBloco(b, { itemId, minutos, terminou }, AGORA)).sessaoId

describe('excluir sessão estorna o card', () => {
  it('EX-69: reforço concluído só por ela volta a pendente, com o mesmo prazo', async () => {
    const id = reforco()
    const s = await registrar(id, 30)
    expect(ler(id).status).toBe('concluido')
    await excluirSessao(b, s, AGORA)
    expect(ler(id)).toMatchObject({ status: 'pendente', feito: null, concluidoEm: null, previsto: 30, expira: mais(48), infracao: 0 })
  })

  it('EX-70: com o prazo vencido, vira expirado com infração', async () => {
    const id = reforco()
    const s = await registrar(id, 30)
    await excluirSessao(b, s, mais(49))
    expect(ler(id)).toMatchObject({ status: 'expirado', feito: null, infracao: 1 })
    expect(infracoes()).toBe(1)
  })

  it('não reabre quando já há outro reforço aberto do mesmo tópico', async () => {
    const antigo = reforco()
    const s = await registrar(antigo, 30)
    const novo = reforco()
    await excluirSessao(b, s, AGORA)
    expect(ler(antigo)).toMatchObject({ status: 'concluido', feito: 0 })
    expect(ler(novo).status).toBe('pendente')
  })

  it('reforço concluído por uma bateria reabre quando ela é excluída', async () => {
    const id = reforco()
    const s = await registrarBateria(b, { disciplinaId: 'portugues', topicoId: 't1', certas: 20, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 30 }, AGORA)
    await ligarBateria(b, { itemId: id, minutos: 30, sessaoId: s.id }, AGORA)
    expect(ler(id).status).toBe('concluido')
    await excluirSessao(b, s.id, AGORA)
    expect(ler(id)).toMatchObject({ status: 'pendente', feito: null })
  })

  it('reforço parcial só perde os minutos', async () => {
    const id = reforco()
    await registrar(id, 10)
    const s = await registrar(id, 5)
    await excluirSessao(b, s, AGORA)
    expect(ler(id)).toMatchObject({ status: 'pendente', feito: 10 })
  })

  it('card de atividade reabre sem a continuação intacta', async () => {
    const id = card({ min: 60 })
    const s = await registrar(id, 40)
    await excluirSessao(b, s, AGORA)
    expect(ler(id)).toMatchObject({ status: 'pendente', feito: null, parcial: 0 })
    expect(b.raw.prepare('select 1 from meta_items where origem_item_id = ?').get(id)).toBeUndefined()
  })

  it('com a continuação já agendada, o card continua concluído e perde os minutos', async () => {
    const id = card({ min: 60 })
    const s = await registrar(id, 40)
    b.raw.prepare("update meta_items set scheduled_date = '2026-12-15' where origem_item_id = ?").run(id)
    await excluirSessao(b, s, AGORA)
    expect(ler(id)).toMatchObject({ status: 'concluido', feito: 0 })
    expect(b.raw.prepare('select 1 from meta_items where origem_item_id = ?').get(id)).toBeDefined()
  })

  it('devolve às questões do bloco o tempo que a teoria tinha passado', async () => {
    const teoria = card({ min: 60, grupo: 1 })
    const questoes = card({ tipo: 'questoes', min: 30, grupo: 1, ordem: 1 })
    const s = await registrar(teoria, 40, true)
    expect(ler(questoes).previsto).toBe(50)
    await excluirSessao(b, s, AGORA)
    expect(ler(questoes).previsto).toBe(30)
  })

  it('no Ciclo, o que transbordou para a sessão seguinte fica', async () => {
    const um = card({ volta: 1, ordem: 1 })
    const dois = card({ volta: 1, ordem: 2 })
    const s = await registrar(um, 50)
    expect(ler(dois).feito).toBe(20)
    await excluirSessao(b, s, AGORA)
    expect(ler(um)).toMatchObject({ status: 'pendente', feito: null })
    expect(ler(dois).feito).toBe(20)
  })
})

describe('editar a duração estorna o card', () => {
  it('EX-71: editar de 20 para 5 reabre o reforço, faltando 15', async () => {
    const id = reforco()
    const s = await registrar(id, 20)
    await registrar(id, 10)
    await editarSessao(b, s, { duracaoMin: 5 }, AGORA)
    expect(ler(id)).toMatchObject({ status: 'pendente', feito: 15, concluidoEm: null })
  })

  it('card de atividade continua concluído com o tempo novo', async () => {
    const id = card({ min: 60 })
    const s = await registrar(id, 60)
    await editarSessao(b, s, { duracaoMin: 45 }, AGORA)
    expect(ler(id)).toMatchObject({ status: 'concluido', feito: 45 })
  })

  it('reforço pendente que passa a cobrir a duração é concluído', async () => {
    const id = reforco()
    const s = await registrar(id, 10)
    await editarSessao(b, s, { duracaoMin: 30 }, AGORA)
    expect(ler(id)).toMatchObject({ status: 'concluido', feito: 30 })
    expect(ler(id).concluidoEm).not.toBeNull()
  })

  it('mudar outra coisa não mexe no card', async () => {
    const id = reforco()
    const s = await registrar(id, 30)
    await editarSessao(b, s, { iniciadaEm: mais(-3) }, AGORA)
    expect(ler(id)).toMatchObject({ status: 'concluido', feito: 30 })
  })
})

describe('preverEstorno avisa antes, sem gravar', () => {
  it('diz se o card reabre ou expira', async () => {
    const id = reforco()
    const s = await registrar(id, 30)
    expect(await preverEstorno(b, s, null, AGORA)).toEqual({ efeito: 'reabre' })
    expect(await preverEstorno(b, s, null, mais(49))).toEqual({ efeito: 'expira' })
    expect(await preverEstorno(b, s, 30, AGORA)).toEqual({ efeito: null })
    expect(await preverEstorno(b, s, 10, mais(49))).toEqual({ efeito: 'expira' })
    expect(ler(id)).toMatchObject({ status: 'concluido', feito: 30 })
    expect(infracoes()).toBe(0)
  })
})
