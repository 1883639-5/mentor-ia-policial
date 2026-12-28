// Quem está aberto na tela Colegas. Fora do React: o aviso de recado escolhe antes de a tela existir.
import { useSyncExternalStore } from 'react'

export type Selecao = { uid: string; aba: 'perfil' | 'recados' } | null
let atual: Selecao = null
const ouvintes = new Set<() => void>()

export function escolher(s: Selecao): void {
  atual = s
  for (const fn of ouvintes) fn()
}
function assinar(fn: () => void): () => void {
  ouvintes.add(fn)
  return () => void ouvintes.delete(fn)
}
export const useSelecao = (): Selecao => useSyncExternalStore(assinar, () => atual)
