import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  concluirItem,
  editarSessao,
  falsoDominioDaBateria,
  lancarSimulado,
  listarHistorico,
  listarMudancasNivel,
  migrar,
  preverEdicao,
  reforcoDaBateria,
  registrarBateria,
  registrarTempo,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const H = 3_600_000
const mais = (h: number) => new Date(Date.parse(AGORA) + h * H).toISOString()
const DC = 'direito-constitucional'
const PT = 'portugues'

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, { ...Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])), [DC]: 4 })
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: '2026-12-14' })
})
afterEach(() => b.fechar())

const bateria = (disciplinaId: string, N: number, certas: number, erradas: number, quando: string, revisouAntes = false) =>
  registrarBateria(
    b,
    { disciplinaId, certas, erradas, brancos: N - certas - erradas, revisouAntes, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 20, iniciadaEm: quando },
    quando
  )
const nivel = (id: string) => b.raw.prepare('select nivel_declarado as declarado, nivel_efetivo as efetivo from disciplines where id = ?').get(id)
const reforcosPendentes = () => b.raw.prepare("select reinforcement_level as nivel, origem_session_id as sid from meta_items where kind = 'reinforcement' and status = 'pendente'").all() as { nivel: string; sid: string | null }[]

describe('4.10 listarHistorico', () => {
  it('filtra por período, disciplina e tipo; simulado vira uma linha só; mais recente primeiro', async () => {
    const a = await bateria(PT, 20, 14, 4, mais(0))
    const c = await bateria(DC, 20, 12, 6, mais(1))
    await registrarTempo(b, { disciplinaId: PT, duracaoMin: 45, iniciadaEm: mais(2) }, mais(2))
    await bateria(PT, 10, 5, 3, '2026-11-20T15:00:00.000Z') // fora do período
    await lancarSimulado(b, { titulo: 'S1', data: '2026-12-14', linhas: [{ disciplinaId: PT, certas: 8, erradas: 1, brancos: 1 }, { disciplinaId: DC, certas: 3, erradas: 1, brancos: 1 }] }, mais(3))

    const todos = await listarHistorico(b, { de: '2026-12-01', ate: '2026-12-31' })
    expect(todos.itens.map((i) => i.tipo)).toEqual(['tempo', 'simulado', 'bateria', 'bateria'])
    expect(todos.itens[1]).toMatchObject({ tipo: 'simulado', titulo: 'S1', certas: 11, erradas: 2, brancos: 2 })
    expect(todos.resumo).toMatchObject({ registros: 4, baterias: 2, simulados: 1, tempos: 1, questoes: 20 + 20 + 15 })

    const pt = await listarHistorico(b, { de: '2026-12-01', ate: '2026-12-31', disciplinaId: PT })
    expect(pt.itens.map((i) => i.tipo)).toEqual(['tempo', 'simulado', 'bateria']) // o simulado aparece só com a linha da disciplina
    expect(pt.itens[1]).toMatchObject({ disciplinaId: PT, certas: 8, erradas: 1, brancos: 1 })
    expect(pt.itens.at(-1)).toMatchObject({ id: a.id, disciplinaId: PT, certas: 14, erradas: 4, brancos: 2, causas: { desconhecimento: 4 } })

    const so = await listarHistorico(b, { de: '2026-12-01', ate: '2026-12-31', tipo: 'bateria' })
    expect(so.itens.map((i) => i.id)).toEqual([c.id, a.id])

    const novembro = await listarHistorico(b, { de: '2026-11-01', ate: '2026-11-30' })
    expect(novembro.itens).toHaveLength(1)
  })

  it('o dia vale em São Paulo: 02:00 UTC de 12/12 é 11/12', async () => {
    await bateria(PT, 10, 5, 3, '2026-12-12T02:00:00.000Z')
    expect((await listarHistorico(b, { de: '2026-12-11', ate: '2026-12-11' })).itens).toHaveLength(1)
    expect((await listarHistorico(b, { de: '2026-12-12', ate: '2026-12-12' })).itens).toHaveLength(0)
  })

  it('marca o que a bateria gerou (reforço pendente)', async () => {
    const s = await bateria(PT, 20, 4, 14, mais(0))
    await reforcoDaBateria(b, s.id, mais(0))
    const h = await listarHistorico(b, { de: '2026-12-01', ate: '2026-12-31' })
    expect(h.itens[0]).toMatchObject({ id: s.id, geraReforco: 'intenso', geraFalsoDominio: false })
  })
})

