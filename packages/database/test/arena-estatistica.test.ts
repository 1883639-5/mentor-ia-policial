import type { PacoteTexto } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  acrescentarExtras,
  aplicarSeed,
  criarCard,
  estatisticaDaArena,
  excluirExtra,
  gravarBaralho,
  idDoCard,
  ligarAssunto,
  lerBaralhos,
  migrar,
  responderCard,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  tirarDaFila,
  type Banco,
  type Edital
} from '../src/index'
import { card, pacote } from './apoio/baralho'

const PENAL = 'direito-penal'
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const mais = (min: number) => new Date(Date.parse(AGORA) + min * 60_000).toISOString()
const DIA = 24 * 60

let b: Banco
let x: PacoteTexto
beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: HOJE })
  x = pacote({ Prova: 12, Dolo: 3 })
  await gravarBaralho(b, { id: 'bar', pacote: x, ligacoes: ['Prova', 'Dolo'].map((n) => ({ caminho: `Curso > ${n}`, disciplinaId: PENAL, topicos: [] })) }, AGORA)
})
afterEach(() => b.fechar())

const responder = (codigo: string, resposta: 'C' | 'E' = 'C', agora = AGORA, elapsedMs = 60_000) =>
  responderCard(b, { cardId: idDoCard('bar', codigo), resposta, confianca: 3, elapsedMs }, agora, new Map([['bar', x]]))
const ler = (periodo: 7 | 30 | null = 7, agora = AGORA) => estatisticaDaArena(b, periodo, agora)

