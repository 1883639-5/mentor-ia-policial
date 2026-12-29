// Subir edital (desenho de 2026-12-27, seções 6 e 8): o edital da pessoa dentro do banco do concurso dela.
import { montarConcurso, type EditalDaPessoa } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  acrescentarExtras,
  aplicarSeed,
  corrigirConcursoDaPessoa,
  criarPagina,
  criarPlanejamento,
  excluirAssunto,
  guardarConcursoDaPessoa,
  lancarSimulado,
  lerConcursoDaPessoa,
  lerConfig,
  listarBlocos,
  listarDisciplinas,
  migrar,
  painelBenchmark,
  planejamentoAtivo,
  prepararBanco,
  presosAoEstudo,
  projecaoRecente,
  registrarTempo,
  resumoBriefing,
  resumoDaExclusao,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  salvarNotaCorte,
  type Banco,
  type Edital
} from '../src/index'

const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const DEPOIS = '2026-12-14T14:00:00.000Z'
const HOJE = '2026-12-14'

const num = (valor: number | null) => ({ valor, pagina: null, situacao: 'confere' as const })
/** m1 Português (a11, a12), m2 Direito Penal (a21, a22) e m3 Informática (a31, a32) */
function exemplo(mais: Partial<EditalDaPessoa> = {}): EditalDaPessoa {
  const materia = (n: number, nome: string, assuntos: string[]) => ({
    id: `m${n}`,
    nome,
    questoes: num(null),
    situacao: 'confere' as const,
    sobras: [],
    assuntos: assuntos.map((titulo, i) => ({ id: `a${n}${i + 1}`, titulo, pagina: 1, leiSeca: false, situacao: 'confere' as const }))
  })
  return {
    cargo: 'Perito Criminal',
    instituicao: 'Polícia Científica',
    banca: null,
    formato: 'me',
    total: num(60),
    pesos: null,
    blocos: [
      {
        id: 'I',
        nome: '',
        questoes: num(null),
        materias: [materia(1, 'Português', ['Crase', 'Regência']), materia(2, 'Direito Penal', ['Dolo', 'Culpa']), materia(3, 'Informática', ['Redes', 'Nuvem'])]
      }
    ],
    proximo: 100,
    ...mais
  }
}
const mudar = (f: (e: EditalDaPessoa) => void, de = exemplo()): EditalDaPessoa => {
  const e = structuredClone(de)
  f(e)
  return e
}
const semMateria = (id: string) => mudar((e) => (e.blocos[0]!.materias = e.blocos[0]!.materias.filter((m) => m.id !== id)))
const semAssunto = (id: string) => mudar((e) => e.blocos[0]!.materias.forEach((m) => (m.assuntos = m.assuntos.filter((a) => a.id !== id))))
/** dois blocos sem total: Português no I, as outras no II */
const doisBlocos = (total: number | null) =>
  mudar((e) => {
    const [a, ...resto] = e.blocos[0]!.materias
    e.total = num(total)
    e.blocos = [
      { ...e.blocos[0]!, materias: [a!] },
      { id: 'II', nome: '', questoes: num(null), materias: resto }
    ]
  })

let b: Banco
beforeEach(() => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
})
afterEach(() => b.fechar())

const preparar = async (e = exemplo()) => {
  await guardarConcursoDaPessoa(b, e, AGORA)
  await salvarNiveis(b, Object.fromEntries(e.blocos.flatMap((x) => x.materias).map((m) => [m.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: HOJE })
}
const planejar = (disciplinas = ['m1', 'm2', 'm3']) => criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas }, AGORA)
const tempo = (disciplinaId: string, duracaoMin: number, topicoId: string | null = null) =>
  registrarTempo(b, { disciplinaId, topicoId, duracaoMin, iniciadaEm: '2026-12-14T10:00:00.000Z' }, AGORA)
