// O baralho do Anki neste aparelho (SPEC 6.36): lê o arquivo, guarda o pacote em partes e o entrega à Arena e à nuvem.
//   <conta>/baralhos            a lista: o que há de cada baralho aqui
//   <conta>/baralho/<id>/<n>    as partes: primeiro o texto comprimido, depois as imagens em sequência
import { distribuirVagas, PARTE_MAX, type PacoteTexto, type VagaDaParte } from '@pf/core-engine'
import { abrirBancoWasm, gravarBaralho, lerBaralhos, migrar, reconhecerBaralho, removerBaralho, sugerirLigacoes, uuidv7, type Banco, type Ligacao, type MotorSqlite, type Pacotes } from '@pf/database/web'
import type { Conferencia } from '@pf/servicos/canais'
import { lerApkg } from './apkg'
import type { Armazem, Gravacao } from './armazem'
import { chaveDoBanco, chaveDoEstado, estadoEmBytes, gravar, lerEstado } from './estado'
import { passar, resumir } from './pacote'
import { juntar } from './zip'

/** `partes`: as de texto e depois as de imagem, com até PARTE_MAX cada. `pronto`: a conta tem todas. `em`: quando foi importado; muda a cada importação. */
export type ItemDoBaralho = { id: string; concurso: string; nome: string; bytes: number; partesDeTexto: number; partes: VagaDaParte[]; pronto: boolean; em: string }
/** `faltam`: as partes que não estão neste aparelho. `enviadas`: as que ele já pôs na conta. `naNuvem`: a conta já soube desta importação. */
export type BaralhoGuardado = ItemDoBaralho & { faltam: number[]; enviadas: number[]; naNuvem: boolean }

export type BaralhoLocal = {
  /** Só lê. O arquivo fica na memória, à espera de `importarApkg`. */
  conferirApkg(arquivo: Uint8Array, nome: string): Promise<Conferencia>
  /** O último conferido. `ocupadas`: as vagas que os outros baralhos têm na conta. Ou entra inteiro, ou fica tudo como estava. */
  importarApkg(ligacoes: Ligacao[], ocupadas: number[], /** o `em` que a conta tem deste baralho */ emNaConta?: string | null): Promise<ItemDoBaralho>
  /** Solta o arquivo conferido, que pode passar de 50 MB. */
  descartarApkg(): Promise<void>
  /** De todos os concursos. */
  itensLocais(): Promise<BaralhoGuardado[]>
  /** `em`: o da importação de que se quer a parte; rejeita se ela já foi trocada por outra. */
  parteLocal(id: string, n: number, em: string): Promise<Uint8Array>
  /** false: o baralho saiu daqui ou foi importado de novo, e a anotação não vale mais. */
  anotarEnvio(id: string, em: string, m: Partial<Pick<BaralhoGuardado, 'partes' | 'pronto' | 'enviadas' | 'naNuvem'>>): Promise<boolean>
  /** O que a conta diz do baralho. As partes iguais às daqui continuam. Se o daqui já é mais novo, nada muda. */
  receberItem(item: ItemDoBaralho): Promise<void>
  /** false: não é a parte que a lista anuncia, e não foi guardada. */
  receberParte(id: string, n: number, dados: Uint8Array): Promise<boolean | 'sem-lugar'>
  /** `m`: posição em PacoteTexto.midias. `faltam`: as partes de que ela precisa. */
  imagem(id: string, m: number): Promise<{ dados: Uint8Array; mime: string } | { faltam: number[] }>
  /**
   * - `concurso`: a pessoa removeu; saem também os cards e as respostas do banco dele. null: não se sabe, e vale o do pacote ou o aberto.
   * - `em`: a conta não tem mais essa importação; sai só o pacote, porque o banco segue os registros. Importado de novo, fica.
   */
  removerLocal(id: string, como: { concurso: string | null } | { em: string }): Promise<void>
}

/** O concurso aberto. `salvar` põe o banco e `junto` na mesma gravação; se falhar, o banco volta ao último estado salvo. */
export type ConcursoAberto = { id: string; banco: Banco; mudou(): Promise<void>; salvar(junto: Gravacao[]): Promise<void> }

export type OpcoesDoBaralhoLocal = {
  conta: string
  armazem: Armazem
  motor: MotorSqlite
  agora(): string
  /** A fila da sessão. Ler o arquivo, comprimir e conferir ficam fora dela. */
  emFila<T>(fn: () => Promise<T>): Promise<T>
  aberto(): ConcursoAberto | null
  avisarMudanca(): void
}

