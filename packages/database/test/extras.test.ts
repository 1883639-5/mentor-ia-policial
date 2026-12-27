// Matérias extras (desenho de 2026-12-26, seção 6): guardar, renomear e excluir.
import type { Dossie } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  acrescentarAssuntos,
  acrescentarExtras,
  ajustarCiclo,
  aplicarReforco,
  aplicarSeed,
  criarCard,
  criarPagina,
  criarPlanejamento,
  disciplinasComPeso,
  excluirAssunto,
  excluirExtra,
  excluirSessao,
  guardarDossie,
  lerCiclo,
  lerDesafios,
  lerExclusaoExtra,
  listarBlocos,
  listarDisciplinas,
  listarHistorico,
  migrar,
  planejamentoAtivo,
  registrarBateria,
  registrarBloco,
  registrarErro,
  registrarTempo,
  renomearAssunto,
  renomearExtra,
  retirarDossie,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital,
  type NovaExtra
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço' }
  ]
}
const COM_UM_A_MENOS: Edital = { ...EDITAL, topicos: EDITAL.topicos.slice(0, 1) }
const DOSSIE: Dossie = { formato: 'delogocon-dossie/1', concurso: 'conc-x', editalVersao: 'teste', topicos: [{ id: 'cont-1', incidencia: 'alta', documento: 'Dossiê Exemplo' }] }

const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const INF = 'informatica'
const CONT = 'contabilidade'
const DO_EDITAL = 'As matérias do edital não podem ser alteradas.'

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

type Linha = { id: string; kind: string; discipline_id: string | null; topic_id: string | null; scheduled_date: string | null; status: string; concluido_min: number | null; parcial: number; volta: number | null; completed_at: string | null }

const nova = (nome: string, assuntos: string[] = [], nivel = 1): NovaExtra => ({ nome, nivel, assuntos: assuntos.map((titulo) => ({ titulo, leiSeca: false })) })
const acrescentar = async (nome = 'Direito Tributário', assuntos: string[] = []): Promise<string> => (await acrescentarExtras(b, [nova(nome, assuntos)], AGORA))[0]!
const contar = (sql: string, ...args: string[]): number => (b.raw.prepare(`select count(*) as n from ${sql}`).get(...args) as { n: number }).n
const assuntosDe = (id: string) => b.raw.prepare('select id, titulo from topics where discipline_id = ? order by ordem').all(id) as { id: string; titulo: string }[]
const titulosDe = (id: string) => assuntosDe(id).map((t) => t.titulo)
const idsDosTopicos = () => (b.raw.prepare('select id from topics').all() as { id: string }[]).map((t) => t.id)
const itens = (onde: string, ...args: string[]) => b.raw.prepare(`select * from meta_items where ${onde} order by volta, day_order, id`).all(...args) as Linha[]
const card = (id: string) => itens('id = ?', id)[0]!
const extras = async () => (await listarDisciplinas(b)).filter((d) => d.extra)
const tempo = (disciplinaId: string, duracaoMin: number, topicoId: string | null = null, revisoes?: { datas: string[]; minutos: number }) =>
  registrarTempo(b, { disciplinaId, topicoId, duracaoMin, iniciadaEm: '2026-12-14T10:00:00.000Z', ...(revisoes ? { revisoes } : {}) }, AGORA)