const linhas = <T>(sql: string, ...p: unknown[]) => b.raw.prepare(sql).all(...p) as T[]
const topicos = () => linhas<{ id: string; titulo: string }>('select id, titulo from topics order by id')
const cards = () => linhas<object>('select id, discipline_id, topic_id, kind, status, scheduled_date, volta, day_order from meta_items order by id')

describe('guardar e ler', () => {
  it('guarda, semeia as matérias e lê de volta', async () => {
    await guardarConcursoDaPessoa(b, exemplo(), AGORA)
    expect(lerConcursoDaPessoa(b.raw)).toEqual({ edital: exemplo(), criadoEm: AGORA, atualizadoEm: AGORA })
    expect((await listarDisciplinas(b)).map((d) => [d.id, d.nome, d.itensEstimados])).toEqual([
      ['m1', 'Português', 20],
      ['m2', 'Direito Penal', 20],
      ['m3', 'Informática', 20]
    ])
    expect(await lerConfig(b)).toMatchObject({ itensProva: 60, formatoPadrao: 'me', editalVersao: AGORA, prova: { total: true, porBloco: true } })
  })
  it('banco sem a tabela, vaga vazia e concurso do app: null', async () => {
    const vazio = abrirBanco(':memory:')
    expect(lerConcursoDaPessoa(vazio.raw)).toBeNull()
    vazio.fechar()
    expect(lerConcursoDaPessoa(b.raw)).toBeNull()
    await prepararBanco(b, { edital: edital as Edital, agora: AGORA })
    expect(lerConcursoDaPessoa(b.raw)).toBeNull()
  })
  it('concurso do app: a prova conta como completa, mesmo num banco que já existia', async () => {
    await aplicarSeed(b, edital as Edital)
    b.raw.prepare("delete from settings where key = 'prova'").run()
    await aplicarSeed(b, edital as Edital)
    expect((await lerConfig(b)).prova).toEqual({ total: true, porBloco: true })
  })
  it('com item para conferir não grava', async () => {
    const ruim = mudar((e) => (e.blocos[0]!.materias[0]!.assuntos[0]!.situacao = 'conferir'))
    await expect(guardarConcursoDaPessoa(b, ruim, AGORA)).rejects.toThrow('Português: 1 assunto para conferir.')
    expect(lerConcursoDaPessoa(b.raw)).toBeNull()
  })
})

