// O que a página pede à nuvem (desenho da etapa 2, seções 3, 4 e 6). Sem Firebase aqui: o controlador e as telas só conhecem isto.
import type { Consulta, Marca, SituacaoDaPessoa } from '@pf/core-engine'
import type { NuvemDeColegas } from '../colegas/nuvem-de-colegas'
import type { Motor } from '../edital/leitor'
import type { PessoaDeTeste } from './pessoas-de-teste'

export type Pessoa = { uid: string; nome: string; email: string }
/** Datas em ISO, UTC. */
/** `apelido`: o que a pessoa usa em Colegas, para saber quem é quem (SPEC 6.37); null para quem não aparece. */
export type Cadastro = Pessoa & { situacao: SituacaoDaPessoa; pedidoEm: string; decididoEm: string | null; apelido: string | null }
export type Publicado = { arquivo: string; publicadoEm: string }

/** Fora `entrar`, `confirmarConta`, `chaveDaAgenda`, `apagarLogin` e `consultar`, o que falha rejeita com ErroDaNuvem: 8 segundos para ler e pedir acesso, 30 para gravar. */
export type Nuvem = {
  /** Espera a leitura do login guardado. Com a rede parada, devolve em 4 segundos quem entrou por último neste navegador. */
  usuario(): Promise<Pessoa | null>
  /** Avisa quando o login guardado termina de ser lido e a cada mudança, também as de outra aba. Devolve como parar. */
  quandoMudar(fn: (p: Pessoa | null) => void): () => void
  /** Rejeita com ErroDeLogin. `teste` só existe no emulador. */
  entrar(teste?: PessoaDeTeste): Promise<Pessoa>
  /** Vale na hora, em todas as abas, mesmo sem internet. */
  sair(): Promise<void>
  /** Nunca rejeita. No máximo 8 segundos; ao abrir a página, 8 somados à espera de `usuario`. */
  consultar(p: Pessoa): Promise<Consulta>
  pedirAcesso(p: Pessoa): Promise<void>
  /** null só com o servidor confirmando que não existe. */
  dossie(concurso: string): Promise<Publicado | null>
  listarPessoas(): Promise<Cadastro[]>
  /** Bloquear também tira a ficha de Colegas, na mesma gravação; remover, também. */
  decidir(uid: string, situacao: 'liberada' | 'bloqueada'): Promise<void>
  remover(uid: string): Promise<void>
  publicarDossie(concurso: string, arquivo: string): Promise<void>
  retirarDossie(concurso: string): Promise<void>

  // Apagar os próprios dados (SPEC 6.29), nesta ordem.
  /** Não precisa de login. null só com o servidor confirmando que não existe. */
  marca(uid: string): Promise<Marca | null>
  /** Abre a janela do Google para a conta que está logada: chame no clique. Rejeita com ErroDeLogin; outra conta é `auth/user-mismatch`. */
  confirmarConta(teste?: PessoaDeTeste): Promise<void>
  /**
   * A chave de cerca de 1 hora para a agenda do app no Google (SPEC 6.32), com a permissão mais estreita que existe. Abre a janela
   * do Google como `confirmarConta`, e rejeita igual. Ela não é guardada aqui: quem pede cuida para que não saia da memória.
   */
  chaveDaAgenda(teste?: PessoaDeTeste): Promise<string>
  /**
   * Num lote só: grava a marca, apaga o registro principal, o índice dos baralhos, a ficha de Colegas e, com 'sai', o cadastro.
   * `aoAssentar`: o pedido terminou, bem ou mal. Depois do prazo ele ainda pode chegar ao servidor, e só isto diz que não chega mais.
   */
  marcar(uid: string, login: Marca['login'], aoAssentar?: () => void): Promise<void>
  /** As partes dos registros e as vagas dos baralhos. Só depois de `marcar`. O que não existe não atrapalha, e repetir não faz mal. */
  limparPartes(uid: string, concursos: string[]): Promise<void>
  /**
   * Login que o servidor diz que já não existe conta como apagado. Rejeita com ErroDeLogin: login antigo é `auth/requires-recent-login`;
   * outra conta entrou no lugar, `auth/user-mismatch`; a pessoa saiu, `auth/no-current-user` (sair não é apagar).
   */
  apagarLogin(uid: string): Promise<void>

  /** Colegas (SPEC 6.37), pela conta que está logada. */
  colegas(uid: string): NuvemDeColegas

  /** Subir edital: quem lê o PDF, com o login desta pessoa. null se o site não tem a chave do reCAPTCHA. */
  leitura: (() => Promise<Motor>) | null
}

export class ErroDeLogin extends Error {
  override readonly name = 'ErroDeLogin'
  /** código do Firebase, como `auth/popup-blocked` */
  constructor(readonly codigo: string) {
    super(`Login recusado: ${codigo || 'sem código'}`)
  }
}

/**
 * - `recusado`: o servidor respondeu que não; nada mudou.
 * - `sem-resposta`: a conexão falhou. O pedido pode não ter saído, ou ter chegado e a resposta se perdido.
 * - `prazo-esgotado`: foi enviado e ninguém respondeu a tempo; ainda pode ser atendido.
 */
export type CodigoDaNuvem = 'recusado' | 'sem-resposta' | 'prazo-esgotado'
export class ErroDaNuvem extends Error {
  override readonly name = 'ErroDaNuvem'
  /** `detalhe` é o código do Firebase, como `permission-denied` */
  constructor(
    readonly codigo: CodigoDaNuvem,
    readonly detalhe = ''
  ) {
    super(`A nuvem não atendeu: ${codigo}${detalhe && ` (${detalhe})`}`)
  }
}

const SEM_INTERNET = 'Sem internet. Confira a conexão e tente de novo.'
const POPUP_BLOQUEADO = 'O navegador bloqueou a janela do Google. Libere os pop-ups deste site e tente de novo.'

/** Por que a pessoa não confirmou a conta antes de apagar os dados (SPEC 6.29). */
export function mensagemDaConfirmacao(codigo: string, email: string): string {
  switch (codigo) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'A janela do Google foi fechada antes de confirmar.'
    case 'auth/user-mismatch':
      return `Você escolheu outra conta do Google. Confirme com ${email}.`
    case 'auth/popup-blocked':
      return POPUP_BLOQUEADO
    case 'auth/network-request-failed':
      return SEM_INTERNET
    default:
      return 'Não consegui confirmar a sua conta. Tente de novo.'
  }
}

/** O que a tela Entrar mostra; null quando a pessoa só desistiu. */
export function mensagemDoLogin(codigo: string): string | null {
  switch (codigo) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null
    case 'auth/popup-blocked':
      return POPUP_BLOQUEADO
    case 'auth/network-request-failed':
      return SEM_INTERNET
    case 'auth/unauthorized-domain':
      return 'Este endereço não está autorizado no Firebase. Veja o roteiro de instalação.'
    default:
      return 'Não consegui entrar com o Google. Tente de novo.'
  }
}