const ESCOLHA_DE_NOVO = 'Escolha o arquivo de novo.'
const SAIU_DAQUI = 'Este baralho não está mais neste aparelho.'

/** Cópias, e não vistas: guardar uma vista no IndexedDB guardaria o arquivo inteiro. */
const cortar = (b: Uint8Array): Uint8Array<ArrayBuffer>[] => Array.from({ length: Math.ceil(b.length / PARTE_MAX) }, (_, i) => new Uint8Array(b.slice(i * PARTE_MAX, (i + 1) * PARTE_MAX)))

/** O que tem de sobrar no navegador depois do baralho: cada ação grava o banco inteiro, e o estudo não pode parar de ser salvo. */
const FOLGA = 20_000_000
const SEM_ESPACO = 'Não há espaço neste navegador para o baralho. Nada foi importado.'

/** Navegador que não diz quanto sobra: vale a tentativa. */
async function cabeNoNavegador(bytes: number): Promise<boolean> {
  const e = await globalThis.navigator?.storage?.estimate?.().catch(() => undefined)
  return e?.quota === undefined || e.quota - (e.usage ?? 0) >= bytes + FOLGA
}

function semLugar(e: unknown): boolean {
  for (let c = e as Error | undefined; c; c = c.cause as Error | undefined) if (c.name === 'QuotaExceededError') return true
  return false
}

function erroDaImportacao(e: unknown): Error {
  if (semLugar(e)) return new Error(SEM_ESPACO, { cause: e })
  return new Error('Não consegui salvar neste navegador. Nada foi importado.', { cause: e })
}

