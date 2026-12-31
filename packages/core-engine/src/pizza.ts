// SPEC 6.46 — a volta do ciclo em pizza: o lugar de cada sessão e a cor de cada matéria.

export type SessaoDaVolta = { itemId: string; disciplinaId: string; minutos: number; status: 'feita' | 'proxima' | 'pendente' }
/** `ini` e `fim` em voltas do círculo, de 0 a 1, a partir do alto e no sentido do relógio */
export type FatiaDaVolta = SessaoDaVolta & { ini: number; fim: number }

export function fatiasDaVolta(sequencia: SessaoDaVolta[]): FatiaDaVolta[] {
  const total = sequencia.reduce((a, s) => a + s.minutos, 0)
  if (total <= 0) return []
  let antes = 0
  return sequencia.map((s) => {
    const ini = antes / total
    antes += s.minutos
    return { ...s, ini, fim: antes / total }
  })
}

/** Quantas matérias têm cor própria: acima disso, as cores deixam de se distinguir. */
export const CORES_DE_MATERIA = 8

/** A cor (1 a 8) segue a ordem do edital, para não mudar com o andamento da volta; null = cinza, com a sigla. */
export function coresDasMaterias(ids: string[], ordem: string[]): Record<string, number | null> {
  const lugar = (id: string): number => (ordem.includes(id) ? ordem.indexOf(id) : ordem.length)
  return Object.fromEntries([...new Set(ids)].sort((a, b) => lugar(a) - lugar(b) || a.localeCompare(b)).map((id, i) => [id, i < CORES_DE_MATERIA ? i + 1 : null]))
}
