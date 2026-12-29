import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  anotarSessao,
  aplicarSeed,
  baixarEstudo,
  criarPlanejamento,
  desfazerBaixaDoEstudo,
  detalheDoBloco,
  editarSessao,
  lancarSimulado,
  listarHistorico,
  reforcoDaBateria,
  migrar,
  registrarBateria,
  registrarBloco,
  registrarTempo,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  ultimaAnotacao,
  type Banco,
  type Edital
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço' },
    { id: 'cont-3', disciplina: 'contabilidade', numero: '3', titulo: 'Custos' }
  ]
}
let b: Banco
const AGORA = '2026-12-14T23:00:00.000Z' // segunda, 20:00 em São Paulo
const HOJE = '2026-12-14'
const CONT = 'contabilidade'

let ordem = 0
/** Um bloco no dia, como o Mentor criaria. */
function bloco(id: string, min: number, mais: { tipo?: string; topico?: string; dia?: string | null; volta?: number; grupo?: number } = {}): void {
  b.raw
    .prepare(
      `insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, scheduled_date, day_order, status, created_at, volta, grupo, topic_id)
       values (?, (select id from weekly_metas order by week_start desc limit 1), 'activity', ?, ?, ?, ?, ?, 'pendente', '2026-12-10T12:00:00.000Z', ?, ?, ?)`
    )
    .run(id, mais.tipo ?? 'teoria', CONT, min, mais.dia === undefined ? HOJE : mais.dia, ordem++, mais.volta ?? null, mais.grupo ?? null, mais.topico ?? null)
}
const PAGINAS = { paginaDe: 42, paginaAte: 57, observacao: 'x' }
const estudar = async (min: number, mais: { topico?: string; tipo?: 'teoria' | 'questoes'; inicio?: string; anotacao?: Parameters<typeof anotarSessao>[2] } = {}) =>
  (await registrarTempo(b, { disciplinaId: CONT, topicoId: mais.topico ?? null, duracaoMin: min, iniciadaEm: mais.inicio ?? '2026-12-14T18:00:00.000Z', tipo: mais.tipo ?? 'teoria', anotacao: mais.anotacao }, AGORA)).id
const bateria = async (anotacao?: Parameters<typeof anotarSessao>[2]) =>
  (await registrarBateria(b, { disciplinaId: CONT, certas: 8, erradas: 2, brancos: 0, revisouAntes: true, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: 30, anotacao }, AGORA)).id

type Colunas = { page_from: number | null; page_to: number | null; page_count: number | null; note: string | null }
const colunas = (id: string): Colunas => ({ ...(b.raw.prepare('select page_from, page_to, page_count, note from study_sessions where id = ?').get(id) as Colunas) })
const VAZIAS: Colunas = { page_from: null, page_to: null, page_count: null, note: null }
const CHEIAS: Colunas = { page_from: 42, page_to: 57, page_count: 16, note: 'x' }
const contar = () => (b.raw.prepare('select count(*) as n from study_sessions').get() as { n: number }).n
const totalDePaginas = () => (b.raw.prepare('select sum(page_count) as n from study_sessions').get() as { n: number | null }).n

beforeEach(async () => {
  ordem = 0
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [240, 240, 240, 240, 240, 240, 240])
  await salvarConfig(b, { inicioUso: '2026-12-10' })
  await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: [CONT, 'informatica'] }, '2026-12-10T12:00:00.000Z')
  b.raw.prepare('delete from meta_items').run()
})
afterEach(() => b.fechar())

