// SPEC 6 — parâmetros configuráveis (padrões; os valores efetivos vêm da tabela settings).

import type { NivelMentor } from './mentor'

export type Parametros = {
  /** 6.23: nível de mentoria; ausente = médio */
  mentor?: NivelMentor
  regua: number
  reguaFalsoDominio: number
  /** 6.21: régua da múltipla escolha (acerto), separada da de Certo ou Errado */
  reguaMe: number
  nMinBateria: number
  nMinSimuladoDisciplina: number
  arenaMinDia: number
  pesoAlto: number
  fatorNivel: Record<1 | 2 | 3 | 4, number>
}

export const PARAMETROS_PADRAO: Parametros = {
  regua: 0.6,
  reguaFalsoDominio: 0.7,
  reguaMe: 0.7,
  nMinBateria: 10,
  nMinSimuladoDisciplina: 8,
  arenaMinDia: 15,
  pesoAlto: 0.2,
  fatorNivel: { 1: 1.5, 2: 1.25, 3: 1.0, 4: 0.6 }
}

export const TIPOS_ATIVIDADE = ['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre'] as const
export type TipoAtividade = (typeof TIPOS_ATIVIDADE)[number]

export const NOMES_ATIVIDADE: Record<TipoAtividade, string> = {
  teoria: 'Teoria',
  revisao: 'Revisão',
  mapeamento: 'Mapeamento',
  lei_seca: 'Lei Seca',
  questoes: 'Questões',
  teste: 'Teste',
  sos: 'SOS',
  livre: 'Estudo livre'
}

/** SPEC 6.6: k(tipo) na prioridade P = w · fatorNivel(ℓ) · k */
export const K_TIPO: Record<TipoAtividade, number> = { teoria: 1, questoes: 1, mapeamento: 0.9, lei_seca: 0.9, revisao: 0.7, teste: 0.6, sos: 1, livre: 1 }

export type KindItem = 'activity' | 'reinforcement' | 'deepening'

export function fator(p: Parametros, nivel: number): number {
  const n = Math.min(4, Math.max(1, Math.round(nivel))) as 1 | 2 | 3 | 4
  return p.fatorNivel[n]
}

export function prioridadeP(w: number, nivel: number, tipo: TipoAtividade | null, p: Parametros): number {
  return w * fator(p, nivel) * (tipo ? K_TIPO[tipo] : 1)
}
