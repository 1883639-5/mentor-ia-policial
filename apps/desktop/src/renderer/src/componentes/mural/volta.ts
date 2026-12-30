// SPEC 6.43 — no Ciclo, a volta nova é avisada. Cada concurso tem a sua contagem.
/** Devolve a volta que acabou de ser concluída, ou null. Anota em `vistas` a volta atual do concurso. */
export function voltaConcluida(vistas: Map<string, number>, concurso: string, volta: number | null): number | null {
  if (volta === null) {
    vistas.delete(concurso)
    return null
  }
  const antes = vistas.get(concurso)
  vistas.set(concurso, volta)
  return antes !== undefined && volta > antes ? antes : null
}
