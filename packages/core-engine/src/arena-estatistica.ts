// SPEC 6.36 — as contas da estatística da Arena. Nada daqui entra no desempenho em questões.
import type { Nota } from './arena'
import type { TipoNoBaralho } from './baralho'

/** `certa`: null em pergunta e resposta, em que a própria pessoa se avalia. `foraDaConta`: de card que saiu como errado ou desatualizado. */
export type RespostaDaArena = { cardId: string; tipo: TipoNoBaralho; dia: string; em: string; certa: boolean | null; nota: Nota; ms: number; foraDaConta: boolean }

/** `acerto` e `comDuvida` vão de 0 a 1. `avaliadas`: as que entram no acerto. */
export type ContasDaArena = {
  respostas: number
  acerto: number | null
  comDuvida: number | null
  minutos: number
  avaliadas: number
  autoavaliadas: { respostas: number; lembradas: number }
}

/** Próximo intervalo a partir do qual o card é firme. */
export const FIRME_DIAS = 21
/** Com menos que isso, a porcentagem engana. */
export const MIN_RESPOSTAS = 10
/** Card esquecido aberto conta no máximo 2 minutos. */
export const MAX_MS_POR_REVISAO = 120_000

export function contasDaArena(respostas: RespostaDaArena[]): ContasDaArena {
  // só a primeira de cada card no dia: repetir até acertar não melhora o número
  const primeiras = new Map<string, boolean>()
  for (const r of [...respostas].sort((a, b) => a.em.localeCompare(b.em))) {
    const chave = `${r.dia}/${r.cardId}`
    if (r.certa !== null && !r.foraDaConta && !primeiras.has(chave)) primeiras.set(chave, r.certa)
  }
  const avaliadas = primeiras.size
  // pelo que a resposta guardou, e não pelo tipo de hoje: o card muda de tipo ao importar de novo (6.36)
  const proprias = respostas.filter((r) => r.certa === null && !r.foraDaConta)
  const n = respostas.length
  return {
    respostas: n,
    acerto: avaliadas ? [...primeiras.values()].filter(Boolean).length / avaliadas : null,
    comDuvida: n ? respostas.filter((r) => r.nota === 2).length / n : null,
    minutos: Math.round(respostas.reduce((a, r) => a + Math.min(r.ms, MAX_MS_POR_REVISAO), 0) / 60_000),
    avaliadas,
    autoavaliadas: { respostas: proprias.length, lembradas: proprias.filter((r) => r.nota > 1).length }
  }
}
