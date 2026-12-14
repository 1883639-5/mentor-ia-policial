import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from '../../../data/edital-pf-agente.json'
import {
  abrirBanco,
  adiarDispensaveis,
  adiarItem,
  aplicarSeed,
  avaliarModoAtraso,
  briefingDoMotor,
  concluirItem,
  excluirSessao,
  gerarMetaSemanal,
  lancarSimulado,
  lerSemana,
  listarAlertas,
  marcarCiente,
  migrar,
  moverItem,
  reforcoDaBateria,
  reforcosDoSimuladoGravado,
  registrarBateria,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  statusCoruja,
  verificarPrazos,
  uuidv7,
  schema,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const H = 3_600_000
const mais = (h: number) => new Date(Date.parse(AGORA) + h * H).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: '2026-12-14' })
})
afterEach(() => b.fechar())

const bateria = (disciplinaId: string, certas: number, erradas: number, brancos: number, agora = AGORA) =>
  registrarBateria(b, { disciplinaId, certas, erradas, brancos, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: erradas }, duracaoMin: 30 }, agora)

describe('6.2 reforço gravado depois da bateria', () => {
  it('cria Leve com prazo de 96 h e funde com um Intenso posterior (maior nível, menor prazo)', async () => {
    const s1 = await bateria('portugues', 13, 3, 4)
    const r1 = await reforcoDaBateria(b, s1.id, AGORA)
    expect(r1).toMatchObject({ nivel: 'leve', expiresAt: mais(96), novo: true })

    const s2 = await bateria('portugues', 6, 2, 12, mais(1))
    const r2 = await reforcoDaBateria(b, s2.id, mais(1))
    expect(r2).toMatchObject({ id: r1!.id, nivel: 'intenso', expiresAt: mais(49), novo: false })
    expect(b.raw.prepare("select count(*) as n from meta_items where kind = 'reinforcement'").get()).toEqual({ n: 1 })
  })

  it('apagar a bateria apaga o reforço pendente que ela gerou', async () => {
    const s = await bateria('portugues', 6, 2, 12)
    await reforcoDaBateria(b, s.id, AGORA)
    await excluirSessao(b, s.id)
    expect(b.raw.prepare("select count(*) as n from meta_items").get()).toEqual({ n: 0 })
  })

  it('bateria na régua ou com N < 10 não gera reforço', async () => {
    expect(await reforcoDaBateria(b, (await bateria('portugues', 15, 1, 4)).id, AGORA)).toBeNull()
    expect(await reforcoDaBateria(b, (await bateria('portugues', 2, 6, 0)).id, AGORA)).toBeNull()
  })
})

describe('6.8 reforços do simulado', () => {
  it('EX-19: entram para a semana seguinte, sem meta, e aparecem na bandeja', async () => {
    const placar = [
      ['portugues', 10, 3, 2],
      ['direito-administrativo', 5, 2, 1],
      ['direito-constitucional', 5, 1, 2],
      ['direito-penal', 4, 2, 2],
      ['legislacao-especial', 3, 1, 1],
      ['direitos-humanos', 2, 1, 1],
      ['rlm', 4, 1, 1],
      ['estatistica', 5, 1, 0],
      ['informatica', 18, 10, 8],
      ['contabilidade', 10, 6, 8]
    ] as const
    const s = await lancarSimulado(b, { titulo: 'S', data: '2026-12-13', linhas: placar.map(([disciplinaId, certas, erradas, brancos]) => ({ disciplinaId, certas, erradas, brancos })) }, AGORA)
    const r = await reforcosDoSimuladoGravado(b, s.id, AGORA)
    expect(Object.fromEntries(r.map((x) => [x.disciplinaId, x.nivel]))).toMatchObject({ informatica: 'intenso', contabilidade: 'intenso', 'direito-penal': 'intenso' })
    expect(r.find((x) => x.disciplinaId === 'informatica')!.expiresAt).toBe('2026-12-23T03:00:00.000Z') // segunda 21/12 00:00 SP + 48 h
    const semana = await lerSemana(b, AGORA)
    expect(semana.bandeja.filter((i) => i.kind === 'reinforcement')).toHaveLength(r.length)
  })
})