describe('SPEC 6.39: anotação do estudo no banco', () => {
  it('tempo, bateria e bloco gravam a anotação', async () => {
    expect(colunas(await estudar(30, { anotacao: PAGINAS }))).toEqual(CHEIAS)
    // bateria é do tipo Questões: fica só a observação
    expect(colunas(await bateria(PAGINAS))).toEqual({ ...VAZIAS, note: 'x' })
    bloco('a', 60)
    const r = await registrarBloco(b, { itemId: 'a', minutos: 60, terminou: true, anotacao: PAGINAS }, AGORA)
    expect(colunas(r.sessaoId)).toEqual(CHEIAS)
  })

  it('sem anotação, as colunas ficam vazias', async () => {
    expect(colunas(await estudar(30))).toEqual(VAZIAS)
  })

  it('bloco que recebe uma bateria já gravada não troca a anotação dela', async () => {
    const id = await bateria({ observacao: 'da bateria' })
    bloco('q', 30, { tipo: 'questoes' })
    await registrarBloco(b, { itemId: 'q', minutos: 30, terminou: true, sessaoId: id, anotacao: PAGINAS }, AGORA)
    expect(colunas(id)).toEqual({ ...VAZIAS, note: 'da bateria' })
  })

  it('anotação inválida não grava nada', async () => {
    await expect(estudar(30, { anotacao: { paginaDe: 5 } })).rejects.toThrow('Informe o começo e o fim das páginas.')
    expect(contar()).toBe(0)
    bloco('a', 60)
    await expect(registrarBloco(b, { itemId: 'a', minutos: 60, terminou: true, anotacao: { paginaDe: 9, paginaAte: 3 } }, AGORA)).rejects.toThrow('A última página vem antes da primeira.')
    expect(contar()).toBe(0)
    expect((b.raw.prepare("select status from meta_items where id = 'a'").get() as { status: string }).status).toBe('pendente')
    await expect(bateria({ observacao: 'a'.repeat(501) })).rejects.toThrow('A observação passa de 500 caracteres.')
    expect(contar()).toBe(0)
  })

  it('bloco que transborda para outra linha do grupo: a anotação fica numa sessão só', async () => {
    bloco('t', 60, { volta: 1, grupo: 1 })
    bloco('q', 60, { volta: 1, grupo: 1, tipo: 'questoes' })
    bloco('z', 60, { volta: 1 })
    const r = await registrarBloco(b, { itemId: 't', minutos: 90, terminou: true, anotacao: PAGINAS }, AGORA)
    expect(contar()).toBe(2)
    expect(totalDePaginas()).toBe(16)
    expect(colunas(r.sessaoId)).toEqual(CHEIAS)
  })

  it('EX-296 o estudo que deu baixa num bloco com assunto vale para o "Da última vez" do assunto', async () => {
    bloco('a', 45, { topico: 'cont-1' })
    await baixarEstudo(b, await estudar(45, { anotacao: PAGINAS }), AGORA)
    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: 'cont-1' })).toMatchObject({ paginaAte: 57 })
    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: 'cont-2' })).toBeNull()
  })

  it('EX-297 o assunto escolhido ao anotar vai para o estudo que não tinha um', async () => {
    const id = await estudar(30)
    anotarSessao(b, id, PAGINAS, 'cont-2')
    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: 'cont-2' })).toMatchObject({ paginaAte: 57 })
    // quem já tem assunto fica com ele
    anotarSessao(b, id, PAGINAS, 'cont-3')
    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: 'cont-3' })).toBeNull()
    const outro = await estudar(30)
    expect(() => anotarSessao(b, outro, PAGINAS, 'nao-existe')).toThrow('O tópico precisa ser da mesma disciplina.')
    expect(colunas(outro)).toEqual(VAZIAS)
  })

  it('EX-291 estudo dividido em dois blocos conta as páginas uma vez', async () => {
    bloco('a', 45)
    bloco('c', 45)
    const id = await estudar(90, { anotacao: PAGINAS })
    const r = await baixarEstudo(b, id, AGORA)
    expect(r!.sessaoIds).toHaveLength(2)
    expect(contar()).toBe(2)
    expect(totalDePaginas()).toBe(16)
  })

  it('EX-292 "Não era esse" junta as partes e mantém a anotação', async () => {
    bloco('a', 45)
    bloco('c', 45)
    const r = await baixarEstudo(b, await estudar(90, { anotacao: PAGINAS }), AGORA)
    await desfazerBaixaDoEstudo(b, r!.sessaoIds, AGORA)
    expect(contar()).toBe(1)
    const [unica] = b.raw.prepare('select id from study_sessions').all() as { id: string }[]
    expect(colunas(unica!.id)).toEqual(CHEIAS)
  })

  it('EX-292 anotada depois da baixa, a anotação também sobrevive à junção', async () => {
    bloco('a', 45)
    bloco('c', 45)
    const r = await baixarEstudo(b, await estudar(90), AGORA)
    anotarSessao(b, r!.sessaoIds[0]!, PAGINAS)
    await desfazerBaixaDoEstudo(b, r!.sessaoIds, AGORA)
    expect(contar()).toBe(1)
    expect(totalDePaginas()).toBe(16)
    const [unica] = b.raw.prepare('select id from study_sessions').all() as { id: string }[]
    expect(colunas(unica!.id)).toEqual(CHEIAS)
  })

  it('EX-293 a última anotação é a do mesmo tópico; sem tópico, a da matéria', async () => {
    await estudar(30, { topico: 'cont-1', inicio: '2026-12-12T18:00:00.000Z', anotacao: PAGINAS })
    await estudar(30, { topico: 'cont-2', inicio: '2026-12-13T18:00:00.000Z', anotacao: { paginas: 4 } })
    // o mais novo, sem anotação, não conta
    await estudar(30, { topico: 'cont-1', inicio: '2026-12-14T18:00:00.000Z' })

    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: 'cont-1' })).toEqual({ paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'x', dia: '2026-12-12' })
    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: null })).toMatchObject({ paginas: 4, paginaAte: null, dia: '2026-12-13' })
    expect(ultimaAnotacao(b, { disciplinaId: CONT, topicoId: 'cont-3' })).toBeNull()
    expect(ultimaAnotacao(b, { disciplinaId: 'informatica', topicoId: null })).toBeNull()
  })

  it('anotar troca a anotação inteira e respeita o tipo do registro', async () => {
    const id = await estudar(30, { anotacao: PAGINAS })
    expect(anotarSessao(b, id, { paginas: 3 })).toEqual({ paginaDe: null, paginaAte: null, paginas: 3, observacao: null })
    expect(colunas(id)).toEqual({ ...VAZIAS, page_count: 3 })
    const q = await estudar(30, { tipo: 'questoes' })
    anotarSessao(b, q, PAGINAS)
    expect(colunas(q)).toEqual({ ...VAZIAS, note: 'x' })
  })

  it('anotar registro de arena ou de simulado, ou que não existe, é recusado', () => {
    b.raw.prepare("insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values ('ar', 'arena', ?, ?, ?, 5, ?)").run(CONT, AGORA, HOJE, AGORA)
    b.raw.prepare("insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values ('si', 'simulado', ?, ?, ?, 5, ?)").run(CONT, AGORA, HOJE, AGORA)
    expect(() => anotarSessao(b, 'ar', PAGINAS)).toThrow('Esse registro não recebe anotação.')
    expect(() => anotarSessao(b, 'si', PAGINAS)).toThrow('Esse registro não recebe anotação.')
    expect(() => anotarSessao(b, 'nada', PAGINAS)).toThrow('Sessão não encontrada.')
  })
})

