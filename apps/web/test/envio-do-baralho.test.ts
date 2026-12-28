// O baralho do Anki entre o aparelho e a conta (SPEC 6.36): sessões e bancos de verdade, com a nuvem de mentira.
import { carregarSqlite, type BaralhoVisao, type CardFila, type Ligacao } from '@pf/database/web'
import { CANAIS, type Resposta, type SituacaoDosBaralhos } from '@pf/servicos/canais'
import { randomFillSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarEnvioDoBaralho, type EnvioDoBaralho } from '../src/nuvem/envio-do-baralho'
import type { ItemDoBaralho } from '../src/worker/baralho-local'
import { criarSessao, type Sessao } from '../src/worker/sessao'
import { apkgInventado, PNG, type ApkgInventado } from './apoio/apkg-inventado'
import { armazemFalso } from './apoio/armazem-falso'
import { baralhosFalsos, relogioFalso, semRede } from './apoio/nuvem-falsa'

const motor = await carregarSqlite()
const imagem = (): Uint8Array => new Uint8Array([...PNG.slice(0, 8), ...randomFillSync(new Uint8Array(699_992))])
const MIDIAS = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((n) => [`${n}.png`, imagem()]))
/** 5 cards com imagem, em 5 partes: a do texto e 4 de imagens. */
const GRANDE: ApkgInventado = { baralhos: [{ caminho: ['Português', 'Crase'], notas: Object.keys(MIDIAS).map((m) => [`Card <img src="${m}">`, 'CERTO']) }], midias: MIDIAS }
const PEQUENO: ApkgInventado = { baralhos: [{ caminho: ['Português', 'Verbo'], notas: Array.from({ length: 12 }, (_, i) => [`Verbo ${i}`, 'ERRADO']) }], codigo: 'v' }
const ligado = (assunto: string): Ligacao[] => [{ caminho: `Português > ${assunto}`, disciplinaId: 'portugues', topicos: [] }]

