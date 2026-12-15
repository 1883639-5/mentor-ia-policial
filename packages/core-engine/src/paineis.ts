// SPEC 6.12 (Prontidão), 6.13 (Jornada) e 4.9 (painéis). Funções puras: o "hoje" chega por parâmetro.
import { CAUSAS, type Causa } from './cebraspe'
import { MIN_DIA_ESTUDADO, inicioDaSemana, somarDias } from './tempo'

export const JANELA_CONSTANCIA_DIAS = 56
/** Uma causa só vira "concentração" numa disciplina com pelo menos 5 erros dela, para não destacar 2 de 2. */
export const MIN_ERROS_CONCENTRACAO = 5

export type EntradaProntidao = { cobertura: number; projetada: number | null; corte: number | null; diasEstudados: number }
export type Prontidao = { cobertura: number; desempenho: number | null; constancia: number; total: number | null }

/** Prontidão = 0,4·cobertura + 0,4·desempenho + 0,2·constância. Sem corte cadastrado ou sem projeção, não há valor. */
export function prontidao(e: EntradaProntidao): Prontidao {
  const desempenho = e.projetada !== null && e.corte !== null && e.corte > 0 ? Math.min(1, e.projetada / e.corte) : null
  const constancia = Math.min(1, e.diasEstudados / JANELA_CONSTANCIA_DIAS)
  return {
    cobertura: e.cobertura,
    desempenho,
    constancia,
    total: desempenho === null ? null : 0.4 * e.cobertura + 0.4 * desempenho + 0.2 * constancia
  }
}

/** Dias com ao menos 30 min nas últimas 8 semanas (56 dias, hoje incluído). */
export function diasEstudadosNaJanela(minutosPorDia: Record<string, number>, hoje: string, dias = JANELA_CONSTANCIA_DIAS, minimo = MIN_DIA_ESTUDADO): number {
  const ini = somarDias(hoje, -(dias - 1))
  return Object.entries(minutosPorDia).filter(([dia, m]) => dia >= ini && dia <= hoje && m >= minimo).length
}

/** Maior trecho de dias seguidos com 30 min ou mais; em empate, o mais recente. */
export function maiorSequencia(minutosPorDia: Record<string, number>, minimo = MIN_DIA_ESTUDADO): { dias: number; inicio: string | null; fim: string | null } {
  const dias = Object.entries(minutosPorDia)
    .filter(([, m]) => m >= minimo)
    .map(([d]) => d)
    .sort()
  let melhor = { dias: 0, inicio: null as string | null, fim: null as string | null }
  let ini = ''
  let ant = ''
  let n = 0
  for (const d of dias) {
    if (n > 0 && somarDias(ant, 1) === d) n++
    else {
      ini = d
      n = 1
    }
    ant = d
    if (n >= melhor.dias) melhor = { dias: n, inicio: ini, fim: d }
  }
  return melhor
}

/** Faixa do mapa de calor: 0 · até 29 · 30–89 · 90–179 · 180 min ou mais. */
export function calorDoDia(minutos: number): 0 | 1 | 2 | 3 | 4 {
  if (minutos <= 0) return 0
  if (minutos < 30) return 1
  if (minutos < 90) return 2
  if (minutos < 180) return 3
  return 4
}

export type SessaoPlacar = { dia: string; chave: string; liquida: number; n: number }

/** Acerto líquido por semana (segunda a domingo) e por chave (bloco ou disciplina). Semana sem dados: objeto vazio. */
export function serieSemanal(sessoes: SessaoPlacar[], hoje: string, semanas: number): { inicio: string; valores: Record<string, number> }[] {
  const ultima = inicioDaSemana(hoje)
  const inicios = Array.from({ length: semanas }, (_, i) => somarDias(ultima, -7 * (semanas - 1 - i)))
  return inicios.map((inicio) => {
    const fim = somarDias(inicio, 6)
    const soma = new Map<string, { l: number; n: number }>()
    for (const s of sessoes) {
      if (s.dia < inicio || s.dia > fim) continue
      const a = soma.get(s.chave) ?? { l: 0, n: 0 }
      a.l += s.liquida
      a.n += s.n
      soma.set(s.chave, a)
    }
    return { inicio, valores: Object.fromEntries([...soma].filter(([, a]) => a.n > 0).map(([k, a]) => [k, a.l / a.n])) }
  })
}

/** Diferença em pontos percentuais (frações 0–1); nula se faltar um dos lados. */
export function variacaoPP(atual: number | null, anterior: number | null): number | null {
  if (atual === null || anterior === null) return null
  return Math.round((atual - anterior) * 100)
}

export type LinhaErros = { disciplina: string; causas: Partial<Record<Causa, number>> }
export type PadraoDeErros = {
  total: number
  causaPrincipal: { causa: Causa; n: number; pct: number } | null
  concentracao: { disciplina: string; causa: Causa; n: number; totalDisciplina: number } | null
  subiu: { causa: Causa; de: number; para: number } | null
}

/** Destaques do painel: a causa que mais pesa, a maior concentração (maior fatia de uma causa dentro de uma disciplina) e o que mais subiu contra o período anterior. */
export function padraoDeErros(linhas: LinhaErros[], anterior: Partial<Record<Causa, number>>): PadraoDeErros {
  const porCausa = Object.fromEntries(CAUSAS.map((c) => [c, 0])) as Record<Causa, number>
  let total = 0
  let concentracao: PadraoDeErros['concentracao'] = null
  for (const l of linhas) {
    const totalDisciplina = CAUSAS.reduce((a, c) => a + (l.causas[c] ?? 0), 0)
    for (const c of CAUSAS) {
      const n = l.causas[c] ?? 0
      porCausa[c] += n
      const fracao = totalDisciplina > 0 ? n / totalDisciplina : 0
      const atual = concentracao ? concentracao.n / concentracao.totalDisciplina : 0
      if (n >= MIN_ERROS_CONCENTRACAO && (!concentracao || fracao > atual || (fracao === atual && n > concentracao.n))) concentracao = { disciplina: l.disciplina, causa: c, n, totalDisciplina }
    }
    total += totalDisciplina
  }
  if (total === 0) return { total: 0, causaPrincipal: null, concentracao: null, subiu: null }
  const principal = CAUSAS.reduce((m, c) => (porCausa[c] > porCausa[m] ? c : m), CAUSAS[0])
  let subiu: PadraoDeErros['subiu'] = null
  for (const c of CAUSAS) {
    const de = anterior[c] ?? 0
    const aumento = porCausa[c] - de
    if (aumento > 0 && (!subiu || aumento > subiu.para - subiu.de)) subiu = { causa: c, de, para: porCausa[c] }
  }
  return { total, causaPrincipal: { causa: principal, n: porCausa[principal], pct: porCausa[principal] / total }, concentracao, subiu }
}
