// SPEC 6.40: situação do assunto e edição dos assuntos da matéria.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { abrirBanco, acrescentarAssuntos, aplicarSeed, criarPlanejamento, definirSituacao, excluirAssunto, lerPlanejamento, migrar, parametrosDe, progressoEdital, restaurarAssunto, salvarConfig, salvarDisponibilidade, salvarNiveis, topicosParaMeta, type Banco, type Edital } from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço' }
  ]
}
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const CONT = 'contabilidade'

let b: Banco
beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: HOJE })
})
afterEach(() => b.fechar())

let blocos = 0
const inserirBloco = (topicoId: string, campos: { tipo?: string; status?: string; concluidoEm?: string | null; daPessoa?: number; revisaoMarcada?: number; disciplina?: string } = {}): string => {
  const id = `bloco-${++blocos}`
  b.raw
    .prepare("insert into meta_items (id, kind, activity_type, discipline_id, topic_id, duration_min, status, created_at, completed_at, da_pessoa, revisao_marcada) values (?, 'activity', ?, ?, ?, 60, ?, ?, ?, ?, ?)")
    .run(id, campos.tipo ?? 'teoria', campos.disciplina ?? CONT, topicoId, campos.status ?? 'pendente', AGORA, campos.concluidoEm ?? null, campos.daPessoa ?? 0, campos.revisaoMarcada ?? 0)
  return id
}
const concluirTeoria = (topicoId: string, em: string) => inserirBloco(topicoId, { status: 'concluido', concluidoEm: em })
const materia = async (id: string) => (await progressoEdital(b)).find((d) => d.id === id)!
const topico = async (id: string) => (await materia(CONT)).topicos.find((t) => t.id === id)!

describe('situação gravada', () => {
  it('EX-301 Finalizado marcado: 40% e a marca Estudo', async () => {
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    expect(await topico('cont-1')).toMatchObject({ situacao: 'finalizado', situacaoAutomatica: 'nao_iniciado', situacaoMarcada: true, estudo: true, pct: 0.4 })
  })
  it('EX-302 Não iniciado depois da teoria: 0%', async () => {
    concluirTeoria('cont-1', '2026-12-10T13:00:00.000Z')
    await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
    expect(await topico('cont-1')).toMatchObject({ situacao: 'nao_iniciado', estudo: false, pct: 0 })
  })
  it('escolher o automático apaga a marca gravada', async () => {
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
    expect(b.raw.prepare("select situacao_usuario as s, situacao_em as em from topics where id = 'cont-1'").get()).toEqual({ s: null, em: null })
  })
  it('assunto que não existe', async () => {
    await expect(definirSituacao(b, 'x', 'iniciado', AGORA)).rejects.toThrow('Tópico não encontrado.')
  })
})

const bloco = (id: string) => b.raw.prepare('select topic_id as t from meta_items where id = ?').get(id) as { t: string | null } | undefined
const ids = async () => (await materia(CONT)).topicos.map((t) => t.id)

describe('acrescentar, excluir e restaurar', () => {
  it('EX-304 acrescentado no edital entra no fim, marcado como da pessoa', async () => {
    expect(await acrescentarAssuntos(b, CONT, ['Juros'], AGORA)).toEqual({ entraram: 1, repetidos: 0 })
    expect((await materia(CONT)).topicos.at(-1)).toMatchObject({ titulo: 'Juros', daPessoa: true })
  })
  it('EX-305 excluir do edital guarda; restaurar traz de volta', async () => {
    expect(await excluirAssunto(b, 'cont-1', AGORA)).toEqual({ guardado: true })
    expect(await ids()).toEqual(['cont-2'])
    expect((await materia(CONT)).excluidos).toEqual([{ id: 'cont-1', titulo: 'Escrituração', daPessoa: false }])
    await restaurarAssunto(b, 'cont-1')
    expect(await ids()).toEqual(['cont-1', 'cont-2'])
  })
  it('EX-306 acrescentado sem registro é apagado de vez', async () => {
    await acrescentarAssuntos(b, CONT, ['Juros'], AGORA)
    const juros = (await materia(CONT)).topicos.at(-1)!.id
    expect(await excluirAssunto(b, juros, AGORA)).toEqual({ guardado: false })
    expect((await materia(CONT)).excluidos).toEqual([])
    expect(b.raw.prepare("select count(*) as n from topics where titulo = 'Juros'").get()).toEqual({ n: 0 })
  })
  it('acrescentado com registro fica nos excluídos', async () => {
    await acrescentarAssuntos(b, CONT, ['Juros'], AGORA)
    const juros = (await materia(CONT)).topicos.at(-1)!.id
    concluirTeoria(juros, AGORA)
    expect(await excluirAssunto(b, juros, AGORA)).toEqual({ guardado: true })
    expect((await materia(CONT)).excluidos).toEqual([{ id: juros, titulo: 'Juros', daPessoa: true }])
  })
  it('EX-307 título de um excluído restaura o antigo', async () => {
    await excluirAssunto(b, 'cont-1', AGORA)
    expect(await acrescentarAssuntos(b, CONT, ['escrituração'], AGORA)).toEqual({ entraram: 1, repetidos: 0 })
    expect(await ids()).toEqual(['cont-1', 'cont-2'])
    expect(b.raw.prepare("select count(*) as n from topics where discipline_id = 'contabilidade'").get()).toEqual({ n: 2 })
  })
  it('EX-308 reabrir não apaga o acrescentado, não devolve o excluído, nem perde a marca', async () => {
    await acrescentarAssuntos(b, CONT, ['Juros'], AGORA)
    await excluirAssunto(b, 'cont-1', AGORA)
    await definirSituacao(b, 'cont-2', 'finalizado', AGORA)
    await aplicarSeed(b, EDITAL)
    const m = await materia(CONT)
    expect(m.topicos.map((t) => t.titulo)).toEqual(['Balanço', 'Juros'])
    expect(m.excluidos.map((t) => t.id)).toEqual(['cont-1'])
    expect(m.topicos[0]).toMatchObject({ situacao: 'finalizado', situacaoMarcada: true })
  })
  it('EX-309 pendentes perdem o assunto; a revisão marcada sai', async () => {
    const teoria = inserirBloco('cont-1')
    const revisao = inserirBloco('cont-1', { tipo: 'revisao', revisaoMarcada: 1 })
    const feito = concluirTeoria('cont-1', AGORA)
    await excluirAssunto(b, 'cont-1', AGORA)
    expect(bloco(teoria)).toEqual({ t: null })
    expect(bloco(revisao)).toBeUndefined()
    expect(bloco(feito)).toEqual({ t: 'cont-1' })
  })
})