/** `pacotes`: o texto dos baralhos de um concurso que estão inteiros aqui. Chame dentro da fila. */
export function criarBaralhoLocal({ conta, armazem, motor, agora, emFila, aberto, avisarMudanca }: OpcoesDoBaralhoLocal): BaralhoLocal & { pacotes(concurso: string): Promise<Pacotes> } {
  type Escolhido = { concurso: string; id: string | null; texto: PacoteTexto; partes: Uint8Array<ArrayBuffer>[]; partesDeTexto: number; sha256s: string[] }
  let escolhido: Escolhido | null = null
  /** Os textos já abertos, de um concurso por vez. */
  const textos = new Map<string, { em: string; texto: PacoteTexto }>()

  const chaveDaLista = `${conta}/baralhos`
  const chaveDaParte = (id: string, n: number): string => `${conta}/baralho/${id}/${n}`
  const listaEmBytes = (lista: BaralhoGuardado[]): Gravacao => ({ chave: chaveDaLista, dados: new TextEncoder().encode(JSON.stringify(lista)) })

  async function lerLista(): Promise<BaralhoGuardado[]> {
    const dados = await armazem.ler(chaveDaLista)
    return dados ? (JSON.parse(new TextDecoder().decode(dados)) as BaralhoGuardado[]) : []
  }
  const gravarLista = (lista: BaralhoGuardado[], ...junto: Gravacao[]): Promise<void> => gravar(armazem, chaveDaLista, listaEmBytes(lista).dados, ...junto)

  async function lerPartes(id: string, de: number, ate: number): Promise<Uint8Array[]> {
    const partes: Uint8Array[] = []
    for (let n = de; n <= ate; n++) {
      const dados = await armazem.ler(chaveDaParte(id, n))
      if (!dados) throw new Error(SAIU_DAQUI)
      partes.push(dados)
    }
    return partes
  }

  /** null se o texto ainda não chegou inteiro, ou não abre. */
  async function abrirTexto(item: BaralhoGuardado): Promise<PacoteTexto | null> {
    if (item.faltam.some((n) => n < item.partesDeTexto)) return null
    const guardado = textos.get(item.id)
    if (guardado?.em === item.em) return guardado.texto
    try {
      const json = await passar(juntar(await lerPartes(item.id, 0, item.partesDeTexto - 1)), new DecompressionStream('gzip'))
      const texto = JSON.parse(new TextDecoder().decode(json)) as PacoteTexto
      textos.set(item.id, { em: item.em, texto })
      return texto
    } catch (e) {
      console.error(e)
      return null
    }
  }

  async function pacotes(concurso: string): Promise<Pacotes> {
    const lista = (await lerLista()).filter((i) => i.concurso === concurso)
    for (const id of [...textos.keys()]) if (!lista.some((i) => i.id === id)) textos.delete(id)
    const r = new Map<string, PacoteTexto>()
    for (const item of lista) {
      const texto = await abrirTexto(item)
      if (texto) r.set(item.id, texto)
    }
    return r
  }

  /** O banco de um concurso que não está aberto, já sem o baralho; [] se não havia o que tirar, ou se ele não abre. */
  async function tirarDoBancoFechado(concurso: string, id: string): Promise<Gravacao[]> {
    const copia = await armazem.ler(chaveDoBanco(conta, concurso))
    if (!copia) return []
    const b = abrirBancoWasm(motor, copia)
    try {
      migrar(b.raw)
      if (!lerBaralhos(b).some((x) => x.id === id)) return []
      await removerBaralho(b, id)
      const estado = await lerEstado(armazem, conta, concurso)
      return [
        { chave: chaveDoBanco(conta, concurso), dados: await b.exportar() },
        { chave: chaveDoEstado(conta, concurso), dados: estadoEmBytes({ ...estado, sujo: true, alteradoEm: agora(), mudancas: estado.mudancas + 1 }) }
      ]
    } catch (e) {
      console.error(e)
      return []
    } finally {
      b.fechar()
    }
  }

  return {
    pacotes,

    async conferirApkg(arquivo, nome) {
      escolhido = null
      const { texto, midia, ...lido } = await lerApkg(motor, arquivo, nome)
      const doTexto = cortar(await passar(new TextEncoder().encode(JSON.stringify(texto)), new CompressionStream('gzip')))
      const partes = [...doTexto, ...cortar(midia)]
      const sha256s = await Promise.all(partes.map(resumir))
      return emFila(async () => {
        const c = aberto()
        if (!c) throw new Error('O DelogoCon não está aberto nesta aba. Recarregue a página.')
        const id = reconhecerBaralho(c.banco, texto, await pacotes(c.id))
        const ligacoes = await sugerirLigacoes(c.banco, texto, id)
        const porTipo = { cebraspe: 0, multipla_escolha: 0, pergunta_resposta: 0 }
        const doAssunto = texto.assuntos.map(() => 0)
        for (const card of texto.cards) {
          porTipo[card.tipo]++
          doAssunto[card.assunto]!++
        }
        escolhido = { concurso: c.id, id, texto, partes, partesDeTexto: doTexto.length, sha256s }
        return {
          nome: texto.nome,
          jaExiste: id,
          cards: texto.cards.length,
          porTipo,
          ...lido,
          assuntos: texto.assuntos.map(({ nome }, i) => ({ nome, cards: doAssunto[i]!, ...ligacoes[i]! })),
          bytes: partes.reduce((t, p) => t + p.length, 0)
        }
      })
    },

    async descartarApkg() {
      escolhido = null
    },

    importarApkg: (ligacoes, ocupadas, emNaConta = null) =>
      emFila(async () => {
        const c = aberto()
        const e = escolhido
        if (!c || e?.concurso !== c.id) throw new Error(ESCOLHA_DE_NOVO)
        const lista = await lerLista()
        const antes = lista.find((i) => i.id === e.id)
        const outros = lista.filter((i) => i !== antes)
        const partes = distribuirVagas(e.sha256s, antes?.partes ?? [], [...ocupadas, ...outros.flatMap((i) => i.partes.map((p) => p.vaga))])
        if (!partes) throw new Error('Não há espaço para este baralho.')

        const hora = agora()
        const ultimo = [antes?.em ?? '', emNaConta ?? ''].sort().at(-1)!
        const item: ItemDoBaralho = {
          id: e.id ?? uuidv7(),
          concurso: c.id,
          nome: e.texto.nome,
          bytes: e.partes.reduce((t, p) => t + p.length, 0),
          partesDeTexto: e.partesDeTexto,
          partes,
          pronto: false,
          // vale a importação mais nova, mesmo com o relógio deste aparelho atrasado
          em: ultimo >= hora ? new Date(Date.parse(ultimo) + 1).toISOString() : hora
        }
        const jaNaConta = (p: VagaDaParte): boolean => !!antes?.enviadas.some((n) => antes.partes[n]?.vaga === p.vaga && antes.partes[n].sha256 === p.sha256)
        const guardado: BaralhoGuardado = { ...item, faltam: [], enviadas: partes.flatMap((p, n) => (jaNaConta(p) ? n : [])), naNuvem: false }

        if (!(await cabeNoNavegador(item.bytes))) throw new Error(SEM_ESPACO)

        await c.mudou()
        await gravarBaralho(c.banco, { id: item.id, pacote: e.texto, ligacoes }, hora)
        await c.mudou()
        try {
          await c.salvar([listaEmBytes([...outros, guardado]), ...e.partes.map((dados, n) => ({ chave: chaveDaParte(item.id, n), dados }))])
        } catch (erro) {
          throw erroDaImportacao(erro)
        }
        escolhido = null
        const sobram = (antes?.partes ?? []).slice(partes.length).map((_, i) => chaveDaParte(item.id, partes.length + i))
        if (sobram.length) await armazem.apagar(...sobram).catch((erro: unknown) => console.error(erro))
        avisarMudanca()
        return item
      }),

    itensLocais: () => emFila(lerLista),

    parteLocal: (id, n, em) =>
      emFila(async () => {
        const item = (await lerLista()).find((i) => i.id === id && i.em === em)
        if (!item || item.faltam.includes(n)) throw new Error(SAIU_DAQUI)
        return (await lerPartes(id, n, n))[0]!
      }),

    anotarEnvio: (id, em, m) =>
      emFila(async () => {
        const lista = await lerLista()
        if (!lista.some((i) => i.id === id && i.em === em)) return false
        await gravarLista(lista.map((i) => (i.id === id ? { ...i, ...m } : i)))
        return true
      }),

    receberItem: (item) =>
      emFila(async () => {
        const lista = await lerLista()
        const antes = lista.find((i) => i.id === item.id)
        if (antes && antes.em > item.em) return
        const temos = (n: number): boolean => !!antes && !antes.faltam.includes(n) && antes.partes[n]?.sha256 === item.partes[n]!.sha256
        const faltam = item.partes.flatMap((_, n) => (temos(n) ? [] : n))
        const novo: BaralhoGuardado = { ...item, faltam, enviadas: [], naNuvem: true }
        await gravarLista([...lista.filter((i) => i !== antes), novo])
        const sobram = (antes?.partes ?? []).slice(item.partes.length).map((_, i) => chaveDaParte(item.id, item.partes.length + i))
        if (sobram.length) await armazem.apagar(...sobram)
      }),

    async receberParte(id, n, dados) {
      const sha256 = await resumir(new Uint8Array(dados))
      return emFila(async () => {
        const lista = await lerLista()
        const item = lista.find((i) => i.id === id)
        if (!item) throw new Error(SAIU_DAQUI)
        if (item.partes[n]?.sha256 !== sha256) return false
        if (!item.faltam.includes(n)) return true
        if (!(await cabeNoNavegador(dados.length))) return 'sem-lugar'
        try {
          await gravarLista(lista.map((i) => (i === item ? { ...i, faltam: i.faltam.filter((f) => f !== n) } : i)), { chave: chaveDaParte(id, n), dados })
        } catch (e) {
          if (semLugar(e)) return 'sem-lugar'
          throw e
        }
        return true
      })
    },

    imagem: (id, m) =>
      emFila(async () => {
        const item = (await lerLista()).find((i) => i.id === id)
        if (!item) throw new Error(SAIU_DAQUI)
        const texto = await abrirTexto(item)
        if (!texto) return { faltam: item.faltam.filter((n) => n < item.partesDeTexto) }
        const midia = texto.midias[m]
        if (!midia) throw new Error('Esta imagem não está no baralho.')
        const [inicio, tamanho, mime] = midia
        const de = Math.floor(inicio / PARTE_MAX)
        const ate = Math.floor((inicio + tamanho - 1) / PARTE_MAX)
        const faltam = item.faltam.filter((n) => n >= item.partesDeTexto + de && n <= item.partesDeTexto + ate)
        if (faltam.length) return { faltam }
        const partes = juntar(await lerPartes(id, item.partesDeTexto + de, item.partesDeTexto + ate))
        return { dados: partes.slice(inicio - de * PARTE_MAX, inicio - de * PARTE_MAX + tamanho), mime }
      }),

    removerLocal: (id, como) =>
      emFila(async () => {
        const lista = await lerLista()
        const item = lista.find((i) => i.id === id)
        const doBanco = 'concurso' in como
        if (!doBanco && item?.em !== como.em) return
        const nova = listaEmBytes(lista.filter((i) => i !== item))
        const c = aberto()
        if (doBanco && c && lerBaralhos(c.banco).some((x) => x.id === id)) {
          await removerBaralho(c.banco, id)
          await c.mudou()
          await c.salvar([nova])
          avisarMudanca()
        } else {
          const concurso = doBanco ? (item?.concurso ?? como.concurso) : null
          const outroBanco = concurso && concurso !== c?.id ? await tirarDoBancoFechado(concurso, id) : []
          await gravar(armazem, nova.chave, nova.dados, ...outroBanco)
          if (outroBanco.length) avisarMudanca()
        }
        textos.delete(id)
        if (item) await armazem.apagar(...item.partes.map((_, n) => chaveDaParte(id, n)))
      })
  }
}
