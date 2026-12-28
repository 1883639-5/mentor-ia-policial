// Os baralhos do Anki entre este aparelho e a conta (SPEC 6.36). Uma parte por vez, para o envio dos registros de estudo entrar no meio.
// O índice da conta entra com `pronto: false`, depois vão as partes, e só então `pronto: true`: ninguém baixa baralho pela metade.
import { BARALHO, distribuirVagas } from '@pf/core-engine'
import type { FaseDoBaralho, SituacaoDosBaralhos } from '@pf/servicos/canais'
import { ErroDaNuvem } from '../acesso/nuvem'
import type { BaralhoGuardado, BaralhoLocal, ItemDoBaralho } from '../worker/baralho-local'
import type { Baralhos } from './baralhos'

export type PorEnviar = { feitas: number; total: number; semEspaco?: number }
export type EnvioDoBaralho = {
  /** Envia e baixa o que falta. Chamadas juntas viram uma. Nunca rejeita: a falha aparece na situação. */
  acertar(): Promise<void>
  /** Passa na frente. Rejeita se não deu para trazer. */
  buscar(id: string, partes: number[]): Promise<void>
  /** Da conta e deste aparelho. Rejeita com a mensagem para a pessoa. */
  remover(id: string): Promise<void>
  /** Pergunta à conta agora. `exceto`: o baralho que vai ser atualizado; `em`: o que a conta tem dele. Rejeita com a mensagem para a pessoa. */
  ocupacao(exceto: string | null): Promise<{ usado: number; vagas: number[]; em: string | null }>
  /** Em partes, o que só este aparelho tem. `semEspaco`: quantos baralhos não couberam na conta e não vão. null: já está tudo lá. */
  porEnviar(): Promise<PorEnviar | null>
  situacao(): SituacaoDosBaralhos
  aoMudar(fn: (s: SituacaoDosBaralhos) => void): () => void
  /** Para entre uma parte e outra. `acertar` retoma. */
  parar(): void
}

export type OpcoesDoEnvio = {
  uid: string
  /** a data da marca de dados apagados que este aparelho conhece (SPEC 6.29) */
  depois: string | null
  baralhos: Baralhos
  local: Pick<BaralhoLocal, 'itensLocais' | 'parteLocal' | 'anotarEnvio' | 'receberItem' | 'receberParte' | 'removerLocal'>
  /** Economia de dados: baixa só o texto; as imagens vêm quando aparecerem. */
  poupar(): boolean
  /** Devolve a função que cancela. */
  esperar(ms: number, fn: () => void): () => void
}

const TENTAR_DE_NOVO_MS = 60_000

class SemLugar extends Error {
  constructor() {
    super('Falta espaço neste navegador para o baralho.')
  }
}

const vagasDe = (itens: ItemDoBaralho[]): number[] => itens.flatMap((i) => i.partes.map((p) => p.vaga))