describe('acrescentar', () => {
  it('a extra entra depois das do edital, fora dos blocos, com o nível escolhido', async () => {
    const [a, c] = await acrescentarExtras(b, [nova('  Direito   Tributário ', ['Impostos'], 2), nova('Economia')], AGORA)
    const lista = await listarDisciplinas(b)
    expect(lista.slice(-2)).toMatchObject([
      { id: a, nome: 'Direito Tributário', extra: true, itensEstimados: 0, nivelDeclarado: 2, nivelEfetivo: 2, ordem: 1000 },
      { id: c, nome: 'Economia', extra: true, nivelDeclarado: 1, nivelEfetivo: 1, ordem: 1001 }
    ])
    expect(lista.slice(0, -2).every((d) => d.extra === false)).toBe(true)
    expect((await listarBlocos(b)).map((x) => x.id)).toEqual(['I', 'II', 'III'])
  })

  it('o peso da extra é o menor entre os do edital', async () => {
    const id = await acrescentar()
    const ds = await disciplinasComPeso(b)
    expect(ds.find((d) => d.id === id)).toMatchObject({ extra: true, w: 4 / 120, nivel: 1 })
    expect(ds.find((d) => d.id === INF)).toMatchObject({ extra: false, w: 36 / 120 })
  })

  it('EX-179 nome que já está no edital é recusado', async () => {
    await expect(acrescentar('informatica')).rejects.toThrow('Informática já está no edital.')
    await acrescentar('Direito Tributário')
    await expect(acrescentar('DIREITO  TRIBUTARIO')).rejects.toThrow('Direito Tributário já foi acrescentada.')
    await expect(acrescentarExtras(b, [nova('Economia'), nova('economia')], AGORA)).rejects.toThrow('Economia já foi acrescentada.')
    expect(await extras()).toHaveLength(1)
  })

  it('nome curto, longo e 21ª extra', async () => {
    await expect(acrescentar('A')).rejects.toThrow('de 2 a 80 letras')
    await expect(acrescentar('A'.repeat(81))).rejects.toThrow('de 2 a 80 letras')
    await expect(acrescentarExtras(b, [nova('Economia'), nova('A')], AGORA)).rejects.toThrow()
    await expect(acrescentarExtras(b, [nova('Economia', [], 5)], AGORA)).rejects.toThrow('O nível deve ser de 1 a 4.')
    expect(await extras()).toEqual([])

    await acrescentarExtras(b, Array.from({ length: 19 }, (_, i) => nova(`Matéria ${i + 1}`)), AGORA)
    await expect(acrescentarExtras(b, [nova('Vigésima'), nova('Outra')], AGORA)).rejects.toThrow('Você já tem 20 matérias extras, o limite por concurso.')
    expect(await extras()).toHaveLength(19)
    await acrescentar('Vigésima')
    await expect(acrescentar('Outra')).rejects.toThrow('Você já tem 20 matérias extras, o limite por concurso.')
  })
})

describe('a carga do edital', () => {
  it('EX-178 os assuntos da extra ficam ao reabrir, e o que saiu do edital sai', async () => {
    const id = await acrescentar()
    await acrescentarAssuntos(b, id, ['Impostos', 'Taxas', 'Contribuições'], AGORA)
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    const comAssunto = itens('discipline_id = ? and topic_id is not null', id).length
    expect(comAssunto).toBeGreaterThan(0)

    await aplicarSeed(b, COM_UM_A_MENOS)
    expect(titulosDe(id)).toEqual(['Impostos', 'Taxas', 'Contribuições'])
    expect(itens('discipline_id = ? and topic_id is not null', id)).toHaveLength(comAssunto)
    expect(idsDosTopicos()).toContain('cont-1')
    expect(idsDosTopicos()).not.toContain('cont-2')
  })

  it('EX-178 também ao guardar e retirar um dossiê', async () => {
    const id = await acrescentar('Direito Tributário', ['Impostos', 'Taxas', 'Contribuições'])
    await guardarDossie(b, COM_UM_A_MENOS, DOSSIE, AGORA)
    expect(titulosDe(id)).toEqual(['Impostos', 'Taxas', 'Contribuições'])
    expect(idsDosTopicos()).not.toContain('cont-2')

    await aplicarSeed(b, EDITAL)
    await retirarDossie(b, COM_UM_A_MENOS)
    expect(titulosDe(id)).toEqual(['Impostos', 'Taxas', 'Contribuições'])
    expect(idsDosTopicos()).not.toContain('cont-2')
  })
})

