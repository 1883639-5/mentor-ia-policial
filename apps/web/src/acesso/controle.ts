// Quem abre e quem fecha o app na web (desenho da etapa 2, seção 3). Sem React e sem Firebase: a regra é de `decidirAcesso`, e aqui fica a ordem das coisas.
import { decidirAcesso, horaDeConferir, type Consulta, type UltimaConferencia } from '@pf/core-engine'
import type { ContaAberta } from '../ponte'
import { mensagemDoLogin, type ErroDeLogin, type Nuvem, type Pessoa } from './nuvem'
import type { PessoaDeTeste } from './pessoas-de-teste'

/** `naoSalvos`: o que a pessoa escrevia e não deu para gravar ao fechar, para ela copiar. */
export type TelaDeAcesso = { naoSalvos: string[] } & (
  | { tela: 'entrar'; erro: string | null }
  | { tela: 'aguardando' | 'bloqueado'; pessoa: Pessoa }
  /** `jaConferido`: false para quem nunca foi liberado neste navegador */
  | { tela: 'precisa-de-internet'; pessoa: Pessoa; jaConferido: boolean }
)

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
}

export type OpcoesDoControle = {
  nuvem: Nuvem
  memoria: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  agora(): string
  abrir(conta: ContaAberta, confirmado: boolean): Promise<void>
  /** Com o app aberto, antes de sair da conta: true se a nuvem confirmou tudo. */
  prepararSaida(): Promise<boolean>
  /** Grava, fecha o banco e encerra o Worker; devolve o que não gravou. Com `sair`, também apaga os registros deste computador. */
  fechar(o?: { sair: boolean }): Promise<string[]>
  mostrar(t: TelaDeAcesso): void
  /** O servidor confirmou o acesso com o app já aberto. */
  confirmado(): void
}

const chaveDoAcesso = (uid: string): string => `${uid}/acesso`

export function criarControle({ nuvem, memoria, agora, abrir, prepararSaida, fechar, mostrar, confirmado }: OpcoesDoControle): Controle {
  let pessoa: Pessoa | null = null
  let aberto = false
  /** última consulta ao servidor, com ou sem resposta */
  let tentadaEm: string | null = null
  /** o último login de que a nuvem falou, por aviso ou por resposta; undefined antes do primeiro */
  let daNuvem: Pessoa | null | undefined
  let naoSalvos: string[] = []
  let donoDosTextos: string | null = null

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

  /** `pedir`: a pessoa acabou de clicar em "Entrar com Google", então sem cadastro ela pede acesso. */
  async function conferir(p: Pessoa, pedir = false): Promise<void> {
    tentadaEm = agora()
    let consulta: Consulta = await nuvem.consultar(p)
    let erro: string | null = null
    if (pedir && semCadastro(consulta)) {
      // recusado também quando outra janela já criou o cadastro: quem diz como ficou é a consulta
      await nuvem.pedirAcesso(p).catch(() => undefined)
      consulta = await nuvem.consultar(p)
      if (semCadastro(consulta)) erro = mensagemDoLogin('')
    }
    // o login mudou no meio: a resposta é de outra conta, e a vez de quem chegou já está na fila
    if (daNuvem?.uid !== p.uid) return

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
      await abrir({ ...p, administrador }, respondeu)
      return
    }
    if (decisao === 'entrar') return deixar(erro)
    await fecharApp()
    if (decisao === 'pedir-internet') mostrar({ tela: 'precisa-de-internet', pessoa: p, jaConferido: ultima !== null, naoSalvos })
    else mostrar({ tela: decisao === 'bloquear' ? 'bloqueado' : 'aguardando', pessoa: p, naoSalvos })
  }
  const semCadastro = (c: Consulta): boolean => c.tipo === 'resposta' && !c.administrador && c.situacao === null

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
    comecar: () =>
      naFila(async () => {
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
      }),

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
      })
  }
}