describe('corrigir o edital', () => {
  it('EX-196', async () => {
    await preparar()
    await tempo('m2', 120, 'a21')
    await corrigirConcursoDaPessoa(b, mudar((e) => (e.blocos[0]!.materias[1]!.assuntos[0]!.titulo = 'Dolo eventual')), DEPOIS)
    expect(topicos()).toContainEqual({ id: 'a21', titulo: 'Dolo eventual' })
    expect(linhas("select sum(duration_min) as min from study_sessions where topic_id = 'a21'")).toEqual([{ min: 120 }])
    const antes = lerConcursoDaPessoa(b.raw)
    await expect(corrigirConcursoDaPessoa(b, semAssunto('a21'), DEPOIS)).rejects.toThrow('Este assunto já tem registro. Você pode renomear.')
    expect(lerConcursoDaPessoa(b.raw)).toEqual(antes)
    expect(antes).toMatchObject({ criadoEm: AGORA, atualizadoEm: DEPOIS })
  })
  it('matéria com estudo não sai; sem estudo, sai com os assuntos, os cards e o lugar no planejamento', async () => {
    await preparar()
    await planejar()
    await tempo('m2', 30)
    await expect(corrigirConcursoDaPessoa(b, semMateria('m2'), DEPOIS)).rejects.toThrow('Direito Penal já tem registro. Você pode renomear.')
    expect(linhas("select id from meta_items where discipline_id = 'm3'").length).toBeGreaterThan(0)
    await corrigirConcursoDaPessoa(b, semMateria('m3'), DEPOIS)
    expect((await listarDisciplinas(b)).map((d) => [d.id, d.itensEstimados])).toEqual([['m1', 30], ['m2', 30]])
    expect(topicos().map((t) => t.id)).toEqual(['a11', 'a12', 'a21', 'a22'])
    expect(linhas("select id from meta_items where discipline_id = 'm3'")).toEqual([])
    expect((await planejamentoAtivo(b))!.disciplinas).toEqual(['m1', 'm2'])
  })
  it('o desafio de uma matéria que sai é retirado', async () => {
    await preparar()
    b.raw.prepare("insert into desafios (id, semana, dados_json, status, criado_em) values ('d-m3', '2026-12-13', '{\"disciplinaId\":\"m3\"}', 'oferta', ?)").run(AGORA)
    await corrigirConcursoDaPessoa(b, semMateria('m3'), DEPOIS)
    expect(linhas("select status from desafios where id = 'd-m3'")).toEqual([{ status: 'recusado' }])
  })
  // cumprido e ainda não encerrado: nenhuma tela leu entre o que cumpriu e a retirada
  const aceito = (dados: object) =>
    b.raw
      .prepare("insert into desafios (id, semana, dados_json, status, criado_em, aceito_em, termina_em) values ('d', '2026-12-13', ?, 'aceito', ?, ?, '2026-12-20')")
      .run(JSON.stringify({ alvo: 1, acerto: null, ...dados }), AGORA, AGORA)
  const finalizar = (id: string) => b.raw.prepare("update topics set situacao_usuario = 'finalizado', situacao_em = ? where id = ?").run(AGORA, id)
  const situacao = () => linhas("select status from desafios where id = 'd'")

  it('6.25: a varredura já cumprida rende o brevê, mesmo que outra matéria da lista saia do concurso', async () => {
    await preparar()
    aceito({ tipo: 'varredura', ids: ['m1', 'm3'], porItemMin: 30 })
    await tempo('m1', 30)
    await corrigirConcursoDaPessoa(b, semMateria('m3'), DEPOIS)
    expect(situacao()).toEqual([{ status: 'cumprido' }])
  })
  it('6.25: a bandeira já cumprida rende o brevê, mesmo que outro assunto da lista saia do concurso', async () => {
    await preparar()
    aceito({ tipo: 'bandeira', ids: ['a11', 'a12'] })
    finalizar('a12')
    await corrigirConcursoDaPessoa(b, semAssunto('a11'), DEPOIS)
    expect(situacao()).toEqual([{ status: 'cumprido' }])
  })
  it('6.25: a bandeira já cumprida rende o brevê, mesmo que o assunto dela seja excluído na tela', async () => {
    await preparar()
    aceito({ tipo: 'bandeira', ids: ['a11'] })
    finalizar('a11')
    await excluirAssunto(b, 'a11', DEPOIS)
    expect(situacao()).toEqual([{ status: 'cumprido' }])
  })
  it('as matérias do planejamento em uso não podem sair todas', async () => {
    await preparar()
    await planejar(['m3'])
    await expect(corrigirConcursoDaPessoa(b, semMateria('m3'), DEPOIS)).rejects.toThrow('O planejamento em uso ficaria sem matéria. Crie outro planejamento antes de tirar Informática.')
  })
  it('assunto sem estudo sai, e o card dele continua sem assunto', async () => {
    await preparar()
    await planejar()
    const id = linhas<{ id: string }>("select id from meta_items where discipline_id = 'm1' limit 1")[0]!.id
    b.raw.prepare("update meta_items set topic_id = 'a11', status = 'adiado' where id = ?").run(id)
    await corrigirConcursoDaPessoa(b, semAssunto('a11'), DEPOIS)
    expect(topicos().map((t) => t.id)).not.toContain('a11')
    expect(linhas('select topic_id from meta_items where id = ?', id)).toEqual([{ topic_id: null }])
  })
  it('corrigir com planejamento ativo: mesmos cards, planejamento e níveis', async () => {
    await preparar()
    await planejar()
    const antes = { cards: cards(), plano: await planejamentoAtivo(b), niveis: (await listarDisciplinas(b)).map((d) => [d.id, d.nivelDeclarado, d.nivelEfetivo]) }
    expect(antes.cards.length).toBeGreaterThan(0)
    await corrigirConcursoDaPessoa(
      b,
      mudar((e) => {
        e.cargo = 'Perito'
        e.blocos[0]!.materias[0]!.nome = 'Língua Portuguesa'
        e.blocos[0]!.materias[0]!.questoes = { valor: 30, pagina: null, situacao: 'pessoa' }
        e.blocos[0]!.materias[1]!.assuntos.push({ id: 'a100', titulo: 'Erro de tipo', pagina: null, leiSeca: false, situacao: 'pessoa' })
        e.proximo = 101
      }),
      DEPOIS
    )
    expect({ cards: cards(), plano: await planejamentoAtivo(b), niveis: (await listarDisciplinas(b)).map((d) => [d.id, d.nivelDeclarado, d.nivelEfetivo]) }).toEqual(antes)
    expect((await listarDisciplinas(b)).map((d) => [d.nome, d.itensEstimados])).toEqual([['Língua Portuguesa', 30], ['Direito Penal', 15], ['Informática', 15]])
  })
  it('recusa item para conferir, contador que voltou e banco sem edital da pessoa', async () => {
    await expect(corrigirConcursoDaPessoa(b, exemplo(), DEPOIS)).rejects.toThrow('Este concurso não veio de um edital seu.')
    await preparar()
    await expect(corrigirConcursoDaPessoa(b, exemplo({ formato: null }), DEPOIS)).rejects.toThrow('Escolha o formato da prova.')
    await expect(corrigirConcursoDaPessoa(b, exemplo({ proximo: 99 }), DEPOIS)).rejects.toThrow('O edital mudou depois que esta tela abriu. Abra "Corrigir edital" de novo.')
  })
  it('bloco que saiu some, e o formato novo vale', async () => {
    await preparar(doisBlocos(60))
    expect((await listarBlocos(b)).map((x) => x.id)).toEqual(['I', 'II'])
    await corrigirConcursoDaPessoa(b, exemplo({ formato: 'ce' }), DEPOIS)
    expect((await listarBlocos(b)).map((x) => x.id)).toEqual(['I'])
    expect((await lerConfig(b)).formatoPadrao).toBe('ce')
  })
  it('semear de novo, como a cada abertura, não muda nada', async () => {
    await preparar()
    const { edital: e, atualizadoEm } = lerConcursoDaPessoa(b.raw)!
    const antes = [topicos(), await listarDisciplinas(b), await lerConfig(b)]
    await prepararBanco(b, { edital: montarConcurso(e, atualizadoEm).edital, formato: e.formato!, agora: DEPOIS })
    expect([topicos(), await listarDisciplinas(b), await lerConfig(b)]).toEqual(antes)
  })
})

