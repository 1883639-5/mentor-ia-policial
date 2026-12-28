// Quem abre e quem fecha o app na web (desenho da etapa 2, seção 3). Sem React e sem Firebase: a regra é de `decidirAcesso`, e aqui fica a ordem das coisas.
import {
  apagouBloqueada,
  decidirAcesso,
  decidirMarca,
  horaDeConferir,
  loginDaMarca,
  type Consulta,
  type CopiaDaqui,
  type LeituraDaMarca,
  type Marca,
  type UltimaConferencia
} from '@pf/core-engine'
import type { CopiaLocal } from '../nuvem/copia-local'
import type { ContaAberta } from '../ponte'
import { ErroDaNuvem, ErroDeLogin, mensagemDaConfirmacao, mensagemDoLogin, type Nuvem, type Pessoa } from './nuvem'
import type { PessoaDeTeste } from './pessoas-de-teste'

/** `naoSalvos`: o que a pessoa escrevia e não deu para gravar ao fechar, para ela copiar. */
export type TelaDeAcesso = { naoSalvos: string[] } & (
  | { tela: 'entrar'; erro: string | null }
  | { tela: 'aguardando'; pessoa: Pessoa }
  /** `apagadoEm`: quando a pessoa apagou os registros, já bloqueada */
  | { tela: 'bloqueado'; pessoa: Pessoa; apagadoEm: string | null }
  /** `jaConferido`: false para quem nunca foi liberado neste navegador */
  | { tela: 'precisa-de-internet'; pessoa: Pessoa; jaConferido: boolean }
  // apagar os próprios dados (SPEC 6.29)
  | { tela: 'apagando' }
  /** Só com tudo confirmado. `outro`: foi em outro aparelho; `email` nulo quando ninguém estava logado aqui. */
  | { tela: 'apagado'; em: string; outro: boolean; email: string | null }
  /** Os registros já não abrem nem voltam, mas sobrou o que limpar. */
  | { tela: 'falta-terminar'; erro: string }
  /** O pedido saiu e o servidor não respondeu. */
  | { tela: 'nao-sei' }
)
/** Quem apaga: decide o que some e o que fica. */
export type QuemApaga = 'comum' | 'bloqueada' | 'admin'

export type Controle = {
  comecar(): Promise<void>
  /** Chame dentro do clique: o navegador só deixa abrir a janela do Google ali. */
  entrar(teste?: PessoaDeTeste): Promise<void>
  conferirDeNovo(): Promise<void>
  /** A cada minuto e ao voltar para a aba: só confere se passou 1 hora. */
  tique(): Promise<void>
  /** Evento `online` do navegador: confere já. */
  voltouInternet(): Promise<void>
  /** Envia o que falta antes. false: não deu para enviar, e nada mudou. `mesmoAssim`: sai sem enviar, e os registros ficam neste computador. */
  sair(mesmoAssim?: boolean): Promise<boolean>
  quemSou(): QuemApaga
  /**
   * Apaga os dados da pessoa (SPEC 6.29). Chame dentro do clique, como `entrar`. `erro`: nada foi apagado, e o porquê.
   * Sem erro, a limpeza começou, e as telas daí em diante são do controlador.
   */
  apagar(): Promise<{ erro: string | null }>
  /** De 'falta-terminar'. Chame dentro do clique: pode abrir a janela do Google. */
  terminarDeApagar(): Promise<void>
  /** De 'apagado'. */
  irParaEntrada(): void
}

export type OpcoesDoControle = {
  nuvem: Nuvem
  memoria: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  agora(): string
  /** Os que podem ter registros na nuvem. */
  concursos: string[]
  copia: CopiaLocal
  /** `marca`: a data da marca de dados apagados que este aparelho conhece. `aviso`: o que dizer quando o app aparecer. */
  abrir(conta: ContaAberta & { marca: string | null }, confirmado: boolean, aviso?: string): Promise<void>
  /** Com o app aberto, antes de sair da conta: true se a nuvem confirmou tudo. */
  prepararSaida(): Promise<boolean>
  /** Grava, fecha o banco e encerra o Worker; devolve o que não gravou. Com `sair`, também apaga os registros deste computador. */
  fechar(o?: { sair: boolean }): Promise<string[]>
  mostrar(t: TelaDeAcesso): void
  /** O servidor confirmou o acesso com o app já aberto. */
  confirmado(): void
}