describe('4.10 editarSessao: baterias', () => {
  it('altera placar, causas, duração e data; o dia de estudo acompanha a data', async () => {
    const s = await bateria(PT, 20, 14, 4, mais(0))
    await editarSessao(b, s.id, { certas: 15, erradas: 3, brancos: 2, causas: { esquecimento: 3 }, duracaoMin: 35, iniciadaEm: '2026-12-12T02:00:00.000Z' }, mais(5))
    const h = await listarHistorico(b, { de: '2026-12-11', ate: '2026-12-11' })
    expect(h.itens[0]).toMatchObject({ id: s.id, certas: 15, erradas: 3, brancos: 2, duracaoMin: 35, causas: { esquecimento: 3 }, dia: '2026-12-11' })
  })

  it('recusa causas que não somam as erradas, simulado e sessão inexistente', async () => {
    const s = await bateria(PT, 20, 14, 4, mais(0))
    await expect(editarSessao(b, s.id, { erradas: 5 }, mais(1))).rejects.toThrow(/Classifique as 5 erradas/)
    const sim = await lancarSimulado(b, { titulo: 'S', data: '2026-12-14', linhas: [{ disciplinaId: PT, certas: 8, erradas: 1, brancos: 1 }] }, mais(1))
    const linha = b.raw.prepare('select id from study_sessions where simulado_id = ?').get(sim.id) as { id: string }
    await expect(editarSessao(b, linha.id, { certas: 9 }, mais(2))).rejects.toThrow(/simulado/i)
    await expect(editarSessao(b, 'nao-existe', { certas: 9 }, mais(2))).rejects.toThrow(/não encontrada/i)
  })

  it('reforço pendente é refeito com os números novos; melhorar a bateria tira o reforço', async () => {
    const s = await bateria(PT, 20, 4, 14, mais(0))
    await reforcoDaBateria(b, s.id, mais(0))
    expect(reforcosPendentes()).toEqual([{ nivel: 'intenso', sid: s.id }])

    const melhor = await editarSessao(b, s.id, { certas: 17, erradas: 2, brancos: 1, causas: { esquecimento: 2 } }, mais(2))
    expect(melhor).toMatchObject({ desfez: { reforco: true, falsoDominio: false }, reforco: null })
    expect(reforcosPendentes()).toEqual([])

    const pior = await editarSessao(b, s.id, { certas: 9, erradas: 9, brancos: 2, causas: { esquecimento: 9 } }, mais(3))
    expect(pior.reforco).toMatchObject({ disciplinaId: PT })
    expect(reforcosPendentes()).toHaveLength(1)
    expect(reforcosPendentes()[0]!.sid).toBe(s.id)
  })

  it('reforço já concluído não é desfeito', async () => {
    const s = await bateria(PT, 20, 4, 14, mais(0))
    const r = await reforcoDaBateria(b, s.id, mais(0))
    await concluirItem(b, r!.id, mais(1))
    await editarSessao(b, s.id, { certas: 17, erradas: 2, brancos: 1, causas: { esquecimento: 2 } }, mais(2))
    expect(b.raw.prepare("select count(*) as n from meta_items where id = ? and status = 'concluido'").get(r!.id)).toEqual({ n: 1 })
  })

  it('Falso Domínio: melhorar a bateria que rebaixou devolve o nível e tira o Mapeamento', async () => {
    await bateria(DC, 20, 13, 4, mais(0))
    const s2 = await bateria(DC, 15, 11, 2, mais(1))
    const fd = await falsoDominioDaBateria(b, s2.id, mais(1))
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 3 })

    const r = await editarSessao(b, s2.id, { certas: 14, erradas: 0, brancos: 1, causas: {} }, mais(2))
    expect(r).toMatchObject({ desfez: { falsoDominio: true }, falsoDominio: null })
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 4 })
    expect(await listarMudancasNivel(b)).toEqual([])
    expect(b.raw.prepare('select count(*) as n from meta_items where id = ?').get(fd!.mapeamento!.id)).toEqual({ n: 0 })
  })

  it('Falso Domínio: editar sem sair da faixa ruim rebaixa de novo, uma vez só', async () => {
    await bateria(DC, 20, 13, 4, mais(0))
    const s2 = await bateria(DC, 15, 11, 2, mais(1))
    await falsoDominioDaBateria(b, s2.id, mais(1))
    const r = await editarSessao(b, s2.id, { certas: 10, erradas: 3, brancos: 2, causas: { desconhecimento: 3 } }, mais(2))
    expect(r.desfez.falsoDominio).toBe(true)
    expect(r.falsoDominio).toMatchObject({ tipo: 'rebaixar', de: 4, para: 3 })
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 3 })
    expect(await listarMudancasNivel(b)).toHaveLength(1)
  })

  it('trocar a disciplina desfaz os efeitos na antiga e avalia a nova', async () => {
    const s = await bateria(PT, 20, 4, 14, mais(0))
    await reforcoDaBateria(b, s.id, mais(0))
    await editarSessao(b, s.id, { disciplinaId: 'contabilidade', certas: 4, erradas: 14, brancos: 2 }, mais(1))
    const r = reforcosPendentes()
    expect(r).toHaveLength(1)
    expect(b.raw.prepare("select discipline_id as d from meta_items where kind = 'reinforcement'").get()).toEqual({ d: 'contabilidade' })
  })
})

