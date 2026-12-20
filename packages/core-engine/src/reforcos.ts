// SPEC 6.2 — Reforços; 6.8 — reforços gerados pelo simulado.
import type { Parametros } from './parametros'
import { MENTORES, type NivelMentor } from './mentor'
import { reguaDoFormato, type Formato } from './formato'
import { FUSO, inicioDaSemana, somarDias, diaDeEstudo, inicioDoDiaUTC } from './tempo'

export const NIVEIS_REFORCO = ['leve', 'medio', 'intenso'] as const
export type NivelReforco = (typeof NIVEIS_REFORCO)[number]

export type RegraReforco = { duracaoMin: number; horas: number; questoes: number; nome: string; conteudo: string }

const regra = (nome: string, acao: string) => (questoes: number, duracaoMin: number, horas: number): RegraReforco => ({ nome, questoes, duracaoMin, horas, conteudo: `${acao} + ${questoes} questões` })
const LEVE = regra('Leve', 'Reler o Bizu do tópico')
const MEDIO = regra('Médio', 'Reler o Bizu + mapear os erros da bateria')
const INTENSO = regra('Intenso', 'Reler o trecho do material')

/** 6.23: questões, duração (min) e prazo (h) de cada reforço no nível de mentoria. */
const POR_MENTOR: Record<NivelMentor, Record<NivelReforco, RegraReforco>> = {
  facil: { leve: LEVE(10, 15, 144), medio: MEDIO(10, 20, 108), intenso: INTENSO(15, 30, 72) },
  medio: { leve: LEVE(10, 15, 96), medio: MEDIO(15, 20, 72), intenso: INTENSO(20, 30, 48) },
  dificil: { leve: LEVE(20, 25, 72), medio: MEDIO(25, 30, 48), intenso: INTENSO(30, 40, 36) }
}
export const regrasDoReforco = (mentor: NivelMentor = 'medio'): Record<NivelReforco, RegraReforco> => POR_MENTOR[mentor]

/** As do nível Médio; os nomes valem em todos. */
export const REGRAS_REFORCO = POR_MENTOR.medio

const ordem = (n: NivelReforco) => NIVEIS_REFORCO.indexOf(n)

/**
 * Avalia uma bateria (ou uma disciplina do simulado). Devolve null se não gera reforço.
 * 6.21: `AL` é o desempenho do formato (líquido ou acerto) e a régua é a do formato; sem formato, Certo ou Errado.
 */
export function avaliarReforco(b: { N: number; AL: number; w: number; formato?: Formato }, p: Parametros, nMin = p.nMinBateria): { nivel: NivelReforco; gapPp: number; promovido: boolean } | null {
  const regua = reguaDoFormato(b.formato, p)
  const gapPp = (regua - b.AL) * 100
  // 6.23: o Fácil só abre bem abaixo da régua; o Difícil também para quem passa raspando (sempre Leve)
  const { margemPp } = MENTORES[p.mentor ?? 'medio']
  const abre = margemPp < 0 ? gapPp >= -margemPp - 1e-9 : gapPp > -margemPp + 1e-9
  if (b.N < nMin || !abre) return null
  if (gapPp <= 1e-9) return { nivel: 'leve', gapPp, promovido: false }
  // Tolerância para evitar que 15,000000001 caia no nível de cima por arredondamento.
  const base: NivelReforco = gapPp <= 15 + 1e-9 ? 'leve' : gapPp <= 30 + 1e-9 ? 'medio' : 'intenso'
  const promovido = b.w >= p.pesoAlto - 1e-12 && base !== 'intenso'
  return { nivel: promovido ? NIVEIS_REFORCO[ordem(base) + 1]! : base, gapPp, promovido }
}

export type Reforco = { nivel: NivelReforco; duracaoMin: number; expiresAt: string }

/** Um reforço aberto por tópico: fica o maior nível, o menor prazo e a duração do maior nível. */
export function fundirReforco(aberto: Reforco | null, novo: NivelReforco, inicioPrazo: string, mentor: NivelMentor = 'medio'): Reforco {
  const regras = regrasDoReforco(mentor)
  const r = regras[novo]
  const expiresNovo = new Date(Date.parse(inicioPrazo) + r.horas * 3_600_000).toISOString()
  if (!aberto) return { nivel: novo, duracaoMin: r.duracaoMin, expiresAt: expiresNovo }
  const nivel = ordem(novo) > ordem(aberto.nivel) ? novo : aberto.nivel
  const expiresAt = Date.parse(expiresNovo) < Date.parse(aberto.expiresAt) ? expiresNovo : aberto.expiresAt
  return { nivel, duracaoMin: Math.max(aberto.nivel === nivel ? aberto.duracaoMin : 0, regras[nivel].duracaoMin), expiresAt }
}

/** O reforço que resulta do que cada bateria pediu (cada pedido como se fosse o único): maior nível, a duração dele e o menor prazo. */
export function juntarReforcos(pedidos: Reforco[]): Reforco {
  return pedidos.reduce((a, p) => {
    const nivel = ordem(p.nivel) > ordem(a.nivel) ? p.nivel : a.nivel
    const duracaoMin = Math.max(...[a, p].filter((x) => x.nivel === nivel).map((x) => x.duracaoMin))
    return { nivel, duracaoMin, expiresAt: Date.parse(p.expiresAt) < Date.parse(a.expiresAt) ? p.expiresAt : a.expiresAt }
  })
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
