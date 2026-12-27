// Matérias extras (desenho de 2026-12-26, seção 6): onde a extra conta e onde não conta.
import type { Desafio } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import pf from '../../../data/perfis/pf-agente/edital.json'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aceitarDesafio,
  acrescentarExtras,
  aplicarSeed,
  criarCard,
  disciplinasComPeso,
  editarCard,
  editarSessao,
  excluirCard,
  excluirExtra,
  excluirSessao,
  filaArena,
  gerarAvaliacaoPendente,
  gerarMetaSemanal,
  lancarSimulado,
  lerAvaliacao,
  lerDesafios,
  listarCards,
  medidasDoBanco,
  migrar,
  mudarStatusCard,
  painelBenchmark,
  painelDesempenho,
  painelJornada,
  pesoNoReforco,
  porNaSemana,
  preverEdicao,
  progressoEdital,
  reforcoDaBateria,
  registrarBateria,
  registrarTempo,
  resumoArena,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  ultimaDisciplina,
  type Banco,
  type Edital
} from '../src/index'
import { MIGRACOES } from '../src/migrador'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço' }
  ]
}
/** Toda matéria pesa 0,2 ou mais: o menor peso do edital, que é o da extra, também é "alto". */
const SO_PESO_ALTO: Edital = {
  ...(edital as Edital),
  disciplinas: (edital as Edital).disciplinas.filter((d) => ['portugues', 'informatica', 'contabilidade'].includes(d.id)).map((d) => (d.id === 'portugues' ? { ...d, itensEstimados: 60 } : d))
}

const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const INF = 'informatica'
const CONT = 'contabilidade'
const mais = (h: number) => new Date(Date.parse(AGORA) + h * 3_600_000).toISOString()

let b: Banco

async function abrir(e: Edital): Promise<void> {
  b?.fechar()
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, e)
  await salvarNiveis(b, Object.fromEntries(e.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [120, 120, 120, 120, 120, 0, 0])
  await salvarConfig(b, { onboardingConcluido: true, inicioUso: HOJE })
}
beforeEach(() => abrir(EDITAL))
afterEach(() => {
  b.fechar()
  b = undefined as unknown as Banco
})

const acrescentar = async (nome = 'Direito Tributário', assuntos: string[] = [], nivel = 3): Promise<string> =>
  (await acrescentarExtras(b, [{ nome, nivel, assuntos: assuntos.map((titulo) => ({ titulo, leiSeca: false })) }], AGORA))[0]!
const assuntosDe = (id: string) => (b.raw.prepare('select id from topics where discipline_id = ? order by ordem').all(id) as { id: string }[]).map((t) => t.id)
const bateria = async (disciplinaId: string, certas: number, erradas: number, em = AGORA, topicoId: string | null = null): Promise<string> =>
  (await registrarBateria(b, { disciplinaId, topicoId, certas, erradas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 30, iniciadaEm: em }, em)).id
const tempo = (disciplinaId: string, em = AGORA) => registrarTempo(b, { disciplinaId, duracaoMin: 60, iniciadaEm: em }, em)
const contar = (sql: string, ...args: string[]): number => (b.raw.prepare(`select count(*) as n from ${sql}`).get(...args) as { n: number }).n
let ids = 0
/** Um bloco de Teoria já concluído. */
const teoria = (disciplinaId: string, topicoId: string, em = AGORA) =>
  b.raw
    .prepare("insert into meta_items (id, kind, activity_type, discipline_id, topic_id, duration_min, status, completed_at, scheduled_date, created_at) values (?, 'activity', 'teoria', ?, ?, 60, 'concluido', ?, ?, ?)")
    .run(`feito-${++ids}`, disciplinaId, topicoId, em, em.slice(0, 10), em)

