// O que o sincronizador pede à nuvem (SPEC 6.28). Sem Firebase aqui: quem implementa é acesso/firebase.ts.
import type { ConcursoNaNuvem, Conjunto, RegistroNaNuvem, Vez } from '@pf/core-engine'

/** Este navegador. `nome` é o que a pessoa lê no outro aparelho ("Chrome no Windows"). */
export type Aparelho = { id: string; nome: string }

/** A nuvem respondeu que a vez é de outro computador (ou de ninguém: `vez` nula). */
export class PerdeuAVez extends Error {
  override readonly name = 'PerdeuAVez'
  constructor(readonly vez: Vez | null) {
    super('A vez passou para outro aparelho.')
  }
}

/** Tudo rejeita com ErroDaNuvem quando a nuvem não atende: 8 s para ler o principal, 30 s para o resto. */
export type Registros = {
  /** null só com o servidor confirmando que não existe */
  ler(uid: string): Promise<RegistroNaNuvem | null>
  /**
   * Sempre toma; quem decide se pode é `vezLivre` ou o clique em "Usar aqui". Cria o documento se faltar.
   * `depois`: a data da marca de dados apagados que este aparelho conhece (SPEC 6.29). Sem ela, o servidor recusa criar.
   */
  tomarVez(uid: string, eu: Aparelho, depois: string | null): Promise<RegistroNaNuvem>
  /** Rejeita com PerdeuAVez. */
  renovarVez(uid: string, aparelho: string): Promise<void>
  /** Não faz nada se a vez já é de outro. */
  liberarVez(uid: string, aparelho: string): Promise<void>
  gravarParte(uid: string, aparelho: string, onde: Parte, dados: Uint8Array): Promise<void>
  lerParte(uid: string, onde: Parte): Promise<Uint8Array>
  /**
   * Transação: confere a vez (PerdeuAVez) e aplica `mudar`; null de `mudar` não grava nada e volta como null. Renova a vez.
   * `mudar` pode ser chamada mais de uma vez.
   */
  trocar(uid: string, aparelho: string, concurso: string, mudar: (c: ConcursoNaNuvem | null) => ConcursoNaNuvem | null): Promise<ConcursoNaNuvem | null>
}
export type Parte = { concurso: string; conjunto: Conjunto; n: number }
