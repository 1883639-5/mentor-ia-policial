// SPEC 6.42 — estudo misto: teoria e baterias de questões no mesmo estudo.
import { CAUSAS, type Causa } from './cebraspe'

export type BateriaAnotada = { certas: number; erradas: number; brancos: number; causas: Partial<Record<Causa, number>> }

/** Um terço do total (a proporção dos blocos, 6.20), de 5 em 5 e sempre entre 1 e o total menos 1. */
export function sugerirTempoEmQuestoes(totalMin: number): number {
  const terco = Math.round(totalMin / 3 / 5) * 5
  return Math.max(1, Math.min(totalMin - 1, terco))
}

export function erroDoTempoEmQuestoes(totalMin: number, questoesMin: number): string | null {
  if (totalMin < 2) return 'O tempo total precisa ser de 2 minutos ou mais para dividir.'
  if (!Number.isInteger(questoesMin) || questoesMin < 1 || questoesMin > totalMin - 1) return `O tempo em questões vai de 1 a ${totalMin - 1} min.`
  return null
}

/** As baterias anotadas viram uma só; causa sem nenhuma errada fica de fora. */
export function somarBaterias(baterias: BateriaAnotada[]): BateriaAnotada {
  const soma: BateriaAnotada = { certas: 0, erradas: 0, brancos: 0, causas: {} }
  for (const b of baterias) {
    soma.certas += b.certas
    soma.erradas += b.erradas
    soma.brancos += b.brancos
    for (const c of CAUSAS) {
      const n = b.causas[c] ?? 0
      if (n > 0) soma.causas[c] = (soma.causas[c] ?? 0) + n
    }
  }
  return soma
}

/** Na bateria anotada, o motivo é opcional: só não pode haver mais motivos que erradas. */
export function erroDaBateriaAnotada(b: BateriaAnotada): string | null {
  if (b.certas + b.erradas + b.brancos === 0) return 'Informe certas, erradas ou em branco.'
  const marcadas = CAUSAS.reduce((t, c) => t + (b.causas[c] ?? 0), 0)
  if (marcadas > b.erradas) return `Há ${marcadas} motivos marcados para ${b.erradas} ${b.erradas === 1 ? 'errada' : 'erradas'}.`
  return null
}

/** 6.43: muda um número do placar. Os motivos só são aparados no número final (`apararCausas`): "12" passa por "1". */
export function mudarPlacar(b: BateriaAnotada, campo: 'certas' | 'erradas' | 'brancos', valor: number): BateriaAnotada {
  return { ...b, [campo]: Math.max(0, Math.trunc(valor) || 0) }
}

/** Os motivos não passam das erradas: os que sobram saem, dos últimos para os primeiros. */
export function apararCausas(b: BateriaAnotada): BateriaAnotada {
  const causas = { ...b.causas }
  let sobra = CAUSAS.reduce((t, c) => t + (causas[c] ?? 0), 0) - b.erradas
  for (const c of [...CAUSAS].reverse()) {
    const n = causas[c] ?? 0
    if (sobra <= 0 || !n) continue
    const tira = Math.min(n, sobra)
    sobra -= tira
    if (n === tira) delete causas[c]
    else causas[c] = n - tira
  }
  return { ...b, causas }
}

export type AndamentoDaMeta = { feitas: number; meta: number; faltam: number; passou: number; cumprida: boolean }

/** 6.45: quanto da meta de questões as baterias anotadas já cobrem; null = sem meta. */
export function andamentoDaMeta(baterias: BateriaAnotada[], meta: number | null): AndamentoDaMeta | null {
  if (!meta) return null
  const { certas, erradas, brancos } = somarBaterias(baterias)
  const feitas = certas + erradas + brancos
  return { feitas, meta, faltam: Math.max(0, meta - feitas), passou: Math.max(0, feitas - meta), cumprida: feitas >= meta }
}

/** 6.45: segundos por questão; null sem tempo ou sem questão. */
export const ritmoPorQuestao = (seg: number, questoes: number): number | null => (seg > 0 && questoes > 0 ? Math.round(seg / questoes) || null : null)