const chaveDoAcesso = (uid: string): string => `${uid}/acesso`
/** O uid de quem pediu para apagar aqui, até terminar: separa a limpeza que parou no meio da que foi feita em outro aparelho. */
const CHAVE_APAGANDO = 'delogocon/apagando'
const NADA = 'Nada foi apagado.'
const SAIU_NO_MEIO = 'Falta terminar de apagar os seus dados. Entre de novo com a mesma conta para terminar.'
const SEM_SERVIDOR = 'Não consegui falar com o servidor. Confira a internet e tente de novo.'

/** Por que a limpeza parou, para a tela 'falta-terminar'. */
function porQueParou(e: unknown): string {
  if (e instanceof ErroDaNuvem) return e.codigo === 'recusado' ? 'O servidor recusou o pedido. Tente de novo.' : SEM_SERVIDOR
  if (e instanceof ErroDeLogin) return e.codigo === 'auth/requires-recent-login' ? 'O Google precisa que você confirme a sua conta mais uma vez.' : SEM_SERVIDOR
  return 'Não consegui apagar a cópia deste navegador. Feche as outras abas do app e tente de novo.'
}

export function criarControle({ nuvem, memoria, agora, concursos, copia, abrir, prepararSaida, fechar, mostrar, confirmado }: OpcoesDoControle): Controle {
  let pessoa: Pessoa | null = null
  let aberto = false
  /** última consulta ao servidor, com ou sem resposta */
  let tentadaEm: string | null = null
  /** o último login de que a nuvem falou, por aviso ou por resposta; undefined antes do primeiro */
  let daNuvem: Pessoa | null | undefined
  let naoSalvos: string[] = []
  let donoDosTextos: string | null = null
  let quem: QuemApaga = 'comum'
  /** o pedido de apagar em curso: o segundo clique espera o mesmo */
  let apagando: Promise<{ erro: string | null }> | null = null
  /** o servidor confirmou a marca pedida aqui, nesta página */
  let marcou = false
  /** o pedido de marcar ainda pode chegar ao servidor: não ver a marca não prova que nada foi apagado */
  let aCaminho = false
  /** apagar o login pede uma confirmação recente, e a janela do Google só abre num clique */
  let confirmarAntes = false

  // uma coisa de cada vez: conferir, trocar de conta e sair nunca se cruzam
  let fila: Promise<unknown> = Promise.resolve()
  function naFila<T>(fazer: () => Promise<T>): Promise<T> {
    const vez = fila.then(fazer)
    fila = vez.catch(() => undefined)
    return vez
  }

  function lerUltima(uid: string): UltimaConferencia | null {
    try {
      const v = JSON.parse(memoria.getItem(chaveDoAcesso(uid)) ?? 'null') as UltimaConferencia | null
      return typeof v?.em === 'string' && typeof v.administrador === 'boolean' ? v : null
    } catch {
      return null
    }
  }
  function guardarUltima(uid: string, v: UltimaConferencia | null): void {
    try {
      if (v) memoria.setItem(chaveDoAcesso(uid), JSON.stringify(v))
      else memoria.removeItem(chaveDoAcesso(uid))
    } catch {
      // sem espaço, o app abre igual; só não abre sem internet depois
    }
  }

  function quemApagaAqui(): string | null {
    try {
      return memoria.getItem(CHAVE_APAGANDO)
    } catch {
      return null
    }
  }
  function guardarQuemApaga(uid: string | null): void {
    try {
      if (uid) memoria.setItem(CHAVE_APAGANDO, uid)
      else memoria.removeItem(CHAVE_APAGANDO)
    } catch {
      // só muda a frase: "em outro aparelho"
    }
  }
  const lerMarca = (uid: string): Promise<LeituraDaMarca> =>
    nuvem.marca(uid).then(
      (marca) => ({ tipo: 'resposta', marca }),
      () => ({ tipo: 'sem-resposta' })
    )
  /** null: não deu para ler, e então não se sabe o que há aqui */
  const lerCopia = (uid: string): Promise<CopiaDaqui | null> => copia.ler(uid).catch(() => null)

  function assumir(p: Pessoa): void {
    pessoa = p
    daNuvem = p
    if (donoDosTextos !== p.uid) naoSalvos = []
  }
  /** `apagar`: só na saída que a pessoa pediu, e com tudo na nuvem. Bloqueio, remoção e troca de conta nunca apagam. */
  async function fecharApp(apagar = false): Promise<void> {
    if (!aberto) return
    aberto = false
    donoDosTextos = pessoa!.uid
    naoSalvos = [...new Set([...naoSalvos, ...(await fechar({ sair: apagar }))])]
  }
  /** Fecha o app, sai da conta e volta para Entrar. */
  async function deixar(erro: string | null = null, apagar = false): Promise<void> {
    await fecharApp(apagar)
    pessoa = null
    // se o Firebase não conseguir apagar o login, a marca da saída já vale para esta e para as outras abas
    await nuvem.sair().catch((e: unknown) => console.error(e))
    daNuvem = null
    mostrar({ tela: 'entrar', erro, naoSalvos })
  }

  /**
   * O que falta depois da marca: as partes e as conversas na nuvem, a cópia daqui e, se for o caso, o login. Repetir não faz mal.
   * As partes vêm antes da cópia: é a cópia apagada que diz que não falta mais nada. Falso se parou, com a tela já dizendo.
   */
  async function limpar(p: Pessoa, marca: Marca, logado: boolean, pediuAqui: boolean): Promise<boolean> {
    await fecharApp()
    naoSalvos = []
    mostrar({ tela: 'apagando', naoSalvos })
    try {
      if (logado) {
        await nuvem.limparPartes(p.uid, concursos).catch((e: unknown) => {
          // login que já não existe (as partes saíram no outro aparelho), ou registros novos feitos depois da marca
          const segue = e instanceof ErroDaNuvem && e.codigo === 'recusado' && (marca.login === 'fica' || e.detalhe !== 'permission-denied')
          if (!segue) throw e
        })
        // com o login mantido, o que está lá pode ser de depois: só quem pediu apaga a ficha e as conversas (SPEC 6.37)
        if (marca.login === 'sai' || pediuAqui) {
          await nuvem
            .colegas(p.uid)
            .apagarTudo()
            .catch((e: unknown) => {
              const semLogin = e instanceof ErroDaNuvem && e.codigo === 'recusado' && e.detalhe !== 'permission-denied'
              if (!semLogin) throw e
            })
        }
      }
      await copia.apagar(p.uid, marca.em)
      if (logado && marca.login === 'sai') await nuvem.apagarLogin(p.uid)
      return true
    } catch (e) {
      confirmarAntes = e instanceof ErroDeLogin && e.codigo === 'auth/requires-recent-login'
      mostrar({ tela: 'falta-terminar', erro: porQueParou(e), naoSalvos })
      return false
    }
  }

  /** `pedir`: a pessoa acabou de clicar em "Entrar com Google", então sem cadastro ela pede acesso. */
  async function conferir(p: Pessoa, pedir = false): Promise<void> {
    tentadaEm = agora()
    let [consulta, leitura]: [Consulta, LeituraDaMarca] = await Promise.all([nuvem.consultar(p), lerMarca(p.uid)])
    const apagouTudo = leitura.tipo === 'resposta' && leitura.marca?.login === 'sai'
    let erro: string | null = null
    if (pedir && semCadastro(consulta) && !apagouTudo) {
      // recusado também quando outra janela já criou o cadastro: quem diz como ficou é a consulta
      await nuvem.pedirAcesso(p).catch(() => undefined)
      consulta = await nuvem.consultar(p)
      if (semCadastro(consulta)) erro = mensagemDoLogin('')
    }
    // o login mudou no meio: a resposta é de outra conta, e a vez de quem chegou já está na fila
    if (daNuvem?.uid !== p.uid) return

    const lida = await lerCopia(p.uid)
    const pediuAqui = quemApagaAqui() === p.uid
    if (leitura.tipo === 'sem-resposta' && pediuAqui) {
      await fecharApp()
      mostrar(marcou ? { tela: 'falta-terminar', erro: SEM_SERVIDOR, naoSalvos } : { tela: 'nao-sei', naoSalvos })
      return
    }
    const logado = consulta.tipo !== 'sem-login'
    const marca = leitura.tipo === 'resposta' ? leitura.marca : null
    if (!lida && pediuAqui && !marcou && marca?.login === 'fica') {
      await fecharApp()
      mostrar({ tela: 'nao-sei', naoSalvos })
      return
    }
    // sem ler a cópia, só se apaga o que foi pedido nesta página: pode haver registros feitos depois, ainda não enviados
    const oQueFazer = decidirMarca(leitura, lida ?? { conhecida: marcou ? null : (marca?.em ?? null), temRegistros: marcou }, logado)
    let aviso: string | undefined
    if (marca && oQueFazer !== 'seguir') {
      if (!(await limpar(p, marca, logado, pediuAqui))) return
      guardarQuemApaga(null)
      marcou = false
      if (marca.login === 'sai' || !logado) {
        pessoa = null
        // sem isto, o e-mail continuaria guardado neste navegador
        if (daNuvem) await nuvem.sair().catch((e: unknown) => console.error(e))
        daNuvem = null
        mostrar({ tela: 'apagado', em: marca.em, outro: !pediuAqui, email: p.email, naoSalvos })
        return
      }
      if (pediuAqui) aviso = 'Os seus registros foram apagados.'
      else if (oQueFazer === 'apagar-daqui') aviso = 'Os seus registros foram apagados em outro aparelho.'
    } else if (pediuAqui && aCaminho) {
      await fecharApp()
      mostrar({ tela: 'nao-sei', naoSalvos })
      return
    } else if (pediuAqui) {
      // o servidor respondeu, e a marca pedida não está lá
      guardarQuemApaga(null)
      aviso = NADA
    }

    if (consulta.tipo === 'resposta') quem = consulta.administrador ? 'admin' : consulta.situacao === 'bloqueada' ? 'bloqueada' : 'comum'
    const { decisao, administrador, ultima } = decidirAcesso(consulta, lerUltima(p.uid), agora())
    if (consulta.tipo !== 'sem-resposta') guardarUltima(p.uid, ultima)
    if (decisao === 'abrir') {
      const respondeu = consulta.tipo === 'resposta'
      if (aberto) {
        if (respondeu) confirmado()
        return
      }
      aberto = true
      naoSalvos = []
      if (!respondeu) quem = administrador ? 'admin' : 'comum'
      // sem ler a cópia, abre como quem não conhece marca nenhuma: se houver uma, o servidor recusa e nada antigo sobe
      const conhecida = lida && (leitura.tipo === 'resposta' ? (marca?.em ?? null) : lida.conhecida)
      await abrir({ ...p, administrador, marca: conhecida }, respondeu, aviso)
      return
    }
    if (decisao === 'entrar') return deixar(erro)
    await fecharApp()
    if (decisao === 'pedir-internet') mostrar({ tela: 'precisa-de-internet', pessoa: p, jaConferido: ultima !== null, naoSalvos })
    else if (decisao === 'bloquear') mostrar({ tela: 'bloqueado', pessoa: p, apagadoEm: apagouBloqueada(marca, consulta.tipo === 'resposta' ? (consulta.decididoEm ?? null) : null), naoSalvos })
    else mostrar({ tela: 'aguardando', pessoa: p, naoSalvos })
  }
  const semCadastro = (c: Consulta): boolean => c.tipo === 'resposta' && !c.administrador && c.situacao === null

  /** Grava a marca e deixa o resto com `conferir`, que faz o mesmo ao recarregar a página ou em outro aparelho. */
  async function marcar(p: Pessoa): Promise<{ erro: string | null }> {
    if (pessoa?.uid !== p.uid) return { erro: `A conta mudou em outra aba. ${NADA}` }
    const [consulta, antes] = await Promise.all([nuvem.consultar(p), lerMarca(p.uid)])
    if (consulta.tipo !== 'resposta' || antes.tipo !== 'resposta') return { erro: `${mensagemDaConfirmacao('auth/network-request-failed', p.email)} ${NADA}` }
    guardarQuemApaga(p.uid)
    marcou = false
    aCaminho = true
    try {
      await nuvem.marcar(p.uid, loginDaMarca(consulta), () => (aCaminho = false))
      marcou = true
    } catch (e) {
      if (e instanceof ErroDaNuvem && e.codigo === 'recusado') {
        guardarQuemApaga(null)
        return { erro: `O servidor recusou o pedido. ${NADA}` }
      }
      // sem resposta: pode ter chegado, e pode ainda chegar
      const depois = await lerMarca(p.uid)
      marcou = depois.tipo === 'resposta' && !!depois.marca && depois.marca.em !== antes.marca?.em
    }
    await fecharApp()
    if (marcou) await conferir(p)
    else mostrar({ tela: 'nao-sei', naoSalvos })
    return { erro: null }
  }

  /** Ninguém está logado: a cópia de quem apagou os dados em outro aparelho ainda pode estar aqui. Fora da fila, para não segurar o clique em Entrar. */
  async function conferirCopias(): Promise<void> {
    const contas = await copia.contas().catch((): string[] => [])
    await Promise.all(
      contas.map(async (uid) => {
        const leitura = await lerMarca(uid)
        if (leitura.tipo !== 'resposta' || !leitura.marca) return
        const { marca } = leitura
        await naFila(async () => {
          // entrou enquanto isso: quem cuida é `conferir`
          if (pessoa?.uid === uid) return
          const daqui = await lerCopia(uid)
          if (!daqui || daqui.conhecida === marca.em) return
          // com o login mantido, a data fica por aprender: é o que faz a próxima entrada limpar a nuvem, se a limpeza parou no meio
          await copia.apagar(uid, marca.login === 'sai' ? marca.em : null)
          if (pessoa || decidirMarca(leitura, daqui, false) !== 'apagar-daqui') return
          // pedido aqui e ainda anotado: a limpeza não chegou ao fim, e só com o login dá para terminar
          if (quemApagaAqui() === uid) mostrar({ tela: 'entrar', erro: SAIU_NO_MEIO, naoSalvos })
          else mostrar({ tela: 'apagado', em: marca.em, outro: true, email: null, naoSalvos })
        })
      })
    )
  }

  /** O login mudou em outra aba. Os avisos que este controlador causou chegam aqui já valendo, e não fazem nada. */
  async function acompanhar(): Promise<void> {
    if (daNuvem === undefined || daNuvem?.uid === pessoa?.uid) return
    await fecharApp()
    if (!daNuvem) {
      pessoa = null
      mostrar({ tela: 'entrar', erro: null, naoSalvos })
      return
    }
    const nova = daNuvem
    assumir(nova)
    // sem cadastro, a outra aba está pedindo agora mesmo: sair daqui derrubaria o login dela
    await conferir(nova, true)
  }

  return {
    comecar: async () => {
      await naFila(async () => {
        nuvem.quandoMudar((p) => {
          daNuvem = p
          void naFila(acompanhar).catch((e: unknown) => console.error(e))
        })
        const guardada = await nuvem.usuario()
        // um aviso pode ter chegado durante a leitura, e é mais novo
        const p = daNuvem === undefined ? guardada : daNuvem
        if (!p) {
          daNuvem = null
          mostrar({ tela: 'entrar', erro: null, naoSalvos })
          return
        }
        assumir(p)
        await conferir(p)
      })
      if (!pessoa) await conferirCopias()
    },

    entrar: (teste) =>
      naFila(async () => {
        let p: Pessoa
        try {
          p = await nuvem.entrar(teste)
        } catch (e) {
          mostrar({ tela: 'entrar', erro: mensagemDoLogin((e as ErroDeLogin).codigo), naoSalvos })
          return
        }
        if (pessoa?.uid !== p.uid) await fecharApp()
        assumir(p)
        await conferir(p, true)
      }),

    conferirDeNovo: () => naFila(async () => (pessoa ? conferir(pessoa) : undefined)),
    voltouInternet: () => naFila(async () => (pessoa ? conferir(pessoa) : undefined)),
    tique: () => naFila(async () => (pessoa && horaDeConferir(tentadaEm, agora()) ? conferir(pessoa) : undefined)),

    sair: (mesmoAssim = false) =>
      naFila(async () => {
        const enviou = aberto && !mesmoAssim && (await prepararSaida())
        if (aberto && !mesmoAssim && !enviou) return false
        if (pessoa) guardarUltima(pessoa.uid, null)
        await deixar(null, enviou)
        return true
      }),

    quemSou: () => quem,

    apagar() {
      const p = pessoa
      if (!p) return Promise.resolve({ erro: NADA })
      // a confirmação não entra na fila: o navegador só abre a janela do Google no próprio clique
      apagando ??= nuvem
        .confirmarConta()
        .then(
          () => naFila(() => marcar(p)),
          (e: unknown) => ({ erro: `${mensagemDaConfirmacao((e as ErroDeLogin).codigo, p.email)} ${NADA}` })
        )
        .finally(() => (apagando = null))
      return apagando
    },

    async terminarDeApagar() {
      const p = pessoa
      if (!p) return
      if (confirmarAntes) {
        try {
          await nuvem.confirmarConta()
        } catch (e) {
          mostrar({ tela: 'falta-terminar', erro: mensagemDaConfirmacao((e as ErroDeLogin).codigo, p.email), naoSalvos })
          return
        }
        confirmarAntes = false
      }
      await naFila(async () => (pessoa ? conferir(pessoa) : undefined))
    },

    irParaEntrada() {
      if (!pessoa) mostrar({ tela: 'entrar', erro: null, naoSalvos })
    }
  }
}