describe('extras no concurso da pessoa', () => {
  const extra = (nome: string) => acrescentarExtras(b, [{ nome, nivel: 1, assuntos: [] }], AGORA)

  it('EX-199', async () => {
    await preparar()
    await expect(extra('direito penal')).rejects.toThrow('Direito Penal já está no edital.')
  })
  it('matéria do edital com o nome de uma extra em uso é recusada', async () => {
    await preparar()
    await extra('Economia')
    await expect(corrigirConcursoDaPessoa(b, mudar((e) => (e.blocos[0]!.materias[0]!.nome = 'ECONOMIA')), DEPOIS)).rejects.toThrow('Economia já está nas matérias extras. Exclua a extra antes.')
    await corrigirConcursoDaPessoa(b, mudar((e) => (e.cargo = 'Perito')), DEPOIS)
    expect((await listarDisciplinas(b)).filter((d) => d.extra).map((d) => d.nome)).toEqual(['Economia'])
  })
})

describe('o que está preso ao estudo', () => {
  it('matérias e assuntos com registro, com o motivo', async () => {
    await preparar()
    await planejar(['m1', 'm3'])
    expect(await presosAoEstudo(b)).toEqual({})
    await tempo('m2', 30, 'a21')
    await criarPagina(b, 'a31', {}, AGORA)
    expect(await presosAoEstudo(b)).toEqual({
      m2: 'Direito Penal já tem registro. Você pode renomear.',
      a21: 'Este assunto já tem registro. Você pode renomear.',
      m3: 'Informática já tem registro. Você pode renomear.',
      a31: 'Este assunto já tem registro. Você pode renomear.'
    })
  })
  it('a única matéria do planejamento em uso', async () => {
    await preparar()
    await planejar(['m1'])
    expect(await presosAoEstudo(b)).toEqual({ m1: 'É a única matéria do planejamento em uso. Crie outro planejamento antes de tirar.' })
  })
})

