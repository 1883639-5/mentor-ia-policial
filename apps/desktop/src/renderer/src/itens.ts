// Como um item da meta aparece na interface (prévia da Fase 2 aprovada).
import { NOMES_ATIVIDADE, REGRAS_REFORCO, diaDaSemana, textoPrazo } from '@pf/core-engine'
import type { TipoCalendario } from '@pf/core-engine'
import type { ItemSemana } from '../../shared/canais'
import { TIPOS_UI } from './tipos-estudo'

export const SIGLAS_DIA = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM']
export const DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
export const DIAS_LONGOS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/** "Teoria", "Reforço Intenso", "Aprofundamento" */
export function rotuloItem(i: Pick<ItemSemana, 'kind' | 'activityType' | 'nivelReforco'>, curto = false): string {
  if (i.kind === 'reinforcement') return curto ? 'Reforço' : `Reforço ${REGRAS_REFORCO[i.nivelReforco ?? 'leve'].nome}`
  if (i.kind === 'deepening') return 'Aprofundamento'
  return NOMES_ATIVIDADE[i.activityType ?? 'questoes']
}

/** O tipo de estudo de um card, na mesma lista do calendário. */
export function tipoDoItem(i: Pick<ItemSemana, 'kind' | 'activityType'>): TipoCalendario {
  if (i.kind === 'reinforcement') return 'reforco'
  if (i.kind === 'deepening') return 'aprofundamento'
  return i.activityType ?? 'sem_tipo'
}

/** Classes do chip de tipo: a cor vem do token do tipo (estilos.css) e o nome vai sempre junto. */
export function chipItem(i: Pick<ItemSemana, 'kind' | 'activityType'>): string {
  return `chip-tipo ${TIPOS_UI[tipoDoItem(i)].cor}`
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

