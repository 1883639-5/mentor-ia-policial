// SPEC 6.21 — Formato de questão: Certo ou Errado (líquido) ou múltipla escolha (acerto), cada um com a sua régua.
import type { Parametros } from './parametros'

export const FORMATOS = ['ce', 'me'] as const
export type Formato = (typeof FORMATOS)[number]

export const NOMES_FORMATO: Record<Formato, string> = { ce: 'Certo ou Errado', me: 'Múltipla escolha' }
/** Nome do desempenho em cada formato, para rótulos e títulos. */
export const NOMES_DESEMPENHO: Record<Formato, string> = { ce: 'Acerto líquido', me: 'Acerto' }

/** Pontos do placar: C − E no Certo ou Errado; C na múltipla escolha (o erro não desconta). */
export function pontos(p: { certas: number; erradas: number }, formato: Formato = 'ce'): number {
  return formato === 'me' ? p.certas : p.certas - p.erradas
}

/** Desempenho em fração: AL = (C − E) / N no Certo ou Errado; AC = C / N na múltipla escolha. Em branco conta no N. */
export function desempenho(p: { certas: number; erradas: number; brancos: number }, formato: Formato = 'ce'): number | null {
  const N = p.certas + p.erradas + p.brancos
  return N > 0 ? pontos(p, formato) / N : null
}

/** A régua do reforço: `regua` no Certo ou Errado, `reguaMe` na múltipla escolha. */
export function reguaDoFormato(formato: Formato | undefined, p: Parametros): number {
  return formato === 'me' ? p.reguaMe : p.regua
}

/** A régua do falso domínio e da recuperação: `reguaFalsoDominio` no Certo ou Errado, `reguaMe` + 10 pontos na múltipla escolha. */
export function reguaDeDominio(formato: Formato | undefined, p: Parametros): number {
  return formato === 'me' ? Math.round((p.reguaMe + 0.1) * 1000) / 1000 : p.reguaFalsoDominio
}
