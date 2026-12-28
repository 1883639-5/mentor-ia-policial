// O baralho do Anki no aparelho (SPEC 6.36), com sessões e bancos de verdade; só o armazém é de mentira.
import { BARALHO, PARTE_MAX, textoDe } from '@pf/core-engine'
import { abrirBancoWasm, carregarSqlite, type BaralhoVisao, type CardFila, type Ligacao } from '@pf/database/web'
import { CANAIS, type Resposta } from '@pf/servicos'
import { createHash, randomFillSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemDoBaralho } from '../src/worker/baralho-local'
import { criarSessao, type Sessao } from '../src/worker/sessao'
import { apkgInventado, PNG, type ApkgInventado } from './apoio/apkg-inventado'
import { armazemFalso } from './apoio/armazem-falso'

const motor = await carregarSqlite()
let agora: string
let abertas: Sessao[]
beforeEach(() => {
  agora = '2026-12-28T13:00:00.000Z'
  abertas = []
})
afterEach(async () => {
  vi.restoreAllMocks()
  for (const s of abertas) await s.encerrar().catch(() => undefined)
})
const passar = (min = 1): void => void (agora = new Date(Date.parse(agora) + min * 60_000).toISOString())
const sha = (d: Uint8Array): string => createHash('sha256').update(d).digest('hex')

async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}

async function navegador(guardado = new Map<string, Uint8Array>()) {
  const armazem = armazemFalso(guardado)
  const avisar = vi.fn()
  const s = criarSessao({ conta: 'ana', armazem, motor, avisar, agora: () => agora })
  abertas.push(s)
  expect(await s.iniciar()).toEqual({ fase: 'pronto' })
  await s.chamar(CANAIS.configLer, [])
  return {
    s,
    guardado,
    gravar: armazem.gravar,
    avisar,
    partes: () => [...guardado.keys()].filter((c) => c.startsWith('ana/baralho/')).sort(),
    baralhos: () => valor<BaralhoVisao[]>(s.chamar(CANAIS.baralhosLer, [])),
    fila: async () => (await valor<CardFila[]>(s.chamar(CANAIS.arenaFila, []))).map((c) => c.id),
    /** O que está gravado, e não o que está na memória. */
    noDisco(sql: string, concurso = 'pf-agente'): unknown[] {
      const b = abrirBancoWasm(motor, guardado.get(`ana/${concurso}`)!)
      try {
        return b.raw.prepare(sql).all()
      } finally {
        b.fechar()
      }
    }
  }
}
type Navegador = Awaited<ReturnType<typeof navegador>>

const aleatorio = (tamanho: number): Uint8Array => new Uint8Array([...PNG.slice(0, 8), ...randomFillSync(new Uint8Array(tamanho - 8))])
const [GRANDE, OUTRA] = [aleatorio(700_000), aleatorio(700_000)]
/** 3 cards: um com cada imagem e um sem. A segunda imagem fica em duas partes. */
const BASE: ApkgInventado = {
  baralhos: [{ caminho: ['Curso', 'Português', 'Crase'], notas: [['Um <img src="a.png">', 'CERTO'], ['Dois <img src="b.png">', 'ERRADO'], ['Três', 'CERTO']] }],
  midias: { 'a.png': GRANDE, 'b.png': OUTRA }
}
const LIGADO: Ligacao[] = [{ caminho: 'Curso > Português > Crase', disciplinaId: 'portugues', topicos: [] }]

async function importar(n: Navegador, o: ApkgInventado = BASE, ocupadas: number[] = [], ligacoes = LIGADO): Promise<ItemDoBaralho> {
  await n.s.conferirApkg(apkgInventado(o), 'Meu.apkg')
  return n.s.importarApkg(ligacoes, ocupadas)
}
const liberar = async (n: Navegador): Promise<void> => {
  for (const x of await n.baralhos()) for (const a of x.assuntos) if (a.disciplinaId) await valor(n.s.chamar(CANAIS.baralhoLiberar, [a.id]))
}