describe('prova incompleta', () => {
  const placar = (disciplinaId: string, certas: number) => ({ disciplinaId, certas, erradas: 0, brancos: 0 })
  const simulado = (...l: ReturnType<typeof placar>[]) => lancarSimulado(b, { titulo: 'S', data: HOJE, linhas: l }, AGORA)
  const corte = () => salvarNotaCorte(b, { ano: 2026, cargo: 'Perito', notaLiquida: 40 }, AGORA)
  const SEM_TOTAL = 'O edital não informa o total de questões. Informe em Corrigir edital.'

  it('EX-189', async () => {
    await preparar(doisBlocos(60))
    // 45 numa matéria do Bloco I passaria do bloco calculado (20), que não é dado do edital
    await simulado(placar('m1', 45), placar('m2', 5), placar('m3', 5))
    expect(await projecaoRecente(b, HOJE)).toMatchObject({ falta: 'blocos', completa: false, total: 0, porBloco: [{ id: 'I', AL: 1, projetada: null }, { id: 'II', AL: 1, projetada: null }] })
    await expect(simulado(placar('m1', 61))).rejects.toThrow('O simulado tem 61 itens lançados; a prova tem 60.')
    await corte()
    const painel = await painelBenchmark(b, AGORA)
    expect(painel.projecao.falta).toBe('blocos')
    expect(painel.prontidao.total).toBeNull()
    expect((await resumoBriefing(b, AGORA)).projecao.falta).toBe('blocos')
  })
  it('EX-190', async () => {
    await preparar(mudar((e) => (e.total = num(null))))
    expect(await projecaoRecente(b, HOJE)).toMatchObject({ falta: 'total', completa: false })
    await expect(simulado(placar('m1', 1))).rejects.toThrow(SEM_TOTAL)
    await expect(corte()).rejects.toThrow(SEM_TOTAL)
  })
  it('informar o total em Corrigir edital faz tudo voltar', async () => {
    await preparar(mudar((e) => (e.total = num(null))))
    await corrigirConcursoDaPessoa(b, exemplo(), DEPOIS)
    await simulado(placar('m1', 10), placar('m2', 10))
    await corte()
    expect(await projecaoRecente(b, HOJE)).toMatchObject({ falta: null, completa: true, total: 60 })
  })
})

it('resumo da exclusão', async () => {
  await preparar()
  await tempo('m2', 45, 'a21')
  await lancarSimulado(b, { titulo: 'S', data: HOJE, linhas: [{ disciplinaId: 'm1', certas: 5, erradas: 2, brancos: 1 }], duracaoMin: 30 }, AGORA)
  await criarPagina(b, 'a31', {}, AGORA)
  const base = { nome: 'Perito Criminal', minutos: 75, questoes: 8, erros: 0, cards: 0, bizus: 1, simulados: 1 }
  expect(await resumoDaExclusao(b)).toEqual({ ...base, agendaLigada: false })
  const { agenda } = await lerConfig(b)
  await salvarConfig(b, { agenda: { ...agenda, calendario: 'abc' as never } })
  expect((await resumoDaExclusao(b)).agendaLigada).toBe(true)
})