describe('contas do edital', () => {
  it('EX-181 a prontidão e a nota projetada não mudam', async () => {
    await abrir(pf as Edital)
    const minutos = (disciplinaId: string, duracaoMin: number, iniciadaEm: string) => registrarTempo(b, { disciplinaId, duracaoMin, iniciadaEm }, AGORA)
    await bateria('informatica', 15, 5)
    await minutos('informatica', 20, mais(-48))
    const numeros = async () => {
      const { prontidao, projecao } = await painelBenchmark(b, AGORA)
      return { prontidao, projecao }
    }
    const diasDaJornada = async () => (await painelJornada(b, AGORA)).diasEstudados
    const antes = await numeros()
    expect(antes.prontidao).toMatchObject({ topicosTotal: 195, diasEstudados: 1 })
    expect(await diasDaJornada()).toBe(1)

    const id = await acrescentar('Administração Pública', ['A', 'B', 'C', 'D', 'E'])
    for (const t of assuntosDe(id)) {
      await bateria(id, 20, 0, AGORA, t)
      teoria(id, t)
      b.raw.prepare("insert into meta_items (id, kind, activity_type, discipline_id, topic_id, duration_min, status, completed_at, created_at) values (?, 'activity', 'revisao', ?, ?, 30, 'concluido', ?, ?)").run(`rev-${t}`, id, t, AGORA, AGORA)
    }
    await minutos(id, 60, mais(-24)) // dia só da extra
    await minutos(id, 20, mais(-48)) // 20 min do edital e 20 da extra: para a prontidão, 20
    expect(await diasDaJornada()).toBe(3) // a Jornada conta tudo
    const extra = (await progressoEdital(b)).find((d) => d.id === id)!
    expect(extra).toMatchObject({ extra: true, pct: 1 })
    expect(await numeros()).toEqual(antes)

    await excluirExtra(b, id, AGORA)
    expect((await progressoEdital(b)).some((d) => d.id === id || d.extra)).toBe(false)
    expect(await numeros()).toEqual(antes)
    expect(await diasDaJornada()).toBe(3)
  })

  it('EX-182 bateria fraca numa extra: sem subir por peso alto', async () => {
    await abrir(SO_PESO_ALTO)
    const id = await acrescentar()
    const ds = await disciplinasComPeso(b)
    expect(ds.every((d) => d.w >= 0.2)).toBe(true)
    expect(pesoNoReforco(ds, CONT)).toBeCloseTo(0.2)
    expect(pesoNoReforco(ds, id)).toBe(0)
    expect(pesoNoReforco(ds, 'nao-existe')).toBe(0)

    // líquido 50%, 10 pontos abaixo da régua: Leve pela régua, Médio com peso alto
    const doEdital = await bateria(CONT, 15, 5)
    const daExtra = await bateria(id, 15, 5)
    expect((await preverEdicao(b, doEdital, {})).depois.reforco).toBe('medio')
    expect((await preverEdicao(b, daExtra, {})).depois.reforco).toBe('leve')
    expect((await reforcoDaBateria(b, doEdital, AGORA))!.nivel).toBe('medio')
    expect((await reforcoDaBateria(b, daExtra, AGORA))!.nivel).toBe('leve')
  })

  it('a previsão da primeira passada ignora as extras', async () => {
    const DEPOIS = '2026-12-21T13:00:00.000Z'
    const ritmo = async (comExtra: boolean) => {
      await abrir(EDITAL)
      await salvarConfig(b, { diasCronograma: 7 })
      await gerarMetaSemanal(b, AGORA)
      await bateria(CONT, 15, 5, mais(1), 'cont-1')
      if (comExtra) {
        const id = await acrescentar('Direito Tributário', ['Impostos', 'Taxas', 'Multas'])
        const [a, c] = assuntosDe(id) as [string, string]
        await bateria(id, 5, 15, mais(2), a)
        teoria(id, c, mais(3))
      }
      await gerarAvaliacaoPendente(b, DEPOIS)
      return lerAvaliacao(b)!.avaliacao
    }
    const sem = await ritmo(false)
    const com = await ritmo(true)
    expect(sem.ritmo.faltam).toBe(1)
    expect(sem.ritmo.porSemana.at(-1)).toBe(1)
    expect(com.ritmo).toEqual(sem.ritmo)
    // o nome do assunto da extra continua aparecendo
    expect(JSON.stringify(com)).toContain('Impostos')
  })

  it('divisa Edital e desafio de tópicos novos ignoram as extras', async () => {
    teoria(CONT, 'cont-1', mais(-2))
    const antes = medidasDoBanco(b.raw)
    expect(antes.edital).toBe(1)
    const id = await acrescentar('Direito Tributário', Array.from({ length: 30 }, (_, i) => `Assunto ${i}`))
    const assuntos = assuntosDe(id)
    teoria(id, assuntos[0]!, mais(-2))
    await bateria(id, 20, 0, AGORA, assuntos[0]!)
    await tempo(id)
    expect(medidasDoBanco(b.raw)).toMatchObject({ edital: 1, questoes: 20, pontaria: 1, minutosPorDia: { [HOJE]: 90 } })

    // o edital só tem 1 tópico por abrir: 29 assuntos de extra não bastam para o desafio
    expect((await lerDesafios(b, AGORA)).atual).toBeNull()

    const terreno: Desafio = { chave: 'terreno', tipo: 'terreno', nome: 'Terreno novo', texto: '', porque: '', selo: '', icone: 'edital', alvo: 3, prazoDias: 7 } as unknown as Desafio
    b.raw.prepare("insert into desafios (id, semana, dados_json, status, criado_em) values ('d1', '2026-12-13', ?, 'oferta', ?)").run(JSON.stringify(terreno), AGORA)
    await aceitarDesafio(b, 'd1', AGORA)
    teoria(CONT, 'cont-2', mais(1))
    teoria(id, assuntos[1]!, mais(1))
    expect((await lerDesafios(b, mais(2))).atual).toMatchObject({ status: 'aceito', feito: 1 })
  })

  it('medidasDoBanco lê um banco sem a migração nova', () => {
    const velho = abrirBanco(':memory:')
    for (const m of MIGRACOES.filter((x) => x.nome < '0018')) for (const c of m.sql.split('--> statement-breakpoint')) if (c.trim()) velho.raw.exec(c)
    expect(() => velho.raw.prepare('select excluida from disciplines').all()).toThrow()
    velho.raw.exec(`insert into blocks (id, itens) values ('I', 60);
      insert into disciplines (id, block_id, nome, ordem, itens_estimados) values ('p', 'I', 'Português', 0, 60);
      insert into topics (id, discipline_id, ordem, titulo) values ('p-1', 'p', 0, 'Crase');
      insert into meta_items (id, kind, activity_type, discipline_id, topic_id, duration_min, status, completed_at, created_at) values ('m', 'activity', 'teoria', 'p', 'p-1', 60, 'concluido', '${AGORA}', '${AGORA}')`)
    expect(medidasDoBanco(velho.raw)).toMatchObject({ edital: 1, questoes: 0, minutosPorDia: {} })
    velho.fechar()
  })

  it('simulado recusa matéria extra', async () => {
    const id = await acrescentar()
    const linha = (disciplinaId: string) => ({ disciplinaId, certas: 10, erradas: 2, brancos: 0 })
    await expect(lancarSimulado(b, { titulo: 'Simulado 1', data: HOJE, linhas: [linha(INF), linha(id)] }, AGORA)).rejects.toThrow('Matéria extra não entra no simulado.')
    expect(contar('simulados')).toBe(0)
    await lancarSimulado(b, { titulo: 'Simulado 1', data: HOJE, linhas: [linha(INF)] }, AGORA)
    expect(contar('simulados')).toBe(1)
  })
})

