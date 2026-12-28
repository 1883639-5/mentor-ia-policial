// SPEC 6.36 — a situação dos baralhos na conta, que muda sozinha: envio, chegada de outro aparelho, internet.
import { useEffect, useState } from 'react'
import type { SituacaoDosBaralhos } from '../../../../shared/canais'

/** null: este app não traz baralho do Anki (Windows). */
export function useSituacaoDosBaralhos(): SituacaoDosBaralhos | null {
  const api = window.pf.baralhoAnki
  const [situacao, setSituacao] = useState<SituacaoDosBaralhos | null>(() => api?.situacao() ?? null)
  useEffect(() => {
    if (!api) return
    setSituacao(api.situacao())
    return api.aoMudar(setSituacao)
  }, [api])
  return situacao
}

/** Muda quando um baralho aparece, some ou troca de fase: é quando vale reler o banco. Cada parte enviada não conta. */
export const marcaDosBaralhos = (s: SituacaoDosBaralhos | null): string => (s ? `${s.lida}/${s.baralhos.map((b) => `${b.id}:${b.fase}`).join(',')}` : '')
