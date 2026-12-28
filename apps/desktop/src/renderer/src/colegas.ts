// Colegas (SPEC 6.37) visto pelas telas: o estado vive na página, fora do React. No Windows não existe.
import { useSyncExternalStore } from 'react'
import type { EstadoDeColegas } from '../../shared/canais'

const assinar = (avisar: () => void): (() => void) => window.pf.colegas?.aoMudar(avisar) ?? (() => undefined)
const ler = (): EstadoDeColegas | null => window.pf.colegas?.ler() ?? null

export const useColegas = (): EstadoDeColegas | null => useSyncExternalStore(assinar, ler)