describe('conferir', () => {
  it('conta, sugere e não grava nada', async () => {
    const n = await navegador()
    const antes = new Map(n.guardado)
    n.gravar.mockClear()
    expect(await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')).toEqual({
      nome: 'Meu',
      jaExiste: null,
      cards: 3,
      porTipo: { cebraspe: 3, multipla_escolha: 0, pergunta_resposta: 0 },
      semGabarito: 0,
      imagensQueFaltam: 0,
      fora: [],
      assuntos: [expect.objectContaining({ caminho: 'Curso > Português > Crase', nome: 'Crase', cards: 3, disciplinaId: 'portugues' })],
      bytes: expect.any(Number)
    })
    expect(n.gravar).not.toHaveBeenCalled()
    expect(n.guardado).toEqual(antes)
  })

  it('arquivo que não serve diz por quê e não troca o que já estava escolhido', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const n = await navegador()
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow('Escolha o arquivo de novo.')
    await expect(n.s.conferirApkg(new Uint8Array(50), 'x.apkg')).rejects.toThrow('Este arquivo não é um baralho do Anki, ou veio incompleto.')
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow('Escolha o arquivo de novo.')
  })

  it('quem desiste solta o arquivo conferido', async () => {
    const n = await navegador()
    await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')
    await n.s.descartarApkg()
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow('Escolha o arquivo de novo.')
  })
})

describe('importar', () => {
  it('grava as partes, a lista e o banco numa gravação só', async () => {
    const n = await navegador()
    await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')
    n.gravar.mockClear()
    n.avisar.mockClear()
    const item = await n.s.importarApkg(LIGADO, [0, 2])
    expect(item).toMatchObject({ concurso: 'pf-agente', nome: 'Meu', partesDeTexto: 1, pronto: false, em: agora })
    expect(item.id).not.toContain(':')
    expect(item.partes.map((p) => p.vaga)).toEqual([1, 3, 4])
    expect(n.gravar).toHaveBeenCalledTimes(1)
    expect(n.partes()).toEqual([0, 1, 2].map((i) => `ana/baralho/${item.id}/${i}`))
    for (const [i, p] of item.partes.entries()) {
      const dados = await n.s.parteLocal(item.id, i, item.em)
      expect(dados.length).toBeLessThanOrEqual(PARTE_MAX)
      expect(sha(dados)).toBe(p.sha256)
    }
    expect(item.bytes).toBe(n.partes().reduce((t, c) => t + n.guardado.get(c)!.length, 0))
    expect(await n.s.itensLocais()).toEqual([{ ...item, faltam: [], enviadas: [], naNuvem: false }])
    expect(n.noDisco('select id from baralhos')).toEqual([{ id: item.id }])
    expect(n.avisar).toHaveBeenCalledWith('mudou')
    // o arquivo já virou baralho: um segundo clique não importa outro
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow('Escolha o arquivo de novo.')
  })

  it('sem espaço no navegador, nada fica pela metade', async () => {
    const n = await navegador()
    await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')
    const antes = new Map(n.guardado)
    n.gravar.mockRejectedValueOnce(new DOMException('cheio', 'QuotaExceededError'))
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow(/^Não há espaço neste navegador para o baralho\. Nada foi importado\.$/)
    expect(n.guardado).toEqual(antes)
    expect(await n.s.itensLocais()).toEqual([])
    expect(await n.baralhos()).toEqual([])
    // a pessoa libera espaço e tenta de novo, sem escolher o arquivo outra vez
    await n.s.importarApkg(LIGADO, [])
    expect(await n.baralhos()).toHaveLength(1)
  })

  /** O navegador diz quanto sobra; 20 MB ficam sempre para os registros de estudo. */
  const sobrando = (livre: number) => vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 1e9, usage: 1e9 - livre }) } })

  it('sem folga para os registros, o baralho nem começa a ser gravado', async () => {
    const n = await navegador()
    await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')
    const antes = new Map(n.guardado)
    sobrando(19_000_000)
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow('Não há espaço neste navegador para o baralho. Nada foi importado.')
    expect(n.guardado).toEqual(antes)
    sobrando(30_000_000)
    await n.s.importarApkg(LIGADO, [])
    expect(await n.baralhos()).toHaveLength(1)
    vi.unstubAllGlobals()
  })

  it('parte que vem da conta sem espaço aqui: diz que falta lugar, e não que está estragada', async () => {
    const origem = await navegador()
    const item = await importar(origem)
    const dados = await origem.s.parteLocal(item.id, 0, item.em)
    const n = await navegador()
    await n.s.receberItem(item)
    sobrando(1_000_000)
    expect(await n.s.receberParte(item.id, 0, dados)).toBe('sem-lugar')
    vi.unstubAllGlobals()
    n.gravar.mockRejectedValueOnce(new DOMException('cheio', 'QuotaExceededError'))
    expect(await n.s.receberParte(item.id, 0, dados)).toBe('sem-lugar')
    expect((await n.s.itensLocais())[0]!.faltam).toContain(0)
    expect(await n.s.receberParte(item.id, 0, dados)).toBe(true)
  })

  it('outra falha ao gravar também não importa nada, nem estraga o baralho que já existia', async () => {
    const n = await navegador()
    const item = await importar(n)
    const antes = new Map(n.guardado)
    passar()
    await n.s.conferirApkg(apkgInventado({ ...BASE, baralhos: [{ ...BASE.baralhos[0]!, notas: [['Um', 'ERRADO'], ['Dois', 'CERTO']] }] }), 'Novo.apkg')
    n.gravar.mockRejectedValueOnce(new Error('disco'))
    await expect(n.s.importarApkg(LIGADO, [])).rejects.toThrow('Não consegui salvar neste navegador. Nada foi importado.')
    expect(n.guardado).toEqual(antes)
    expect(await n.s.itensLocais()).toEqual([expect.objectContaining({ id: item.id, em: item.em })])
    expect((await n.baralhos())[0]).toMatchObject({ nome: 'Meu', assuntos: [{ total: 3 }] })
  })

  it('ligação que não existe é recusada, e nada fica', async () => {
    const n = await navegador()
    await expect(importar(n, BASE, [], [{ ...LIGADO[0]!, disciplinaId: 'nada' }])).rejects.toThrow('Matéria não encontrada.')
    expect(await n.s.itensLocais()).toEqual([])
    expect(await n.baralhos()).toEqual([])
    expect(n.partes()).toEqual([])
  })

  it('sem vaga na conta, não importa', async () => {
    const n = await navegador()
    const todasMenosDuas = Array.from({ length: BARALHO.vagas - 2 }, (_, i) => i)
    await expect(importar(n, BASE, todasMenosDuas)).rejects.toThrow('Não há espaço para este baralho.')
    expect(await n.s.itensLocais()).toEqual([])
  })

  it('dois baralhos não dividem vaga, mesmo antes de o primeiro ir para a nuvem', async () => {
    const n = await navegador()
    const um = await importar(n)
    const dois = await importar(n, { baralhos: [{ caminho: ['Outro'], notas: Array.from({ length: 9 }, (_, i) => [`outra ${i}`, 'CERTO']) }], codigo: 'x' }, [], [])
    expect(dois.id).not.toBe(um.id)
    expect(new Set([...um.partes, ...dois.partes].map((p) => p.vaga)).size).toBe(4)
  })
})

