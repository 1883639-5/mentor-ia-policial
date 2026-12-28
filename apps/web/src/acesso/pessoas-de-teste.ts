// Quem entra sem janela do Google no emulador. Todas inventadas.
/** `sub` é o identificador da conta Google: o mesmo `sub` cai sempre no mesmo uid. */
export type PessoaDeTeste = { sub: string; nome: string; email: string }

/** Ana é a administradora que `scripts/semear.mjs` cria; Bruno, Carla e Davi chegam sem cadastro. */
export const PESSOAS_DE_TESTE: PessoaDeTeste[] = [
  { sub: 'ana', nome: 'Ana Exemplo', email: 'ana@exemplo.com' },
  { sub: 'bruno', nome: 'Bruno Exemplo', email: 'bruno@exemplo.com' },
  { sub: 'carla', nome: 'Carla Exemplo', email: 'carla@exemplo.com' },
  { sub: 'davi', nome: 'Davi Exemplo', email: 'davi@exemplo.com' }
]
