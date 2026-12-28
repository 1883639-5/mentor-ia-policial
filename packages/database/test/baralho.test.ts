import type { EditalDaPessoa, PacoteTexto } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  acrescentarExtras,
  aplicarSeed,
  assuntosLiberados,
  corrigirConcursoDaPessoa,
  excluirExtra,
  gravarBaralho,
  guardarCardDoBaralho,
  guardarConcursoDaPessoa,
  idDoCard,
  lerBaralhos,
  liberarAssunto,
  ligarAssunto,
  migrar,
  registrarTempo,
  reconhecerBaralho,
  removerBaralho,
  sugerirLigacoes,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital,
  type Ligacao
} from '../src/index'
import { MIGRACOES } from '../src/migrador'
import { card, p, pacote } from './apoio/baralho'

const PENAL = 'direito-penal'
const TOPICOS = Array.from({ length: 8 }, (_, i) => `prova-${i + 1}`)
const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    ...TOPICOS.map((id, i) => ({ id, disciplina: PENAL, numero: `${i + 1}`, titulo: i === 4 ? 'Acareação' : `Prova ${i + 1}` })),
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' }
  ]
}
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'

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

const PROVA: Ligacao = { caminho: 'Curso > Prova', disciplinaId: PENAL, topicos: TOPICOS }
const importar = (pacote: PacoteTexto, ligacoes: Ligacao[] = [PROVA], agora = AGORA) => gravarBaralho(b, { id: 'bar', pacote, ligacoes }, agora)
const assuntos = () => lerBaralhos(b).flatMap((x) => x.assuntos)
const estudar = (topicoId?: string, iniciadaEm = '2026-12-14T11:00:00.000Z', disciplinaId = PENAL) => registrarTempo(b, { disciplinaId, topicoId, duracaoMin: 30, iniciadaEm }, AGORA)
const sessao = (source: string, topico: string) =>
  b.raw.prepare("insert into study_sessions (id, source, discipline_id, topic_id, started_at, dia_estudo, duration_min, created_at) values (?, ?, ?, ?, ?, ?, 30, ?)").run(source, source, PENAL, topico, AGORA, HOJE, AGORA)
const contar = (tabela: string): number => (b.raw.prepare(`select count(*) as n from ${tabela}`).get() as { n: number }).n
const linha = (sql: string) => ({ ...(b.raw.prepare(sql).get() as Record<string, unknown>) })

describe('SPEC 6.36: baralho no banco', () => {
  it('guarda o baralho e os assuntos, e nenhum card', async () => {
    expect(await importar(pacote({ Prova: 3, Solto: 2 }))).toEqual({ novos: 5, atualizados: 0 })
    expect(lerBaralhos(b)).toMatchObject([
      {
        id: 'bar',
        nome: 'Baralho inventado',
        importadoEm: AGORA,
        assuntos: [
          { nome: 'Prova', disciplinaId: PENAL, topicos: TOPICOS, total: 3, vistos: 0, liberadoEm: null, estudadoEm: null },
          { nome: 'Solto', disciplinaId: null, topicos: [], total: 2, vistos: 0 }
        ]
      }
    ])
    expect(contar('arena_cards')).toBe(0)
  })

  it('a ligação só aceita matéria que existe e assunto dela', async () => {
    await expect(importar(pacote({ Prova: 1 }), [{ ...PROVA, disciplinaId: 'nao-tem' }])).rejects.toThrow('Matéria não encontrada.')
    expect(lerBaralhos(b)).toEqual([])
    await expect(importar(pacote({ Prova: 1 }), [{ ...PROVA, topicos: ['cont-1'] }])).rejects.toThrow('Este assunto não é da matéria escolhida.')
    await expect(importar(pacote({ Prova: 1 }), [{ ...PROVA, disciplinaId: null }])).rejects.toThrow('Este assunto não é da matéria escolhida.')
  })
})

