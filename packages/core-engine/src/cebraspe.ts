// SPEC 6.1 — Calculadora Cebraspe e 4.3 — causas dos erros; 6.21 — bateria de múltipla escolha.
import type { Formato } from './formato'

export type Placar = { certas: number; erradas: number; brancos: number }
export const NOMES_CLASSIFICACAO = { equilibrado: 'Equilibrado', agressivo: 'Agressivo demais', conservador: 'Conservador demais' } as const

export type Classificacao = 'equilibrado' | 'agressivo' | 'conservador'

export type ResultadoBateria = {
  /** 6.21: Certo ou Errado (ce) ou múltipla escolha (me) */
  formato: Formato
  N: number
  /** Pontos: C − E no Certo ou Errado; C na múltipla escolha */
  L: number
  /** Desempenho em fração (0,5 = 50%): aproveitamento líquido (C − E) / N, ou acerto C / N na múltipla escolha */
  AL: number
  /** Taxa de acerto nas respondidas C / (C + E); null se nada foi respondido ou na múltipla escolha */
  TA: number | null
  /** Índice de agressividade (C + E) / N; null na múltipla escolha */
  IA: number | null
  classificacao: Classificacao | null
  mensagem: string
}

export const CAUSAS = ['desconhecimento', 'esquecimento', 'confusao_conceitual', 'interpretacao', 'falta_atencao', 'falta_tempo'] as const
export type Causa = (typeof CAUSAS)[number]

export const NOMES_CAUSAS: Record<Causa, string> = {
  desconhecimento: 'Desconhecimento',
  esquecimento: 'Esquecimento',
  confusao_conceitual: 'Confusão conceitual',
  interpretacao: 'Interpretação',
  falta_atencao: 'Falta de atenção',
  falta_tempo: 'Falta de tempo'
}

export const N_MIN_BATERIA = 10

function inteiroNaoNegativo(nome: string, v: number): void {
  if (!Number.isInteger(v) || v < 0) throw new Error(`${nome} deve ser um número inteiro maior ou igual a zero.`)
}

export function calcularBateria(p: Placar, nMin = N_MIN_BATERIA, formato: Formato = 'ce'): ResultadoBateria {
  inteiroNaoNegativo('Certas', p.certas)
  inteiroNaoNegativo('Erradas', p.erradas)
  inteiroNaoNegativo('Em branco', p.brancos)
  const { certas: C, erradas: E, brancos: B } = p
  const N = C + E + B
  if (N === 0) throw new Error('Bateria vazia: informe ao menos uma questão.')

  // 6.21: na múltipla escolha o erro não desconta e não há calculadora de agressividade.
  if (formato === 'me') return { formato, N, L: C, AL: C / N, TA: null, IA: null, classificacao: null, mensagem: 'Na múltipla escolha o erro não desconta: o acerto é certas ÷ total.' }

  const L = C - E
  const respondidas = C + E
  const IA = respondidas / N
  const TA = respondidas > 0 ? C / respondidas : null

  let classificacao: Classificacao | null
  if (TA === null) classificacao = N >= nMin ? 'conservador' : null
  else if (IA >= 0.8 && TA < 0.65) classificacao = 'agressivo'
  else if (IA < 0.7 && TA >= 0.85) classificacao = 'conservador'
  else classificacao = 'equilibrado'

  const mensagem =
    classificacao === 'agressivo'
      ? `Seus ${E} erros anularam ${E} acertos. Deixe em branco o que não domina.`
      : classificacao === 'conservador'
        ? 'Você acerta muito do que responde e deixou pontos na mesa. Arrisque mais.'
        : classificacao === 'equilibrado'
          ? 'Você responde o que sabe e arrisca pouco. Mantenha.'
          : 'Poucas questões para avaliar o estilo de resposta.'

  return { formato, N, L, AL: L / N, TA, IA, classificacao, mensagem }
}

export type ValidacaoCausas = { ok: boolean; soma: number; diferenca: number }

/** A soma das causas classificadas deve ser igual ao número de erradas. diferenca = soma − erradas. */
export function validarCausas(erradas: number, causas: Partial<Record<Causa, number>>): ValidacaoCausas {
  const soma = Object.values(causas).reduce<number>((a, b) => a + (b ?? 0), 0)
  return { ok: soma === erradas, soma, diferenca: soma - erradas }
}

const fmt1 = (x: number): string => {
  const arred = Math.round(x * 10) / 10
  return (Object.is(arred, -0) ? 0 : arred).toString().replace('.', ',')
}

/** 0,778 → "77,8%"; null → "—" */
export function formatarPct(fracao: number | null | undefined): string {
  return fracao === null || fracao === undefined || !Number.isFinite(fracao) ? '—' : `${fmt1(fracao * 100)}%`
}

/** 54,6 com uma casa e vírgula; inteiros sem casa. */
export function formatarNumero(x: number | null | undefined): string {
  return x === null || x === undefined || !Number.isFinite(x) ? '—' : fmt1(x)
}
