import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { MIGRACOES } from '../src/migrador'
import {
  abrirBanco,
  aplicarSeed,
  ligarBateria,
  listarReforcosAbertos,
  listarSessoesDoDia,
  migrar,
  painelTipos,
  registrarBateria,
  registrarBloco,
  registrarTempo,
  type Banco,
  type Edital,
  type EntradaBateria,
  type PeriodoTipos
} from '../src/index'

// Desenho 2026-12-19, seção 6: o tipo de estudo é gravado em toda sessão
let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const H = 3_600_000
const mais = (h: number) => new Date(Date.parse(AGORA) + h * H).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  // o edital de teste não traz assuntos
  for (const [id, ordem] of [['t1', 1], ['t2', 2]] as const) b.raw.prepare("insert into topics (id, discipline_id, ordem, titulo) values (?, 'portugues', ?, ?)").run(id, ordem, id)
})
afterEach(() => b.fechar())

let n = 0
function card(o: { kind?: 'activity' | 'reinforcement' | 'deepening'; tipo?: string | null; topicoId?: string | null; min?: number; status?: string; expira?: string | null } = {}): string {
  const id = `card-${++n}`
  const kind = o.kind ?? 'activity'
  b.raw
    .prepare(
      'insert into meta_items (id, kind, activity_type, reinforcement_level, discipline_id, topic_id, duration_min, status, created_at, expires_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      id,
      kind,
      kind === 'activity' ? (o.tipo ?? 'teoria') : null,
      kind === 'reinforcement' ? 'intenso' : null,
      'portugues',
      o.topicoId ?? null,
      o.min ?? 30,
      o.status ?? 'pendente',
      AGORA,
      o.expira === undefined ? (kind === 'reinforcement' ? mais(48) : null) : o.expira
    )
  return id
}

const sessoes = () => b.raw.prepare('select tipo, meta_item_id as item, topic_id as topico from study_sessions order by created_at, id').all() as { tipo: string | null; item: string | null; topico: string | null }[]
const bateria = (extra: Partial<EntradaBateria> = {}): EntradaBateria => ({
  disciplinaId: 'portugues',
  certas: 10,
  erradas: 0,
  brancos: 0,
  revisouAntes: false,
  gabarito: 'ao_final',
  causas: {},
  duracaoMin: 20,
  ...extra
})