export function criarEnvioDoBaralho({ uid, depois, baralhos, local, poupar, esperar }: OpcoesDoEnvio): EnvioDoBaralho {
  /** O que a conta e este aparelho tinham da última vez. */
  let conta: ItemDoBaralho[] = []
  let lida = false
  let daqui: BaralhoGuardado[] = []
  let parado = false
  const semEspaco = new Set<string>()
  /** o navegador deste aparelho não tem onde guardar o que falta baixar */
  let cheio = false
  /** id → a importação que tem parte ruim, na conta ou aqui. `ruins`: os desta passada. */
  let estragados = new Map<string, string>()
  let ruins = new Map<string, string>()
  /** Vagas que ninguém usa mais e ainda têm dados. */
  const sobras = new Set<number>()

  let ativo = true
  /** muda para interromper a passada em andamento */
  let rodada = 0
  let emCurso: Promise<void> | null = null
  let deNovo = false
  let removendo = 0
  let cancelarEspera: (() => void) | null = null
  const baixando = new Map<string, Promise<void>>()
  const ouvintes = new Set<(s: SituacaoDosBaralhos) => void>()

  // passada e remoção, uma de cada vez
  let fila: Promise<unknown> = Promise.resolve()
  function naFila<T>(fn: () => Promise<T>): Promise<T> {
    const p = fila.then(fn)
    fila = p.catch(() => undefined)
    return p
  }

  function daConta(itens: ItemDoBaralho[]): void {
    conta = itens
    lida = true
  }

  // ---------- situação ----------

  function comoEsta(aqui: BaralhoGuardado | undefined, la: ItemDoBaralho | undefined): { fase: FaseDoBaralho; feitas: number } {
    if (!aqui || (la && la.em > aqui.em)) return { fase: la!.pronto && parado ? 'parado' : 'chegando', feitas: 0 }
    const total = aqui.partes.length
    if (estragados.get(aqui.id) === aqui.em && !aqui.pronto === !aqui.faltam.length) return { fase: 'estragado', feitas: aqui.faltam.length ? total - aqui.faltam.length : aqui.enviadas.length }
    if (aqui.faltam.length) {
      const soImagens = aqui.faltam.every((n) => n >= aqui.partesDeTexto)
      return { fase: soImagens && poupar() ? 'guardado' : cheio ? 'sem-lugar' : parado ? 'parado' : 'chegando', feitas: total - aqui.faltam.length }
    }
    if (aqui.pronto) return { fase: 'guardado', feitas: total }
    return { fase: semEspaco.has(aqui.id) ? 'sem-espaco' : parado ? 'parado' : 'enviando', feitas: aqui.enviadas.length }
  }

  /** De cada baralho, o mais novo entre o daqui e o da conta. */
  function juntos(): ItemDoBaralho[] {
    const r = new Map<string, ItemDoBaralho>(conta.map((i) => [i.id, i]))
    for (const i of daqui) if (!(r.get(i.id)?.em! > i.em)) r.set(i.id, i)
    return [...r.values()]
  }

  function situacao(): SituacaoDosBaralhos {
    const todos = juntos()
    return {
      lida,
      usado: todos.reduce((t, i) => t + i.bytes, 0),
      limite: BARALHO.limiteBytes,
      baralhos: todos.map(({ id, nome, concurso, partes }) => ({
        id,
        nome,
        concurso,
        ...comoEsta(daqui.find((i) => i.id === id), conta.find((i) => i.id === id)),
        total: partes.length
      }))
    }
  }

  let ultima = ''
  function avisar(): void {
    const s = situacao()
    const texto = JSON.stringify(s)
    if (texto === ultima) return
    ultima = texto
    for (const fn of [...ouvintes]) fn(s)
  }
  async function lerDaqui(): Promise<void> {
    daqui = await local.itensLocais()
    avisar()
  }
  function mudarDaqui(id: string, m: (i: BaralhoGuardado) => Partial<BaralhoGuardado>): void {
    daqui = daqui.map((i) => (i.id === id ? { ...i, ...m(i) } : i))
    avisar()
  }

  // ---------- baixar ----------

  function baixar(id: string, n: number): Promise<void> {
    const item = daqui.find((i) => i.id === id)
    if (!item?.faltam.includes(n)) return Promise.resolve()
    const chave = `${id}/${item.em}/${n}`
    let p = baixando.get(chave)
    if (!p) {
      p = (async () => {
        const dados = await baralhos.lerVaga(uid, item.partes[n]!.vaga)
        // com a aba perdida, a lista de baralhos já é de outra
        if (!ativo) throw new Error('O app fechou antes de a parte chegar.')
        const veio = await local.receberParte(id, n, dados)
        if (veio === 'sem-lugar') throw new SemLugar()
        if (!veio) throw new Error('A parte do baralho que veio da conta não é a esperada.')
        mudarDaqui(id, (i) => (i.em === item.em ? { faltam: i.faltam.filter((f) => f !== n) } : {}))
      })().finally(() => baixando.delete(chave))
      baixando.set(chave, p)
    }
    return p
  }

  async function baixarOQueFalta(vale: () => boolean, quais: (i: BaralhoGuardado, n: number) => boolean): Promise<void> {
    for (const { id, em, faltam } of daqui)
      for (const n of faltam) {
        if (!vale()) return
        const item = daqui.find((i) => i.id === id)
        // importado de novo em outro aparelho: as vagas do antigo já podem ter outra coisa
        const trocado = conta.some((x) => x.id === id && x.em !== em)
        if (!item || trocado || !quais(item, n)) continue
        try {
          await semSegurar(item, vale, () => baixar(id, n))
        } catch (e) {
          if (!(e instanceof SemLugar)) throw e
          // o resto também não caberia: só o envio continua
          cheio = true
          return
        }
      }
  }

  /** A falha de um baralho só não segura os outros; a da internet ou a recusa da conta, sim. */
  async function semSegurar({ id, em }: BaralhoGuardado, vale: () => boolean, fn: () => Promise<void>): Promise<void> {
    try {
      await fn()
    } catch (e) {
      if (!vale() || e instanceof SemLugar || (e instanceof ErroDaNuvem && e.detalhe !== 'not-found')) throw e
      console.error(e)
      await lerDaqui()
      daConta(await baralhos.ler(uid))
      const item = daqui.find((i) => i.id === id)
      // removido ou trocado enquanto isso, aqui ou em outro aparelho: a passada seguinte resolve
      if (item?.em !== em || (item.naNuvem && conta.find((x) => x.id === id)?.em !== em)) deNovo = true
      else for (const m of [estragados, ruins]) m.set(id, em)
    }
  }

  // ---------- enviar ----------

  /** Põe na conta que este baralho vem aí, e guarda as vagas dele. null: não era o caso, ou não coube. */
  async function anunciar(item: BaralhoGuardado): Promise<ItemDoBaralho | null> {
    let antes: ItemDoBaralho | undefined
    let cabe = true
    const itens = await baralhos.trocar(uid, depois, (itens) => {
      antes = itens.find((i) => i.id === item.id)
      cabe = true
      // removido ou atualizado por outro aparelho enquanto isso
      if (antes ? antes.em >= item.em : item.naNuvem) return null
      const outros = itens.filter((i) => i !== antes)
      const partes = distribuirVagas(item.partes.map((p) => p.sha256), item.partes, vagasDe(outros))
      cabe = partes !== null
      const { id, concurso, nome, bytes, partesDeTexto, em } = item
      return partes && [...outros, { id, concurso, nome, bytes, partesDeTexto, partes, pronto: false, em }]
    })
    daConta(itens)
    if (!cabe) {
      semEspaco.add(item.id)
      return null
    }
    const la = conta.find((i) => i.id === item.id)
    if (la?.em !== item.em) {
      deNovo = true
      return null
    }
    for (const v of vagasDe(antes ? [antes] : [])) sobras.add(v)
    // só vale como enviada a que continua na mesma vaga
    const enviadas = item.enviadas.filter((n) => antes?.partes.some((p) => p.vaga === la.partes[n]!.vaga && p.sha256 === la.partes[n]!.sha256))
    if (!(await anotar(item, { partes: la.partes, enviadas, naNuvem: true }))) return null
    return la
  }

  /** false: importaram de novo no meio, e este envio não vale mais. */
  async function anotar({ id, em }: ItemDoBaralho, m: Parameters<BaralhoLocal['anotarEnvio']>[2]): Promise<boolean> {
    if (await local.anotarEnvio(id, em, m)) {
      mudarDaqui(id, () => m)
      return true
    }
    deNovo = true
    return false
  }

  /** null: importaram de novo no meio. */
  async function lerParte({ id, em }: ItemDoBaralho, n: number): Promise<Uint8Array | null> {
    try {
      return await local.parteLocal(id, n, em)
    } catch (e) {
      await lerDaqui()
      if (daqui.some((i) => i.id === id && i.em === em)) throw e
      deNovo = true
      return null
    }
  }

  async function enviar(item: BaralhoGuardado, vale: () => boolean): Promise<void> {
    let la = conta.find((i) => i.id === item.id) ?? null
    if (la && la.em > item.em) return
    semEspaco.delete(item.id)
    if (la?.em !== item.em) la = await anunciar(item)
    // a página fechou entre a conta aceitar e este aparelho anotar
    else if (!item.naNuvem && !(await anotar(item, { partes: la.partes, enviadas: [], naNuvem: true }))) return
    if (!la) return avisar()

    const feitas = [...(daqui.find((i) => i.id === item.id)?.enviadas ?? [])]
    for (const [n, { vaga }] of la.partes.entries()) {
      if (la.pronto || feitas.includes(n)) continue
      if (!vale()) return
      const dados = await lerParte(item, n)
      if (!dados || !vale()) return
      if (!(await baralhos.gravarVaga(uid, vaga, dados, item))) {
        deNovo = true
        return
      }
      if (!vale()) return
      feitas.push(n)
      if (!(await anotar(item, { enviadas: [...feitas] }))) return
    }
    if (!vale()) return
    if (!la.pronto) daConta(await baralhos.trocar(uid, depois, (itens) => (itens.some((i) => i.id === item.id && i.em === item.em && !i.pronto) ? itens.map((i) => (i.id === item.id ? { ...i, pronto: true } : i)) : null)))
    if (conta.some((i) => i.id === item.id && i.em === item.em && i.pronto)) await anotar(item, { pronto: true })
    else deNovo = true
  }

  async function limparSobras(): Promise<void> {
    const emUso = new Set(vagasDe(conta))
    const quais = [...sobras].filter((v) => !emUso.has(v))
    if (quais.length) await baralhos.apagarVagas(uid, quais)
    sobras.clear()
  }

  // ---------- a passada ----------

  async function passada(): Promise<void> {
    const minha = rodada
    const vale = (): boolean => ativo && minha === rodada
    cancelarEspera?.()
    cancelarEspera = null
    try {
      await lerDaqui()
      if (!vale()) return
      daConta(await baralhos.ler(uid))
      if (!vale()) return
      parado = false
      ruins = new Map()
      cheio = false
      for (const i of daqui) if (i.naNuvem && !conta.some((x) => x.id === i.id)) await local.removerLocal(i.id, { em: i.em })
      // o antigo daqui serve até o novo estar inteiro na conta
      for (const x of conta) if (x.pronto && !(daqui.find((i) => i.id === x.id)?.em! >= x.em)) await local.receberItem(x)
      await lerDaqui()

      await baixarOQueFalta(vale, (i, n) => n < i.partesDeTexto)
      for (const i of daqui) if (vale() && !i.pronto && !i.faltam.length) await semSegurar(i, vale, () => enviar(i, vale))
      if (vale()) await limparSobras()
      if (!cheio) await baixarOQueFalta(vale, () => !poupar())
      if (vale()) estragados = ruins
    } catch (e) {
      // sem internet é esperado; a recusa e o resto ficam no console
      if (!(e instanceof ErroDaNuvem) || e.codigo === 'recusado') console.error(e)
      if (!vale()) return
      parado = true
      // recusa não melhora sozinha em um minuto
      if (e instanceof ErroDaNuvem && e.codigo !== 'recusado') cancelarEspera = esperar(TENTAR_DE_NOVO_MS, () => void acertar())
    } finally {
      avisar()
    }
  }

  function acertar(): Promise<void> {
    ativo = true
    if (emCurso) {
      deNovo = true
      return emCurso
    }
    emCurso = naFila(async () => {
      do {
        deNovo = false
        await passada()
      } while (deNovo && ativo && !removendo)
    }).finally(() => (emCurso = null))
    return emCurso
  }

  return {
    acertar,

    async buscar(id, partes) {
      if (!daqui.some((i) => i.id === id)) await lerDaqui()
      await Promise.all(partes.map((n) => baixar(id, n)))
    },

    async remover(id) {
      removendo++
      rodada++
      try {
        await naFila(async () => {
          let saiu: ItemDoBaralho[] = []
          try {
            const itens = await baralhos.trocar(uid, depois, (itens) => {
              saiu = itens.filter((i) => i.id === id)
              return saiu.length ? itens.filter((i) => i.id !== id) : null
            })
            daConta(itens)
          } catch (e) {
            const recusado = e instanceof ErroDaNuvem && e.codigo === 'recusado'
            throw new Error(recusado ? 'A sua conta recusou. O baralho não foi removido.' : 'Sem internet. O baralho não foi removido.', { cause: e })
          }
          for (const v of vagasDe(saiu)) sobras.add(v)
          await local.removerLocal(id, { concurso: saiu[0]?.concurso ?? null })
          await lerDaqui()
          // já saiu da lista: o que não der para apagar agora fica para a próxima passada
          await limparSobras().catch((e: unknown) => console.error(e))
        })
      } finally {
        removendo--
        // o que a remoção interrompeu
        if (ativo) void acertar()
      }
    },

    async ocupacao(exceto) {
      try {
        daConta(await baralhos.ler(uid))
      } catch (e) {
        throw new Error('Conecte-se à internet para importar um baralho.', { cause: e })
      }
      await lerDaqui()
      const outros = juntos().filter((i) => i.id !== exceto)
      return { usado: outros.reduce((t, i) => t + i.bytes, 0), vagas: vagasDe(outros), em: conta.find((i) => i.id === exceto)?.em ?? null }
    },

    async porEnviar() {
      const so = (await local.itensLocais()).filter((i) => !i.pronto && !i.faltam.length)
      if (!so.length) return null
      const vao = so.filter((i) => !semEspaco.has(i.id))
      return {
        feitas: vao.reduce((t, i) => t + i.enviadas.length, 0),
        total: vao.reduce((t, i) => t + i.partes.length, 0),
        ...(vao.length < so.length && { semEspaco: so.length - vao.length })
      }
    },
    situacao,
    aoMudar(fn) {
      const ouvinte = (s: SituacaoDosBaralhos): void => fn(s)
      ouvintes.add(ouvinte)
      return () => void ouvintes.delete(ouvinte)
    },
    parar() {
      ativo = false
      rodada++
      cancelarEspera?.()
      cancelarEspera = null
    }
  }
}
