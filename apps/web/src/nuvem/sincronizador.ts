// A ordem das coisas entre este computador e a nuvem (SPEC 6.28). Sem React e sem Firebase; as decisões são de `nuvem.ts`, no core-engine.
// Nada aqui apaga registro: o que não puder ser enviado fica no computador, e o que não puder ser buscado fica na nuvem.
import {
  conjuntoLivre,
  decidirConcurso,
  guardarOutra,
  publicar,
  quandoEnviar,
  RENOVAR_VEZ_MS,
  vezLivre,
  voltarParaGuardada,
  type Conjunto,
  type CopiaNaNuvem,
  type DecisaoDoConcurso,
  type EstadoLocal,
  type RegistroNaNuvem,
  type Vez
} from '@pf/core-engine'
import type { EstadoDaNuvem } from '@pf/servicos/canais'
import { ErroDaNuvem } from '../acesso/nuvem'
import type { Ponte } from '../ponte'
import type { Exportado, LadoComparado } from '../worker/nuvem-local'
import { PerdeuAVez, type Aparelho, type Registros } from './registros'

export type DoWorker = Pick<Ponte, 'estados' | 'exportar' | 'enviado' | 'receber' | 'comparar' | 'escolherUltimo'>

export type Lado = LadoComparado & { alteradoEm: string | null }
export type Abertura =
  | { tipo: 'abrir' }
  | { tipo: 'outro-computador'; nome: string; salvoEm: string | null }
  | { tipo: 'escolher'; concurso: string; aqui: Lado; nuvem: Lado }
  | { tipo: 'app-antigo' }
  | { tipo: 'sem-registros' }

export type Sincronizador = {
  /** Com o banco fechado. `tomar`: a pessoa clicou em "Usar aqui". */
  preparar(o: { comServidor: boolean; tomar: boolean }): Promise<Abertura>
  /** Rejeita sem mudar nada; depois de resolver, chame `preparar` de novo. */
  escolher(concurso: string, lado: 'aqui' | 'nuvem'): Promise<void>
  /** Com o banco aberto: liga os relógios. */
  comecar(concurso: string): void
  mudou(): void
  /** Aba escondida, "Tentar agora". */
  enviarJa(): Promise<void>
  /** Aba de volta ou internet de volta: 'reabrir' quando é preciso fechar o banco e chamar `preparar`. */
  conferir(): Promise<'segue' | 'reabrir'>
  /** true: a nuvem confirmou tudo, e nada mudou desde então */
  enviarTudo(): Promise<boolean>
  /** Tudo o que há neste computador está na nuvem, pelo que se leu dela nesta abertura? Serve com o banco fechado e sem a vez. */
  tudoNaNuvem(): Promise<boolean>
  /** Envia o que falta e troca a atual com a guardada; depois, feche o banco e chame `preparar`. */
  voltarCopia(concurso: string): Promise<void>
  /** Para os relógios. `liberar`: também solta a vez. */
  parar(o: { liberar: boolean }): Promise<void>
  estado(): EstadoDaNuvem
  /** Quando a nuvem recebeu a cópia atual deste concurso; null se não há, ou se o servidor não respondeu. */
  salvoNaNuvem(concurso: string): string | null
  /** Os concursos que a nuvem tem, pelo que se leu dela por último. A vaga de um excluído também conta. */
  naNuvem(): string[]
  /** Os concursos com cópia guardada, e até quando ela vai. */
  guardadas(): Record<string, string>
}

export type OpcoesDoSincronizador = {
  uid: string
  /** A data da marca de dados apagados que este aparelho conhece (SPEC 6.29). */
  depois: string | null
  aparelho: Aparelho
  registros: Registros
  worker: DoWorker
  migracaoDoApp: string
  agora(): string
  /** devolve como cancelar */
  esperar(ms: number, fn: () => void): () => void
  aoMudar(e: EstadoDaNuvem): void
  /** Os relógios já pararam: grave, feche o banco e mostre que o app passou para outro computador. Sem `vez`, os registros podem ter sido apagados. */
  aoPerderAVez(vez: Vez | null, faltaEnviar: boolean): void
  /** Uma tentativa automática descobriu que a nuvem mudou: o mesmo que `conferir` responder 'reabrir'. */
  aoReabrir(): void
}