describe('SPEC 6.36: o que libera os cards', () => {
  it('EX-226: registro só com a matéria não libera', async () => {
    await importar(pacote({ Prova: 3 }))
    await estudar()
    expect(assuntosLiberados(b, HOJE)).toEqual([])
  })

  it('EX-227: registro em "acareação" libera Prova', async () => {
    await importar(pacote({ Prova: 3 }))
    await estudar('prova-5')
    const id = assuntos()[0]!.id
    expect(assuntosLiberados(b, HOJE)).toEqual([{ id, baralhoId: 'bar', caminho: 'Curso > Prova', disciplinaId: PENAL, ultimoEm: '2026-12-14T11:00:00.000Z', hoje: true, porVer: 3 }])
    expect(assuntosLiberados(b, '2026-12-15')).toMatchObject([{ hoje: false }])
    expect(assuntos()[0]!.estudadoEm).toBe('2026-12-14T11:00:00.000Z')
  })

  it('registro anterior à importação libera', async () => {
    await estudar('prova-1', '2026-12-10T11:00:00.000Z')
    await importar(pacote({ Prova: 3 }))
    expect(assuntosLiberados(b, HOJE)).toMatchObject([{ ultimoEm: '2026-12-10T11:00:00.000Z', hoje: false }])
  })

  it('Simulado e Arena não liberam', async () => {
    await importar(pacote({ Prova: 3 }))
    sessao('simulado', 'prova-1')
    sessao('arena', 'prova-1')
    expect(assuntosLiberados(b, HOJE)).toEqual([])
    expect(assuntos()[0]!.estudadoEm).toBeNull()
  })

  it('liberar à mão vale como estudo naquele instante, sem criar registro', async () => {
    await importar(pacote({ Prova: 3 }))
    const id = assuntos()[0]!.id
    await liberarAssunto(b, id, AGORA)
    expect(assuntosLiberados(b, HOJE)).toMatchObject([{ id, ultimoEm: AGORA, hoje: true }])
    expect(contar('study_sessions')).toBe(0)
    await estudar('prova-1', '2026-12-13T11:00:00.000Z') // o estudo antigo não passa à frente
    expect(assuntosLiberados(b, HOJE)).toMatchObject([{ ultimoEm: AGORA, hoje: true }])
  })

  it('assunto sem matéria não é liberado', async () => {
    await importar(pacote({ Solto: 3 }), [])
    await expect(liberarAssunto(b, assuntos()[0]!.id, AGORA)).rejects.toThrow('Escolha a matéria deste assunto antes de liberar.')
    await expect(liberarAssunto(b, 'nada', AGORA)).rejects.toThrow('Assunto não encontrado.')
  })

  it('assunto com todos os cards vistos não tem mais o que liberar', async () => {
    const x = pacote({ Prova: 1 })
    await importar(x)
    await estudar('prova-1')
    await guardarCardDoBaralho(b, 'bar', x, x.cards[0]!, AGORA)
    expect(assuntosLiberados(b, HOJE)).toEqual([])
  })
})

describe('SPEC 6.36: ligar o assunto', () => {
  it('troca a matéria e os tópicos, e o card já visto vai junto', async () => {
    const x = pacote({ Prova: 2 })
    await importar(x)
    await guardarCardDoBaralho(b, 'bar', x, x.cards[0]!, AGORA)
    const id = assuntos()[0]!.id
    await ligarAssunto(b, id, { disciplinaId: 'contabilidade', topicos: ['cont-1'] })
    expect(assuntos()[0]).toMatchObject({ disciplinaId: 'contabilidade', topicos: ['cont-1'] })
    expect(linha('select discipline_id as d from arena_cards')).toEqual({ d: 'contabilidade' })
    await expect(ligarAssunto(b, 'nada', { disciplinaId: null, topicos: [] })).rejects.toThrow('Assunto não encontrado.')
  })
})

