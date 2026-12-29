// SPEC 6.25 — os lendários: data marcada, uma meta igual para todo nível, e não voltam.
import type { IdLendario } from './desafios'
import { maiorSequencia } from './paineis'
import { MIN_DIA_ESTUDADO } from './tempo'

export type Parte = { feito: number; alvo: number; unidade: 'dias' | 'dias seguidos' | 'min' | 'questões' | 'simulado' }
export type Lendario = {
  id: IdLendario
  nome: string
  /** primeiro e último dia de estudo que valem */
  inicio: string
  fim: string
  texto: string
  meta: string
  /** todas precisam ser cumpridas; minimoDia: minutos para o dia contar (30) */
  partes: { o: 'dias' | 'sequencia' | 'minutos' | 'questoes' | 'simulados'; alvo: number; minimoDia?: number }[]
}

export const LENDARIOS: readonly Lendario[] = [
  { id: 'alvorada-2027', nome: 'Alvorada', inicio: '2027-01-10', fim: '2027-01-23', texto: 'O ano da aprovação começa antes do sol. Quatorze dias para mostrar o ritmo que você quer manter.', meta: '10 dias estudados e 20 horas', partes: [{ o: 'dias', alvo: 10 }, { o: 'minutos', alvo: 1200 }] },
  { id: 'folia-2027', nome: 'Plantão da folia', inicio: '2027-02-06', fim: '2027-02-10', texto: 'Enquanto o bloco passa, você está de plantão. Cinco dias, nenhum em branco.', meta: '5 dias seguidos e 10 horas', partes: [{ o: 'sequencia', alvo: 5 }, { o: 'minutos', alvo: 600 }] },
  { id: 'tiradentes-2027', nome: 'Tiradentes', inicio: '2027-04-01', fim: '2027-04-21', texto: 'Vinte e um dias em honra ao patrono das polícias. O número é o do dia dele.', meta: '21 horas e 210 questões', partes: [{ o: 'minutos', alvo: 1260 }, { o: 'questoes', alvo: 210 }] },
  { id: 'inverno-2027', nome: 'Campanha de inverno', inicio: '2027-07-01', fim: '2027-07-31', texto: 'Um mês inteiro de treino pesado, com frio e tudo. Cerca de 32 questões por dia.', meta: '1.000 questões no mês', partes: [{ o: 'questoes', alvo: 1000 }] },
  { id: 'setembro-2027', nome: 'Sete de setembro', inicio: '2027-09-01', fim: '2027-09-07', texto: 'Uma semana sem falhar, do primeiro dia do mês ao da Independência.', meta: '7 dias seguidos com 1 hora ou mais', partes: [{ o: 'sequencia', alvo: 7, minimoDia: 60 }] },
  { id: 'guarda-2027', nome: 'Última guarda', inicio: '2027-12-20', fim: '2027-12-31', texto: 'O ano só acaba quando a guarda é passada. Feche com simulado feito.', meta: '10 dias estudados e 1 simulado', partes: [{ o: 'dias', alvo: 10 }, { o: 'simulados', alvo: 1 }] }
]

/** \`r\`: os registros que valem para o prazo; dias fora das datas são ignorados. */
export function medirLendario(l: Lendario, r: { minutosPorDia: Record<string, number>; questoes: number; simulados: number }): { partes: Parte[]; cumprido: boolean } {
  const noPrazo = Object.fromEntries(Object.entries(r.minutosPorDia).filter(([dia]) => dia >= l.inicio && dia <= l.fim))
  const minutos = Object.values(noPrazo)
  const partes = l.partes.map(({ o, alvo, minimoDia = MIN_DIA_ESTUDADO }): Parte => {
    if (o === 'dias') return { feito: minutos.filter((m) => m >= minimoDia).length, alvo, unidade: 'dias' }
    if (o === 'sequencia') return { feito: maiorSequencia(noPrazo, minimoDia).dias, alvo, unidade: 'dias seguidos' }
    if (o === 'minutos') return { feito: minutos.reduce((s, m) => s + m, 0), alvo, unidade: 'min' }
    if (o === 'questoes') return { feito: r.questoes, alvo, unidade: 'questões' }
    return { feito: r.simulados, alvo, unidade: 'simulado' }
  })
  return { partes, cumprido: partes.every((p) => p.feito >= p.alvo) }
}
