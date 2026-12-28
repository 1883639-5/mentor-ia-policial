// SPEC 6.36 — quais cards novos do baralho entram hoje.

/** `ultimoEm`: quando a pessoa estudou o assunto por último, ou o liberou à mão. `porVer`: na ordem do baralho. */
export type AssuntoLiberado = { id: string; ultimoEm: string; hoje: boolean; porVer: string[] }

/** Primeiro os assuntos de hoje, um card de cada por vez; se sobrar vaga, os outros, um assunto por vez. */
export function novosDoBaralho(assuntos: AssuntoLiberado[], vagas: number): string[] {
  const recentes = [...assuntos].sort((a, b) => b.ultimoEm.localeCompare(a.ultimoEm) || a.id.localeCompare(b.id))
  const deHoje = recentes.filter((a) => a.hoje)
  const voltas = Math.max(0, ...deHoje.map((a) => a.porVer.length))
  const alternados = Array.from({ length: Math.min(voltas, Math.max(0, vagas)) }, (_, i) => deHoje.flatMap((a) => a.porVer.slice(i, i + 1))).flat()
  return [...alternados, ...recentes.filter((a) => !a.hoje).flatMap((a) => a.porVer)].slice(0, Math.max(0, vagas))
}