describe('assuntos', () => {
  it('EX-183 colar 5 linhas, uma vazia e uma repetida', async () => {
    const id = await acrescentar()
    expect(await acrescentarAssuntos(b, id, ['Impostos', '  ', 'Taxas', ' IMPOSTOS ', 'Contribuições'], AGORA)).toEqual({ entraram: 3, repetidos: 1 })
    expect(titulosDe(id)).toEqual(['Impostos', 'Taxas', 'Contribuições'])
    expect(await acrescentarAssuntos(b, id, ['taxas', 'Empréstimos'], AGORA)).toEqual({ entraram: 1, repetidos: 1 })
    expect(titulosDe(id)).toEqual(['Impostos', 'Taxas', 'Contribuições', 'Empréstimos'])
  })

  it('linha com 201 letras ou o 301º assunto', async () => {
    const id = await acrescentar()
    await expect(acrescentarAssuntos(b, id, ['Impostos', 'x'.repeat(201)], AGORA)).rejects.toThrow('200 letras')
    expect(titulosDe(id)).toEqual([])
    expect(await acrescentarAssuntos(b, id, Array.from({ length: 299 }, (_, i) => `Assunto ${i + 1}`), AGORA)).toEqual({ entraram: 299, repetidos: 0 })
    await expect(acrescentarAssuntos(b, id, ['Mais um', 'Mais dois'], AGORA)).rejects.toThrow('300 assuntos')
    expect(titulosDe(id)).toHaveLength(299)
    await expect(acrescentarExtras(b, [nova('Economia', Array.from({ length: 301 }, (_, i) => `Assunto ${i + 1}`))], AGORA)).rejects.toThrow('300 assuntos')
    expect(await extras()).toHaveLength(1)
  })

  it('título copiado de um edital entra inteiro; o limite de letras é só do que a pessoa digita', async () => {
    const longo = `Legislação de trânsito: ${'resoluções do Contran, '.repeat(30)}e alterações`
    expect(longo.length).toBeGreaterThan(548)
    const id = await acrescentar('Legislação de Trânsito', [longo, 'Infrações'])
    expect(titulosDe(id)).toEqual([longo, 'Infrações'])

    await expect(acrescentarAssuntos(b, id, ['x'.repeat(201)], AGORA)).rejects.toThrow('200 letras')
    await expect(renomearAssunto(b, assuntosDe(id)[1]!.id, 'x'.repeat(201))).rejects.toThrow('de 1 a 200 letras')
    expect(titulosDe(id)).toEqual([longo, 'Infrações'])
  })

  it('só extra pode ser renomeada ou excluída', async () => {
    await expect(renomearExtra(b, CONT, 'Outra')).rejects.toThrow(DO_EDITAL)
    await expect(excluirExtra(b, CONT, AGORA)).rejects.toThrow(DO_EDITAL)
    await expect(lerExclusaoExtra(b, CONT)).rejects.toThrow(DO_EDITAL)
    await expect(acrescentarAssuntos(b, CONT, ['Novo'], AGORA)).rejects.toThrow(DO_EDITAL)
    await expect(renomearAssunto(b, 'cont-1', 'Outro')).rejects.toThrow(DO_EDITAL)
    await expect(excluirAssunto(b, 'cont-1')).rejects.toThrow(DO_EDITAL)
    expect(titulosDe(CONT)).toEqual(['Escrituração', 'Balanço'])
  })

  it('renomear segue as regras do nome', async () => {
    const id = await acrescentar('Direito Tributario', ['Impostos', 'Taxas'])
    await acrescentar('Economia')
    await renomearExtra(b, id, ' Direito Tributário ')
    expect((await extras())[0]!.nome).toBe('Direito Tributário')
    await expect(renomearExtra(b, id, 'economia')).rejects.toThrow('Economia já foi acrescentada.')
    await expect(renomearExtra(b, id, 'INFORMATICA')).rejects.toThrow('Informática já está no edital.')
    await expect(renomearExtra(b, id, ' ')).rejects.toThrow('de 2 a 80 letras')

    const [impostos] = assuntosDe(id)
    await renomearAssunto(b, impostos!.id, ' Impostos  federais ')
    expect(titulosDe(id)).toEqual(['Impostos federais', 'Taxas'])
    await expect(renomearAssunto(b, impostos!.id, ' ')).rejects.toThrow('de 1 a 200 letras')
    await expect(renomearAssunto(b, impostos!.id, 'x'.repeat(201))).rejects.toThrow('de 1 a 200 letras')
    await expect(renomearAssunto(b, impostos!.id, 'TAXAS')).rejects.toThrow('Esta matéria já tem o assunto Taxas.')
  })

  it('assunto com estudo, erro, card ou Bizu não sai', async () => {
    const id = await acrescentar('Direito Tributário', ['Estudo', 'Erro', 'Card', 'Bizu', 'Livre'])
    const [estudo, erro, flashcard, bizu, livre] = assuntosDe(id).map((t) => t.id) as [string, string, string, string, string]
    await tempo(id, 30, estudo)
    await registrarErro(b, { disciplinaId: id, topicoId: erro, motivo: 'chute', enunciado: 'Questão' }, AGORA)
    await criarCard(b, { tipo: 'pergunta_resposta', frente: 'Frente', verso: 'Verso', criadoPor: 'manual', disciplinaId: id, topicoId: flashcard }, AGORA)
    await criarPagina(b, bizu, {}, AGORA)
    for (const t of [estudo, erro, flashcard, bizu]) await expect(excluirAssunto(b, t)).rejects.toThrow('Este assunto já tem registro. Você pode renomear.')

    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    b.raw.prepare('update meta_items set topic_id = null where topic_id = ?').run(livre)
    const pendente = itens("discipline_id = ? and status = 'pendente'", id)[0]!
    b.raw.prepare('update meta_items set topic_id = ? where id = ?').run(livre, pendente.id)
    await excluirAssunto(b, livre)
    expect(titulosDe(id)).toEqual(['Estudo', 'Erro', 'Card', 'Bizu'])
    expect(card(pendente.id)).toMatchObject({ status: 'pendente', topic_id: null })
  })
})

