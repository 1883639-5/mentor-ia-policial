// O cronômetro está em tela cheia? Quem interromperia o estudo espera (SPEC 6.37).
import { useSyncExternalStore } from 'react'

let abertas = 0
const ouvintes = new Set<() => void>()
function mudar(n: number): void {
  abertas += n
  for (const fn of ouvintes) fn()
}

/** Para o `useEffect` da camada: devolve a saída. */
export function entrouEmTelaCheia(): () => void {
  mudar(1)
  return () => mudar(-1)
}
function assinar(fn: () => void): () => void {
  ouvintes.add(fn)
  return () => void ouvintes.delete(fn)
}
export const useTelaCheiaAberta = (): boolean => useSyncExternalStore(assinar, () => abertas > 0)
