import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  editarSessao,
  excluirSessao,
  excluirSimulado,
  lancarSimulado,
  reforcoDaBateria,
  reforcosDoSimuladoGravado,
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
    expect(await preverEstorno(b, s, null, AGORA)).toEqual({ efeito: 'reabre', revisoes: 0 })
    expect(await preverEstorno(b, s, null, mais(49))).toEqual({ efeito: 'expira', revisoes: 0 })
    expect(await preverEstorno(b, s, 30, AGORA)).toEqual({ efeito: null, revisoes: 0 })
    expect(await preverEstorno(b, s, 10, mais(49))).toEqual({ efeito: 'expira', revisoes: 0 })
    expect(ler(id)).toMatchObject({ status: 'concluido', feito: 30 })
    expect(infracoes()).toBe(0)
  })
})

// 6.2 e 6.15: excluir ou editar a bateria desfaz só o que ela pediu ao reforço
describe('reforço fundido sobrevive à bateria excluída', () => {
  // 50%: reforço brando, prazo longo; 0%: intenso, prazo curto
  const fraca = { certas: 13, erradas: 3, brancos: 4 }
  const pessima = { certas: 5, erradas: 5, brancos: 10 }
  const placar = (p: { certas: number; erradas: number; brancos: number }) => ({ disciplinaId: 'portugues', topicoId: 't1', ...p, revisouAntes: false, gabarito: 'ao_final' as const, causas: p.erradas ? { desconhecimento: p.erradas } : {}, duracaoMin: 20 })
  const bateria = async (p: { certas: number; erradas: number; brancos: number }, quando: string, duracaoMin = 20) => {
    const s = await registrarBateria(b, { ...placar(p), duracaoMin, iniciadaEm: quando }, quando)
    await reforcoDaBateria(b, s.id, quando)
    return s.id
  }
  const reforcos = () =>
    b.raw.prepare("select id, reinforcement_level as nivel, duration_min as previsto, expires_at as expira, concluido_min as feito, status, origem_session_id as origem from meta_items where kind = 'reinforcement'").all() as {
      id: string
      nivel: string
      previsto: number
      expira: string
      feito: number | null
      status: string
      origem: string | null
    }[]
  const unico = () => {
    const r = reforcos()
    expect(r).toHaveLength(1)
    return { ...r[0]! }
  }

  it('EX-72: excluir a bateria nova devolve o reforço antigo como era, com o tempo registrado', async () => {
    const a = await bateria(fraca, AGORA)
    await registrar(unico().id, 5)
    const antes = unico()
    const nova = await bateria(pessima, mais(1))
    expect(unico().nivel).not.toBe(antes.nivel)
    await excluirSessao(b, nova, mais(1))
    expect(unico()).toEqual(antes)
    expect(antes.origem).toBe(a)
  })

  it('excluir a bateria antiga deixa o reforço só com o que a nova pediu', async () => {
    const antiga = await bateria(pessima, AGORA)
    const nova = await bateria(fraca, mais(1))
    const intenso = unico()
    await excluirSessao(b, antiga, mais(1))
    const r = unico()
    expect(r).toMatchObject({ id: intenso.id, origem: nova, status: 'pendente' })
    expect(r.nivel).not.toBe(intenso.nivel)
    expect(r.expira > intenso.expira).toBe(true)
  })

  it('a única bateria leva o reforço junto, mesmo com tempo registrado', async () => {
    const a = await bateria(fraca, AGORA)
    await registrar(unico().id, 5)
    await excluirSessao(b, a, AGORA)
    expect(reforcos()).toHaveLength(0)
  })

  it('bateria feita no próprio reforço, que o agrava, também volta atrás', async () => {
    await bateria(fraca, AGORA)
    const antes = unico()
    const nova = await bateria(pessima, mais(1))
    await ligarBateria(b, { itemId: antes.id, minutos: 20, sessaoId: nova }, mais(1))
    await excluirSessao(b, nova, mais(1))
    expect(unico()).toEqual(antes)
  })

  it('se o tempo já cobre o reforço que voltou ao normal, ele é concluído', async () => {
    await bateria(fraca, AGORA)
    const antes = unico()
    const nova = await bateria(pessima, mais(1))
    await registrar(antes.id, antes.previsto)
    expect(unico().status).toBe('pendente')
    await excluirSessao(b, nova, mais(1))
    expect(unico()).toMatchObject({ status: 'concluido', feito: antes.previsto, previsto: antes.previsto })
  })

  it('reforço fundido antes desta versão não some', async () => {
    await bateria(fraca, AGORA)
    const nova = await bateria(pessima, mais(1))
    b.raw.prepare('update meta_items set gatilhos_json = null').run()
    await excluirSessao(b, nova, mais(1))
    expect(unico()).toMatchObject({ status: 'pendente', origem: null })
  })

  it('editar a bateria nova para um bom placar devolve o reforço como era', async () => {
    await bateria(fraca, AGORA)
    await registrar(unico().id, 5)
    const antes = unico()
    const nova = await bateria(pessima, mais(1))
    await editarSessao(b, nova, { certas: 20, erradas: 0, brancos: 0, causas: {} }, mais(1))
    expect(unico()).toEqual(antes)
  })

  it('editar a única bateria mantém o tempo já registrado no reforço refeito', async () => {
    const a = await bateria(fraca, AGORA)
    await registrar(unico().id, 5)
    await editarSessao(b, a, pessima.erradas ? { certas: 5, erradas: 5, brancos: 10, causas: { desconhecimento: 5 } } : {}, mais(1))
    expect(unico()).toMatchObject({ status: 'pendente', feito: 5, origem: a })
  })

  it('editar a única bateria para um bom placar tira o reforço', async () => {
    const a = await bateria(fraca, AGORA)
    await editarSessao(b, a, { certas: 20, erradas: 0, brancos: 0, causas: {} }, mais(1))
    expect(reforcos()).toHaveLength(0)
  })

  it('o aviso olha o prazo que sobra sem a bateria excluída', async () => {
    await bateria(fraca, AGORA)
    const antes = unico()
    const nova = await bateria(pessima, mais(1), 30)
    await ligarBateria(b, { itemId: antes.id, minutos: 30, sessaoId: nova }, mais(1))
    // venceu o prazo curto da bateria nova, mas não o do reforço que já existia
    const depoisDoCurto = new Date(Date.parse(unico().expira) + H).toISOString()
    expect(await preverEstorno(b, nova, null, depoisDoCurto)).toEqual({ efeito: 'reabre', revisoes: 0 })
    await excluirSessao(b, nova, depoisDoCurto)
    expect(unico()).toEqual(antes)
    expect(infracoes()).toBe(0)
  })

  it('aumentar a duração da bateria feita no reforço não cria um segundo', async () => {
    await bateria(fraca, AGORA)
    const nova = await bateria(pessima, mais(1), 10)
    const { id, previsto } = unico()
    await ligarBateria(b, { itemId: id, minutos: 10, sessaoId: nova }, mais(1))
    await editarSessao(b, nova, { duracaoMin: previsto }, mais(1))
    expect(unico()).toMatchObject({ id, status: 'concluido', feito: previsto })
  })

  it('excluir um simulado não leva o reforço que já existia', async () => {
    const s = await registrarBateria(b, { ...placar(fraca), topicoId: null }, AGORA)
    await reforcoDaBateria(b, s.id, AGORA)
    const antes = unico()
    const sim = await lancarSimulado(b, { titulo: 'S1', data: '2026-12-14', linhas: [{ disciplinaId: 'portugues', certas: 2, erradas: 8, brancos: 0 }] }, mais(1))
    await reforcosDoSimuladoGravado(b, sim.id, mais(1))
    await excluirSimulado(b, sim.id, mais(1))
    expect(unico()).toEqual(antes)
  })
})
