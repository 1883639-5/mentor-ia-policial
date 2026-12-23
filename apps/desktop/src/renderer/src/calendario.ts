// Etapa B, tarefa 10: contas de datas do calendário (mês, semana e dia). Funções puras; a semana vai de domingo a sábado.
import { gradeDoMes, inicioDaSemana, somarDias } from '@pf/core-engine'
import type { Formato } from './formato-tela'

export type VisaoCal = 'mes' | 'semana' | 'dia'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** A visão com que o Cronograma abre: a guardada; na primeira vez, Mês no computador, Dia no celular e no tablet em pé, Semana no tablet deitado (SPEC 4.18). */
export function visaoInicial(salva: string | null, f: Formato, larga: boolean): VisaoCal {
  if (salva === 'mes' || salva === 'semana' || salva === 'dia') return salva
  if (f === 'computador') return 'mes'
  return f === 'tablet' && larga ? 'semana' : 'dia'
}

export const NOMES_MESES = MESES
/** Domingo a sábado: a ordem das colunas do calendário. */
export const DIAS_DA_SEMANA = DIAS

/** Dia da semana de uma data AAAA-MM-DD, com domingo = 0. */
export const diaDoCalendario = (data: string): number => new Date(`${data}T12:00:00Z`).getUTCDay()

/** O que se lê do banco para montar a visão: o mês vem em semanas completas (até 42 dias). */
export function intervaloDaVisao(v: VisaoCal, ref: string): { de: string; ate: string } {
  if (v === 'mes') return gradeDoMes(ref.slice(0, 7))
  if (v === 'semana') return { de: inicioDaSemana(ref), ate: somarDias(inicioDaSemana(ref), 6) }
  return { de: ref, ate: ref }
}

/** Os dias que a visão é de fato (o mês sem os dias dos meses vizinhos). */
export function periodoDaVisao(v: VisaoCal, ref: string): { de: string; ate: string } {
  if (v !== 'mes') return intervaloDaVisao(v, ref)
  const [ano, mes] = ref.split('-').map(Number)
  return { de: `${ref.slice(0, 7)}-01`, ate: new Date(Date.UTC(ano!, mes!, 0)).toISOString().slice(0, 10) }
}

/** Anterior ou próximo; no mês, o dia é o mesmo ou o último do mês (31/01 + 1 mês = 28/02). */
export function andar(v: VisaoCal, ref: string, passo: -1 | 1): string {
  if (v === 'dia') return somarDias(ref, passo)
  if (v === 'semana') return somarDias(ref, 7 * passo)
  const [ano, mes, dia] = ref.split('-').map(Number)
  const alvo = new Date(Date.UTC(ano!, mes! - 1 + passo, 1, 12))
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0, 12)).getUTCDate()
  return new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), Math.min(dia!, ultimo), 12)).toISOString().slice(0, 10)
}

/** Até onde o calendário anda: o fim do cronograma ou a última revisão marcada, o que vier depois. */
export const fimDaNavegacao = (fimDoCronograma: string | null | undefined, ultimaRevisao: string | null | undefined, hoje: string): string =>
  [fimDoCronograma ?? hoje, ultimaRevisao ?? hoje].sort()[1]!

/** Não anda para uma visão que fica toda antes do primeiro dia ou toda depois do fim do cronograma. */
export function podeAndar(v: VisaoCal, ref: string, passo: -1 | 1, limite: { primeiroDia: string; fim: string }): boolean {
  const alvo = periodoDaVisao(v, andar(v, ref, passo))
  return passo < 0 ? alvo.ate >= limite.primeiroDia : alvo.de <= limite.fim
}

/** "15/12" */
export const diaMes = (data: string): string => `${data.slice(8)}/${data.slice(5, 7)}`

/** O título da visão: "dezembro de 2026", "20/12 a 26/12", "domingo, 20 de dezembro". */
export function rotuloDaVisao(v: VisaoCal, ref: string): string {
  if (v === 'mes') return `${MESES[Number(ref.slice(5, 7)) - 1]} de ${ref.slice(0, 4)}`
  if (v === 'semana') {
    const { de, ate } = intervaloDaVisao('semana', ref)
    return `${diaMes(de)} a ${diaMes(ate)}`
  }
  return `${DIAS[diaDoCalendario(ref)]}, ${Number(ref.slice(8))} de ${MESES[Number(ref.slice(5, 7)) - 1]}`
}
