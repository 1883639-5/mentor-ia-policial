import type { PacoteTexto } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  assuntosLiberados,
  corrigirCard,
  criarCard,
  devolverCard,
  excluirCard,
  excluirSessao,
  filaArena,
  gravarBaralho,
  idDoCard,
  importarCsv,
  lerBaralhos,
  liberarAssunto,
  listarCards,
  migrar,
  mudarStatusCard,
  registrarTempo,
  removerBaralho,
  responderCard,
  resumoArena,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  tirarDaFila,
  type Banco,
  type Edital
} from '../src/index'
import { card, p, pacote } from './apoio/baralho'

const PENAL = 'direito-penal'
const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: ['prova', 'dolo'].map((id, i) => ({ id, disciplina: PENAL, numero: `${i + 1}`, titulo: id }))
}
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const mais = (min: number) => new Date(Date.parse(AGORA) + min * 60_000).toISOString()
const AMANHA = mais(24 * 60)

let b: Banco
let x: PacoteTexto
let pacotes: Map<string, PacoteTexto>
beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: '2026-12-14' })
  await usar(pacote({ Prova: 30, Dolo: 30 }))
})
afterEach(() => b.fechar())

async function usar(novo: PacoteTexto) {
  x = novo
  pacotes = new Map([['bar', x]])
  await gravarBaralho(b, { id: 'bar', pacote: x, ligacoes: [['Prova', 'prova'], ['Dolo', 'dolo']].map(([nome, t]) => ({ caminho: `Curso > ${nome}`, disciplinaId: PENAL, topicos: [t!] })) }, AGORA)
}
const estudar = (topicoId: string, iniciadaEm = AGORA) => registrarTempo(b, { disciplinaId: PENAL, topicoId, duracaoMin: 30, iniciadaEm }, iniciadaEm)
const fila = (agora = AGORA) => filaArena(b, agora, pacotes)
const codigos = async (agora = AGORA) => (await fila(agora)).map((c) => c.id.replace('bk:bar:', ''))
const id = (codigo: string) => idDoCard('bar', codigo)
const responder = (codigo: string, resposta: 'A' | 'B' | 'C' | 'D' | 'E' = 'C', agora = AGORA, elapsedMs = 60_000) =>
  responderCard(b, { cardId: id(codigo), resposta, confianca: 3, elapsedMs }, agora, pacotes)
const contar = (tabela: string): number => (b.raw.prepare(`select count(*) as n from ${tabela}`).get() as { n: number }).n
const linha = (codigo: string) => ({ ...(b.raw.prepare('select fsrs_json as f, due_at as d, novo, status, saida_motivo as motivo, saida_nota as nota, saida_em as em from arena_cards where id = ?').get(id(codigo)) as Record<string, unknown>) })
const respostas = () => (b.raw.prepare('select resposta, rating, foi_novo as novo, certa, fora_da_conta as fora from arena_reviews order by id').all() as object[]).map((r) => ({ ...r }))
const proprio = (frente: string, agora = AGORA) => criarCard(b, { tipo: 'cebraspe', frente, gabarito: 'C', criadoPor: 'manual', disciplinaId: PENAL }, agora)