describe('6.2 + 6.8 reforço do simulado fundido com bateria', () => {
  it('bateria baixa da mesma disciplina encurta o prazo e traz o reforço da bandeja para hoje', async () => {
    await gerarMetaSemanal(b, AGORA)
    const s = await lancarSimulado(b, { titulo: 'S', data: '2026-12-13', linhas: [{ disciplinaId: 'contabilidade', certas: 10, erradas: 6, brancos: 8 }] }, AGORA)
    const [r] = await reforcosDoSimuladoGravado(b, s.id, AGORA)
    expect((await lerSemana(b, AGORA)).bandeja.map((i) => i.id)).toContain(r!.id)
    const bat = await bateria('contabilidade', 9, 5, 6, mais(1))
    const f = await reforcoDaBateria(b, bat.id, mais(1))
    expect(f).toMatchObject({ id: r!.id, nivel: 'intenso', expiresAt: mais(49), novo: false })
    const semana = await lerSemana(b, mais(1))
    expect(semana.itens.find((i) => i.id === r!.id)).toMatchObject({ data: '2026-12-14' })
  })
})

describe('6.4 meta semanal no banco', () => {
  it('gera a semana uma vez, agenda o reforço aberto e preserva o concluído ao regerar', async () => {
    const s = await bateria('contabilidade', 9, 5, 6)
    await reforcoDaBateria(b, s.id, AGORA)
    const g = await gerarMetaSemanal(b, AGORA)
    expect(g.gerada).toBe(true)
    expect((await gerarMetaSemanal(b, AGORA)).gerada).toBe(false)

    const semana = await lerSemana(b, AGORA)
    expect(semana.semanaInicio).toBe('2026-12-14')
    const reforco = semana.itens.find((i) => i.kind === 'reinforcement')!
    expect(reforco).toMatchObject({ disciplina: 'Contabilidade', nivelReforco: 'intenso', data: '2026-12-14' })
    const blocos = semana.itens.filter((i) => i.kind === 'activity')
    // seg perde um bloco para o Intenso: 1 + 2·4 + 4 + 2
    expect(blocos).toHaveLength(15)
    expect(semana.bandeja).toEqual([])

    await concluirItem(b, blocos[0]!.id, AGORA)
    await gerarMetaSemanal(b, AGORA, true)
    const depois = await lerSemana(b, AGORA)
    expect(depois.itens.find((i) => i.id === blocos[0]!.id)).toMatchObject({ status: 'concluido' })
    expect(depois.itens.find((i) => i.kind === 'reinforcement')!.id).toBe(reforco.id)
  })

  it('Briefing: reforço primeiro, no máximo 3 itens, sem aprofundamento', async () => {
    const s = await bateria('contabilidade', 9, 5, 6)
    await reforcoDaBateria(b, s.id, AGORA)
    await gerarMetaSemanal(b, AGORA)
    const br = await briefingDoMotor(b, AGORA)
    expect(br.metaGerada).toBe(true)
    expect(br.blocosHoje[0]).toMatchObject({ kind: 'reinforcement' })
    expect(br.blocosHoje.length).toBeLessThanOrEqual(3)
    expect(br.blocosHoje.every((i) => i.kind !== 'deepening')).toBe(true)
    expect(br.reforcosProximos).toHaveLength(1)
  })
})

