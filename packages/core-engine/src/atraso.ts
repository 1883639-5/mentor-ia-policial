// SPEC 6.6 — Modo Atraso; 6.11 — ordem do Briefing.
import { prioridadeP, type KindItem, type Parametros, type TipoAtividade } from './parametros'

export type PrioridadeAtraso = 'indispensavel' | 'desejavel' | 'dispensavel'

/** Σ(disp − Arena) de hoje (weekday 0 = segunda) até domingo − minutos já estudados hoje. */
export function capacidadeRestante(disponibilidade: number[], weekdayHoje: number, minutosHoje: number, p: Parametros): number {
  let cap = 0
  for (let i = weekdayHoje; i < 7; i++) cap += Math.max(0, (disponibilidade[i] ?? 0) - p.arenaMinDia)
  return Math.max(0, cap - minutosHoje)
}

export type PendenteAtraso = {
  id: string
  kind: KindItem
  activityType: TipoAtividade | null
  duracaoMin: number
  w: number
  nivel: number
  data: string
  /** Teoria/Mapeamento de tópico que é pré-requisito de outro item pendente da semana */
  prereqDePendente?: boolean
  infracao?: boolean
  /** Mapeamento criado pelo Detector de Falso Domínio (6.3): sempre Indispensável */
  falsoDominio?: boolean
  /** 6.23: tempo somado pelo mentor; não conta como pendente */
  extra?: boolean
}

export type ResultadoAtraso = { ativo: boolean; pendente: number; capacidade: number; prioridade: Record<string, PrioridadeAtraso> }

export function classificarAtraso(pendentes: PendenteAtraso[], capacidade: number, p: Parametros): ResultadoAtraso {
  const pendente = pendentes.reduce((a, x) => a + (x.extra ? 0 : x.duracaoMin), 0)
  if (pendente <= capacidade) return { ativo: false, pendente, capacidade, prioridade: {} }

  const prioridade: Record<string, PrioridadeAtraso> = {}
  let soma = 0
  const resto: PendenteAtraso[] = []
  for (const x of pendentes) {
    if (x.extra) prioridade[x.id] = 'indispensavel'
    else if (x.kind === 'reinforcement' || x.prereqDePendente || x.infracao || x.falsoDominio) {
      prioridade[x.id] = 'indispensavel'
      soma += x.duracaoMin
    } else if (x.kind === 'deepening') prioridade[x.id] = 'dispensavel'
    else resto.push(x)
  }
  resto.sort((a, b) => prioridadeP(b.w, b.nivel, b.activityType, p) - prioridadeP(a.w, a.nivel, a.activityType, p) || a.data.localeCompare(b.data))
  for (const x of resto) {
    soma += x.duracaoMin
    prioridade[x.id] = soma <= capacidade ? 'indispensavel' : soma <= 1.3 * capacidade ? 'desejavel' : 'dispensavel'
  }
  return { ativo: true, pendente, capacidade, prioridade }
}

export type ItemBriefing = { id: string; kind: KindItem; activityType: TipoAtividade | null; w: number; nivel: number; prioridade: PrioridadeAtraso | null; expiresAt: string | null }

/** 6.11: reforços por prazo; depois Indispensáveis por P; depois o resto por P. Sem aprofundamentos. */
export function ordenarBriefing<T extends ItemBriefing>(itens: T[], p: Parametros, limite = 3): T[] {
  const P = (x: T) => prioridadeP(x.w, x.nivel, x.activityType, p)
  const reforcos = itens.filter((x) => x.kind === 'reinforcement').sort((a, b) => Date.parse(a.expiresAt ?? '') - Date.parse(b.expiresAt ?? ''))
  const atividades = itens.filter((x) => x.kind === 'activity' && x.prioridade !== 'dispensavel')
  const indisp = atividades.filter((x) => x.prioridade === 'indispensavel').sort((a, b) => P(b) - P(a))
  const outros = atividades.filter((x) => x.prioridade !== 'indispensavel').sort((a, b) => P(b) - P(a))
  return [...reforcos, ...indisp, ...outros].slice(0, limite)
}