describe('SPEC 6.36: estatística da Arena', () => {
  it('sem resposta nenhuma', async () => {
    expect(await ler()).toMatchObject({
      contas: { respostas: 0, acerto: null },
      cards: { noBaralho: 15, vistos: 0, firmes: 0, foraDaFila: 0 },
      materias: [{ id: PENAL, total: 15, vistos: 0, respostas: 0, acerto: null, poucas: true, assuntos: [{ nome: 'Prova', total: 12 }, { nome: 'Dolo', total: 3 }] }],
      passouDoTempo: null
    })
  })

  it('9 respostas ainda são poucas; com 10 aparece a porcentagem', async () => {
    for (let i = 1; i <= 9; i++) await responder(`prova${i}`, i === 1 ? 'E' : 'C')
    expect((await ler()).materias[0]!.assuntos[0]).toMatchObject({ vistos: 9, respostas: 9, acerto: null, poucas: true })
    await responder('prova10')
    const e = await ler()
    expect(e.materias[0]!.assuntos[0]).toMatchObject({ vistos: 10, total: 12, respostas: 10, acerto: 0.9, poucas: false })
    expect(e.materias[0]).toMatchObject({ acerto: 0.9, poucas: false })
    expect(e.contas).toMatchObject({ respostas: 10, avaliadas: 10, acerto: 0.9, minutos: 10 })
  })

  it('o período corta pelo dia de estudo', async () => {
    await responder('prova1', 'C', mais(-7 * DIA))
    await responder('prova2', 'C', mais(-6 * DIA))
    await responder('prova3', 'C', mais(-40 * DIA))
    expect((await ler(7)).contas.respostas).toBe(1)
    expect((await ler(30)).contas.respostas).toBe(2)
    expect((await ler(null)).contas.respostas).toBe(3)
    expect((await ler(7)).cards.vistos).toBe(3) // os cards são o retrato de hoje, sem período
  })

  it('cards próprios entram na matéria, sem assunto; rascunho não conta', async () => {
    const meu = await criarCard(b, { tipo: 'pergunta_resposta', frente: 'q', verso: 'r', criadoPor: 'manual', disciplinaId: 'contabilidade' }, AGORA)
    await criarCard(b, { tipo: 'cebraspe', frente: 'ia', gabarito: 'C', criadoPor: 'ia', fonteTexto: 'x', disciplinaId: 'contabilidade' }, AGORA)
    for (let i = 0; i < 10; i++) await responderCard(b, { cardId: meu.id, confianca: 3, elapsedMs: 1000 }, mais(i))
    const e = await ler()
    expect(e.cards.noBaralho).toBe(16)
    // pergunta e resposta não tem acerto, mas também não são poucas respostas
    expect(e.materias.find((m) => m.id === 'contabilidade')).toMatchObject({ total: 1, vistos: 1, respostas: 10, acerto: null, poucas: false, assuntos: [] })
    expect(e.contas.autoavaliadas).toEqual({ respostas: 10, lembradas: 10 })
  })

  it('firme é o de intervalo de 21 dias ou mais; os fora da fila contam à parte', async () => {
    for (const c of ['prova1', 'prova2', 'prova3', 'prova4']) await responder(c)
    const intervalo = (codigo: string, dias: number) =>
      b.raw.prepare("update arena_cards set due_at = ?, fsrs_json = json_set(fsrs_json, '$.dueAt', ?) where id = ?").run(mais(dias * DIA), mais(dias * DIA), idDoCard('bar', codigo))
    intervalo('prova1', 21)
    intervalo('prova2', 20)
    intervalo('prova3', 90)
    await tirarDaFila(b, idDoCard('bar', 'prova3'), { motivo: 'suspenso' }, AGORA)
    expect((await ler()).cards).toEqual({ noBaralho: 15, vistos: 4, firmes: 1, foraDaFila: 1 })
  })

  it('os próximos 7 dias: os vencidos entram hoje, e novo não conta', async () => {
    for (const [c, d] of [['prova1', -3], ['prova2', 0], ['prova3', 1], ['prova4', 6], ['prova5', 7]] as const) {
      await responder(c)
      b.raw.prepare('update arena_cards set due_at = ? where id = ?').run(mais(d * DIA), idDoCard('bar', c))
    }
    await criarCard(b, { tipo: 'cebraspe', frente: 'novo', gabarito: 'C', criadoPor: 'manual', disciplinaId: PENAL }, AGORA)
    const p = (await ler()).proximos7
    expect(p.map((d) => d.cards)).toEqual([2, 1, 0, 0, 0, 0, 1])
    expect([p[0]!.dia, p[6]!.dia]).toEqual([HOJE, '2026-12-20'])
  })

  it('média diária da semana acima do tempo reservado', async () => {
    const tempo = (min: number) => {
      b.raw.exec("delete from study_sessions where source = 'arena'")
      b.raw.prepare("insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values ('s', 'arena', ?, ?, ?, ?, ?)").run(PENAL, AGORA, HOJE, min, AGORA)
    }
    tempo(15 * 7)
    expect((await ler()).passouDoTempo).toBeNull()
    tempo(16 * 7)
    expect((await ler()).passouDoTempo).toEqual({ mediaMin: 16, metaMin: 15 })
    expect((await ler(7, mais(7 * DIA))).passouDoTempo).toBeNull()
  })

  it('assunto sem matéria aparece por último; o de matéria excluída também', async () => {
    const [extra] = await acrescentarExtras(b, [{ nome: 'Economia', nivel: 1, assuntos: [] }], AGORA)
    const [prova, dolo] = lerBaralhos(b)[0]!.assuntos
    await responder('prova1')
    await ligarAssunto(b, prova!.id, { disciplinaId: null, topicos: [] })
    await ligarAssunto(b, dolo!.id, { disciplinaId: extra!, topicos: [] })
    await excluirExtra(b, extra!, AGORA)
    expect((await ler()).materias).toMatchObject([{ id: null, nome: 'Sem matéria', total: 15, vistos: 1, respostas: 1, assuntos: [{ nome: 'Prova' }, { nome: 'Dolo' }] }])
  })

  it('múltipla escolha entra no acerto', async () => {
    x.cards = [card('m', 0, { tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B'] })]
    await responderCard(b, { cardId: idDoCard('bar', 'm'), resposta: 'B', confianca: 3, elapsedMs: 1 }, AGORA, new Map([['bar', x]]))
    expect((await ler()).contas).toMatchObject({ avaliadas: 1, acerto: 1 })
  })
})

describe('SPEC 6.36: próximos 7 dias', () => {
  it('não contam o card de matéria excluída, que a fila também não mostra', async () => {
    await responder('prova1')
    b.raw.prepare('update arena_cards set due_at = ? where id = ?').run(mais(DIA), idDoCard('bar', 'prova1'))
    expect((await ler()).proximos7[1]!.cards).toBe(1)
    b.raw.prepare('update disciplines set excluida = 1 where id = ?').run(PENAL)
    expect((await ler()).proximos7.map((d) => d.cards)).toEqual([0, 0, 0, 0, 0, 0, 0])
  })
})
