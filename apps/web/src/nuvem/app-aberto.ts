// A página com o app de uma conta aberta: em que ordem abrir, ceder a vez, reabrir e sair (SPEC 6.28). Sem React; quem desenha é `mostrar`.
import type { EstadoDaNuvem } from '@pf/servicos/canais'
import { esperarNoMaximo } from '../acesso/dossie'
import type { NuvemDaPagina, Ponte } from '../ponte'
import type { AcoesDaNuvem, TelaDaNuvem } from '../telas/Nuvem'
import { nomeDoConcurso } from '../telas/textos-da-nuvem'
import type { BaralhoLocal } from '../worker/baralho-local'
import type { EnvioDoBaralho } from './envio-do-baralho'
import type { Abertura, OpcoesDoSincronizador, Sincronizador } from './sincronizador'

export type TelaDoApp =
  /** o app saiu da tela: só volta quem disser o que mostrar */
  | { tela: 'nada' }
  /** `aviso`: o que dizer quando o app aparecer */
  | { tela: 'app'; aviso?: string }
  | { tela: 'outra-aba'; naoSalvos: string[]; usar(): Promise<void> }
  /** `salvoEm`: a cópia que a nuvem tem deste concurso; `faltaEnviar`: há mudança daqui que se perde ao trazê-la */
  | { tela: 'estragado'; perfil: string; /** do concurso da pessoa */ nome?: string; salvoEm: string | null; faltaEnviar: boolean }
  | { tela: 'erro'; mensagem: string }
  | { tela: 'nuvem'; t: TelaDaNuvem; naoSalvos: string[]; acoes: AcoesDaNuvem }

export type AppAberto = {
  abrir(): Promise<void>
  /** O servidor confirmou o acesso com a página já aberta. */
  confirmado(): Promise<void>
  /** A aba foi escondida: pode não voltar. */
  escondeu(): Promise<void>
  /** A aba voltou, ou a internet. */
  voltou(): Promise<void>
  /** Antes de sair da conta: true se a nuvem confirmou tudo. Com false, o app continua como estava. */
  prepararSaida(): Promise<boolean>
  /** Grava, fecha o banco e encerra o Worker; devolve os textos que não gravou. Com `sair`, apaga os registros daqui, se estiverem todos na nuvem. */
  fechar(o?: { sair: boolean }): Promise<string[]>
}

export type OpcoesDoAppAberto = {
  uid: string
  /** O servidor respondeu quando o acesso foi conferido. */
  comServidor: boolean
  criarPonte(nuvem: NuvemDaPagina): Ponte
  criarSincronizador(o: Pick<OpcoesDoSincronizador, 'worker' | 'aoMudar' | 'aoPerderAVez' | 'aoReabrir'>): Sincronizador
  /** Dos baralhos do Anki (SPEC 6.36). */
  criarEnvio(local: BaralhoLocal): EnvioDoBaralho
  sincronizarDossie(ponte: Ponte): Promise<void>
  /** Grava o que está escrito na tela; devolve os textos que não deu para gravar. */
  gravarPendencias(): Promise<string[]>
  memoria: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>
  /** 'nada' precisa tirar o app da tela antes de voltar. */
  mostrar(t: TelaDoApp): void
  /** O que dizer na primeira vez que o app aparecer. */
  aviso?: string
  /** Os registros sumiram da nuvem, ou ela passou a recusar: se a pessoa os apagou (SPEC 6.29), o controlador de acesso fecha este app e assume a tela. */
  conferirAcesso(): Promise<void>
  /** O do controlador de acesso. */
  sair(mesmoAssim: boolean): Promise<boolean>
  encerrarWorker(): void
}

/** Quanto a abertura espera pelo dossiê publicado; passou disso, ele chega com o app já na tela. */
const ESPERA_DO_DOSSIE_MS = 3000
/** Antes disso, "Buscando os seus registros" seria só um pisca. */
const ESPERA_DO_BUSCANDO_MS = 400
const ESPERA_DO_ENVIO_MS = 30_000
/** Sem resposta, a vez vence sozinha: não vale prender a saída. */
const ESPERA_AO_LIBERAR_MS = 3000

