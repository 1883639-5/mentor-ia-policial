// O que o envio dos baralhos pede à nuvem (SPEC 6.36). Sem Firebase aqui: quem implementa é acesso/firebase.ts.
import type { ItemDoBaralho } from '../worker/baralho-local'

/** Tudo rejeita com ErroDaNuvem quando a nuvem não atende. */
export type Baralhos = {
  /** [] só com o servidor confirmando */
  ler(uid: string): Promise<ItemDoBaralho[]>
  /**
   * Transação: troca a lista pela que `mudar` devolver, e a devolve. null de `mudar` não grava. `mudar` pode ser chamada mais de uma vez.
   * `depois`: a data da marca de dados apagados que este aparelho conhece (SPEC 6.29). Sem ela, o servidor recusa.
   */
  trocar(uid: string, depois: string | null, mudar: (itens: ItemDoBaralho[]) => ItemDoBaralho[] | null): Promise<ItemDoBaralho[]>
  /** Transação. false: nada foi gravado, porque o índice não espera mais esta vaga do `dono`; outro aparelho o removeu ou trocou. */
  gravarVaga(uid: string, vaga: number, dados: Uint8Array, dono: Pick<ItemDoBaralho, 'id' | 'em'>): Promise<boolean>
  lerVaga(uid: string, vaga: number): Promise<Uint8Array>
  /** Transação: as que algum baralho do índice usa ficam. O que não existe não atrapalha, e repetir não faz mal. */
  apagarVagas(uid: string, vagas: number[]): Promise<void>
}
