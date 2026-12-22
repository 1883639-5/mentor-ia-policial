// Formato da tela (SPEC 4.18). Só a web liga; no app do Windows é sempre "computador".
import { useSyncExternalStore } from 'react'

export type Formato = 'celular' | 'tablet' | 'computador'

export const formatoDe = ({ estreita, toque }: { estreita: boolean; toque: boolean }): Formato => (estreita ? 'celular' : toque ? 'tablet' : 'computador')

let atual: Formato = 'computador'
const ouvintes = new Set<() => void>()

/** Só a web chama, antes do primeiro render. Escreve `data-formato` na página, que é o que liga `celular:` e `toque:` no CSS. */
export function iniciarFormato(janela: Pick<Window, 'matchMedia'>, raiz: Pick<HTMLElement, 'dataset'>): void {
  const estreita = janela.matchMedia('(max-width: 639.98px)')
  const toque = janela.matchMedia('(pointer: coarse)')
  const aplicar = (): void => {
    atual = formatoDe({ estreita: estreita.matches, toque: toque.matches })
    raiz.dataset.formato = atual
    for (const avisar of ouvintes) avisar()
  }
  estreita.addEventListener('change', aplicar)
  toque.addEventListener('change', aplicar)
  aplicar()
}

export const lerFormato = (): Formato => atual

function assinar(avisar: () => void): () => void {
  ouvintes.add(avisar)
  return () => void ouvintes.delete(avisar)
}

export const useFormato = (): Formato => useSyncExternalStore(assinar, lerFormato)
