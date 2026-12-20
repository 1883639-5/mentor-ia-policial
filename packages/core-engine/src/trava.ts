// SPEC 6.5 — Trava didática.
import type { TipoAtividade } from './parametros'
import { diaDaSemana } from './tempo'

export type ItemAgendado = { id: string; topicoId: string | null; activityType: TipoAtividade | null; data: string; ordem: number }
export type ContextoTrava = {
  /** tópico → pré-requisitos */
  prereqs: Record<string, string[]>
  /** tópicos com Teoria ou Mapeamento concluído */
  concluidos: string[]
  nomes: Record<string, string>
}

const ESTUDO = new Set<TipoAtividade>(['teoria', 'mapeamento', 'lei_seca'])
const DIA = ['na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado', 'no domingo']
/** "na quarta, 23/12" */
export const naData = (data: string): string => `${DIA[diaDaSemana(data)]}, ${data.slice(8)}/${data.slice(5, 7)}`
const antes = (a: { data: string; ordem: number }, b: { data: string; ordem: number }) => a.data < b.data || (a.data === b.data && a.ordem < b.ordem)

/** Pode colocar `movido` (com a nova data/ordem) junto aos `agendados`? */
export function verificarTrava(movido: ItemAgendado, agendados: ItemAgendado[], ctx: ContextoTrava): { ok: true } | { ok: false; mensagem: string } {
  const t = movido.topicoId
  if (!t) return { ok: true }
  const outros = agendados.filter((x) => x.id !== movido.id)
  const nome = (id: string) => ctx.nomes[id] ?? id
  const concluidos = new Set(ctx.concluidos)

  // 1. Todo pré-requisito de t está concluído ou estudado antes da nova posição.
  for (const r of ctx.prereqs[t] ?? []) {
    if (concluidos.has(r)) continue
    const estudos = outros.filter((x) => x.topicoId === r && x.activityType && ESTUDO.has(x.activityType))
    if (estudos.some((x) => antes(x, movido))) continue
    const onde = estudos[0] ? ` ${nome(r)} está ${naData(estudos[0].data)}.` : ` ${nome(r)} não está agendado neste cronograma.`
    return { ok: false, mensagem: `Trava didática: ${nome(t)} exige ${nome(r)} antes.${onde}` }
  }

  // 2. Se é o estudo de t, não pode ficar depois de um item já agendado de um dependente de t.
  if (movido.activityType && ESTUDO.has(movido.activityType)) {
    for (const [dep, rs] of Object.entries(ctx.prereqs)) {
      if (!rs.includes(t)) continue
      const doDependente = outros.filter((x) => x.topicoId === dep)
      const primeiro = doDependente.sort((a, b) => (antes(a, b) ? -1 : 1))[0]
      if (primeiro && !antes(movido, primeiro)) {
        return { ok: false, mensagem: `Trava didática: ${nome(dep)} depende de ${nome(t)} e está ${naData(primeiro.data)}. ${nome(t)} precisa vir antes.` }
      }
    }
  }
  return { ok: true }
}
