// Desenho 2026-12-19, seção 6: todo tempo de estudo tem um tipo.
import { NOMES_ATIVIDADE, TIPOS_ATIVIDADE } from './parametros'

export const TIPOS_SESSAO = [...TIPOS_ATIVIDADE, 'reforco'] as const
export type TipoSessao = (typeof TIPOS_SESSAO)[number]

/** Lançamento manual: Questões ficam de fora, porque entram pela bateria. */
export const TIPOS_MANUAIS: TipoSessao[] = ['teoria', 'mapeamento', 'lei_seca', 'revisao', 'teste', 'livre', 'reforco']
export const TIPOS_CRONOMETRO: TipoSessao[] = ['questoes', ...TIPOS_MANUAIS]

/** Linha do quadro "Tempo por tipo de estudo": simulado e Arena têm linha própria. */
export type LinhaTipo = TipoSessao | 'simulado' | 'arena' | 'sem_tipo'

export const NOMES_LINHA: Record<LinhaTipo, string> = {
  ...NOMES_ATIVIDADE,
  reforco: 'Reforço',
  simulado: 'Simulado',
  arena: 'Arena',
  sem_tipo: 'Sem tipo'
}

export type SessaoTipada = { source: string; tipo: TipoSessao | null; temPlacar: boolean }

export function linhaDoTipo(s: SessaoTipada): LinhaTipo {
  if (s.source === 'simulado' || s.source === 'arena') return s.source
  return s.tipo ?? (s.temPlacar ? 'questoes' : 'sem_tipo')
}

/** Minutos por linha, do maior para o menor. */
export function tempoPorTipo(sessoes: (SessaoTipada & { minutos: number })[]): { linha: LinhaTipo; nome: string; minutos: number; pct: number }[] {
  const soma = new Map<LinhaTipo, number>()
  for (const s of sessoes) {
    if (s.minutos <= 0) continue
    const linha = linhaDoTipo(s)
    soma.set(linha, (soma.get(linha) ?? 0) + s.minutos)
  }
  const total = [...soma.values()].reduce((a, v) => a + v, 0)
  return [...soma].sort((a, b) => b[1] - a[1]).map(([linha, minutos]) => ({ linha, nome: NOMES_LINHA[linha], minutos, pct: Math.round((minutos / total) * 100) }))
}
