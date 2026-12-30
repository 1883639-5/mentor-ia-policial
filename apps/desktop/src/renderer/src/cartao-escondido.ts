// Quem já mostra o tempo do cronômetro (o Bizu em tela cheia, o Mural) esconde o cartão flutuante enquanto estiver aberto.
import { useSyncExternalStore } from 'react'

let escondendo = 0
const ouvintes = new Set<() => void>()
function mudar(n: number): void {
  escondendo += n
  for (const fn of ouvintes) fn()
}

/** Para o `useEffect`: devolve a volta. */
export function escondeuOCartao(): () => void {
  mudar(1)
  return () => mudar(-1)
}
function assinar(fn: () => void): () => void {
  ouvintes.add(fn)
  return () => void ouvintes.delete(fn)
}
export const useCartaoEscondido = (): boolean => useSyncExternalStore(assinar, () => escondendo > 0)
