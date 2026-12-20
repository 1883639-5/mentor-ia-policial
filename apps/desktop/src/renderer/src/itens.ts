// Como um item da meta aparece na interface (prévia da Fase 2 aprovada).
import { NOMES_ATIVIDADE, REGRAS_REFORCO, diaDaSemana, textoPrazo } from '@pf/core-engine'
import type { ItemSemana } from '../../shared/canais'

export const SIGLAS_DIA = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM']
export const DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
export const DIAS_LONGOS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/** "Teoria", "Reforço Intenso", "Aprofundamento" */
export function rotuloItem(i: Pick<ItemSemana, 'kind' | 'activityType' | 'nivelReforco'>, curto = false): string {
  if (i.kind === 'reinforcement') return curto ? 'Reforço' : `Reforço ${REGRAS_REFORCO[i.nivelReforco ?? 'leve'].nome}`
  if (i.kind === 'deepening') return 'Aprofundamento'
  return NOMES_ATIVIDADE[i.activityType ?? 'questoes']
}

/** Classes do chip de tipo (só tokens de tema). */
export function chipItem(i: Pick<ItemSemana, 'kind' | 'activityType'>): string {
  if (i.kind === 'reinforcement') return 'bg-al text-sobre-al'
  if (i.kind === 'deepening') return 'border border-dashed border-mu text-mu'
  switch (i.activityType) {
    case 'teoria':
      return 'bg-fed-bg text-fed-tx'
    case 'questoes':
      return 'bg-ok-bg text-ok-tx'
    case 'livre':
      return 'bg-neutro-bg text-tx'
    case 'mapeamento':
    case 'lei_seca':
      return 'bg-gold-bg text-gold-tx'
    default:
      return 'bg-neutro-bg text-tx'
  }
}

/** Linha de detalhe do cartão. */
export function detalheItem(i: ItemSemana, agora: string, hoje: string): string {
  const partes: string[] = []
  if (i.kind === 'reinforcement') {
    partes.push(`${REGRAS_REFORCO[i.nivelReforco ?? 'leve'].nome} · ${i.duracaoMin} min`)
    if (i.expiresAt) partes.push(textoPrazo(i.expiresAt, agora))
  } else if (i.kind === 'deepening') {
    partes.push(`${i.duracaoMin} min opcionais`)
  } else {
    if (i.topico) partes.push(i.topico)
    if (i.infracao) partes.push('infração')
    if (i.continuacao) partes.push('continuação')
    if (i.volta !== null && i.status === 'pendente') partes.push(`volta ${i.volta}`)
  }
  if (i.status === 'pendente' && (i.concluidoMin ?? 0) > 0) partes.push(`restam ${i.duracaoMin - (i.concluidoMin ?? 0)} min`)
  if (i.status === 'concluido') partes.push(i.parcial ? `parei · ${i.concluidoMin ?? i.duracaoMin} min` : 'feito')
  else if (i.status === 'nao_cumprido') partes.push('não cumprido')
  else if (i.data && i.data < hoje) partes.push(`atrasado de ${DIAS_CURTOS[diaDaSemana(i.data)]}`)
  return partes.join(' · ')
}

export function atrasado(i: ItemSemana, hoje: string): boolean {
  return i.status === 'pendente' && !!i.data && i.data < hoje
}

