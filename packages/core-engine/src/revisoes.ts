// SPEC 6.4 — revisões marcadas: as contas de data. O "hoje" chega por parâmetro.
import { somarDias } from './tempo'

export const INTERVALOS_REVISAO = [1, 7, 21, 60] as const
export const DURACOES_REVISAO = [5, 10, 15, 20] as const
export const REVISAO_MAX_DIAS = 365

export type PedidoRevisoes = { datas: string[]; minutos: number }
export type OpcaoRevisao = { dias: number; data: string; situacao: 'livre' | 'passou' | 'marcada' }

/** As opções de prazo, contadas do dia em que o estudo aconteceu. `marcadas` = datas pendentes do assunto. */
export function opcoesDeRevisao(diaEstudo: string, hoje: string, marcadas: string[]): OpcaoRevisao[] {
  return INTERVALOS_REVISAO.map((dias) => {
    const data = somarDias(diaEstudo, dias)
    return { dias, data, situacao: data < hoje ? 'passou' : marcadas.includes(data) ? 'marcada' : 'livre' }
  })
}

/** datas sem repetição, em ordem; lança Error com a mensagem para a pessoa */
export function validarRevisoes(p: PedidoRevisoes, hoje: string, marcadas: string[]): string[] {
  if (!(DURACOES_REVISAO as readonly number[]).includes(p.minutos)) throw new Error('A revisão dura 5, 10, 15 ou 20 min.')
  const limite = somarDias(hoje, REVISAO_MAX_DIAS)
  const datas = [...new Set(p.datas)].sort()
  for (const data of datas) {
    if (data < hoje) throw new Error('Este dia já passou.')
    if (data > limite) throw new Error('Escolha até um ano à frente.')
    if (marcadas.includes(data)) throw new Error('Este assunto já tem revisão neste dia.')
  }
  return datas
}

/** A revisão não feita passa para hoje. */
export function diaDaRevisao(data: string, hoje: string): { dia: string; atrasada: boolean } {
  return data < hoje ? { dia: hoje, atrasada: true } : { dia: data, atrasada: false }
}