/** Quantas vezes enviar de novo o que mudou durante o próprio envio, antes de desistir de alcançar. */
const VOLTAS = 5

/** `parar` chegou no meio: o que falta não é mais para fazer. */
class Parado extends Error {}

type Locais = Record<string, EstadoLocal>

export function criarSincronizador({ uid, depois, aparelho, registros, worker, migracaoDoApp, agora, esperar, aoMudar, aoPerderAVez, aoReabrir }: OpcoesDoSincronizador): Sincronizador {
  /** O que se sabe da nuvem. Com a vez aqui, só este computador a muda. */
  let registro: RegistroNaNuvem | null = null
  let comVez = false
  let aberto: string | null = null
  /** entre `comecar` e `parar` (ou perder a vez) */
  let ativo = false
  let pediuParaReabrir = false
  /** muda a cada `parar` e `preparar`: o que estava a caminho percebe que não vale mais */
  let geracao = 0
  let enviando = false
  /** Há um envio em curso, do que já tinha mudado quando ele começou. */
  let emRodada = false
  let erro: 'offline' | 'recusado' | null = null
  /** a primeira e a última mudança ainda não enviadas */
  let primeira: string | null = null
  let ultima: string | null = null
  let envioAnterior: string | null = null
  /** há o que enviar desde antes de abrir */
  let faltaAoAbrir = false
  /** a cópia da nuvem não desceu nesta abertura: os relógios não insistem em fechar o app por causa dela */
  let baixaFalhou = false
  /** desceram, mas este app não os conhece */
  const ignorados = new Set<string>()
  let cancelarEnvio = (): void => undefined
  let cancelarRenovacao = (): void => undefined

  // uma coisa de cada vez: envio, renovação da vez, conferência e abertura nunca se cruzam
  let fila: Promise<unknown> = Promise.resolve()
  function emFila<T>(fn: () => Promise<T>): Promise<T> {
    const p = fila.then(fn)
    fila = p.catch(() => undefined)
    return p
  }

  function estado(): EstadoDaNuvem {
    const c = aberto === null ? undefined : registro?.concursos[aberto]
    return {
      fase: enviando ? 'enviando' : (erro ?? (primeira || emRodada ? 'falta' : 'salvo')),
      salvoEm: c?.atual.salvoEm ?? null,
      guardada: c?.guardada ? { nome: c.guardada.nome, alteradoEm: c.guardada.alteradoEm, guardadaEm: c.guardadaEm! } : null
    }
  }
  const avisar = (): void => aoMudar(estado())

  function faseDoErro(e: unknown): 'offline' | 'recusado' {
    if (e instanceof ErroDaNuvem) return e.codigo === 'recusado' ? 'recusado' : 'offline'
    console.error(e)
    return 'recusado'
  }

  function desligar(): void {
    geracao++
    ativo = false
    enviando = false
    emRodada = false
    cancelarEnvio()
    cancelarRenovacao()
  }

  // ---------- o que cada concurso precisa ----------

  const decidir = (c: string, locais: Locais): DecisaoDoConcurso => decidirConcurso(locais[c] ?? null, registro?.concursos[c]?.atual ?? null, migracaoDoApp)
  function com(decisoes: DecisaoDoConcurso[], locais: Locais): string[] {
    const todos = new Set([...Object.keys(locais), ...Object.keys(registro?.concursos ?? {})])
    return [...todos].filter((c) => !ignorados.has(c) && decisoes.includes(decidir(c, locais)))
  }
  const precisaReabrir = (locais: Locais): boolean => com(['baixar', 'escolher', 'app-antigo'], locais).length > 0
  const falta = (locais: Locais): boolean => Object.values(locais).some((e) => e.sujo) || com(['enviar'], locais).length > 0
  /** Lido antes de olhar a vez e os bancos: um app antigo não mexe em nada. */
  const appAntigo = (r: RegistroNaNuvem | null): boolean => Object.values(r?.concursos ?? {}).some((c) => decidirConcurso(null, c.atual, migracaoDoApp) === 'app-antigo')

  /** Um envio valeu e a resposta se perdeu: a cópia da nuvem é o último pacote que saiu daqui. Só com `registro` recém-lido. */
  async function reconhecer(): Promise<Locais> {
    const locais = await worker.estados()
    let mudou = false
    for (const [c, { enviando: saiu }] of Object.entries(locais)) {
      const atual = registro?.concursos[c]?.atual
      if (!saiu || atual?.sha256 !== saiu.sha256) continue
      await worker.enviado(c, atual.versao, saiu.mudancas)
      mudou = true
    }
    return mudou ? worker.estados() : locais
  }

  // ---------- partes ----------

  async function gravarPartes(concurso: string, conjunto: Conjunto, partes: Uint8Array[]): Promise<void> {
    const minha = geracao
    for (const [n, dados] of partes.entries()) {
      try {
        await registros.gravarParte(uid, aparelho.id, { concurso, conjunto, n }, dados)
      } catch (e) {
        // a regra recusa sem dizer por quê: se foi a vez, renovar responde com quem ela está
        if (e instanceof ErroDaNuvem && e.codigo === 'recusado') await registros.renovarVez(uid, aparelho.id)
        throw e
      }
      if (minha !== geracao) throw new Parado()
    }
  }
  const baixarPartes = (concurso: string, { conjunto, partes }: CopiaNaNuvem): Promise<Uint8Array[]> =>
    Promise.all(Array.from({ length: partes }, (_, n) => registros.lerParte(uid, { concurso, conjunto, n })))

  const copiaDe = (e: Exportado, conjunto: Conjunto): Omit<CopiaNaNuvem, 'versao'> => ({
    conjunto,
    partes: e.partes.length,
    sha256: e.sha256,
    migracao: e.migracao,
    alteradoEm: e.alteradoEm,
    salvoEm: '', // quem dá a hora é o servidor
    nome: aparelho.nome
  })

  /** false: a nuvem não está mais como este computador pensava, e nada foi trocado. */
  async function enviarUm(concurso: string, o: { base: number | null; guardarAnterior: boolean }): Promise<boolean> {
    const pacote = await worker.exportar(concurso)
    const conjunto = conjuntoLivre(registro!.concursos[concurso] ?? null)
    await gravarPartes(concurso, conjunto, pacote.partes)
    const novo = await registros.trocar(uid, aparelho.id, concurso, (c) => publicar(c, copiaDe(pacote, conjunto), { ...o, agora: agora() }))
    if (!novo) return false
    registro!.concursos[concurso] = novo
    await worker.enviado(concurso, novo.atual.versao, pacote.mudancas)
    return true
  }

  // ---------- com o app aberto ----------

  async function perder(vez: Vez | null): Promise<void> {
    desligar()
    comVez = false
    const locais = await worker.estados().catch((): Locais => ({}))
    aoPerderAVez(vez, Object.values(locais).some((e) => e.sujo))
  }

  /** Relê a nuvem e confere a vez, tomando-a se estiver livre. */
  async function conectar(): Promise<'segue' | 'reabrir'> {
    const lido = await registros.ler(uid)
    const minha = lido?.vez?.aparelho === aparelho.id
    // com a vez aqui, o registro não some sozinho: a pessoa apagou os dados, ou alguém apagou à mão
    if (!lido && comVez) throw new PerdeuAVez(null)
    if (lido && !minha && !vezLivre(lido.vez, aparelho.id, agora())) {
      if (comVez) throw new PerdeuAVez(lido.vez)
      return 'reabrir'
    }
    if (appAntigo(lido)) return 'reabrir'
    registro = minha ? lido : await registros.tomarVez(uid, aparelho, depois)
    comVez = true
    return precisaReabrir(await reconhecer()) ? 'reabrir' : 'segue'
  }

  /** Envia o que falta em todos os concursos. Só dentro da fila. */
  async function rodada(): Promise<'ok' | 'falhou' | 'reabrir'> {
    if (!ativo) return 'falhou'
    const minha = geracao
    cancelarEnvio()
    const desde = primeira
    emRodada = desde !== null // até a nuvem confirmar, não está salvo
    primeira = ultima = null // o que mudar daqui em diante conta para o próximo envio
    let falouComANuvem = false
    try {
      if (!comVez) {
        falouComANuvem = true
        if ((await conectar()) === 'reabrir') {
          primeira ??= desde
          return 'reabrir'
        }
      }
      let locais = await worker.estados()
      if (Object.values(locais).some((e) => e.enviando)) {
        falouComANuvem = true
        registro = await registros.ler(uid)
        locais = await reconhecer()
      }
      // o aberto por último: é ele que fica marcado como o último usado
      const enviar = com(['enviar'], locais).sort((a, b) => Number(a === aberto) - Number(b === aberto))
      if (enviar.length) {
        falouComANuvem = true
        enviando = true
        avisar()
      }
      let mudouLa = precisaReabrir(locais)
      let falhaDaqui: unknown
      for (const c of enviar) {
        try {
          if (!(await enviarUm(c, locais[c]!))) mudouLa = true
        } catch (e) {
          // o que é da nuvem, da vez ou da parada vale para todos; um banco que não abre, só para ele
          if (e instanceof ErroDaNuvem || e instanceof PerdeuAVez || e instanceof Parado) throw e
          falhaDaqui ??= e
        }
      }
      if (falhaDaqui) throw falhaDaqui
      if (falta(await worker.estados())) primeira ??= agora()
      else primeira = null
      if (falouComANuvem && !(mudouLa && baixaFalhou)) erro = null
      return mudouLa ? 'reabrir' : 'ok'
    } catch (e) {
      if (minha !== geracao || e instanceof Parado) return 'falhou'
      if (e instanceof PerdeuAVez) {
        await perder(e.vez)
        return 'falhou'
      }
      falouComANuvem = true
      primeira = desde ?? primeira
      erro = faseDoErro(e)
      return 'falhou'
    } finally {
      if (minha === geracao) {
        enviando = false
        emRodada = false
        ultima = primeira && (ultima ?? primeira)
        if (falouComANuvem) envioAnterior = agora()
        agendar()
        avisar()
      }
    }
  }

  /** O que os relógios fazem: se for preciso reabrir, quem abriu o app é avisado, uma vez só. */
  async function sozinho(fn: () => Promise<'ok' | 'falhou' | 'reabrir'>): Promise<void> {
    if ((await emFila(fn)) !== 'reabrir' || baixaFalhou || pediuParaReabrir || !ativo) return
    pediuParaReabrir = true
    aoReabrir()
  }

  function agendar(): void {
    cancelarEnvio()
    if (!ativo || !primeira) return
    const quando = quandoEnviar({ primeira, ultima: ultima ?? primeira, envioAnterior })
    cancelarEnvio = esperar(Math.max(0, Date.parse(quando) - Date.parse(agora())), () => void sozinho(rodada))
  }

  /** Só dentro da fila. */
  async function renovar(): Promise<'ok' | 'falhou' | 'reabrir'> {
    if (!ativo) return 'falhou'
    if (!comVez) return rodada()
    const minha = geracao
    try {
      await registros.renovarVez(uid, aparelho.id)
      if (minha !== geracao) return 'falhou'
      // com algo por enviar, quem diz que deu certo é o envio
      if (!primeira && !baixaFalhou) erro = null
      avisar()
      return 'ok'
    } catch (e) {
      if (minha !== geracao) return 'falhou'
      if (e instanceof PerdeuAVez) await perder(e.vez)
      else {
        erro = faseDoErro(e)
        avisar()
      }
      return 'falhou'
    }
  }
  function renovarSempre(): void {
    cancelarRenovacao = esperar(RENOVAR_VEZ_MS, () => {
      renovarSempre()
      void sozinho(renovar)
    })
  }

  /** Só dentro da fila. O que mudar durante um envio também sobe. */
  async function alcancar(): Promise<boolean> {
    for (let i = 0; i < VOLTAS; i++) {
      if ((await rodada()) !== 'ok') return false
      if (!falta(await worker.estados())) return true
    }
    return false
  }

  // ---------- ao abrir ----------

  async function duasVezes<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn()
    } catch {
      return fn()
    }
  }

  async function preparar({ comServidor, tomar }: { comServidor: boolean; tomar: boolean }): Promise<Abertura> {
    desligar()
    registro = null
    comVez = false
    aberto = null
    erro = null
    primeira = ultima = null
    baixaFalhou = false
    ignorados.clear()

    let locais = await worker.estados()
    faltaAoAbrir = falta(locais)
    const semResposta = (qual: 'offline' | 'recusado'): Abertura => {
      erro = qual
      return { tipo: Object.keys(locais).length ? 'abrir' : 'sem-registros' }
    }
    if (!comServidor) return semResposta('offline')
    try {
      const lido = await registros.ler(uid)
      registro = lido
      if (appAntigo(lido)) return { tipo: 'app-antigo' }
      if (!tomar && lido?.vez && !vezLivre(lido.vez, aparelho.id, agora())) {
        const salvos = Object.values(lido.concursos).map((c) => c.atual.salvoEm)
        return { tipo: 'outro-computador', nome: lido.vez.nome, salvoEm: salvos.sort().at(-1) ?? null }
      }
      registro = await registros.tomarVez(uid, aparelho, depois)
    } catch (e) {
      return semResposta(faseDoErro(e))
    }
    comVez = true
    // outro computador pode ter enviado entre a leitura e a vez
    if (appAntigo(registro)) return { tipo: 'app-antigo' }
    locais = await reconhecer()

    if (!Object.keys(locais).length && registro.ultimo) await worker.escolherUltimo(registro.ultimo)
    const baixar = com(['baixar'], locais)
    for (const [i, c] of baixar.entries()) {
      const { atual } = registro.concursos[c]!
      try {
        await duasVezes(async () => worker.receber(c, await baixarPartes(c, atual), atual))
      } catch (e) {
        baixaFalhou = true
        erro = e instanceof ErroDaNuvem ? faseDoErro(e) : 'offline'
        // concurso que só existe na nuvem abriria vazio, como se os registros tivessem sumido
        return { tipo: baixar.slice(i).some((x) => !locais[x]) ? 'sem-registros' : 'abrir' }
      }
    }
    if (baixar.length) {
      locais = await worker.estados()
      for (const c of baixar) if (!locais[c]) ignorados.add(c)
    }

    const [duvida] = com(['escolher'], locais)
    if (duvida !== undefined) {
      const { atual } = registro.concursos[duvida]!
      try {
        const lados = await duasVezes(async () => worker.comparar(duvida, await baixarPartes(duvida, atual), atual.sha256))
        // excluído dos dois lados: não há o que a pessoa escolher
        if (lados.aqui.nome === null && lados.nuvem.nome === null) {
          await escolher(duvida, 'nuvem')
          return preparar({ comServidor, tomar })
        }
        return {
          tipo: 'escolher',
          concurso: duvida,
          aqui: { alteradoEm: locais[duvida]!.alteradoEm, ...lados.aqui },
          nuvem: { alteradoEm: atual.alteradoEm, ...lados.nuvem }
        }
      } catch (e) {
        baixaFalhou = true
        erro = e instanceof ErroDaNuvem ? faseDoErro(e) : 'offline'
        return { tipo: 'abrir' }
      }
    }
    faltaAoAbrir = falta(locais)
    return { tipo: 'abrir' }
  }

  async function escolher(concurso: string, lado: 'aqui' | 'nuvem'): Promise<void> {
    // relido: uma tentativa anterior pode ter valido sem a resposta chegar
    const lido = await registros.ler(uid)
    if (lido?.vez?.aparelho !== aparelho.id) throw new PerdeuAVez(lido?.vez ?? null)
    registro = lido
    const locais = await reconhecer()
    const c = registro.concursos[concurso]
    if (!c || decidir(concurso, locais) !== 'escolher') return
    const { versao } = c.atual
    const mudouLa = (): Error => new Error('Os registros da nuvem mudaram enquanto você escolhia.')

    if (lado === 'aqui') {
      if (!(await enviarUm(concurso, { base: versao, guardarAnterior: true }))) throw mudouLa()
      return
    }
    // baixa antes de subir: se a cópia da nuvem não servir, nada mudou
    const partes = await baixarPartes(concurso, c.atual)
    const pacote = await worker.exportar(concurso)
    const conjunto = conjuntoLivre(c)
    await gravarPartes(concurso, conjunto, pacote.partes)
    const novo = await registros.trocar(uid, aparelho.id, concurso, (x) => (x?.atual.versao === versao ? guardarOutra(x, copiaDe(pacote, conjunto), agora()) : null))
    if (!novo) throw mudouLa()
    registro.concursos[concurso] = novo
    await worker.receber(concurso, partes, c.atual)
  }

  return {
    preparar: (o) => emFila(() => preparar(o)),
    escolher: (concurso, lado) => emFila(() => escolher(concurso, lado)),

    comecar(concurso) {
      aberto = concurso
      ativo = true
      pediuParaReabrir = false
      if (faltaAoAbrir) primeira = ultima = agora()
      renovarSempre()
      agendar()
      avisar()
    },

    mudou() {
      if (!ativo) return
      ultima = agora()
      primeira ??= ultima
      // durante um envio, quem marca o próximo é o fim dele
      if (!enviando) agendar()
      avisar()
    },

    enviarJa: () =>
      emFila(async () => {
        const r = await rodada()
        // sem nada a enviar, "Tentar agora" ainda precisa saber se a nuvem voltou
        return r === 'ok' && erro ? renovar() : r
      }).then((r) => sozinho(async () => r)),

    conferir: () =>
      emFila(async () => {
        if (!ativo) return 'segue'
        const minha = geracao
        try {
          if ((await conectar()) === 'reabrir') return 'reabrir'
          if (minha !== geracao) return 'segue'
          const falhava = erro !== null
          erro = null
          if (falhava && primeira) return (await rodada()) === 'reabrir' ? 'reabrir' : 'segue'
        } catch (e) {
          if (minha !== geracao) return 'segue'
          if (e instanceof PerdeuAVez) {
            await perder(e.vez)
            return 'segue'
          }
          erro = faseDoErro(e)
        }
        avisar()
        return 'segue'
      }),

    enviarTudo: () => emFila(alcancar),

    async tudoNaNuvem() {
      const locais = Object.entries(await worker.estados())
      return registro !== null && locais.every(([c, e]) => !e.sujo && e.base === (registro!.concursos[c]?.atual.versao ?? null))
    },

    voltarCopia: (concurso) =>
      emFila(async () => {
        const semCopia = (): Error => new Error('Não há cópia guardada deste concurso.')
        if (comVez && !registro?.concursos[concurso]?.guardada) throw semCopia()
        if (!(await alcancar())) throw new Error('Não consegui enviar o que falta. Nada mudou.')
        const c = registro?.concursos[concurso]
        if (!c?.guardada) throw semCopia()
        try {
          const novo = await registros.trocar(uid, aparelho.id, concurso, (x) => (x?.atual.versao === c.atual.versao ? voltarParaGuardada(x, agora()) : null))
          if (!novo) throw new Error('Os registros da nuvem mudaram. Nada foi trocado.')
          registro!.concursos[concurso] = novo
        } catch (e) {
          if (e instanceof PerdeuAVez) await perder(e.vez)
          throw e
        }
      }),

    async parar({ liberar }) {
      desligar()
      if (!liberar || !comVez) return
      comVez = false
      // sem resposta, a vez vence sozinha
      await registros.liberarVez(uid, aparelho.id).catch((e: unknown) => {
        if (!(e instanceof ErroDaNuvem)) console.error(e)
      })
    },

    estado,

    salvoNaNuvem: (concurso) => registro?.concursos[concurso]?.atual.salvoEm ?? null,
    naNuvem: () => Object.keys(registro?.concursos ?? {}),
    guardadas: () => Object.fromEntries(Object.entries(registro?.concursos ?? {}).flatMap(([c, { guardada }]) => (guardada ? [[c, guardada.alteradoEm]] : [])))
  }
}