let nuvem: ReturnType<typeof baralhosFalsos>
let relogio: ReturnType<typeof relogioFalso>
let abertos: { envio: EnvioDoBaralho; s: Sessao }[]
beforeEach(() => {
  nuvem = baralhosFalsos()
  relogio = relogioFalso()
  abertos = []
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(async () => {
  for (const { envio, s } of abertos) {
    envio.parar()
    await s.encerrar().catch(() => undefined)
  }
  vi.restoreAllMocks()
})

async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}

/** `copia`: o banco que este aparelho recebeu pelos registros de estudo. */
async function aparelho({ copia, poupar = false, guardado = new Map<string, Uint8Array>() }: { copia?: { guardado: Map<string, Uint8Array> }; poupar?: boolean; guardado?: Map<string, Uint8Array> } = {}) {
  if (copia) for (const c of ['ana/pf-agente', 'ana/perfis']) guardado.set(c, copia.guardado.get(c)!)
  const s: Sessao = criarSessao({ conta: 'ana', armazem: armazemFalso(guardado), motor, avisar: () => undefined, agora: relogio.agora })
  expect(await s.iniciar()).toEqual({ fase: 'pronto' })
  const envio = criarEnvioDoBaralho({ uid: 'ana', depois: null, baralhos: nuvem.baralhos, local: s, poupar: () => poupar, esperar: relogio.esperar })
  const vistas: SituacaoDosBaralhos[] = []
  envio.aoMudar((x) => vistas.push(x))
  const a = {
    s,
    envio,
    guardado,
    vistas,
    async importar(o = GRANDE, ligacoes = ligado('Crase')): Promise<ItemDoBaralho> {
      const { jaExiste } = await s.conferirApkg(apkgInventado(o), 'Meu.apkg')
      const { vagas, em } = await envio.ocupacao(jaExiste)
      const item = await s.importarApkg(ligacoes, vagas, em)
      for (const b of await a.noBanco()) for (const x of b.assuntos) if (x.disciplinaId) await valor(s.chamar(CANAIS.baralhoLiberar, [x.id]))
      return item
    },
    noBanco: () => valor<BaralhoVisao[]>(s.chamar(CANAIS.baralhosLer, [])),
    fila: async () => (await valor<CardFila[]>(s.chamar(CANAIS.arenaFila, []))).length,
    fase: (i = 0) => envio.situacao().baralhos[i]
  }
  abertos.push(a)
  return a
}

describe('enviar', () => {
  it('o índice antes, as partes no meio e "pronto" por último', async () => {
    const a = await aparelho()
    const { id, bytes, partes } = await a.importar()
    expect(partes).toHaveLength(5)
    expect(await a.envio.porEnviar()).toMatchObject({ total: 5 })
    await a.envio.acertar()
    expect(nuvem.passos).toEqual(['índice a caminho', 'vaga 0', 'vaga 1', 'vaga 2', 'vaga 3', 'vaga 4', 'índice pronto'])
    expect(a.envio.situacao()).toEqual({ lida: true, usado: bytes, limite: 60_000_000, baralhos: [{ id, nome: 'Meu', concurso: 'pf-agente', fase: 'guardado', feitas: 5, total: 5 }] })
    expect(a.vistas.map((v) => v.baralhos[0] && `${v.baralhos[0].fase} ${v.baralhos[0].feitas}`)).toEqual(expect.arrayContaining(['enviando 0', 'enviando 3', 'guardado 5']))
    expect(await a.envio.porEnviar()).toBeNull()
    // nada mudou: nada vai de novo
    nuvem.passos.length = 0
    await a.envio.acertar()
    expect(nuvem.passos).toEqual([])
  })

  it('interrompido na parte 3 de 5, continua dela, mesmo depois de recarregar a página', async () => {
    const a = await aparelho()
    await a.importar()
    nuvem.antes((op, vaga) => {
      if (op === 'gravarVaga' && vaga === 2) throw semRede()
    })
    await a.envio.acertar()
    expect(a.fase()).toMatchObject({ fase: 'parado', feitas: 2, total: 5 })
    expect(await a.envio.porEnviar()).toEqual({ feitas: 2, total: 5 })
    nuvem.normal()
    nuvem.passos.length = 0
    await a.s.encerrar()
    const deNovo = await aparelho({ guardado: a.guardado })
    await deNovo.envio.acertar()
    expect(nuvem.passos).toEqual(['vaga 2', 'vaga 3', 'vaga 4', 'índice pronto'])
  })

  it('sem internet fica parado, sem erro para a pessoa; tenta de novo sozinho em um minuto', async () => {
    const a = await aparelho()
    await a.importar()
    nuvem.antes(() => {
      throw semRede()
    })
    const console_ = vi.spyOn(console, 'error').mockImplementation(() => {})
    await a.envio.acertar()
    // estar sem internet é esperado: nada no console (a fumaça cobra isso)
    expect(console_).not.toHaveBeenCalled()
    console_.mockRestore()
    expect(a.fase()).toMatchObject({ fase: 'parado', feitas: 0, total: 5 })
    nuvem.normal()
    await relogio.avancar(60)
    await vi.waitFor(() => expect(a.fase()).toMatchObject({ fase: 'guardado' }))
  })

  it('chamadas juntas viram uma, e o que mudou no meio também vai', async () => {
    const a = await aparelho()
    await a.importar()
    let importou: Promise<unknown> | null = null
    nuvem.antes((op, vaga) => {
      if (op === 'gravarVaga' && vaga === 1) importou ??= a.importar(PEQUENO, ligado('Verbo')).then(() => a.envio.acertar())
    })
    await Promise.all([a.envio.acertar(), a.envio.acertar()])
    await importou
    expect(nuvem.itens().map((i) => i.pronto)).toEqual([true, true])
    expect(nuvem.passos.filter((p) => p === 'vaga 0')).toHaveLength(1)
  })

  it('parar interrompe entre uma parte e outra; acertar retoma', async () => {
    const a = await aparelho()
    await a.importar()
    nuvem.antes((op, vaga) => {
      if (op === 'gravarVaga' && vaga === 1) a.envio.parar()
    })
    await a.envio.acertar()
    expect(nuvem.passos).toEqual(['índice a caminho', 'vaga 0', 'vaga 1'])
    nuvem.normal()
    await a.envio.acertar()
    expect(nuvem.itens()[0]!.pronto).toBe(true)
  })

  it('importado de novo no meio do envio: vale o novo, e só ele fica pronto', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    let importou = false
    nuvem.antes(async (op, vaga) => {
      if (op !== 'gravarVaga' || vaga !== 2 || importou) return
      importou = true
      await a.importar({ ...GRANDE, baralhos: [{ ...GRANDE.baralhos[0]!, notas: [...GRANDE.baralhos[0]!.notas, ['Mais um', 'CERTO']] }] })
    })
    await a.envio.acertar()
    const [local] = await a.s.itensLocais()
    expect(nuvem.itens()).toEqual([expect.objectContaining({ id, em: local!.em, pronto: true })])
    for (const [n, p] of local!.partes.entries()) expect(nuvem.vagas.get(p.vaga)).toEqual(await a.s.parteLocal(id, n, local!.em))
  })

  it('com menos partes, as vagas que sobraram são apagadas da conta', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    relogio.dormir(60)
    await a.importar({ baralhos: GRANDE.baralhos })
    await a.envio.acertar()
    expect([...nuvem.vagas.keys()]).toEqual([0])
    expect(nuvem.itens()[0]).toMatchObject({ pronto: true, partes: [{ vaga: 0 }] })
  })

  it('dois aparelhos escolheram a mesma vaga: o segundo muda de lugar, e os dois baralhos chegam inteiros', async () => {
    const a = await aparelho()
    const b = await aparelho()
    await a.importar(PEQUENO, ligado('Verbo'))
    await b.importar()
    await a.envio.acertar()
    await b.envio.acertar()
    const vagas = nuvem.itens().flatMap((i) => i.partes.map((p) => p.vaga))
    expect(new Set(vagas).size).toBe(6)
    const c = await aparelho()
    await c.envio.acertar()
    expect((await c.s.itensLocais()).map((i) => i.faltam)).toEqual([[], []])
  })

  it('a conta encheu enquanto isso: diz que não há espaço, e o resto continua', async () => {
    const a = await aparelho()
    await a.importar()
    nuvem.por([{ id: 'outro', concurso: 'prf', nome: 'Outro', bytes: 59_000_000, partesDeTexto: 1, partes: Array.from({ length: 68 }, (_, vaga) => ({ vaga, sha256: `s${vaga}` })), pronto: false, em: relogio.agora() }])
    await a.envio.acertar()
    expect(a.envio.situacao().baralhos.find((b) => b.id !== 'outro')).toMatchObject({ fase: 'sem-espaco' })
    expect(nuvem.itens()).toHaveLength(1)
    // este não vai: não conta como "a caminho", e a saída precisa dizer outra coisa dele
    expect(await a.envio.porEnviar()).toEqual({ feitas: 0, total: 0, semEspaco: 1 })
  })
})