/** Tempo contado e ainda não registrado só existe no localStorage: não sai do computador nem ao sair da conta. */
function temTempoPorRegistrar(salvo: string | null): boolean {
  try {
    const c = JSON.parse(salvo ?? 'null') as { acumuladoMs?: number; correndoDesde?: number | null } | null
    return !!c && ((c.acumuladoMs ?? 0) > 0 || !!c.correndoDesde)
  } catch {
    return false
  }
}

export function criarAppAberto({
  uid,
  comServidor,
  criarPonte,
  criarSincronizador,
  criarEnvio,
  sincronizarDossie,
  gravarPendencias,
  memoria,
  mostrar,
  aviso: avisoDeAbertura,
  conferirAcesso,
  sair,
  encerrarWorker
}: OpcoesDoAppAberto): AppAberto {
  /** false depois de fechar: o que ainda estiver a caminho não mexe mais na tela */
  let viva = true
  /** a trava de aba está com esta */
  let comAba = false
  let bancoAberto = false
  let naTela = false
  let concurso = ''
  /** dos concursos da pessoa, que a página não conhece */
  let nomes: Record<string, string> = {}
  /** muda a cada passagem (abrir, ceder, reabrir, fechar): só a última chega até a tela */
  let passagem = 0
  let semRegistros = false
  /** O que não deu para gravar ao fechar: fica no aviso até o app abrir de novo aqui. */
  let naoSalvos: string[] = []
  /** A cópia guardada foi trocada: o app que já a tiver avisa. */
  let avisoPendente: string | null = null
  /** Um backup foi carregado (SPEC 6.35): já vale aqui, mesmo antes de subir. */
  let avisoDoBackup: string | null = null
  let faseAnterior: EstadoDaNuvem['fase'] | null = null
  const ouvintes = new Set<(e: EstadoDaNuvem) => void>()

  const vale = (n: number): boolean => viva && comAba && n === passagem
  /** Nada do que estava a caminho vale mais, e o sincronizador para. */
  function interromper(): number {
    void sincronizador.parar({ liberar: false })
    envio.parar()
    return ++passagem
  }

  /** Fica na memória do navegador porque o concurso trocado pode só ser aberto depois de recarregar. */
  const chaveDaDuvida = (c: string): string => `${uid}/pf.agenda-duvida.${c}`
  function duvidarDaAgenda(c: string): void {
    try {
      memoria.setItem(chaveDaDuvida(c), '1')
    } catch (e) {
      // sem espaço: os registros já foram trocados, e isso não pode parecer que falhou
      console.error(e)
    }
  }
  /** A cópia trazida guarda o envio dela, e não o último que o Google recebeu (SPEC 6.32). */
  async function acertarAgenda(): Promise<void> {
    if (!memoria.getItem(chaveDaDuvida(concurso)) || !(await tudoNaNuvem())) return
    try {
      await ponte.duvidarDaAgenda()
      memoria.removeItem(chaveDaDuvida(concurso))
    } catch (e) {
      console.error(e)
    }
  }

  const conferir = (): Promise<void> => conferirAcesso().catch((e: unknown) => console.error(e))
  /** A nuvem passou a recusar: bloqueio, cadastro removido ou dados apagados em outro aparelho. O controlador descobre qual, sem esperar a hora de conferir. */
  function acompanharFase(fase: EstadoDaNuvem['fase']): void {
    if (fase === 'recusado' && faseAnterior !== 'recusado') void conferir()
    faseAnterior = fase
  }

  const ponte = criarPonte({
    ler: () => sincronizador.estado(),
    aoMudar(fn) {
      const ouvinte = (e: EstadoDaNuvem): void => fn(e)
      ouvintes.add(ouvinte)
      return () => void ouvintes.delete(ouvinte)
    },
    enviar,
    async voltarCopia() {
      if ((await gravarPendencias()).length) throw new Error('Não consegui salvar o que você estava escrevendo no Bizu. Nada foi trocado.')
      await sincronizador.voltarCopia(concurso)
      duvidarDaAgenda(concurso)
      avisoPendente = `${nomeDoConcurso(concurso, nomes)} voltou à cópia guardada.`
      void reabrir()
    },
    async antesDeCriar() {
      if ((await sincronizador.conferir()) === 'reabrir') {
        void reabrir()
        throw new Error('Os seus registros mudaram em outro aparelho. O app vai abrir de novo, e o edital continua guardado.')
      }
      return soNaNuvem()
    },
    soNaNuvem,
    guardadas: () => sincronizador.guardadas(),
    async guardarTudo() {
      if (!naTela) return false
      if ((await gravarPendencias()).length) throw new Error('Não consegui salvar o que você estava escrevendo no Bizu. Nada foi trocado.')
      if ((await sincronizador.conferir()) === 'reabrir') {
        const mudou = 'Os seus registros mudaram em outro aparelho, e o app abriu de novo. Escolha o arquivo outra vez.'
        // dito de novo ao abrir: o aviso de agora some junto com a tela
        reabrirCom(mudou)
        throw new Error(mudou)
      }
      // sem o servidor, nada a enviar pareceria tudo guardado
      if (sincronizador.estado().fase === 'offline' || sincronizador.estado().fase === 'recusado') return false
      return (await enviarNoPrazo()) && tudoNaNuvem()
    },
    reabrirCom,
    envio: () => envio,
    async avisoDaSaida() {
      const falta = await envio.porEnviar()
      if (!falta) return null
      const n = falta.semEspaco ?? 0
      return [
        falta.total ? `O baralho ainda está indo para a sua conta: ${falta.feitas} de ${falta.total} partes.` : '',
        n === 1 ? 'Um baralho não coube na sua conta e só existe neste aparelho.' : n ? `${n} baralhos não couberam na sua conta e só existem neste aparelho.` : ''
      ]
        .filter(Boolean)
        .join(' ')
    }
  })
  const envio = criarEnvio(ponte.baralhoLocal)
  const sincronizador = criarSincronizador({
    worker: ponte,
    aoMudar(e) {
      for (const fn of [...ouvintes]) fn(e)
      acompanharFase(e.fase)
    },
    aoPerderAVez: (vez, falta) =>
      void (async () => {
        const n = interromper()
        const { salvoEm } = sincronizador.estado()
        await gravarEFechar()
        // o que a pessoa escrevia só foi gravado agora, e também ficou sem enviar
        const faltaEnviar = await ponte.estados().then(
          (locais) => Object.values(locais).some((e) => e.sujo),
          () => falta
        )
        const baralhoPorEnviar = !(await baralhosNaConta())
        if (!vez) await conferir()
        if (!vale(n)) return
        pagina({ tela: 'passou', vez, faltaEnviar, salvoEm, ...(baralhoPorEnviar && { baralhoPorEnviar }) })
        // o outro aparelho pode ter apagado os dados antes de tomar a vez
        if (vez) void conferir()
      })(),
    aoReabrir: () => void reabrir()
  })
  function reabrirCom(aviso: string): void {
    avisoDoBackup = aviso
    void reabrir()
  }
  async function soNaNuvem(): Promise<string[]> {
    const daqui = await ponte.estados()
    return sincronizador.naNuvem().filter((c) => !Object.hasOwn(daqui, c))
  }
  /** true: a nuvem confirmou tudo a tempo. */
  async function enviarNoPrazo(): Promise<boolean> {
    let enviou = false
    await esperarNoMaximo(
      sincronizador.enviarTudo().then(
        (r) => void (enviou = r),
        (e: unknown) => console.error(e)
      ),
      ESPERA_DO_ENVIO_MS
    )
    return enviou
  }
  const tudoNaNuvem = (): Promise<boolean> => sincronizador.tudoNaNuvem().catch(() => false)
  const baralhosNaConta = (): Promise<boolean> => envio.porEnviar().then((falta) => !falta, () => false)
  async function enviarBaralhosNoPrazo(): Promise<boolean> {
    if (!(await baralhosNaConta())) await esperarNoMaximo(envio.acertar(), ESPERA_DO_ENVIO_MS)
    return baralhosNaConta()
  }

  // ---------- telas ----------

  function pagina(t: TelaDaNuvem): void {
    semRegistros = t.tela === 'sem-registros'
    mostrar({
      tela: 'nuvem',
      t,
      naoSalvos,
      acoes: {
        // quem clica quer o servidor, mesmo que ele não tenha respondido ao abrir
        usarAqui: () => entrar({ tomar: true, servidor: true }),
        conferir: () => entrar({ tomar: false, servidor: true }),
        async escolher(lado) {
          if (t.tela !== 'escolher') return
          const n = passagem
          try {
            await sincronizador.escolher(t.concurso, lado)
            duvidarDaAgenda(t.concurso)
          } catch (e) {
            // a vez passou para outro computador: `entrar` mostra qual
            if ((e as Error).name !== 'PerdeuAVez') throw e
          }
          if (vale(n)) await entrar({ tomar: false, servidor: true })
        },
        // com algo por enviar, sai sem apagar o que está neste aparelho
        sair: async () => void (await sair(!((await tudoNaNuvem()) && (await baralhosNaConta()))))
      }
    })
  }
  const avisarOutraAba = (): void => {
    if (viva && !comAba) mostrar({ tela: 'outra-aba', naoSalvos, usar: () => pegarEAbrir(true) })
  }

  // ---------- abrir ----------

  async function pegarEAbrir(tomarAba: boolean): Promise<void> {
    const n = ++passagem
    try {
      const aba = await ponte.pegar(tomarAba)
      if (!viva || n !== passagem) return
      if (aba === 'outra-aba') return avisarOutraAba()
      comAba = true
    } catch (e) {
      if (viva && n === passagem) mostrar({ tela: 'erro', mensagem: (e as Error).message })
      return
    }
    await entrar({ tomar: false, servidor: comServidor })
  }

  /** Com a aba na mão e o banco fechado: confere a nuvem, e só então abre. */
  async function entrar({ tomar, servidor }: { tomar: boolean; servidor: boolean }): Promise<void> {
    const n = ++passagem
    let buscando: ReturnType<typeof setTimeout> | undefined
    try {
      const vazio = Object.keys(await ponte.estados()).length === 0
      if (!vale(n)) return
      if (vazio) buscando = setTimeout(() => vale(n) && pagina({ tela: 'buscando' }), ESPERA_DO_BUSCANDO_MS)
      const abertura = await sincronizador.preparar({ comServidor: servidor, tomar })
      clearTimeout(buscando)
      if (!vale(n)) return
      if (abertura.tipo !== 'abrir') {
        pagina(telaDe(abertura))
        return acompanharFase(sincronizador.estado().fase)
      }

      bancoAberto = true
      const inicial = await ponte.iniciar()
      if (!vale(n)) return
      if (inicial.fase === 'estragado') {
        bancoAberto = false
        const locais = await ponte.estados()
        if (!vale(n)) return
        const { perfil, nome } = inicial
        return mostrar({ tela: 'estragado', perfil, ...(nome !== undefined && { nome }), salvoEm: sincronizador.salvoNaNuvem(perfil), faltaEnviar: locais[perfil]?.sujo ?? false })
      }
      const perfis = await ponte.api.perfisLer()
      if (!vale(n)) return
      if (!perfis.ok) throw new Error(perfis.erro)
      concurso = perfis.valor.ativo
      nomes = Object.fromEntries(perfis.valor.disponiveis.filter((p) => p.daPessoa).map((p) => [p.id, p.cargo]))
      sincronizador.comecar(concurso)
      // sem internet não há o que esperar: vale o dossiê guardado
      if (servidor) await esperarNoMaximo(sincronizarDossie(ponte), ESPERA_DO_DOSSIE_MS)
      if (!vale(n)) return
      // se a cópia trocada ainda não desceu, o aviso espera
      const aviso = avisoDeAbertura ?? avisoDoBackup ?? (avisoPendente && (await tudoNaNuvem()) ? avisoPendente : null)
      if (!vale(n)) return
      await acertarAgenda()
      if (!vale(n)) return
      if (avisoDeAbertura) avisoDeAbertura = undefined
      else if (avisoDoBackup) {
        avisoDoBackup = null
        // sem esperar o próximo envio: é ele que cria a cópia guardada, e é com ela que se desfaz
        void sincronizador.enviarJa()
      }
      else if (aviso) avisoPendente = null
      naoSalvos = []
      naTela = true
      mostrar(aviso ? { tela: 'app', aviso } : { tela: 'app' })
      void envio.acertar()
    } catch (e) {
      if (vale(n)) mostrar({ tela: 'erro', mensagem: (e as Error).message })
    } finally {
      clearTimeout(buscando)
    }
  }
  function telaDe(a: Exclude<Abertura, { tipo: 'abrir' }>): TelaDaNuvem {
    const { tipo, ...resto } = a
    return { tela: tipo, ...resto } as TelaDaNuvem
  }

  // ---------- fechar ----------

  /** Ceder, perder a vez e fechar podem se cruzar: o mesmo texto entra uma vez só. */
  async function gravarOuGuardar(): Promise<void> {
    const perdidos = await gravarPendencias()
    naoSalvos = [...new Set([...naoSalvos, ...perdidos])]
  }
  let gravando: Promise<void> | null = null
  /** Grava o que falta, tira o app da tela e só então fecha o banco. Quem chega no meio espera a mesma gravação. */
  function gravarEFechar(): Promise<void> {
    if (!bancoAberto && !gravando) return Promise.resolve()
    gravando ??= (async () => {
      await gravarOuGuardar()
      naTela = false
      mostrar({ tela: 'nada' })
      await ponte.ociosa()
      bancoAberto = false
      // cada chamada já gravou a sua parte, ou avisou que não deu: uma falha aqui não perde nada que a tela tenha confirmado
      await ponte.encerrar().catch((e: unknown) => console.error(e))
    })().finally(() => (gravando = null))
    return gravando
  }

  async function reabrir(): Promise<void> {
    if (!naTela && !gravando) return
    const n = interromper()
    await gravarEFechar()
    if (vale(n)) await entrar({ tomar: false, servidor: true })
  }

  // outra aba pediu a vez: ela espera o `encerrar`, com o banco aberto ou não
  ponte.quando('pediram', () => {
    comAba = false
    interromper()
    void (async () => {
      const fechado = !bancoAberto && !gravando
      await gravarEFechar()
      if (fechado) await ponte.encerrar().catch((e: unknown) => console.error(e))
      avisarOutraAba()
    })()
  })
  // outra aba tomou a vez sem esperar: aqui já não se grava, só se mostra o que ficou por gravar
  ponte.quando('perdeu', () => {
    comAba = false
    interromper()
    void gravarOuGuardar().then(() => {
      naTela = false
      bancoAberto = false
      avisarOutraAba()
    })
  })
  ponte.quando('mudou', () => sincronizador.mudou())

  // ---------- com o app aberto ----------

  async function enviar(): Promise<void> {
    if (!naTela) return
    await gravarPendencias()
    await sincronizador.enviarJa()
  }

  function limparMemoria(): void {
    const chaves = Array.from({ length: memoria.length }, (_, i) => memoria.key(i))
    for (const c of chaves) {
      if (!c?.startsWith(`${uid}/`)) continue
      if (c.startsWith(`${uid}/pf.cronometro`) && temTempoPorRegistrar(memoria.getItem(c))) continue
      memoria.removeItem(c)
    }
  }

  return {
    abrir: () => pegarEAbrir(false),

    async confirmado() {
      comServidor = true
      if (!viva) return
      if (naTela) await sincronizarDossie(ponte)
      else if (semRegistros && comAba) await entrar({ tomar: false, servidor: true })
    },

    escondeu: enviar,

    async voltou() {
      if (!naTela) return
      // antes do motor: ele grava no banco, que pode estar para ser trocado pelo da nuvem
      if ((await sincronizador.conferir()) === 'reabrir') return reabrir()
      if (!naTela || !viva) return
      void envio.acertar()
      await ponte.acordar()
    },

    async prepararSaida() {
      if (!naTela) return (await tudoNaNuvem()) && baralhosNaConta()
      if ((await gravarPendencias()).length) return false
      return (await enviarNoPrazo()) && enviarBaralhosNoPrazo()
    },

    async fechar({ sair: apagar } = { sair: false }) {
      viva = false
      interromper()
      // sem o app na tela (aviso de aba, página da nuvem, Worker que nem carregou) não há o que gravar
      await gravarEFechar()
      // conferido de novo com o banco já fechado: algo pode ter mudado depois do envio
      if (apagar && comAba && (await tudoNaNuvem()) && (await baralhosNaConta())) {
        try {
          await ponte.esquecer()
          limparMemoria()
        } catch (e) {
          console.error(e)
        }
      }
      // com a aba em outra, a vez também é dela
      if (comAba) await esperarNoMaximo(sincronizador.parar({ liberar: true }), ESPERA_AO_LIBERAR_MS)
      encerrarWorker()
      return naoSalvos
    }
  }
}
