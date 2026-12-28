// O que Colegas pede à nuvem (SPEC 6.37). Sem Firebase: quem fala com ele é acesso/colegas-firebase.ts.
import type { ConversaResumida } from '@pf/core-engine'

export type DadosDaFicha = {
  apelido: string
  frase: string
  bicho: string
  /** o que a pessoa escolheu mostrar; `foto` e `foco` podem ser nulos mesmo assim, se ela não tem */
  comFoto: boolean
  foto: string | null
  comFoco: boolean
  foco: string | null
  /** NumerosDaFicha em JSON: a versão que lê pode ser outra */
  numeros: string
}
export type Ficha = DadosDaFicha & { uid: string }

/** `quantos`: o número do próximo recado. `tirados`: muda quando alguém apaga um recado seu. */
export type Conversa = ConversaResumida & {
  outro: string
  caderno: string
  quantos: number
  tirados: number
  /** cadernos apagados que ainda têm recados por limpar */
  porLimpar: boolean
}
export type Recado = { n: number; de: string; texto: string; em: string }

export const RECADOS_POR_VEZ = 50

/** O que falha rejeita com ErroDaNuvem: 8 segundos para ler, 30 para gravar. */
export type NuvemDeColegas = {
  /** null só com o servidor confirmando que a pessoa não aparece. */
  minhaFicha(): Promise<Ficha | null>
  aparecer(d: DadosDaFicha): Promise<void>
  /** true se a pessoa deixou de aparecer: aí ela não volta sozinha. */
  saiu(): Promise<boolean>
  /** Recusado se a ficha já não existe: nunca a traz de volta. */
  atualizar(d: Partial<DadosDaFicha>): Promise<void>
  /** As dos outros. Recusado para quem não aparece. */
  fichas(): Promise<Ficha[]>
  /** A de um colega; null se ele não aparece mais. */
  ficha(outro: string): Promise<Ficha | null>
  /** Todas, ou só as que receberam recado de `desde` em diante. */
  conversas(desde?: string): Promise<Conversa[]>
  conversa(outro: string): Promise<Conversa | null>
  /** Do mais antigo para o mais novo, os últimos `quantos` (antes de `antesDe`). Recusado se a conversa foi apagada. */
  recados(outro: string, caderno: string, o?: { antesDe?: number; quantos?: number }): Promise<Recado[]>
  escrever(outro: string, texto: string): Promise<void>
  /** `ate`: o `ultimoEm` da conversa que foi mostrada. */
  ler(outro: string, ate: string): Promise<void>
  /** Só o que a própria pessoa escreveu. */
  tirar(outro: string, caderno: string, n: number): Promise<void>
  /** Ao terminar, o servidor já não entrega nenhum recado do que havia. Falta `limpar`. */
  apagarConversa(outro: string): Promise<void>
  /** Apaga de vez o que sobrou das conversas apagadas. Repetir não faz mal. */
  limpar(outro: string): Promise<void>
  /** De quem a pessoa não recebe. */
  recusados(): Promise<string[]>
  recusar(outro: string, sim: boolean): Promise<void>
  meRecusou(outro: string): Promise<boolean>
  /** Marca que saiu, e apaga as conversas e a ficha. Se parar no meio, a pessoa ainda aparece, e dá para repetir. */
  deixarDeAparecer(): Promise<void>
  /** As conversas, a ficha, a lista de recusados e a marca de saída. Vale para quem foi bloqueado ou já não aparece. */
  apagarTudo(): Promise<void>
}