describe('tipo gravado por quem cria a sessão', () => {
  it('registrarTempo grava o tipo escolhido', async () => {
    await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: mais(-1), tipo: 'lei_seca' }, AGORA)
    expect(sessoes()[0]!.tipo).toBe('lei_seca')
  })
  it('registrarTempo sem tipo fica sem tipo', async () => {
    await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: mais(-1) }, AGORA)
    expect(sessoes()[0]!.tipo).toBeNull()
  })
  it('bateria sem tipo é Questões', async () => {
    await registrarBateria(b, bateria(), AGORA)
    expect(sessoes()[0]!.tipo).toBe('questoes')
  })
  it('bateria com tipo teste grava teste', async () => {
    await registrarBateria(b, bateria({ tipo: 'teste' }), AGORA)
    expect(sessoes()[0]!.tipo).toBe('teste')
  })
  it('card de Teoria grava teoria', async () => {
    await registrarBloco(b, { itemId: card(), minutos: 30, terminou: true }, AGORA)
    expect(sessoes()[0]!.tipo).toBe('teoria')
  })
  it('card de reforço grava reforco', async () => {
    await registrarBloco(b, { itemId: card({ kind: 'reinforcement' }), minutos: 30, terminou: true }, AGORA)
    expect(sessoes()[0]!.tipo).toBe('reforco')
  })
  it('aprofundamento registrado com revisão grava revisao', async () => {
    await registrarBloco(b, { itemId: card({ kind: 'deepening' }), minutos: 30, terminou: true, tipo: 'revisao' }, AGORA)
    expect(sessoes()[0]!.tipo).toBe('revisao')
  })
  it('bateria ligada a card de Teste vira teste', async () => {
    const s = await registrarBateria(b, bateria(), AGORA)
    await registrarBloco(b, { itemId: card({ tipo: 'teste' }), minutos: 20, terminou: true, sessaoId: s.id }, AGORA)
    expect(sessoes()[0]!.tipo).toBe('teste')
  })
  it('ligar a sessão a um card sem tipo não apaga o tipo que ela já tem', async () => {
    const s = await registrarBateria(b, bateria(), AGORA)
    await registrarBloco(b, { itemId: card({ kind: 'deepening' }), minutos: 20, terminou: true, sessaoId: s.id }, AGORA)
    expect(sessoes()[0]!.tipo).toBe('questoes')
  })
  it('no ciclo, o tipo vale para a sessão do card e para a que recebe o excedente', async () => {
    const a = card({ min: 30 })
    const c = card({ min: 30, tipo: 'mapeamento' })
    b.raw.prepare('update meta_items set volta = 1, day_order = ? where id = ?').run(1, a)
    b.raw.prepare('update meta_items set volta = 1, day_order = ? where id = ?').run(2, c)
    await registrarBloco(b, { itemId: a, minutos: 40, terminou: false }, AGORA)
    expect(sessoes().map((s) => [s.item, s.tipo])).toEqual([
      [a, 'teoria'],
      [c, 'mapeamento']
    ])
  })
  it('reforço de 30 com 20 registrados fica pendente e ignora o assunto informado', async () => {
    const id = card({ kind: 'reinforcement', topicoId: 't1' })
    await registrarBloco(b, { itemId: id, minutos: 20, terminou: false, topicoId: 't2', disciplinaId: 'informatica' }, AGORA)
    const c = b.raw.prepare('select status, concluido_min as feito, topic_id as topico, discipline_id as d from meta_items where id = ?').get(id)
    expect(c).toEqual({ status: 'pendente', feito: 20, topico: 't1', d: 'portugues' })
    expect(sessoes()[0]).toMatchObject({ tipo: 'reforco', topico: 't1' })
  })
  it('bateria de um reforço vencido fica, com aviso, e sem o rótulo Reforço', async () => {
    const id = card({ kind: 'reinforcement', min: 30, expira: mais(-1) })
    const s = await registrarBateria(b, bateria({ duracaoMin: 10, tipo: 'reforco' }), AGORA)
    expect(await ligarBateria(b, { itemId: id, minutos: 10, sessaoId: s.id }, AGORA)).toBe('Este reforço já expirou.')
    expect(sessoes()).toHaveLength(1)
    expect(sessoes()[0]!.tipo).toBe('questoes')
  })
  it('bateria ligada a um reforço aberto mantém o rótulo e não devolve aviso', async () => {
    const id = card({ kind: 'reinforcement', min: 30, expira: mais(24) })
    const s = await registrarBateria(b, bateria({ duracaoMin: 10, tipo: 'reforco' }), AGORA)
    expect(await ligarBateria(b, { itemId: id, minutos: 10, sessaoId: s.id }, AGORA)).toBeUndefined()
    expect(sessoes()[0]!.tipo).toBe('reforco')
  })
  it('bateria num reforço abate o tempo, sem concluir antes da hora (registro parcial)', async () => {
    const id = card({ kind: 'reinforcement' })
    const s = await registrarBateria(b, bateria({ duracaoMin: 10, tipo: 'reforco' }), AGORA)
    await registrarBloco(b, { itemId: id, minutos: 10, terminou: true, sessaoId: s.id }, AGORA)
    expect(b.raw.prepare('select status, concluido_min as feito from meta_items where id = ?').get(id)).toEqual({ status: 'pendente', feito: 10 })
  })
  it.each([
    ['marcado como expirado', { status: 'expirado' }],
    ['com o prazo já vencido', { expira: mais(-1) }]
  ])('reforço %s é recusado sem criar sessão', async (_, o) => {
    const id = card({ kind: 'reinforcement', ...o })
    await expect(registrarBloco(b, { itemId: id, minutos: 20, terminou: false }, AGORA)).rejects.toThrow(/já expirou/)
    expect(sessoes()).toHaveLength(0)
  })
})