describe('SPEC 6.36: card do baralho no banco', () => {
  it('a múltipla escolha guarda a letra e as alternativas à parte', async () => {
    const x = pacote({ Prova: 0 })
    x.cards = [card('m', 0, { tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C'] })]
    await importar(x)
    expect(await guardarCardDoBaralho(b, 'bar', x, x.cards[0]!, AGORA)).toBe(idDoCard('bar', 'm'))
    expect(linha('select tipo, letra, letras, codigo from baralho_cards')).toEqual({ tipo: 'multipla_escolha', letra: 'B', letras: 'ABC', codigo: 'm' })
    expect(linha('select id, tipo, gabarito, frente, verso, novo, status, criado_por as por, discipline_id as d, topic_id as t from arena_cards')).toEqual({
      id: 'bk:bar:m', tipo: 'pergunta_resposta', gabarito: null, frente: 'frente m', verso: 'verso m', novo: 1, status: 'ativo', por: 'importado', d: PENAL, t: null
    })
  })

  it('assunto sem matéria não guarda card', async () => {
    const x = pacote({ Solto: 1 })
    await importar(x, [])
    await expect(guardarCardDoBaralho(b, 'bar', x, x.cards[0]!, AGORA)).rejects.toThrow('Escolha a matéria deste assunto antes.')
  })
})

describe('SPEC 6.36: importar de novo', () => {
  const ver = async (x: PacoteTexto, ...codigos: string[]) => {
    for (const c of x.cards.filter((k) => codigos.includes(k.codigo))) await guardarCardDoBaralho(b, 'bar', x, c, AGORA)
  }
  const cardDe = (codigo: string) => linha(`select c.frente, k.frente_json as rico, c.gabarito, c.fsrs_json as f, c.due_at as d from arena_cards c join baralho_cards k on k.card_id = c.id where k.codigo = '${codigo}'`)

  it('EX-234: importar de novo', async () => {
    const x = pacote({ Prova: 3 })
    await importar(x)
    await ver(x, 'prova1')
    await liberarAssunto(b, assuntos()[0]!.id, AGORA)
    const [antes, cardAntes] = [assuntos(), cardDe('prova1')]
    expect(await importar(x, [], '2026-12-15T13:00:00.000Z')).toEqual({ novos: 0, atualizados: 0 }) // sem a ligação, fica a de antes
    expect(assuntos()).toEqual(antes)
    expect(cardDe('prova1')).toEqual(cardAntes)
    expect(lerBaralhos(b)[0]!.importadoEm).toBe('2026-12-15T13:00:00.000Z')
  })

  it('o texto e o gabarito que mudaram valem; o progresso fica', async () => {
    const x = pacote({ Prova: 3 })
    await importar(x)
    await ver(x, 'prova1', 'prova2')
    const antes = cardDe('prova1')
    x.cards[0] = card('prova1', 0, { frente: p('texto novo'), gabarito: 'E' })
    x.cards.push(card('prova4'))
    expect(await importar(x)).toEqual({ novos: 1, atualizados: 1 })
    expect(cardDe('prova1')).toEqual({ ...antes, frente: 'texto novo', rico: JSON.stringify(p('texto novo')), gabarito: 'E' })
  })

  it('card que a pessoa corrigiu não muda, a não ser o lugar das imagens', async () => {
    const x = pacote({ Prova: 1 })
    x.cards[0]!.frente = [...p('com erro'), { t: 'img', m: 0 }]
    await importar(x)
    await ver(x, 'prova1')
    b.raw.prepare("update arena_cards set frente = 'certo', corrigido_em = ?").run(AGORA)
    b.raw.prepare('update baralho_cards set frente_json = ?').run(JSON.stringify([...p('certo'), { t: 'img', m: 0 }]))
    x.cards[0]!.frente = [...p('com erro ainda'), { t: 'img', m: 7 }]
    expect(await importar(x)).toEqual({ novos: 0, atualizados: 0 })
    expect(cardDe('prova1')).toMatchObject({ frente: 'certo', rico: JSON.stringify([...p('certo'), { t: 'img', m: 7 }]) })
  })

  it('o card visto que saiu do baralho continua, sem a imagem que já não existe', async () => {
    const x = pacote({ Prova: 2 })
    x.cards[0]!.frente = [...p('sai'), { t: 'img', m: 0 }]
    await importar(x)
    await ver(x, 'prova1')
    x.cards.shift()
    expect(await importar(x)).toEqual({ novos: 0, atualizados: 0 })
    expect(cardDe('prova1').rico).toBe(JSON.stringify([...p('sai'), { t: 'img', m: null }]))
    expect(assuntos()).toMatchObject([{ total: 2, vistos: 1 }])
    x.cards.shift()
    await importar(x)
    expect(assuntos()).toMatchObject([{ total: 1, vistos: 1 }])
  })

  it('assunto que saiu do baralho some, menos se tiver card visto', async () => {
    const x = pacote({ Prova: 1, Solto: 1 })
    await importar(x)
    await ver(x, 'prova1')
    const y = pacote({ Outro: 1 })
    await importar(y)
    expect(assuntos().map((a) => [a.nome, a.total, a.vistos])).toEqual([['Outro', 1, 0], ['Prova', 1, 1]])
  })

  it('o card que mudou de assunto leva o progresso para lá', async () => {
    const x = pacote({ Prova: 2, Conta: 1 })
    const ligacoes = [PROVA, { caminho: 'Curso > Conta', disciplinaId: 'contabilidade', topicos: [] }]
    await importar(x, ligacoes)
    await ver(x, 'prova1')
    x.cards[0]!.assunto = 1
    await importar(x)
    expect(assuntos().map((a) => [a.nome, a.total, a.vistos])).toEqual([['Prova', 1, 0], ['Conta', 2, 1]])
    expect(linha('select discipline_id as d from arena_cards')).toEqual({ d: 'contabilidade' })
  })
})

describe('SPEC 6.36: remover e o que muda em volta', () => {
  it('remover apaga cards, respostas e assuntos; o tempo de estudo fica', async () => {
    const x = pacote({ Prova: 2 })
    await importar(x)
    await estudar('prova-1')
    const id = await guardarCardDoBaralho(b, 'bar', x, x.cards[0]!, AGORA)
    b.raw.prepare("insert into arena_reviews (id, card_id, reviewed_at, dia_estudo, rating, elapsed_ms) values ('r', ?, ?, ?, 3, 9)").run(id, AGORA, HOJE)
    const antes = contar('study_sessions')
    await removerBaralho(b, 'bar')
    for (const t of ['baralhos', 'baralho_assuntos', 'baralho_assunto_topicos', 'baralho_cards', 'arena_cards', 'arena_reviews']) expect([t, contar(t)]).toEqual([t, 0])
    expect(contar('study_sessions')).toBe(antes)
  })

  it('excluir a matéria extra deixa o assunto sem matéria e fora dos liberados', async () => {
    const [extra] = await acrescentarExtras(b, [{ nome: 'Economia', nivel: 1, assuntos: [{ titulo: 'Oferta', leiSeca: false }] }], AGORA)
    await importar(pacote({ Prova: 1 }), [{ ...PROVA, disciplinaId: extra!, topicos: [] }])
    await liberarAssunto(b, assuntos()[0]!.id, AGORA)
    expect(assuntosLiberados(b, HOJE)).toHaveLength(1)
    await excluirExtra(b, extra!, AGORA)
    expect(assuntos()).toMatchObject([{ disciplinaId: null, topicos: [] }])
    expect(assuntosLiberados(b, HOJE)).toEqual([])
  })

  it('a extra excluída que tem registro também', async () => {
    const [extra] = await acrescentarExtras(b, [{ nome: 'Economia', nivel: 1, assuntos: [] }], AGORA)
    await importar(pacote({ Prova: 1 }), [{ ...PROVA, disciplinaId: extra!, topicos: [] }])
    await liberarAssunto(b, assuntos()[0]!.id, AGORA)
    await estudar(undefined, undefined, extra!)
    await excluirExtra(b, extra!, AGORA)
    expect(assuntos()).toMatchObject([{ disciplinaId: null }])
    expect(assuntosLiberados(b, HOJE)).toEqual([])
  })

  it('corrigir o edital sem o tópico tira só a ligação dele', async () => {
    const outro = abrirBanco(':memory:')
    migrar(outro.raw)
    const num = { valor: null, pagina: null, situacao: 'confere' as const }
    const e: EditalDaPessoa = {
      cargo: 'Perito', instituicao: 'Polícia', banca: null, formato: 'ce', total: { ...num, valor: 60 }, pesos: null, proximo: 100,
      blocos: [{ id: 'I', nome: '', questoes: num, materias: [{ id: 'm1', nome: 'Direito Penal', questoes: num, situacao: 'confere', sobras: [], assuntos: ['a1', 'a2'].map((id) => ({ id, titulo: id, pagina: 1, leiSeca: false, situacao: 'confere' as const })) }] }]
    }
    await guardarConcursoDaPessoa(outro, e, AGORA)
    await gravarBaralho(outro, { id: 'bar', pacote: pacote({ Prova: 1 }), ligacoes: [{ caminho: 'Curso > Prova', disciplinaId: 'm1', topicos: ['a1', 'a2'] }] }, AGORA)
    const sem = structuredClone(e)
    sem.blocos[0]!.materias[0]!.assuntos.pop()
    await corrigirConcursoDaPessoa(outro, sem, AGORA)
    expect(lerBaralhos(outro)[0]!.assuntos).toMatchObject([{ disciplinaId: 'm1', topicos: ['a1'] }])
    outro.fechar()
  })
})

describe('migração 0020', () => {
  it('não perde card nem resposta, e diz quais foram certas', () => {
    const velho = abrirBanco(':memory:')
    const antes = MIGRACOES.filter((m) => m.nome < '0020')
    velho.raw.exec('create table _migracoes (nome text primary key, aplicada_em text not null)')
    for (const m of antes) {
      for (const c of m.sql.split('--> statement-breakpoint')) if (c.trim()) velho.raw.exec(c)
      velho.raw.prepare('insert into _migracoes values (?, ?)').run(m.nome, AGORA)
    }
    velho.raw.exec(`
      insert into blocks (id, itens) values ('I', 10);
      insert into disciplines (id, block_id, nome, ordem, itens_estimados) values ('d', 'I', 'D', 1, 10);
      insert into arena_cards (id, tipo, discipline_id, frente, verso, gabarito, status, criado_por, chave, fsrs_json, due_at, created_at) values
        ('ce', 'cebraspe', 'd', 'f', null, 'C', 'ativo', 'manual', 'f', '{}', '${AGORA}', '${AGORA}'),
        ('pr', 'pergunta_resposta', 'd', 'g', 'v', null, 'suspenso', 'manual', 'g', '{}', '${AGORA}', '${AGORA}');
      insert into arena_reviews (id, card_id, reviewed_at, dia_estudo, resposta, rating, elapsed_ms) values
        ('1', 'ce', '${AGORA}', '${HOJE}', 'C', 3, 10), ('2', 'ce', '${AGORA}', '${HOJE}', 'E', 1, 10), ('3', 'pr', '${AGORA}', '${HOJE}', null, 1, 10);
    `)
    expect(migrar(velho.raw)).toEqual(MIGRACOES.slice(antes.length).map((m) => m.nome))
    expect((velho.raw.prepare('select id, status from arena_cards order by id').all() as object[]).map((x) => ({ ...x }))).toEqual([{ id: 'ce', status: 'ativo' }, { id: 'pr', status: 'suspenso' }])
    expect((velho.raw.prepare('select id, certa, fora_da_conta as f from arena_reviews order by id').all() as object[]).map((x) => ({ ...x }))).toEqual([{ id: '1', certa: 1, f: 0 }, { id: '2', certa: 0, f: 0 }, { id: '3', certa: null, f: 0 }])
    velho.fechar()
  })
})

describe('SPEC 6.36: reconhecer e sugerir na conferência', () => {
  const VAZIO: ReadonlyMap<string, PacoteTexto> = new Map()
  const outro = pacote({ Vacina: 4 })

  it('metade ou mais dos códigos do menor já importados: é o mesmo baralho', async () => {
    const antigo = pacote({ Prova: 4 })
    await importar(antigo)
    const aqui = new Map([['bar', antigo]])
    expect(reconhecerBaralho(b, antigo, aqui)).toBe('bar')
    expect(reconhecerBaralho(b, pacote({ Prova: 40 }), aqui)).toBe('bar') // cresceu
    expect(reconhecerBaralho(b, { ...outro, cards: [...antigo.cards.slice(0, 2), ...outro.cards.slice(0, 2)] }, aqui)).toBe('bar')
    expect(reconhecerBaralho(b, { ...outro, cards: [...antigo.cards.slice(0, 1), ...outro.cards] }, aqui)).toBeNull()
    expect(reconhecerBaralho(b, outro, aqui)).toBeNull()
  })

  it('sem o pacote neste aparelho, vale o que está no banco: os cards vistos ou, sem nenhum, os assuntos', async () => {
    const antigo = pacote({ Prova: 4 })
    await importar(antigo)
    expect(reconhecerBaralho(b, pacote({ Prova: 9 }), VAZIO)).toBe('bar')
    expect(reconhecerBaralho(b, outro, VAZIO)).toBeNull()
    await b.transacao(() => guardarCardDoBaralho(b, 'bar', antigo, antigo.cards[3]!, AGORA))
    expect(reconhecerBaralho(b, antigo, VAZIO)).toBe('bar')
    expect(reconhecerBaralho(b, pacote({ Prova: 2 }), VAZIO)).toBeNull()
  })

  it('pacote que ficou sem linha no banco também é reconhecido', () => {
    expect(reconhecerBaralho(b, outro, new Map([['solto', outro]]))).toBe('solto')
  })

  it('sugere a matéria e os tópicos, e respeita a ligação que a pessoa já fez', async () => {
    const x: PacoteTexto = {
      ...pacote({ Acareação: 2, Prova: 1, Vacina: 1 }),
      assuntos: ['Acareação', 'Prova', 'Vacina'].map((nome) => ({ caminho: nome, nome, niveis: nome === 'Vacina' ? [nome] : ['Direito Penal', nome] }))
    }
    expect(await sugerirLigacoes(b, x, null)).toEqual([
      { caminho: 'Acareação', disciplinaId: PENAL, topicos: ['prova-5'], certeza: 'boa' },
      { caminho: 'Prova', disciplinaId: PENAL, topicos: TOPICOS.filter((t) => t !== 'prova-5'), certeza: 'boa' },
      { caminho: 'Vacina', disciplinaId: null, topicos: [], certeza: 'nenhuma' }
    ])
    await importar(x, [{ caminho: 'Acareação', disciplinaId: 'contabilidade', topicos: ['cont-1'] }, { caminho: 'Vacina', disciplinaId: null, topicos: [] }])
    const depois = await sugerirLigacoes(b, x, 'bar')
    expect(depois[0]).toEqual({ caminho: 'Acareação', disciplinaId: 'contabilidade', topicos: ['cont-1'], certeza: 'boa' })
    expect(depois[1]).toMatchObject({ disciplinaId: PENAL })
  })
})