describe('telas e filas', () => {
  it('cards de extra excluída saem da fila', async () => {
    const id = await acrescentar()
    const novo = (disciplinaId: string, frente: string) => criarCard(b, { tipo: 'pergunta_resposta', frente, verso: 'Verso', criadoPor: 'manual', disciplinaId }, AGORA)
    const doEdital = (await novo(INF, 'Do edital')).id
    const daExtra = (await novo(id, 'Da extra')).id
    const estado = async () => {
      const r = await resumoArena(b, AGORA)
      return { fila: (await filaArena(b, AGORA)).map((c) => c.id).sort(), devidos: r.devidos, ativos: r.ativos, matérias: r.porDisciplina.map((d) => d.disciplinaId) }
    }
    const completo = { fila: [doEdital, daExtra].sort(), devidos: 2, ativos: 2, matérias: [INF, id] }
    expect(await estado()).toEqual(completo)
    await excluirExtra(b, id, AGORA)
    expect(await estado()).toEqual({ fila: [doEdital], devidos: 1, ativos: 1, matérias: [INF] })
    expect(await acrescentar()).toBe(id)
    expect(await estado()).toEqual(completo)
  })

  it('cards de extra excluída saem da lista e das contagens', async () => {
    const id = await acrescentar()
    const novo = async (disciplinaId: string, frente: string, criadoPor: 'manual' | 'ia' = 'manual') =>
      (await criarCard(b, { tipo: 'pergunta_resposta', frente, verso: 'Verso', criadoPor, fonteTexto: 'Lei', disciplinaId }, AGORA)).id
    const trio = async (disciplinaId: string) => {
      const suspenso = await novo(disciplinaId, 'Suspenso')
      await mudarStatusCard(b, suspenso, 'suspenso')
      return { ativo: await novo(disciplinaId, 'Ativo'), rascunho: await novo(disciplinaId, 'Rascunho', 'ia'), suspenso }
    }
    const doEdital = await trio(INF)
    const daExtra = await trio(id)
    const abas = async () => {
      const r = await resumoArena(b, AGORA)
      const lista = async (status: 'ativo' | 'rascunho' | 'suspenso') => (await listarCards(b, { status })).map((c) => c.id)
      return { ativo: await lista('ativo'), rascunho: await lista('rascunho'), suspenso: await lista('suspenso'), contagens: [r.ativos, r.rascunhos, r.suspensos], todos: (await listarCards(b)).length }
    }
    const completo = { ativo: [doEdital.ativo, daExtra.ativo], rascunho: [doEdital.rascunho, daExtra.rascunho], suspenso: [doEdital.suspenso, daExtra.suspenso], contagens: [2, 2, 2], todos: 6 }
    expect(await abas()).toEqual(completo)

    await excluirExtra(b, id, AGORA)
    expect(await abas()).toEqual({ ativo: [doEdital.ativo], rascunho: [doEdital.rascunho], suspenso: [doEdital.suspenso], contagens: [1, 1, 1], todos: 3 })
    expect(await listarCards(b, { disciplinaId: id })).toEqual([])
    expect(await listarCards(b, { busca: 'Rascunho' })).toHaveLength(1)

    expect(await acrescentar()).toBe(id)
    expect(await abas()).toEqual(completo)
  })

  it('card de extra excluída ainda se edita e se apaga pelo id', async () => {
    const id = await acrescentar()
    const card = (await criarCard(b, { tipo: 'pergunta_resposta', frente: 'Frente', verso: 'Verso', criadoPor: 'manual', disciplinaId: id }, AGORA)).id
    await excluirExtra(b, id, AGORA)
    await editarCard(b, card, { frente: 'Outra frente' })
    expect(contar("arena_cards where id = ? and frente = 'Outra frente'", card)).toBe(1)
    await excluirCard(b, card)
    expect(contar('arena_cards')).toBe(0)
  })

  it('extra excluída não vira desafio nem card da avaliação', async () => {
    const DEPOIS = '2026-12-21T13:00:00.000Z'
    await salvarConfig(b, { diasCronograma: 7 })
    await gerarMetaSemanal(b, AGORA)
    const id = await acrescentar()
    await bateria(id, 8, 12, mais(1))
    const avaliacao = (await gerarAvaliacaoPendente(b, DEPOIS))!
    const chave = lerAvaliacao(b, avaliacao)!.avaliacao.orientacoes.find((o) => o.card?.disciplinaId === id)!.id
    await excluirExtra(b, id, DEPOIS)

    const { atual } = await lerDesafios(b, DEPOIS)
    expect(atual?.desafio.disciplinaId).not.toBe(id)
    const antes = contar('meta_items')
    await expect(porNaSemana(b, avaliacao, chave, DEPOIS)).rejects.toThrow('Esta matéria foi excluída.')
    expect(contar('meta_items')).toBe(antes)

    // sem nenhum registro, a matéria nem existe mais no banco: a recusa é a mesma
    expect(await acrescentar()).toBe(id)
    await excluirSessao(b, (b.raw.prepare('select id from study_sessions where discipline_id = ?').get(id) as { id: string }).id, DEPOIS)
    await excluirExtra(b, id, DEPOIS)
    expect(contar('disciplines where id = ?', id)).toBe(0)
    await expect(porNaSemana(b, avaliacao, chave, DEPOIS)).rejects.toThrow('Esta matéria foi excluída.')
  })

  it('desafio já oferecido de uma extra sai de cena quando ela é excluída', async () => {
    await gerarMetaSemanal(b, AGORA)
    const id = await acrescentar()
    await bateria(id, 4, 16, mais(-1))
    const { atual } = await lerDesafios(b, AGORA)
    expect(atual).toMatchObject({ status: 'oferta', desafio: { disciplinaId: id } })
    expect(atual!.desafio.extraMin).toBeGreaterThan(0)
    await excluirExtra(b, id, AGORA)

    await expect(aceitarDesafio(b, atual!.id, AGORA)).rejects.toThrow('Este desafio não está mais em aberto.')
    expect(contar('meta_items where discipline_id = ?', id)).toBe(0)
    const depois = await lerDesafios(b, AGORA)
    expect(depois).toMatchObject({ atual: { id: atual!.id, status: 'recusado', encerradoEm: AGORA }, cumpridos: [] })
  })

  /** Um desafio de questões da extra, já aceito, sem depender do sorteio. */
  const aceito = async (id: string): Promise<string> => {
    await gerarMetaSemanal(b, AGORA)
    await bateria(id, 4, 16, mais(-1))
    const oferta = (await lerDesafios(b, AGORA)).atual!
    const d = { ...oferta.desafio, tipo: 'questoes', chave: `questoes:${id}`, disciplinaId: id, formato: 'ce', alvo: 45, acerto: 0.6, prazoDias: 5, extraMin: 40 }
    b.raw.prepare('update desafios set dados_json = ? where id = ?').run(JSON.stringify(d), oferta.id)
    await aceitarDesafio(b, oferta.id, AGORA)
    return oferta.id
  }
  const statusDe = (desafio: string) => (b.raw.prepare('select status from desafios where id = ?').get(desafio) as { status: string }).status

  it('desafio já aceito de uma extra é retirado quando ela é excluída, com os blocos', async () => {
    const id = await acrescentar()
    const desafio = await aceito(id)
    expect(contar("meta_items where desafio_id = ? and status = 'pendente'", desafio)).toBeGreaterThan(0)
    await excluirExtra(b, id, AGORA)

    expect(contar("meta_items where (desafio_id = ? or discipline_id = ?) and status = 'pendente'", desafio, id)).toBe(0)
    expect(await lerDesafios(b, mais(1))).toMatchObject({ atual: { id: desafio, status: 'recusado', encerradoEm: AGORA }, cumpridos: [] })
    const depois = await lerDesafios(b, mais(24 * 14)) // passado o prazo
    expect(depois.atual?.id).not.toBe(desafio)
    expect(depois.cumpridos).toEqual([])
    expect(statusDe(desafio)).toBe('recusado')
  })

  it('desafio cumprido antes de excluir a extra continua rendendo o brasão', async () => {
    const id = await acrescentar()
    const desafio = await aceito(id)
    await bateria(id, 44, 4, mais(1)) // cumpriu, mas nenhuma tela leu os desafios ainda
    await excluirExtra(b, id, mais(2))
    expect(statusDe(desafio)).toBe('cumprido')
    expect((await lerDesafios(b, mais(3))).cumpridos).toMatchObject([{ id: desafio, feito: 48 }])
  })

  it('excluir uma extra não mexe no desafio de outra matéria', async () => {
    await gerarMetaSemanal(b, AGORA)
    const id = await acrescentar()
    await tempo(id)
    await bateria(CONT, 4, 16, mais(-1))
    const { atual } = await lerDesafios(b, AGORA)
    expect(atual).toMatchObject({ status: 'oferta', desafio: { disciplinaId: CONT } })
    await excluirExtra(b, id, AGORA)
    expect((await lerDesafios(b, AGORA)).atual).toMatchObject({ id: atual!.id, status: 'oferta' })
  })

  it('editar bateria fraca de extra excluída não cria reforço', async () => {
    await gerarMetaSemanal(b, AGORA)
    const id = await acrescentar('Direito Tributário', [], 3)
    await bateria(id, 15, 5, mais(-2))
    const sessao = await bateria(id, 15, 5, mais(-1))
    expect((await preverEdicao(b, sessao, { certas: 5, erradas: 15, causas: { desconhecimento: 15 } })).depois.reforco).toBe('intenso')
    await excluirExtra(b, id, AGORA)

    const pior = { certas: 5, erradas: 15, causas: { desconhecimento: 15 } }
    expect((await preverEdicao(b, sessao, pior)).depois).toMatchObject({ questoes: 20, al: -0.5, reforco: null })
    expect(await editarSessao(b, sessao, pior, AGORA)).toMatchObject({ reforco: null, falsoDominio: null })
    // nem o Reforço Intenso e o Mapeamento do Falso Domínio (duas baterias fracas seguidas)
    expect(contar("meta_items where discipline_id = ? and status = 'pendente'", id)).toBe(0)
    expect(contar('level_changes where discipline_id = ?', id)).toBe(0)

    // levada para uma matéria da lista, volta a valer a regra comum
    expect((await preverEdicao(b, sessao, { disciplinaId: INF })).depois.reforco).toBe('intenso')
    expect((await editarSessao(b, sessao, { disciplinaId: INF }, AGORA)).reforco).toMatchObject({ disciplinaId: INF, nivel: 'intenso' })
  })

  it('Desempenho separa as extras', async () => {
    const id = await acrescentar()
    const vazia = await acrescentar('Economia')
    await bateria(INF, 15, 5)
    await bateria(id, 20, 0)
    await tempo(vazia)
    const painel = async () => {
      const p = await painelDesempenho(b, AGORA)
      return { blocos: p.semanas.at(-1)!.blocos, linhas: new Map(p.disciplinas.map((d) => [d.id, d])) }
    }
    const antes = await painel()
    expect(antes.blocos).toEqual({ II: 0.5 })
    expect(antes.linhas.get(INF)).toMatchObject({ extra: false, n: 20 })
    expect(antes.linhas.get(id)).toMatchObject({ extra: true, n: 20, al: 1 })
    expect(antes.linhas.get(vazia)).toMatchObject({ extra: true, n: 0, al: null })

    await excluirExtra(b, id, AGORA)
    await excluirExtra(b, vazia, AGORA)
    const depois = await painel()
    expect(depois.blocos).toEqual({ II: 0.5 })
    expect(depois.linhas.get(id)).toMatchObject({ extra: true, n: 20 })
    expect(depois.linhas.has(vazia)).toBe(false)
    expect(depois.linhas.size).toBe(EDITAL.disciplinas.length + 1)
  })

  it('ultimaDisciplina não devolve matéria excluída', async () => {
    const id = await acrescentar()
    await tempo(INF, mais(-2))
    await tempo(id, mais(-1))
    expect(await ultimaDisciplina(b)).toBe(id)
    await excluirExtra(b, id, AGORA)
    expect(await ultimaDisciplina(b)).toBe(INF)
  })
})