describe('chegar no outro aparelho', () => {
  it('antes de o envio terminar: diz que está chegando, e a Arena abre', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    nuvem.antes((op, vaga) => {
      if (op === 'gravarVaga' && vaga === 3) throw semRede()
    })
    await a.envio.acertar()
    nuvem.normal()
    const b = await aparelho({ copia: a })
    await b.envio.acertar()
    expect(b.fase()).toMatchObject({ id, fase: 'chegando', feitas: 0, total: 5 })
    expect(await b.fila()).toBe(0)
    expect(await b.envio.porEnviar()).toBeNull() // quem ainda tem o que enviar é o outro

    await a.envio.acertar()
    await b.envio.acertar()
    expect(b.fase()).toMatchObject({ fase: 'guardado', feitas: 5 })
    expect(await b.fila()).toBe(5)
  })

  it('o texto vem primeiro', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    const lidas: number[] = []
    const b = await aparelho({ copia: a })
    nuvem.antes(async (op, vaga) => {
      if (op !== 'lerVaga') return
      if (lidas.length === 1) expect(await b.fila()).toBe(5)
      lidas.push(vaga!)
    })
    await b.envio.acertar()
    expect(lidas).toEqual([0, 1, 2, 3, 4])
  })

  it('poupando dados, só o texto; a imagem pedida vem na hora', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a, poupar: true })
    await b.envio.acertar()
    expect((await b.s.itensLocais())[0]!.faltam).toEqual([1, 2, 3, 4])
    expect(b.fase()).toMatchObject({ fase: 'guardado' })
    await b.envio.buscar(id, [2])
    expect((await b.s.itensLocais())[0]!.faltam).toEqual([1, 3, 4])
  })

  it('sem espaço neste navegador, para no primeiro baralho que não cabe e diz por quê', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    const lidas: number[] = []
    nuvem.antes((op, vaga) => {
      if (op !== 'lerVaga') return
      lidas.push(vaga!)
      // o texto entra; a primeira imagem já não cabe
      if (vaga === 1) vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 1e9, usage: 1e9 }) } })
    })
    await b.envio.acertar()
    vi.unstubAllGlobals()
    expect(lidas).toEqual([0, 1])
    expect(b.fase()).toMatchObject({ fase: 'sem-lugar', feitas: 1, total: 5 })
    // com espaço de novo, a passada seguinte termina
    nuvem.normal()
    await b.envio.acertar()
    expect(b.fase()).toMatchObject({ fase: 'guardado', feitas: 5 })
  })

  it('a imagem pedida passa na frente, e não é baixada duas vezes', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    const lidas: number[] = []
    let pedida: Promise<void> | null = null
    nuvem.antes((op, vaga) => {
      if (op !== 'lerVaga') return
      lidas.push(vaga!)
      if (vaga === 1) pedida ??= b.envio.buscar(id, [4])
    })
    await b.envio.acertar()
    await pedida
    expect(lidas).toEqual([0, 1, 4, 2, 3])
  })

  it('sem internet no aparelho novo, diz que ainda não leu a conta', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    nuvem.antes(() => {
      throw semRede()
    })
    await b.envio.acertar()
    expect(b.envio.situacao()).toMatchObject({ lida: false, baralhos: [] })
    nuvem.normal()
    await b.envio.acertar()
    expect(b.envio.situacao()).toMatchObject({ lida: true })
  })

  it('parte estragada na conta não entra, e o resto chega', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    nuvem.vagas.set(3, new Uint8Array([1, 2, 3]))
    const b = await aparelho({ copia: a })
    await b.envio.acertar()
    expect(b.fase()).toMatchObject({ fase: 'estragado', feitas: 4 })
    expect((await b.s.itensLocais())[0]!.faltam).toEqual([3])
    expect(await b.fila()).toBe(5)
  })

  it('texto que não chega de um baralho não segura o envio de outro; importar de novo conserta', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    nuvem.vagas.delete(0)
    const b = await aparelho({ copia: a })
    await b.importar(PEQUENO, ligado('Verbo'))
    await b.envio.acertar()
    expect(nuvem.itens().map((i) => i.pronto)).toEqual([true, true])
    expect(await b.envio.porEnviar()).toBeNull()
    expect(b.envio.situacao().baralhos.map((x) => x.fase).sort()).toEqual(['estragado', 'guardado'])

    await b.importar()
    await b.envio.acertar()
    expect(b.envio.situacao().baralhos.map((x) => x.fase)).toEqual(['guardado', 'guardado'])
    expect(nuvem.vagas.has(0)).toBe(true)
  })

  it('importado de novo no outro, ainda a caminho: as partes do antigo não são mais buscadas', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    nuvem.antes((op, vaga) => {
      if (op === 'lerVaga' && vaga === 2) throw semRede()
    })
    await b.envio.acertar()
    nuvem.por(nuvem.itens().map((i) => ({ ...i, em: '2030-01-01T00:00:00.000Z', pronto: false })))
    const lidas: number[] = []
    nuvem.antes((op, vaga) => void (op === 'lerVaga' && lidas.push(vaga!)))
    await b.envio.acertar()
    expect(lidas).toEqual([])
    expect(b.fase()).toMatchObject({ fase: 'chegando' })
  })

  it('importado de novo no outro: este continua com o antigo até o novo estar pronto', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    await b.envio.acertar()
    relogio.dormir(60)
    const novo = await a.importar({ ...GRANDE, baralhos: [{ ...GRANDE.baralhos[0]!, notas: [...GRANDE.baralhos[0]!.notas, ['Mais um', 'CERTO']] }] })
    nuvem.antes((op) => {
      if (op === 'gravarVaga') throw semRede()
    })
    await a.envio.acertar()
    nuvem.normal()
    nuvem.passos.length = 0
    await b.envio.acertar()
    expect(nuvem.passos).toEqual([]) // o antigo não vai por cima do novo
    expect(b.fase()).toMatchObject({ fase: 'chegando' })
    expect(await b.fila()).toBe(5)
    await a.envio.acertar()
    await b.envio.acertar()
    expect((await b.s.itensLocais())[0]).toMatchObject({ em: novo.em, faltam: [] })
    // só o texto mudou: as imagens não desceram de novo
    expect(b.fase()).toMatchObject({ fase: 'guardado', feitas: 5 })
  })
})