describe('SPEC 6.36: a fila com o baralho', () => {
  it('vencidas, novos próprios e novos do baralho, até 20 novos; listar não grava', async () => {
    await estudar('prova')
    await responder('prova1', 'E', mais(-1440 * 3))
    const meu = await proprio('meu')
    const antes = contar('arena_cards')
    const f = await codigos()
    expect(f.slice(0, 3)).toEqual(['prova1', meu.id, 'prova2'])
    expect(f).toHaveLength(1 + 20)
    expect(contar('arena_cards')).toBe(antes)
  })

  it('o card do baralho vem com o texto formatado, o assunto e a previsão', async () => {
    await estudar('prova')
    const c = (await fila())[0]!
    expect(c).toMatchObject({
      id: id('prova1'), tipo: 'cebraspe', gabarito: 'C', disciplinaId: PENAL, frente: 'frente prova1', verso: 'verso prova1', novo: true, status: 'ativo', assunto: 'Prova',
      rico: { baralhoId: 'bar', frente: p('frente prova1'), verso: p('verso prova1'), letras: [], letra: null }
    })
    expect(Object.keys(c.previsao)).toEqual(['1', '2', '3', '4'])
    await responder('prova1', 'E')
    const { previsao: _p, dueAt: _d, novo: _n, criadoEm: _c, ...visto } = (await fila(mais(20))).find((k) => k.id === c.id)!
    expect(c).toMatchObject(visto) // o visto, que vem do banco, tem a mesma cara
  })

  it('os novos de ontem que ficaram sem resposta não seguram os de hoje', async () => {
    await estudar('prova')
    expect((await codigos())[0]).toBe('prova1')
    await estudar('dolo', AMANHA)
    expect((await codigos(AMANHA)).slice(0, 2)).toEqual(['dolo1', 'dolo2'])
  })

  it('a configuração manda na quantidade', async () => {
    await estudar('prova')
    await salvarConfig(b, { novosPorDia: 5 })
    expect(await codigos()).toHaveLength(5)
    expect((await resumoArena(b, AGORA)).novos).toBe(5)
  })

  it('a primeira resposta passa o card para o banco e conta nos novos do dia', async () => {
    await estudar('prova')
    await responder('prova1')
    expect(contar('arena_cards')).toBe(1)
    expect(respostas()).toEqual([{ resposta: 'C', rating: 3, novo: 1, certa: 1, fora: 0 }])
    expect(await resumoArena(b, AGORA)).toMatchObject({ novosHoje: 1, novos: 19 })
    expect(await codigos()).toHaveLength(19)
    expect((await codigos())[0]).toBe('prova2')
  })

  it('resposta recusada não deixa o card no banco', async () => {
    await expect(responderCard(b, { cardId: id('prova1'), elapsedMs: 1 }, AGORA, pacotes)).rejects.toThrow('Responda Certo ou Errado.')
    await expect(responder('nao-tem')).rejects.toThrow('Card não encontrado.')
    expect(contar('arena_cards')).toBe(0)
  })

  it('o resumo, sem o baralho, dá os mesmos números da fila', async () => {
    await usar(pacote({ Prova: 6, Dolo: 7 }))
    await estudar('prova')
    await estudar('dolo')
    await proprio('meu')
    await responder('prova1')
    const f = (await fila()).filter((c) => c.novo)
    const r = await resumoArena(b, AGORA)
    expect(f).toHaveLength(13)
    expect(r).toMatchObject({ novos: 13, devidos: 13 })
    expect(r.porDisciplina).toEqual([{ disciplinaId: PENAL, disciplina: expect.any(String), ativos: 2, devidos: 13 }])
  })

  it('a matéria aparece no resumo mesmo sem card respondido', async () => {
    await estudar('prova')
    expect((await resumoArena(b, AGORA)).porDisciplina).toEqual([{ disciplinaId: PENAL, disciplina: expect.any(String), ativos: 0, devidos: 20 }])
  })

  it('sem o registro do estudo, os respondidos continuam e novos não entram', async () => {
    const s = await estudar('prova')
    await responder('prova1', 'E')
    await excluirSessao(b, s.id, AGORA)
    expect(await codigos(mais(20))).toEqual(['prova1'])
  })

  it('sem o baralho neste aparelho, vem só o que está no banco', async () => {
    await estudar('prova')
    await responder('prova1', 'E')
    expect((await filaArena(b, mais(20))).map((c) => c.id)).toEqual([id('prova1')])
    await expect(responderCard(b, { cardId: id('prova2'), resposta: 'C', confianca: 3, elapsedMs: 1 }, AGORA)).rejects.toThrow('Card não encontrado.')
  })

  it('o código do Anki pode ter dois-pontos', async () => {
    const y = pacote({ Prova: 0 })
    y.cards = [card('a:b#1')]
    await usar(y)
    await responder('a:b#1')
    expect(contar('baralho_cards')).toBe(1)
  })
})