describe('consultas', () => {
  it('só os reforços abertos, por prazo, com o que falta', async () => {
    const depois = card({ kind: 'reinforcement', expira: mais(72), topicoId: 't1' })
    const antes = card({ kind: 'reinforcement', expira: mais(24), status: 'adiado' })
    card({ kind: 'reinforcement', status: 'concluido' })
    card({ kind: 'reinforcement', status: 'expirado' })
    card({ kind: 'reinforcement', expira: mais(-1) })
    card()
    await registrarBloco(b, { itemId: depois, minutos: 20, terminou: false }, AGORA)
    expect(await listarReforcosAbertos(b, AGORA)).toEqual([
      { itemId: antes, disciplinaId: 'portugues', topicoId: null, topico: null, nivel: 'intenso', faltaMin: 30, expiraEm: mais(24) },
      { itemId: depois, disciplinaId: 'portugues', topicoId: 't1', topico: 't1', nivel: 'intenso', faltaMin: 10, expiraEm: mais(72) }
    ])
  })
  it('tempo por tipo: sem cronograma em curso o período é só hoje, e o mês passado só entra em tudo', async () => {
    const em = (iso: string, tipo: 'teoria' | 'revisao' | 'lei_seca') => registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: iso, tipo }, AGORA)
    await em(AGORA.replace('13:00', '12:00'), 'teoria') // hoje, segunda 14/12
    await em('2026-12-12T13:00:00.000Z', 'revisao') // sábado, semana anterior
    await em('2026-11-30T13:00:00.000Z', 'lei_seca') // mês passado
    const linhas = async (p: PeriodoTipos) => (await painelTipos(b, p, AGORA)).linhas.map((l) => l.linha).sort()
    expect(await linhas('cronograma')).toEqual(['teoria'])
    expect(await linhas('mes')).toEqual(['revisao', 'teoria'])
    expect(await linhas('tudo')).toEqual(['lei_seca', 'revisao', 'teoria'])
    expect((await painelTipos(b, 'tudo', AGORA)).totalMin).toBe(90)
  })
  it('a sessão do dia traz o tipo', async () => {
    await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: mais(-1), tipo: 'mapeamento' }, AGORA)
    expect((await listarSessoesDoDia(b, '2026-12-14'))[0]!.tipo).toBe('mapeamento')
  })
})

describe('preenchimento das sessões antigas (migração)', () => {
  const preencher = () => {
    const sql = MIGRACOES.find((m) => m.nome.startsWith('0012'))!.sql
    for (const comando of sql.split('--> statement-breakpoint')) if (comando.trim().startsWith('UPDATE')) b.raw.exec(comando)
  }
  const antiga = (id: string, o: { source?: string; item?: string | null; placar?: boolean }) =>
    b.raw
      .prepare("insert into study_sessions (id, source, discipline_id, meta_item_id, started_at, dia_estudo, duration_min, correct, wrong, blank, created_at) values (?, ?, 'portugues', ?, ?, '2026-12-14', 30, ?, ?, ?, ?)")
      .run(id, o.source ?? 'manual', o.item ?? null, AGORA, o.placar ? 8 : null, o.placar ? 2 : null, o.placar ? 0 : null, AGORA)

  it('herda do card ligado, usa o placar e deixa o resto sem tipo', () => {
    antiga('a-reforco', { item: card({ kind: 'reinforcement' }) })
    antiga('b-teste', { item: card({ tipo: 'teste' }), placar: true })
    antiga('c-orfa-com-placar', { item: 'nao-existe', placar: true })
    antiga('d-orfa-sem-placar', { item: 'nao-existe' })
    antiga('e-arena', { source: 'arena', item: card() })
    antiga('f-simulado', { source: 'simulado', placar: true })
    preencher()
    expect(b.raw.prepare('select id, tipo from study_sessions order by id').all()).toEqual([
      { id: 'a-reforco', tipo: 'reforco' },
      { id: 'b-teste', tipo: 'teste' },
      { id: 'c-orfa-com-placar', tipo: 'questoes' },
      { id: 'd-orfa-sem-placar', tipo: null },
      { id: 'e-arena', tipo: null },
      { id: 'f-simulado', tipo: null }
    ])
  })
})
