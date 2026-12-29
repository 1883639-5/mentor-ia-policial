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
