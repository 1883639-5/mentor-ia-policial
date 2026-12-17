// SPEC 6.2 — Reforços; 6.8 — reforços gerados pelo simulado.
import type { Parametros } from './parametros'
import { reguaDoFormato, type Formato } from './formato'
import { FUSO, inicioDaSemana, somarDias, diaDeEstudo, inicioDoDiaUTC } from './tempo'

export const NIVEIS_REFORCO = ['leve', 'medio', 'intenso'] as const
export type NivelReforco = (typeof NIVEIS_REFORCO)[number]

export const REGRAS_REFORCO: Record<NivelReforco, { duracaoMin: number; horas: number; nome: string; conteudo: string }> = {
  leve: { duracaoMin: 15, horas: 96, nome: 'Leve', conteudo: 'Reler o Bizu do tópico + 10 questões' },
  medio: { duracaoMin: 20, horas: 72, nome: 'Médio', conteudo: 'Reler o Bizu + mapear os erros da bateria + 15 questões' },
  intenso: { duracaoMin: 30, horas: 48, nome: 'Intenso', conteudo: 'Reler o trecho do material + 20 questões' }
}

const ordem = (n: NivelReforco) => NIVEIS_REFORCO.indexOf(n)

/**
 * Avalia uma bateria (ou uma disciplina do simulado). Devolve null se não gera reforço.
 * 6.21: `AL` é o desempenho do formato (líquido ou acerto) e a régua é a do formato; sem formato, Certo ou Errado.
 */
export function avaliarReforco(b: { N: number; AL: number; w: number; formato?: Formato }, p: Parametros, nMin = p.nMinBateria): { nivel: NivelReforco; gapPp: number; promovido: boolean } | null {
  const regua = reguaDoFormato(b.formato, p)
  if (b.N < nMin || b.AL >= regua) return null
  const gapPp = (regua - b.AL) * 100
  // Tolerância para evitar que 15,000000001 caia no nível de cima por arredondamento.
  const base: NivelReforco = gapPp <= 15 + 1e-9 ? 'leve' : gapPp <= 30 + 1e-9 ? 'medio' : 'intenso'
  const promovido = b.w >= p.pesoAlto - 1e-12 && base !== 'intenso'
  return { nivel: promovido ? NIVEIS_REFORCO[ordem(base) + 1]! : base, gapPp, promovido }
}

export type Reforco = { nivel: NivelReforco; duracaoMin: number; expiresAt: string }

/** Um reforço aberto por tópico: fica o maior nível, o menor prazo e a duração do maior nível. */
export function fundirReforco(aberto: Reforco | null, novo: NivelReforco, inicioPrazo: string): Reforco {
  const r = REGRAS_REFORCO[novo]
  const expiresNovo = new Date(Date.parse(inicioPrazo) + r.horas * 3_600_000).toISOString()
  if (!aberto) return { nivel: novo, duracaoMin: r.duracaoMin, expiresAt: expiresNovo }
  const nivel = ordem(novo) > ordem(aberto.nivel) ? novo : aberto.nivel
  const expiresAt = Date.parse(expiresNovo) < Date.parse(aberto.expiresAt) ? expiresNovo : aberto.expiresAt
  return { nivel, duracaoMin: REGRAS_REFORCO[nivel].duracaoMin, expiresAt }
}

export type EstadoReforco = { horasRestantes: number; expirando: boolean; noBriefing: boolean; expirado: boolean }

export function estadoReforco(expiresAt: string, agora: string): EstadoReforco {
  const ms = Date.parse(expiresAt) - Date.parse(agora)
  const expirado = ms <= 0
  return { horasRestantes: Math.max(0, Math.floor(ms / 3_600_000)), expirando: !expirado && ms < 24 * 3_600_000, noBriefing: !expirado && ms <= 48 * 3_600_000, expirado }
}

/** "expira em 14 h" / "expira em 2 d 6 h" / "expirou" */
export function textoPrazo(expiresAt: string, agora: string): string {
  const ms = Date.parse(expiresAt) - Date.parse(agora)
  if (ms <= 0) return 'expirou'
  const h = Math.floor(ms / 3_600_000)
  if (h < 1) return `expira em ${Math.max(1, Math.floor(ms / 60_000))} min`
  if (h < 48) return `expira em ${h} h`
  return `expira em ${Math.floor(h / 24)} d ${h % 24} h`
}

/** 6.8: o prazo dos reforços do simulado conta da segunda-feira seguinte, 00:00 no fuso. */
export function inicioDaProximaSemanaUTC(agora: string, fuso = FUSO): string {
  return inicioDoDiaUTC(somarDias(inicioDaSemana(diaDeEstudo(agora, fuso)), 7), fuso)
}

export function reforcosDoSimulado(disciplinas: { disciplinaId: string; N: number; AL: number; w: number; formato?: Formato }[], p: Parametros): { disciplinaId: string; nivel: NivelReforco }[] {
  const r: { disciplinaId: string; nivel: NivelReforco }[] = []
  for (const d of disciplinas) {
    const a = avaliarReforco(d, p, p.nMinSimuladoDisciplina)
    if (a) r.push({ disciplinaId: d.disciplinaId, nivel: a.nivel })
  }
  return r
}