describe('importar de novo', () => {
  const MAIOR = { ...BASE, baralhos: [{ ...BASE.baralhos[0]!, notas: [...BASE.baralhos[0]!.notas, ['Quatro', 'CERTO']] }] }

  it('reconhece o baralho, mantém o id, o progresso e as vagas do que não mudou', async () => {
    const n = await navegador()
    const antes = await importar(n)
    await liberar(n)
    await valor(n.s.chamar(CANAIS.arenaResponder, [{ cardId: `bk:${antes.id}:g3`, resposta: 'C', confianca: 3, elapsedMs: 1000 }]))
    await n.s.anotarEnvio(antes.id, antes.em, { naNuvem: true, pronto: true, enviadas: [0, 1, 2] })
    passar()
    const c = await n.s.conferirApkg(apkgInventado(MAIOR), 'Meu.apkg')
    expect(c).toMatchObject({ jaExiste: antes.id, cards: 4, assuntos: [{ disciplinaId: 'portugues', certeza: 'boa' }] })
    const depois = await n.s.importarApkg([], [])
    expect(depois.id).toBe(antes.id)
    expect(depois.em > antes.em).toBe(true)
    expect(depois.partes.slice(1)).toEqual(antes.partes.slice(1))
    // só o texto mudou: as imagens já enviadas não vão de novo
    expect(await n.s.itensLocais()).toEqual([{ ...depois, pronto: false, faltam: [], enviadas: [1, 2], naNuvem: false }])
    expect((await n.baralhos())[0]!.assuntos).toEqual([expect.objectContaining({ total: 4, vistos: 1 })])
  })

  it('com menos partes, as que sobram saem do aparelho', async () => {
    const n = await navegador()
    const { id } = await importar(n)
    passar()
    await importar(n, { baralhos: BASE.baralhos })
    expect(n.partes()).toEqual([`ana/baralho/${id}/0`])
  })

  it('no mesmo milissegundo, a importação nova ainda é a mais nova', async () => {
    const n = await navegador()
    const antes = await importar(n)
    expect((await importar(n)).em > antes.em).toBe(true)
  })
})