const meta = async (id: string) => (await topicosParaMeta(b, await parametrosDe(b))).find((t) => t.id === id)
const tiposDe = (disciplina: string) =>
  new Set((b.raw.prepare("select activity_type as t from meta_items where discipline_id = ? and kind = 'activity' and status = 'pendente'").all(disciplina) as { t: string }[]).map((x) => x.t))
const excluirTudo = async () => {
  for (const id of ['cont-1', 'cont-2']) await excluirAssunto(b, id, AGORA)
}

describe('a fila do Mentor', () => {
  it('EX-310 Finalizado marcado conta como visto no dia da marca', async () => {
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    expect(await meta('cont-1')).toMatchObject({ teoriaConcluidaEm: HOJE })
  })
  it('EX-311 Não iniciado depois da teoria volta à fila', async () => {
    concluirTeoria('cont-1', '2026-12-10T13:00:00.000Z')
    expect(await meta('cont-1')).toMatchObject({ teoriaConcluidaEm: '2026-12-10' })
    await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
    expect(await meta('cont-1')).toMatchObject({ teoriaConcluidaEm: null })
  })
  it('marcado Não iniciado, a lei seca antiga também não conta', async () => {
    inserirBloco('cont-1', { tipo: 'lei_seca', status: 'concluido', concluidoEm: '2026-12-10T13:00:00.000Z' })
    expect(await meta('cont-1')).toMatchObject({ teoriaConcluidaEm: '2026-12-10' })
    await definirSituacao(b, 'cont-1', 'iniciado', AGORA)
    // a lei seca não finaliza o assunto: escolher "iniciado" é o automático e não marca
    await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
    expect(await meta('cont-1')).toMatchObject({ teoriaConcluidaEm: null })
  })
  it('EX-312 excluído sai da fila e não trava o dependente', async () => {
    b.raw.prepare("insert into topic_prereqs (topic_id, prereq_id) values ('cont-2', 'cont-1')").run()
    await excluirAssunto(b, 'cont-1', AGORA)
    expect(await meta('cont-1')).toBeUndefined()
    expect(await meta('cont-2')).toMatchObject({ prereqs: [] })
  })
  it('EX-313 o bloco de teoria já programado fica, sem o assunto', async () => {
    const doMentor = inserirBloco('cont-1')
    const daPessoa = inserirBloco('cont-1', { daPessoa: 1 })
    const questoes = inserirBloco('cont-1', { tipo: 'questoes' })
    const comEstudo = inserirBloco('cont-1')
    b.raw.prepare('update meta_items set concluido_min = 20 where id = ?').run(comEstudo)
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    expect(bloco(doMentor)).toEqual({ t: null })
    for (const id of [daPessoa, questoes, comEstudo]) expect(bloco(id)).toEqual({ t: 'cont-1' })
  })
  it('EX-313 no Ciclo, o bloco de teoria da volta em curso também perde o assunto', async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [CONT] }, AGORA)
    const comAssunto = () => b.raw.prepare("select count(*) as n from meta_items where volta is not null and topic_id = 'cont-1' and activity_type in ('teoria', 'mapeamento', 'lei_seca') and status in ('pendente', 'adiado')").get() as { n: number }
    expect(comAssunto().n).toBeGreaterThan(0)
    await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
    expect(comAssunto()).toEqual({ n: 0 })
  })
  it('EX-314 Ciclo: matéria com todos excluídos alterna teoria e questões', async () => {
    await excluirTudo()
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [CONT] }, AGORA)
    expect([...tiposDe(CONT)].sort()).toEqual(['mapeamento', 'questoes'])
    expect(b.raw.prepare('select count(*) as n from meta_items where topic_id is not null').get()).toEqual({ n: 0 })
  })
  it('Cronograma: matéria com todos excluídos não fica só no estudo, mesmo com um bloco por semana', async () => {
    await excluirTudo()
    await salvarDisponibilidade(b, [120, 0, 0, 0, 0, 0, 0]) // um bloco de estudo por semana
    await salvarConfig(b, { diasCronograma: 14 })
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [CONT] }, AGORA)
    expect(tiposDe(CONT)).toContain('questoes')
  })
  it('a contagem de assuntos do planejamento ignora os excluídos', async () => {
    await excluirAssunto(b, 'cont-1', AGORA)
    expect((await lerPlanejamento(b, AGORA)).disciplinas.find((d) => d.id === CONT)!.assuntos).toBe(1)
  })
})