describe('remover', () => {
  it('sai da conta e daqui; o outro aparelho apaga o pacote dele, e o banco segue os registros', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    await b.envio.acertar()
    await a.envio.remover(id)
    expect(nuvem.itens()).toEqual([])
    expect(nuvem.vagas.size).toBe(0)
    expect(await a.noBanco()).toEqual([])
    expect(a.envio.situacao()).toEqual({ lida: true, usado: 0, limite: 60_000_000, baralhos: [] })
    await b.envio.acertar()
    expect(await b.s.itensLocais()).toEqual([])
    expect(await b.noBanco()).toHaveLength(1)
    expect(nuvem.itens()).toEqual([])
  })

  it('sem internet, nada muda', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    nuvem.antes(() => {
      throw semRede()
    })
    await expect(a.envio.remover(id)).rejects.toThrow('Sem internet. O baralho não foi removido.')
    nuvem.normal()
    expect(nuvem.itens()).toHaveLength(1)
    expect(await a.noBanco()).toHaveLength(1)
    await a.envio.acertar()
    expect(a.fase()).toMatchObject({ fase: 'guardado' })
  })

  it('no meio do envio: para de enviar, e nada volta para a conta', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    let removendo: Promise<void> | null = null
    nuvem.antes((op, vaga) => {
      if (op === 'gravarVaga' && vaga === 1) removendo ??= a.envio.remover(id)
    })
    await a.envio.acertar()
    await removendo
    expect(nuvem.passos).not.toContain('vaga 2')
    expect(nuvem.itens()).toEqual([])
    expect(await a.s.itensLocais()).toEqual([])
  })

  it('o que só existe no banco, ou só na conta, também sai', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    await a.s.removerLocal(id, { em: (await a.s.itensLocais())[0]!.em })
    await a.envio.remover(id)
    expect(nuvem.itens()).toEqual([])
    expect(await a.noBanco()).toEqual([])
  })

  it('de outro concurso e sem o pacote aqui: sai também do banco dele', async () => {
    const a = await aparelho()
    const { id, em } = await a.importar()
    await a.envio.acertar()
    await a.s.removerLocal(id, { em })
    await valor(a.s.chamar(CANAIS.perfilTrocar, ['prf']))
    await a.envio.remover(id)
    await valor(a.s.chamar(CANAIS.perfilTrocar, ['pf-agente']))
    expect(await a.noBanco()).toEqual([])
  })

  it('as vagas que não deu para apagar saem na vez seguinte', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    nuvem.antes((op) => {
      if (op === 'apagarVagas') throw semRede()
    })
    await a.envio.remover(id)
    expect(nuvem.vagas.size).toBe(5)
    nuvem.normal()
    await a.envio.acertar()
    expect(nuvem.vagas.size).toBe(0)
  })
})