describe('SPEC 6.36: múltipla escolha', () => {
  beforeEach(async () => {
    const y = pacote({ Prova: 0 })
    y.cards = [card('m', 0, { tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C'] })]
    await usar(y)
  })

  it('EX-228: gabarito B, marcou C', async () => {
    expect(await responder('m', 'C')).toMatchObject({ nota: 1, acertou: false, volta: true })
    expect(respostas()).toEqual([{ resposta: 'C', rating: 1, novo: 1, certa: 0, fora: 0 }])
    expect((await listarCards(b))[0]).toMatchObject({ tipo: 'multipla_escolha', gabarito: null, rico: { letra: 'B', letras: ['A', 'B', 'C'] } })
  })

  it('acertou: vale a confiança; letra que não existe é recusada', async () => {
    await expect(responder('m', 'E')).rejects.toThrow('Escolha uma das alternativas.')
    expect(await responder('m', 'B')).toMatchObject({ nota: 3, acertou: true })
  })
})

describe('SPEC 6.36: Tirar da fila', () => {
  it('EX-231: Suspenso e devolvido', async () => {
    await responder('prova1')
    const antes = linha('prova1')
    await tirarDaFila(b, id('prova1'), { motivo: 'suspenso', nota: ' depois ' }, mais(1), pacotes)
    expect(linha('prova1')).toEqual({ ...antes, status: 'suspenso', motivo: 'suspenso', nota: 'depois', em: mais(1) })
    expect((await listarCards(b, { status: 'suspenso' }))[0]!.saida).toEqual({ motivo: 'suspenso', nota: 'depois', podeVoltar: true })
    await devolverCard(b, id('prova1'), mais(2))
    expect(linha('prova1')).toEqual(antes)
    expect(respostas()).toMatchObject([{ fora: 0 }])
  })

  it.each(['errado', 'desatualizado'] as const)('%s: as respostas saem do acerto, e só volta corrigido, como novo', async (motivo) => {
    for (const m of [0, 1, 2]) await responder('prova1', 'E', mais(m))
    await tirarDaFila(b, id('prova1'), { motivo }, mais(5), pacotes)
    expect(respostas().map((r) => (r as { fora: number }).fora)).toEqual([1, 1, 1])
    await expect(devolverCard(b, id('prova1'), mais(6))).rejects.toThrow('Corrija o card antes de devolver à fila.')
    await expect(mudarStatusCard(b, id('prova1'), 'ativo')).rejects.toThrow('Corrija o card antes de devolver à fila.')
    expect((await listarCards(b))[0]!.saida).toEqual({ motivo, nota: null, podeVoltar: false })
    await corrigirCard(b, id('prova1'), { frente: 'agora sim', verso: 'v', gabarito: 'E' }, mais(7), pacotes)
    expect((await listarCards(b))[0]!.saida).toMatchObject({ podeVoltar: true })
    await devolverCard(b, id('prova1'), mais(8))
    expect(linha('prova1')).toMatchObject({ novo: 1, d: mais(8), status: 'ativo', motivo: null, nota: null, em: null })
    expect(respostas().map((r) => (r as { fora: number }).fora)).toEqual([1, 1, 1])
    expect(contar('study_sessions')).toBe(1) // o tempo fica
  })

  it('trocar o motivo para suspenso devolve as respostas ao acerto; suspender depois de corrigir, não', async () => {
    const fora = () => respostas().map((r) => (r as { fora: number }).fora)
    await responder('prova1', 'E')
    await tirarDaFila(b, id('prova1'), { motivo: 'errado' }, mais(1), pacotes)
    await tirarDaFila(b, id('prova1'), { motivo: 'suspenso' }, mais(2), pacotes)
    expect(fora()).toEqual([0])
    await tirarDaFila(b, id('prova1'), { motivo: 'errado' }, mais(3), pacotes)
    await corrigirCard(b, id('prova1'), { frente: 'f', verso: 'v', gabarito: 'E' }, mais(4), pacotes)
    await devolverCard(b, id('prova1'), mais(5))
    await tirarDaFila(b, id('prova1'), { motivo: 'suspenso' }, mais(6), pacotes)
    expect(fora()).toEqual([1])
  })

  it('a correção de antes não vale para um problema novo', async () => {
    await corrigirCard(b, id('prova1'), { frente: 'f', verso: 'v', gabarito: 'E' }, AGORA, pacotes)
    await tirarDaFila(b, id('prova1'), { motivo: 'errado' }, mais(1), pacotes)
    await expect(devolverCard(b, id('prova1'), mais(2))).rejects.toThrow('Corrija o card')
  })

  it('card nunca respondido entra no banco já fora da fila, sem resposta', async () => {
    await estudar('prova')
    await tirarDaFila(b, id('prova1'), { motivo: 'suspenso' }, AGORA, pacotes)
    expect(linha('prova1')).toMatchObject({ status: 'suspenso', novo: 1 })
    expect(contar('arena_reviews')).toBe(0)
    expect((await codigos())[0]).toBe('prova2')
    expect(assuntosLiberados(b, '2026-12-14')[0]!.porVer).toBe(29)
  })

  it('vale para os cards próprios; o suspenso antigo, sem motivo, conta como suspenso', async () => {
    const meu = await proprio('meu')
    await mudarStatusCard(b, meu.id, 'suspenso')
    expect((await listarCards(b))[0]!.saida).toMatchObject({ motivo: 'suspenso', podeVoltar: true })
    b.raw.exec('update arena_cards set saida_motivo = null')
    expect((await listarCards(b))[0]!.saida).toEqual({ motivo: 'suspenso', nota: null, podeVoltar: true })
    await mudarStatusCard(b, meu.id, 'ativo')
    expect((await listarCards(b))[0]!.saida).toBeUndefined()
    await tirarDaFila(b, meu.id, { motivo: 'desatualizado', nota: 'lei nova' }, AGORA)
    expect((await listarCards(b))[0]!.saida).toEqual({ motivo: 'desatualizado', nota: 'lei nova', podeVoltar: false })
  })

  it('só o que está na fila sai, e só o que saiu volta', async () => {
    const meu = await proprio('meu')
    await expect(devolverCard(b, meu.id, AGORA)).rejects.toThrow('Este card já está na fila.')
    await expect(tirarDaFila(b, 'nada', { motivo: 'errado' }, AGORA, pacotes)).rejects.toThrow('Card não encontrado.')
  })
})

describe('SPEC 6.36: Corrigir', () => {
  it('muda o texto e o gabarito, e a formatação das linhas iguais fica', async () => {
    const y = pacote({ Prova: 1 })
    y.cards[0]!.frente = [{ t: 'p', x: [{ s: 'grifo', b: true }] }, { t: 'p', x: [{ s: 'erro' }] }, { t: 'img', m: 0 }]
    await usar(y)
    await responder('prova1')
    const antes = linha('prova1')
    await corrigirCard(b, id('prova1'), { frente: 'grifo\ncerto\n[imagem]', verso: 'novo', gabarito: 'E' }, mais(1), pacotes)
    expect((await listarCards(b))[0]).toMatchObject({ frente: 'grifo\ncerto', verso: 'novo', gabarito: 'E', rico: { frente: [{ t: 'p', x: [{ s: 'grifo', b: true }] }, { t: 'p', x: [{ s: 'certo' }] }, { t: 'img', m: 0 }], verso: p('novo') } })
    expect(linha('prova1')).toEqual(antes)
    await gravarBaralho(b, { id: 'bar', pacote: y, ligacoes: [] }, mais(2)) // importar de novo não desfaz
    expect((await listarCards(b))[0]).toMatchObject({ frente: 'grifo\ncerto', gabarito: 'E' })
  })

  it('múltipla escolha muda a letra', async () => {
    const y = pacote({ Prova: 0 })
    y.cards = [card('m', 0, { tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C'] })]
    await usar(y)
    await expect(corrigirCard(b, id('m'), { frente: 'f', verso: 'v', gabarito: 'E' }, AGORA, pacotes)).rejects.toThrow('Escolha a alternativa certa.')
    await corrigirCard(b, id('m'), { frente: 'f', verso: 'v', gabarito: 'C' }, AGORA, pacotes)
    expect((await listarCards(b))[0]!.rico!.letra).toBe('C')
  })

  it('recusa o que deixaria o card sem sentido, sem gravar nada', async () => {
    await expect(corrigirCard(b, id('prova1'), { frente: '  ', verso: 'v', gabarito: 'C' }, AGORA, pacotes)).rejects.toThrow('A frente do card não pode ficar vazia.')
    await expect(corrigirCard(b, id('prova1'), { frente: 'f', verso: 'v', gabarito: null }, AGORA, pacotes)).rejects.toThrow('Escolha o gabarito: Certo ou Errado.')
    expect(contar('arena_cards')).toBe(0)
  })

  it('pergunta e resposta não fica sem verso, mas o verso que é só imagem vale', async () => {
    const y = pacote({ Prova: 0 })
    y.cards = [card('r', 0, { tipo: 'pergunta_resposta', gabarito: null, verso: [{ t: 'img', m: 0 }] })]
    await usar(y)
    await expect(corrigirCard(b, id('r'), { frente: 'f', verso: '  \n ', gabarito: null }, AGORA, pacotes)).rejects.toThrow('O verso do card não pode ficar vazio.')
    expect(contar('arena_cards')).toBe(0)
    await corrigirCard(b, id('r'), { frente: 'f', verso: '[imagem]', gabarito: null }, AGORA, pacotes)
    expect((await listarCards(b))[0]!.rico!.verso).toEqual([{ t: 'img', m: 0 }])
  })

  it('card próprio também', async () => {
    const meu = await proprio('meu')
    await corrigirCard(b, meu.id, { frente: 'meu, certo', verso: '', gabarito: 'E' }, AGORA)
    expect((await listarCards(b))[0]).toMatchObject({ frente: 'meu, certo', verso: null, gabarito: 'E' })
  })
})

describe('SPEC 6.36: o que os cards do baralho não estragam', () => {
  it('card do baralho não se exclui: ele voltaria como novo', async () => {
    await responder('prova1')
    await expect(excluirCard(b, id('prova1'))).rejects.toThrow('Este card veio de um baralho do Anki e voltaria como novo. Use Tirar da fila.')
    expect([contar('arena_cards'), contar('arena_reviews')]).toEqual([1, 1])
    const meu = await proprio('meu')
    await excluirCard(b, meu.id)
    expect(contar('arena_cards')).toBe(1)
  })

  it('remover o baralho não diminui o tempo já contado no dia', async () => {
    const meu = await proprio('meu')
    await responder('prova1', 'C', AGORA, 120_000)
    await responder('prova2', 'C', AGORA, 120_000)
    const min = () => (b.raw.prepare("select duration_min as m from study_sessions where source = 'arena'").get() as { m: number }).m
    expect(min()).toBe(4)
    await removerBaralho(b, 'bar')
    await responderCard(b, { cardId: meu.id, resposta: 'C', confianca: 3, elapsedMs: 60_000 }, mais(1))
    expect(min()).toBe(5)
  })

  it('importar CSV depois dos cards do baralho mantém a ordem dos arquivos', async () => {
    await responder('prova1')
    await importarCsv(b, { arquivo: 'a.csv', disciplinaId: PENAL, texto: 'p1,r1\np2,r2' }, AGORA)
    await importarCsv(b, { arquivo: 'b.csv', disciplinaId: PENAL, texto: 'p3,r3\np4,r4' }, AGORA)
    expect((await filaArena(b, AGORA)).map((c) => c.frente)).toEqual(['p1', 'p2', 'p3', 'p4'])
  })

  it('assunto liberado à mão entra na fila', async () => {
    await liberarAssunto(b, lerBaralhos(b)[0]!.assuntos[1]!.id, AGORA)
    expect((await codigos())[0]).toBe('dolo1')
  })
})

describe('o banco e o pacote de importações diferentes (backup restaurado)', () => {
  const comImagem = (m: number): PacoteTexto => ({ ...x, cards: x.cards.map((c) => (c.codigo === x.cards[0]!.codigo ? { ...c, frente: [...p('com figura'), { t: 'img', m }] } : c)) })
  const imagens = (c: { rico?: { frente: { t: string; m?: number | null }[] } }) => c.rico!.frente.filter((r) => r.t === 'img').map((r) => r.m)
  let codigo: string
  beforeEach(async () => {
    await estudar('prova')
    codigo = x.cards[0]!.codigo
    await usar(comImagem(0))
    await responder(codigo, x.cards[0]!.gabarito as 'C')
  })

  it('o número da imagem do card visto é o do pacote que está no aparelho', async () => {
    const outro = comImagem(7)
    const visto = (await listarCards(b, {}, new Map([['bar', outro]]))).find((c) => c.id === id(codigo))!
    expect(imagens(visto)).toEqual([7])
    const naFila = (await filaArena(b, mais(400 * 24 * 60), new Map([['bar', outro]]))).find((c) => c.id === id(codigo))!
    expect(imagens(naFila)).toEqual([7])
  })

  it('o card que o pacote não tem mais não mostra a figura de outro', async () => {
    const sem: PacoteTexto = { ...x, cards: x.cards.filter((c) => c.codigo !== codigo) }
    expect(imagens((await listarCards(b, {}, new Map([['bar', sem]]))).find((c) => c.id === id(codigo))!)).toEqual([null])
  })

  it('sem o pacote no aparelho, fica o que o banco tem', async () => {
    expect(imagens((await listarCards(b)).find((c) => c.id === id(codigo))!)).toEqual([0])
  })
})