describe('6.5 trava ao mover', () => {
  it('EX-13: DRE não vai para antes de Escrituração; depois vai', async () => {
    const { topics, topicPrereqs, metaItems } = schema
    const g = await gerarMetaSemanal(b, AGORA)
    await b.orm.insert(topics).values([
      { id: 'escrituracao', disciplineId: 'contabilidade', ordem: 1, titulo: 'Escrituração' },
      { id: 'dre', disciplineId: 'contabilidade', ordem: 2, titulo: 'DRE' }
    ])
    await b.orm.insert(topicPrereqs).values({ topicId: 'dre', prereqId: 'escrituracao' })
    const item = (topicId: string, data: string) => ({ id: uuidv7(), metaId: g.id, kind: 'activity' as const, activityType: 'teoria' as const, disciplineId: 'contabilidade', topicId, durationMin: 60, scheduledDate: data, dayOrder: 9, createdAt: AGORA })
    const e = item('escrituracao', '2026-12-16')
    const d = item('dre', '2026-12-17')
    await b.orm.insert(metaItems).values([e, d])

    expect(await moverItem(b, d.id, '2026-12-15', 0, AGORA)).toEqual({ ok: false, mensagem: 'Trava didática: DRE exige Escrituração antes. Escrituração está na quarta.' })
    expect(await moverItem(b, e.id, '2026-12-18', 0, AGORA)).toMatchObject({ ok: false })
    expect(await moverItem(b, d.id, '2026-12-18', 0, AGORA)).toEqual({ ok: true })
    const s = await lerSemana(b, AGORA)
    expect(s.itens.find((i) => i.id === d.id)).toMatchObject({ data: '2026-12-18', ordem: 0 })
  })

  it('adiar manda para a bandeja; reforço não pode ser adiado', async () => {
    const s = await bateria('contabilidade', 9, 5, 6)
    const r = await reforcoDaBateria(b, s.id, AGORA)
    await gerarMetaSemanal(b, AGORA)
    const bloco = (await lerSemana(b, AGORA)).itens.find((i) => i.kind === 'activity')!
    await adiarItem(b, bloco.id, AGORA)
    expect((await lerSemana(b, AGORA)).bandeja.map((i) => i.id)).toContain(bloco.id)
    await expect(adiarItem(b, r!.id, AGORA)).rejects.toThrow(/prazo/)
  })
})

describe('6.7 prazos e alertas', () => {
  it('alerta das últimas 24 h uma vez só; depois do prazo vira infração', async () => {
    const s = await bateria('contabilidade', 9, 5, 6)
    const r = await reforcoDaBateria(b, s.id, AGORA) // Intenso, 48 h
    expect(await verificarPrazos(b, mais(10))).toEqual([])
    expect((await verificarPrazos(b, mais(30))).map((a) => a.tipo)).toEqual(['reforco_expirando'])
    expect(await verificarPrazos(b, mais(31))).toEqual([])
    const fim = await verificarPrazos(b, mais(48))
    expect(fim).toEqual([{ tipo: 'infracao', refId: r!.id, texto: expect.stringMatching(/^Reforço Intenso de Contabilidade expirou/) }])
    const alertas = await listarAlertas(b)
    expect(alertas).toHaveLength(2)
    await marcarCiente(b, alertas[0]!.id, mais(49))
    expect(await listarAlertas(b)).toHaveLength(1)
  })
})

describe('6.6 Modo Atraso no banco', () => {
  it('liga quando a semana passa da capacidade e grava a prioridade dos itens', async () => {
    await gerarMetaSemanal(b, AGORA)
    expect((await avaliarModoAtraso(b, AGORA)).ativo).toBe(false)
    await salvarDisponibilidade(b, [150, 60, 60, 60, 60, 60, 60])
    const r = await avaliarModoAtraso(b, AGORA)
    expect(r.ativo).toBe(true)
    const s = await lerSemana(b, AGORA)
    expect(s.modoAtraso).toBe(true)
    expect(s.itens.filter((i) => i.kind === 'deepening').every((i) => i.prioridade === 'dispensavel')).toBe(true)
    expect(s.itens.some((i) => i.prioridade === 'indispensavel')).toBe(true)
    expect((await listarAlertas(b)).map((a) => a.tipo)).toContain('modo_atraso')
    expect(s.pendenteMin).toBeGreaterThan(s.capacidadeMin)

    const n = await adiarDispensaveis(b, AGORA)
    expect(n).toBeGreaterThan(0)
    const depois = await lerSemana(b, AGORA)
    expect(depois.itens.some((i) => i.status === 'pendente' && i.prioridade === 'dispensavel' && i.kind !== 'deepening')).toBe(false)
    expect(depois.bandeja.length).toBeGreaterThanOrEqual(n)
  })
})

describe('9.6 status do Coruja', () => {
  it('reforço com menos de 24 h deixa o Coruja em alerta', async () => {
    const s = await bateria('contabilidade', 9, 5, 6)
    await reforcoDaBateria(b, s.id, AGORA)
    const st = await statusCoruja(b, mais(30), { estado: 'auditing_metrics', em: mais(30) })
    expect(st).toMatchObject({ schemaVersion: 1, evento: { estado: 'alert_reinforcement' }, modoAtraso: false })
    expect(st.fala.texto).toBe('Reforço Intenso de Contabilidade expira em 18 h. Prioridade máxima.')
    expect(st.metricas.notaProjetada).not.toBeNull()
  })
})