describe('dois aparelhos ao mesmo tempo', () => {
  /** O conteúdo da conta é o que o índice anuncia. */
  async function contaInteira(a: Awaited<ReturnType<typeof aparelho>>): Promise<void> {
    const [local] = await a.s.itensLocais()
    expect(nuvem.itens()).toEqual([expect.objectContaining({ id: local!.id, em: local!.em, pronto: true })])
    for (const [n, p] of local!.partes.entries()) expect(nuvem.vagas.get(p.vaga)).toEqual(await a.s.parteLocal(local!.id, n, local!.em))
  }

  it('um envia, o outro remove e importa outro nas mesmas vagas: o primeiro não escreve por cima', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    const b = await aparelho()
    let feito = false
    let tentativas = 0
    nuvem.antes(async (op, vaga) => {
      if (op === 'gravarVaga') tentativas++
      if (op !== 'gravarVaga' || vaga !== 1 || feito) return
      feito = true
      await b.envio.remover(id)
      await b.importar({ ...GRANDE, codigo: 'z' })
      await b.envio.acertar()
      tentativas = 0
    })
    await a.envio.acertar()
    expect(feito).toBe(true)
    expect(tentativas).toBe(0) // recusada a primeira, nem tenta as outras
    await contaInteira(b)
    expect((await a.s.itensLocais()).map((i) => i.id)).not.toContain(id)
  })

  it('as vagas que sobraram aqui e o outro já ocupou não são apagadas', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    const b = await aparelho()
    let feito = false
    nuvem.antes(async (op) => {
      if (op !== 'apagarVagas' || feito) return
      feito = true
      await b.importar({ ...GRANDE, codigo: 'z' })
      await b.envio.acertar()
    })
    await a.envio.remover(id)
    expect(feito).toBe(true)
    await contaInteira(b)
  })

  it('removido no outro e importado de novo aqui enquanto a conta respondia: o novo fica', async () => {
    const a = await aparelho()
    const { id } = await a.importar()
    await a.envio.acertar()
    const b = await aparelho({ copia: a })
    await b.envio.acertar()
    await b.envio.remover(id)
    await b.envio.acertar() // a passada que a remoção deixou andando
    relogio.dormir(60)
    let feito = false
    nuvem.antes(async (op) => {
      if (op !== 'ler' || feito) return
      feito = true
      await a.importar()
    })
    await a.envio.acertar()
    await a.envio.acertar()
    await contaInteira(a)
  })

  it('com o relógio atrasado e sem o pacote, a importação daqui ainda é a mais nova', async () => {
    const a = await aparelho()
    await a.importar()
    await a.envio.acertar()
    nuvem.por(nuvem.itens().map((i) => ({ ...i, em: '2030-01-01T00:00:00.000Z' })))
    const b = await aparelho({ copia: a })
    expect((await b.importar()).em).toBe('2030-01-01T00:00:00.001Z')
    await b.envio.acertar()
    await contaInteira(b)
  })
})

describe('ocupação da conta', () => {
  it('soma o que está na conta e o que ainda não foi, menos o baralho que será atualizado', async () => {
    const a = await aparelho()
    const um = await a.importar()
    nuvem.por([{ id: 'outro', concurso: 'prf', nome: 'Outro', bytes: 1000, partesDeTexto: 1, partes: [{ vaga: 9, sha256: 'x' }], pronto: true, em: relogio.agora() }])
    expect(await a.envio.ocupacao(null)).toEqual({ usado: 1000 + um.bytes, vagas: [9, 0, 1, 2, 3, 4], em: null })
    expect(await a.envio.ocupacao(um.id)).toEqual({ usado: 1000, vagas: [9], em: null })
    expect(await a.envio.ocupacao('outro')).toMatchObject({ usado: um.bytes, em: nuvem.itens()[0]!.em })
  })
  it('sem internet, rejeita', async () => {
    const a = await aparelho()
    nuvem.antes(() => {
      throw semRede()
    })
    await expect(a.envio.ocupacao(null)).rejects.toThrow('Conecte-se à internet para importar um baralho.')
  })
})