describe('SPEC 6.39: a anotação no Histórico e no detalhe do bloco', () => {
  const MES = { de: '2026-12-01', ate: '2026-12-31' }
  const linha = async (id: string) => (await listarHistorico(b, MES)).itens.find((i) => i.id === id)!
  const SEM_MUDANCA = { desfez: { reforco: false, falsoDominio: false }, reforco: null, falsoDominio: null }
  const tabelas = () => ({
    cards: b.raw.prepare('select * from meta_items order by id').all(),
    niveis: b.raw.prepare('select * from level_changes order by id').all()
  })
  /** 2 certas e 8 erradas: acerto baixo, que gera reforço. */
  const bateriaRuim = async () => {
    const e = { disciplinaId: CONT, certas: 2, erradas: 8, brancos: 0, revisouAntes: true, gabarito: 'ao_final' as const, causas: { desconhecimento: 8 }, duracaoMin: 30 }
    const { id } = await registrarBateria(b, e, AGORA)
    await reforcoDaBateria(b, id, AGORA)
    return { id, placar: { certas: 2, erradas: 8, brancos: 0, causas: { desconhecimento: 8 } } }
  }

  it('o Histórico devolve a anotação e soma as páginas', async () => {
    const a = await estudar(30, { anotacao: PAGINAS })
    await registrarTempo(b, { disciplinaId: 'informatica', duracaoMin: 30, iniciadaEm: '2026-12-13T18:00:00.000Z', tipo: 'teoria', anotacao: { paginas: 30 } }, AGORA)
    const todos = await listarHistorico(b, MES)
    expect(todos.resumo.paginas).toBe(46)
    expect(todos.itens.find((i) => i.id === a)).toMatchObject({ estudo: 'teoria', paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'x' })
    expect((await listarHistorico(b, { ...MES, disciplinaId: 'informatica' })).resumo.paginas).toBe(30)
  })

  it('o simulado não tem anotação', async () => {
    await lancarSimulado(b, { titulo: 'S1', data: HOJE, linhas: [{ disciplinaId: CONT, certas: 8, erradas: 1, brancos: 1 }] }, AGORA)
    const r = await listarHistorico(b, MES)
    expect(r.itens[0]).toMatchObject({ tipo: 'simulado', estudo: null, paginaDe: null, paginaAte: null, paginas: null, observacao: null })
    expect(r.resumo.paginas).toBe(0)
  })

  it('editar a anotação de um tempo de estudo troca as páginas e apaga a observação', async () => {
    const id = await estudar(30, { anotacao: PAGINAS })
    expect(await editarSessao(b, id, { anotacao: { paginas: 3 } }, AGORA)).toEqual(SEM_MUDANCA)
    expect(colunas(id)).toEqual({ ...VAZIAS, page_count: 3 })
    await editarSessao(b, id, { anotacao: {} }, AGORA)
    expect(colunas(id)).toEqual(VAZIAS)
  })

  it('editar outro campo sem mandar a anotação não a apaga', async () => {
    const id = await estudar(30, { anotacao: PAGINAS })
    await editarSessao(b, id, { duracaoMin: 40 }, AGORA)
    expect(colunas(id)).toEqual(CHEIAS)
  })

  it('EX-294 mudar só a observação de uma bateria não reavalia nada', async () => {
    const { id, placar } = await bateriaRuim()
    const antes = tabelas()
    expect(antes.cards).toHaveLength(1)
    // um reforço já em andamento voltaria a pendente se a bateria fosse reavaliada
    b.raw.prepare("update meta_items set concluido_min = 5 where kind = 'reinforcement'").run()
    const comAndamento = tabelas()
    expect(await editarSessao(b, id, { ...placar, anotacao: { observacao: 'y' } }, AGORA)).toEqual(SEM_MUDANCA)
    expect(tabelas()).toEqual(comAndamento)
    expect(colunas(id)).toEqual({ ...VAZIAS, note: 'y' })
  })

  it('mudar o placar e a observação juntos reavalia e grava os dois', async () => {
    const { id } = await bateriaRuim()
    const r = await editarSessao(b, id, { certas: 9, erradas: 1, brancos: 0, causas: { desconhecimento: 1 }, anotacao: { observacao: 'z' } }, AGORA)
    expect(r.desfez.reforco).toBe(true)
    expect(r.reforco).toBeNull()
    expect(tabelas().cards).toHaveLength(0)
    expect(colunas(id)).toEqual({ ...VAZIAS, note: 'z' })
  })

  it('anotação inválida na edição não muda o registro', async () => {
    const id = await estudar(30, { anotacao: PAGINAS })
    await expect(editarSessao(b, id, { duracaoMin: 50, anotacao: { paginaDe: 9 } }, AGORA)).rejects.toThrow('Informe o começo e o fim das páginas.')
    expect(colunas(id)).toEqual(CHEIAS)
    expect((await linha(id)).duracaoMin).toBe(30)
  })

  it('o detalhe do bloco traz a anotação de cada sessão', async () => {
    bloco('a', 60)
    await registrarBloco(b, { itemId: 'a', minutos: 60, terminou: true, anotacao: PAGINAS }, AGORA)
    const d = await detalheDoBloco(b, 'a', AGORA)
    expect(d.sessoes).toHaveLength(1)
    expect(d.sessoes[0]).toMatchObject({ minutos: 60, paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'x' })
  })
})
