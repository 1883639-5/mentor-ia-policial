// SPEC 6.10 — Rastreamento do edital.

/** estudo = Teoria ou Mapeamento concluído; bateria = ≥ 1 bateria válida; revisao = Revisão concluída. */
export type ProgressoTopico = { estudo: boolean; bateria: boolean; revisao: boolean }

export function conclusaoTopico(p: ProgressoTopico): number {
  return (p.estudo ? 0.4 : 0) + (p.bateria ? 0.4 : 0) + (p.revisao ? 0.2 : 0)
}

/** Média simples dos tópicos; null se a disciplina ainda não tem tópicos. */
export function conclusaoDisciplina(topicos: number[]): number | null {
  return topicos.length ? topicos.reduce((s, x) => s + x, 0) / topicos.length : null
}