describe('excluir matéria', () => {
  it('EX-180 sem registro: some com os assuntos', async () => {
    const id = await acrescentar('Direito Tributário', ['Impostos', 'Taxas'])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    const blocos = itens("discipline_id = ? and status = 'pendente'", id).length
    expect(blocos).toBeGreaterThan(0)
    expect(await lerExclusaoExtra(b, id)).toEqual({ nome: 'Direito Tributário', apaga: true, unica: false, blocos, reforcos: 0, revisoes: 0, assuntos: 2, minutos: 0, bizus: 0, erros: 0, cards: 0 })

    expect(await excluirExtra(b, id, AGORA)).toEqual({ blocos })
    expect(contar('disciplines where id = ?', id)).toBe(0)
    expect(contar('topics where discipline_id = ?', id)).toBe(0)
    expect(contar('meta_items where discipline_id = ?', id)).toBe(0)
  })

  it('EX-180 com 2h: o histórico fica e o mesmo nome a traz de volta', async () => {
    const id = await acrescentar('Administração Pública', ['Licitações', 'Orçamento'])
    await tempo(id, 120, assuntosDe(id)[0]!.id)
    expect(await lerExclusaoExtra(b, id)).toMatchObject({ apaga: false, minutos: 120, assuntos: 2 })
    await excluirExtra(b, id, AGORA)

    const historico = async () => (await listarHistorico(b, { de: HOJE, ate: HOJE })).itens.map((i) => [i.disciplina, i.topico, i.duracaoMin])
    expect(await historico()).toEqual([['Administração Pública', 'Licitações', 120]])
    expect((await listarDisciplinas(b)).map((d) => d.id)).not.toContain(id)
    expect((await disciplinasComPeso(b)).map((d) => d.id)).not.toContain(id)
    await expect(excluirExtra(b, id, AGORA)).rejects.toThrow('Matéria não encontrada.')

    expect(await acrescentarExtras(b, [nova('ADMINISTRACAO publica', ['licitacoes', 'Improbidade'], 3)], AGORA)).toEqual([id])
    expect(await extras()).toMatchObject([{ id, nome: 'Administração Pública', nivelDeclarado: 3, nivelEfetivo: 3 }])
    expect(titulosDe(id)).toEqual(['Licitações', 'Orçamento', 'Improbidade'])
    expect(await historico()).toHaveLength(1)
  })

  it('erro, card e Bizu também contam como registro', async () => {
    const [a, c, d] = (await acrescentarExtras(b, [nova('Economia'), nova('Auditoria'), nova('Arquivologia', ['Gestão'])], AGORA)) as [string, string, string]
    await registrarErro(b, { disciplinaId: a, motivo: 'chute', enunciado: 'Questão' }, AGORA)
    await criarCard(b, { tipo: 'pergunta_resposta', frente: 'Frente', verso: 'Verso', criadoPor: 'manual', disciplinaId: c }, AGORA)
    await criarPagina(b, assuntosDe(d)[0]!.id, {}, AGORA)
    expect(await lerExclusaoExtra(b, a)).toMatchObject({ apaga: false, erros: 1, cards: 0, bizus: 0 })
    expect(await lerExclusaoExtra(b, c)).toMatchObject({ apaga: false, erros: 0, cards: 1, bizus: 0 })
    expect(await lerExclusaoExtra(b, d)).toMatchObject({ apaga: false, erros: 0, cards: 0, bizus: 1 })
    for (const id of [a, c, d]) await excluirExtra(b, id, AGORA)
    expect(await extras()).toEqual([])
    expect(contar('disciplines where excluida = 1')).toBe(3)
  })

  it('o nome de uma extra excluída com registro não vai para outra', async () => {
    const id = await acrescentar('Economia')
    await tempo(id, 60)
    await excluirExtra(b, id, AGORA)
    const outra = await acrescentar('Auditoria')
    await expect(renomearExtra(b, outra, 'economia')).rejects.toThrow('Economia foi excluída e tem registros. Acrescente de novo para trazê-la de volta.')
  })

  it('card pendente com estudo parcial', async () => {
    const id = await acrescentar()
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    const r = await aplicarReforco(b, { disciplinaId: id, topicoId: null, nivel: 'medio', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
    await registrarBloco(b, { itemId: r.id, minutos: 10, terminou: false }, AGORA)
    expect(card(r.id)).toMatchObject({ status: 'pendente', concluido_min: 10 })
    await excluirExtra(b, id, AGORA)
    expect(card(r.id)).toMatchObject({ status: 'nao_cumprido', concluido_min: 10, scheduled_date: HOJE })
    expect(itens("discipline_id = ? and status = 'pendente'", id)).toEqual([])

    await acrescentar()
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    const doCiclo = itens("discipline_id = ? and volta = 1", id)[0]!
    const { sessaoId } = await registrarBloco(b, { itemId: doCiclo.id, minutos: 20, terminou: false }, AGORA)
    expect(card(doCiclo.id)).toMatchObject({ status: 'pendente', concluido_min: 20 })
    await excluirExtra(b, id, AGORA)
    expect(card(doCiclo.id)).toMatchObject({ status: 'concluido', parcial: 1, concluido_min: 20, scheduled_date: HOJE, completed_at: AGORA })
    const ciclo = (await lerCiclo(b, AGORA))!
    expect(ciclo.volta).toBe(1)
    expect(ciclo.sequencia.find((s) => s.status === 'proxima')!.disciplinaId).toBe(INF)
    expect(ciclo.hoje.every((s) => s.disciplinaId === INF)).toBe(true)

    // apagar o estudo no Histórico não devolve o card de uma matéria que saiu
    await excluirSessao(b, sessaoId, AGORA)
    expect(card(doCiclo.id).status).toBe('nao_cumprido')
    expect((await lerCiclo(b, AGORA))!.hoje.every((s) => s.disciplinaId === INF)).toBe(true)
  })

  it('no Ciclo, o que já foi feito na volta continua com o nome, fora do ajuste', async () => {
    const id = await acrescentar()
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    const feito = itens('discipline_id = ? and volta = 1', id)[0]!
    await registrarBloco(b, { itemId: feito.id, minutos: 60, terminou: true }, AGORA)
    expect((await lerCiclo(b, AGORA))!.resumo.map((r) => r.noPlano)).toEqual([true, true])
    await excluirExtra(b, id, AGORA)

    const { resumo } = (await lerCiclo(b, AGORA))!
    expect(resumo.find((r) => r.disciplinaId === id)).toMatchObject({ disciplina: 'Direito Tributário', noPlano: false, feitoMin: 60, status: 'fechada' })
    const doPlano = resumo.filter((r) => r.noPlano)
    expect(doPlano.map((r) => r.disciplinaId)).toEqual([INF])
    // a janela "Ajustar a volta" envia só as do planejamento
    await ajustarCiclo(b, Object.fromEntries(doPlano.map((r) => [r.disciplinaId, 120])), AGORA)
    const depois = (await lerCiclo(b, AGORA))!.resumo
    expect(depois.find((r) => r.disciplinaId === INF)!.previstoMin).toBe(120)
    expect(depois.find((r) => r.disciplinaId === id)).toMatchObject({ disciplina: 'Direito Tributário', feitoMin: 60 })
  })

  it('no Ciclo, se só faltava a excluída, a volta seguinte começa sem ela', async () => {
    const id = await acrescentar()
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [INF, id] }, AGORA)
    for (const x of itens('volta = 1 and discipline_id = ?', INF)) if (card(x.id).status === 'pendente') await registrarBloco(b, { itemId: x.id, minutos: 60, terminou: true }, AGORA)
    expect((await lerCiclo(b, AGORA))!.volta).toBe(1)
    await excluirExtra(b, id, AGORA)
    expect((await planejamentoAtivo(b))!.voltaAtual).toBe(2)
    const segunda = itens('volta = 2')
    expect(segunda.length).toBeGreaterThan(0)
    expect(segunda.every((x) => x.discipline_id === INF)).toBe(true)
  })

  it('única do planejamento', async () => {
    const id = await acrescentar('Direito Tributário', ['Impostos'])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [id] }, AGORA)
    const antes = itens('1 = 1')
    expect(await lerExclusaoExtra(b, id)).toMatchObject({ unica: true })
    await expect(excluirExtra(b, id, AGORA)).rejects.toThrow('É a única matéria do planejamento em uso. Crie outro planejamento antes de excluir.')
    expect(itens('1 = 1')).toEqual(antes)
    expect(await extras()).toHaveLength(1)
    expect((await planejamentoAtivo(b))!.disciplinas).toEqual([id])
  })

  it('sai do planejamento em uso', async () => {
    const id = await acrescentar('Direito Tributário', ['Impostos', 'Taxas'])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [INF, CONT, id], blocos: { [INF]: 5, [CONT]: 4, [id]: 3 } }, AGORA)
    await tempo(id, 40, null, { datas: ['2026-12-20', '2026-12-27'], minutos: 20 })
    await aplicarReforco(b, { disciplinaId: id, topicoId: null, nivel: 'leve', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
    const outras = () => itens('discipline_id is not ?', id).map((x) => [x.id, x.scheduled_date, x.status])
    const antes = outras()
    const blocos = itens("discipline_id = ? and status = 'pendente' and kind = 'activity' and revisao_marcada = 0", id).length
    expect(blocos).toBeGreaterThan(0)
    expect(await lerExclusaoExtra(b, id)).toMatchObject({ apaga: false, unica: false, blocos, reforcos: 1, revisoes: 2, minutos: 40 })

    expect(await excluirExtra(b, id, AGORA)).toEqual({ blocos })
    expect(await planejamentoAtivo(b)).toMatchObject({ disciplinas: [INF, CONT], blocos: { [INF]: 5, [CONT]: 4 } })
    expect(itens("discipline_id = ? and status = 'pendente'", id)).toEqual([])
    expect(outras()).toEqual(antes)
  })

  it('sai dos ajustes da volta', async () => {
    const id = await acrescentar()
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [INF, id], voltaMin: { [INF]: 120, [id]: 60 } }, AGORA)
    await excluirExtra(b, id, AGORA)
    expect(await planejamentoAtivo(b)).toMatchObject({ disciplinas: [INF], voltaMin: { [INF]: 120 } })
  })

  it('teoria e questões do mesmo bloco contam como um', async () => {
    const id = await acrescentar('Direito Tributário', ['Impostos', 'Taxas'])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [INF, id], blocoMin: 120 }, AGORA)
    const cards = b.raw.prepare("select grupo from meta_items where discipline_id = ? and status = 'pendente'").all(id) as { grupo: number }[]
    const grupos = new Set(cards.map((x) => x.grupo)).size
    expect(cards.length).toBeGreaterThan(grupos)
    expect((await lerExclusaoExtra(b, id)).blocos).toBe(grupos)
  })

  it('com bateria recente, os desafios da semana abrem depois da exclusão', async () => {
    const id = await acrescentar()
    await registrarBateria(b, { disciplinaId: id, certas: 5, erradas: 5, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { falta_atencao: 5 }, duracaoMin: 30 }, AGORA)
    await excluirExtra(b, id, AGORA)
    await salvarConfig(b, { onboardingConcluido: true })
    expect((await lerDesafios(b, AGORA)).atual?.desafio.disciplinaId).not.toBe(id)
  })
})
