// SPEC 6.38: o estudo feito fora do bloco dá baixa no que estava previsto para a mesma matéria.
import type { TipoAtividade } from './parametros'
import type { TipoSessao } from './tipo-sessao'

/** Faltando até isto, o bloco conta como concluído (e nunca mais que um quarto dele, para o bloco curto não concluir à toa). */
export const TOLERANCIA_BAIXA_MIN = 5

export type BlocoAberto = { id: string; topicoId: string | null; tipo: TipoAtividade; previstoMin: number; feitoMin: number; ordem: number }
/** `temPlacar`: veio de uma bateria, que não se divide. `blocoId`: o bloco pelo qual o cronômetro foi aberto. */
export type EstudoFeito = { topicoId: string | null; tipo: TipoSessao | null; minutos: number; temPlacar: boolean; blocoId?: string | null }
export type ParteDaBaixa = { blocoId: string; minutos: number; conclui: boolean }

/** O tempo feito basta para o bloco contar como concluído. */
export const cobreOBloco = (previstoMin: number, feitoMin: number): boolean => previstoMin - feitoMin <= Math.min(TOLERANCIA_BAIXA_MIN, previstoMin / 4)

/** `blocos`: só os abertos da mesma matéria. Vazio = estudo avulso. */
export function planejarBaixa(estudo: EstudoFeito, blocos: BlocoAberto[]): ParteDaBaixa[] {
  const pontos = (b: BlocoAberto): number =>
    (b.id === estudo.blocoId ? 4 : 0) + (estudo.topicoId && b.topicoId === estudo.topicoId ? 2 : 0) + (b.tipo === estudo.tipo ? 1 : 0)
  const fila = [...blocos].sort((a, b) => pontos(b) - pontos(a) || a.ordem - b.ordem)
  const partes: ParteDaBaixa[] = []
  let resto = estudo.minutos
  for (const [i, b] of fila.entries()) {
    const falta = Math.max(0, b.previstoMin - b.feitoMin)
    const ultimo = estudo.temPlacar || i === fila.length - 1
    const minutos = ultimo || resto - falta <= TOLERANCIA_BAIXA_MIN ? resto : falta
    partes.push({ blocoId: b.id, minutos, conclui: cobreOBloco(b.previstoMin, b.feitoMin + minutos) })
    resto -= minutos
    if (resto <= 0 || estudo.temPlacar) break
  }
  return partes
}