describe('a Arena com o pacote', () => {
  it('traz os novos, inclusive depois de abrir de novo', async () => {
    const n = await navegador()
    const { id } = await importar(n)
    expect(await n.fila()).toEqual([])
    await liberar(n)
    expect(await n.fila()).toEqual(['g1', 'g2', 'g3'].map((g) => `bk:${id}:${g}`))
    await n.s.encerrar()
    expect(await (await navegador(n.guardado)).fila()).toHaveLength(3)
  })

  it('o de outro concurso não entra', async () => {
    const n = await navegador()
    await importar(n)
    await liberar(n)
    await valor(n.s.chamar(CANAIS.perfilTrocar, ['prf']))
    expect(await n.baralhos()).toEqual([])
    expect(await n.fila()).toEqual([])
    // o mesmo arquivo, aqui, é outro baralho
    expect((await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')).jaExiste).toBeNull()
    await valor(n.s.chamar(CANAIS.perfilTrocar, ['pf-agente']))
    expect(await n.fila()).toHaveLength(3)
  })

  it('baralho no banco sem pacote: a Arena abre com as revisões, e o arquivo é reconhecido', async () => {
    const n = await navegador()
    const { id } = await importar(n)
    await liberar(n)
    await valor(n.s.chamar(CANAIS.arenaResponder, [{ cardId: `bk:${id}:g3`, resposta: 'E', confianca: 3, elapsedMs: 1000 }]))
    const { em } = (await n.s.itensLocais())[0]!
    // de uma importação que já foi trocada por outra: não vale mais
    await n.s.removerLocal(id, { em: '2020-01-01T00:00:00.000Z' })
    expect(await n.s.itensLocais()).toHaveLength(1)
    await n.s.removerLocal(id, { em })
    expect(n.partes()).toEqual([])
    expect(await n.s.itensLocais()).toEqual([])
    expect(await n.baralhos()).toEqual([expect.objectContaining({ id })])
    passar(60 * 24)
    expect(await n.fila()).toEqual([`bk:${id}:g3`])
    expect((await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')).jaExiste).toBe(id)
  })

  it('pacote sem linha no banco (Começar de novo) continua na lista do aparelho', async () => {
    const n = await navegador()
    const { id } = await importar(n)
    await n.s.encerrar()
    await n.s.recomecar('pf-agente')
    await n.s.iniciar()
    expect(await n.baralhos()).toEqual([])
    expect(await n.s.itensLocais()).toEqual([expect.objectContaining({ id })])
    expect(await n.fila()).toEqual([])
    expect((await n.s.conferirApkg(apkgInventado(BASE), 'Meu.apkg')).jaExiste).toBe(id)
  })
})

describe('remover', () => {
  it('tira o pacote, os cards e as respostas', async () => {
    const n = await navegador()
    const { id } = await importar(n)
    await liberar(n)
    await valor(n.s.chamar(CANAIS.arenaResponder, [{ cardId: `bk:${id}:g3`, resposta: 'C', confianca: 3, elapsedMs: 1000 }]))
    n.avisar.mockClear()
    await n.s.removerLocal(id, { concurso: null })
    expect(n.partes()).toEqual([])
    expect(await n.baralhos()).toEqual([])
    expect(n.noDisco('select id from arena_cards')).toEqual([])
    expect(n.avisar).toHaveBeenCalledWith('mudou')
  })

  it('o de outro concurso sai também do banco dele, como mudança por enviar', async () => {
    const n = await navegador()
    const { id } = await importar(n)
    await valor(n.s.chamar(CANAIS.perfilTrocar, ['prf']))
    for (const [c, e] of Object.entries(await n.s.estados())) await n.s.enviado(c, 1, e.mudancas)
    expect((await n.s.estados())['pf-agente']).toMatchObject({ sujo: false })
    await n.s.removerLocal(id, { concurso: null })
    expect(n.noDisco('select id from baralhos')).toEqual([])
    expect((await n.s.estados())['pf-agente']).toMatchObject({ sujo: true })
  })

  it('só com a linha no banco também sai', async () => {
    const n = await navegador()
    const { id, em } = await importar(n)
    await n.s.removerLocal(id, { em })
    await n.s.removerLocal(id, { concurso: null })
    expect(await n.baralhos()).toEqual([])
  })
})

describe('receber da nuvem', () => {
  async function doisAparelhos() {
    const a = await navegador()
    const item = { ...(await importar(a)), pronto: true }
    const parte = (i: number) => a.s.parteLocal(item.id, i, item.em)
    const b = await navegador(new Map([['ana/pf-agente', a.guardado.get('ana/pf-agente')!], ['ana/perfis', a.guardado.get('ana/perfis')!]]))
    return { a, b, item, parte }
  }

  it('o texto chega e a Arena já traz os novos; as imagens, quando vierem', async () => {
    const { b, item, parte } = await doisAparelhos()
    await liberar(b)
    await b.s.receberItem(item)
    expect(await b.s.itensLocais()).toEqual([{ ...item, faltam: [0, 1, 2], enviadas: [], naNuvem: true }])
    expect(await b.fila()).toEqual([])
    expect(await b.s.imagem(item.id, 1)).toEqual({ faltam: [0] })
    await b.s.receberParte(item.id, 0, await parte(0))
    expect(await b.fila()).toHaveLength(3)
    expect(await b.s.imagem(item.id, 0)).toEqual({ faltam: [1] })
    expect(await b.s.imagem(item.id, 1)).toEqual({ faltam: [1, 2] })
    await b.s.receberParte(item.id, 1, await parte(1))
    expect(await b.s.imagem(item.id, 0)).toEqual({ dados: GRANDE, mime: 'image/png' })
    expect(await b.s.imagem(item.id, 1)).toEqual({ faltam: [2] })
    await b.s.receberParte(item.id, 2, await parte(2))
    // atravessa duas partes
    expect(await b.s.imagem(item.id, 1)).toEqual({ dados: OUTRA, mime: 'image/png' })
    expect((await b.s.itensLocais())[0]!.faltam).toEqual([])
    await expect(b.s.imagem(item.id, 2)).rejects.toThrow('Esta imagem não está no baralho.')
  })

  it('parte diferente da anunciada é recusada e não é gravada', async () => {
    const { b, item, parte } = await doisAparelhos()
    await b.s.receberItem(item)
    expect(await b.s.receberParte(item.id, 0, await parte(1))).toBe(false)
    await expect(b.s.receberParte('nada', 0, await parte(0))).rejects.toThrow()
    expect(b.partes()).toEqual([])
    await expect(b.s.parteLocal(item.id, 0, item.em)).rejects.toThrow()
  })

  it('de novo o mesmo item: o que já chegou fica; importado de novo no outro, só o que mudou falta', async () => {
    const { a, b, item, parte } = await doisAparelhos()
    await b.s.receberItem({ ...item, pronto: false })
    for (const i of [0, 1, 2]) await b.s.receberParte(item.id, i, await parte(i))
    await b.s.receberItem(item)
    expect((await b.s.itensLocais())[0]).toMatchObject({ pronto: true, faltam: [] })
    passar()
    const novo = await importar(a, { ...BASE, baralhos: [{ ...BASE.baralhos[0]!, notas: [...BASE.baralhos[0]!.notas, ['Quatro', 'CERTO']] }] })
    await b.s.receberItem(novo)
    expect((await b.s.itensLocais())[0]).toMatchObject({ em: novo.em, pronto: false, faltam: [0] })
    // o daqui já é mais novo que o que a conta disse
    await b.s.receberItem(item)
    expect((await b.s.itensLocais())[0]).toMatchObject({ em: novo.em })
  })

  it('anotação de um envio que já foi trocado por outra importação não vale', async () => {
    const n = await navegador()
    const antes = await importar(n)
    passar()
    await importar(n)
    expect(await n.s.anotarEnvio(antes.id, antes.em, { pronto: true })).toBe(false)
    expect((await n.s.itensLocais())[0]).toMatchObject({ pronto: false })
    await expect(n.s.parteLocal(antes.id, 0, antes.em)).rejects.toThrow()
  })
})

it('a aba que perdeu a vez não mexe mais na lista de baralhos, que é da outra', async () => {
  const n = await navegador()
  const item = await importar(n)
  n.s.perder()
  const antes = new Map(n.guardado)
  await expect(n.s.anotarEnvio(item.id, item.em, { pronto: true })).rejects.toThrow('O DelogoCon não está aberto nesta aba.')
  await expect(n.s.removerLocal(item.id, { em: item.em })).rejects.toThrow('O DelogoCon não está aberto nesta aba.')
  expect(n.guardado).toEqual(antes)
})

it('sair da conta leva o baralho', async () => {
  const n = await navegador()
  await importar(n)
  await n.s.encerrar()
  await n.s.esquecer()
  expect([...n.guardado.keys()].filter((c) => c.includes('baralho'))).toEqual([])
})

it('o texto do pacote aberto é o do arquivo', async () => {
  const n = await navegador()
  await importar(n)
  await liberar(n)
  const [primeiro] = await valor<CardFila[]>(n.s.chamar(CANAIS.arenaFila, []))
  expect(textoDe(primeiro!.rico!.frente)).toBe('Um')
})