describe('4.10 editarSessao: tempo de estudo', () => {
  it('altera duração, disciplina e data; recusa placar', async () => {
    const t = await registrarTempo(b, { disciplinaId: PT, duracaoMin: 45, iniciadaEm: mais(0) }, mais(0))
    await editarSessao(b, t.id, { duracaoMin: 60, disciplinaId: DC }, mais(1))
    const h = await listarHistorico(b, { de: '2026-12-01', ate: '2026-12-31', tipo: 'tempo' })
    expect(h.itens[0]).toMatchObject({ id: t.id, disciplinaId: DC, duracaoMin: 60 })
    await expect(editarSessao(b, t.id, { certas: 5 }, mais(2))).rejects.toThrow(/sem placar/i)
    await expect(editarSessao(b, t.id, { duracaoMin: 0 }, mais(2))).rejects.toThrow(/tempo/i)
  })
})

describe('4.10 preverEdicao ("O que muda ao salvar")', () => {
  it('mostra acerto líquido e reforço antes e depois, sem gravar nada', async () => {
    const s = await bateria(PT, 20, 4, 14, mais(0))
    await reforcoDaBateria(b, s.id, mais(0))
    const p = await preverEdicao(b, s.id, { certas: 17, erradas: 2, brancos: 1 })
    expect(p.antes).toMatchObject({ questoes: 20, reforco: 'intenso' })
    expect(p.antes.al).toBeCloseTo(-0.5, 6)
    expect(p.depois).toMatchObject({ questoes: 20, reforco: null })
    expect(p.depois.al).toBeCloseTo(0.75, 6)
    expect(reforcosPendentes()).toHaveLength(1) // nada mudou
  })
})

describe('Registro manual de estudo (tablet → computador)', () => {
  it('grava tempo de um dia passado com tópico, origem manual e o dia de estudo certo', async () => {
    const { id } = await registrarTempo(b, { disciplinaId: PT, topicoId: null, duracaoMin: 90, iniciadaEm: mais(-30), source: 'manual' }, AGORA)
    const origem = b.raw.prepare('select source as s, dia_estudo as d from study_sessions where id = ?').get(id) as { s: string; d: string }
    expect(origem).toEqual({ s: 'manual', d: '2026-12-13' })
    const h = await listarHistorico(b, { de: '2026-12-13', ate: '2026-12-13' })
    expect(h.itens).toHaveLength(1)
    expect(h.itens[0]).toMatchObject({ tipo: 'tempo', duracaoMin: 90, dia: '2026-12-13' })
    expect(h.resumo.minutos).toBe(90)
  })

  it('sem origem informada continua sendo cronômetro', async () => {
    const { id } = await registrarTempo(b, { disciplinaId: PT, duracaoMin: 25, iniciadaEm: mais(-1) }, AGORA)
    expect((b.raw.prepare('select source as s from study_sessions where id = ?').get(id) as { s: string }).s).toBe('cronometro')
  })

  it('recusa estudo com data no futuro', async () => {
    await expect(registrarTempo(b, { disciplinaId: PT, duracaoMin: 30, iniciadaEm: mais(2), source: 'manual' }, AGORA)).rejects.toThrow('futuro')
    await expect(
      registrarBateria(b, { disciplinaId: PT, certas: 8, erradas: 2, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: 20, iniciadaEm: mais(2), source: 'manual' }, AGORA)
    ).rejects.toThrow('futuro')
  })

  it('aceita uma pequena diferença de relógio (até 5 min à frente)', async () => {
    await expect(registrarTempo(b, { disciplinaId: PT, duracaoMin: 30, iniciadaEm: new Date(Date.parse(AGORA) + 4 * 60_000).toISOString(), source: 'manual' }, AGORA)).resolves.toBeTruthy()
  })

  it('bateria lançada depois, com data passada, entra no dia certo do Histórico', async () => {
    const r = await registrarBateria(b, { disciplinaId: PT, certas: 14, erradas: 4, brancos: 2, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 4 }, duracaoMin: 40, iniciadaEm: mais(-27), source: 'manual' }, AGORA)
    const h = await listarHistorico(b, { de: '2026-12-13', ate: '2026-12-13', tipo: 'bateria' })
    expect(h.itens.map((i) => i.id)).toEqual([r.id])
  })
})
