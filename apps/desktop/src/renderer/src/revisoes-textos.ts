// SPEC 6.4 — os textos e a escolha da peça "Revisar este assunto?". Sem tela: dá para testar sozinho.
import { opcoesDeRevisao, REVISAO_MAX_DIAS, somarDias, type PedidoRevisoes } from '@pf/core-engine'

export type EscolhaRevisoes = { intervalos: number[]; outro: string | null; minutos: number }
export const SEM_REVISOES: EscolhaRevisoes = { intervalos: [], outro: null, minutos: 20 }

export const tituloRevisoes = (temTopico: boolean, deNovo = false): string => (deNovo ? 'Revisar de novo?' : temTopico ? 'Revisar este assunto?' : 'Revisar esta matéria?')

export const resumoRevisoes = (n: number, minutos: number): string =>
  `${n} ${n === 1 ? 'revisão' : 'revisões'} de ${minutos} min. ${n === 1 ? 'Entra' : 'Entram'} por cima do tempo do dia, sem tirar nenhum bloco.`

export const avisoMarcadas = (n: number): string => `${n} ${n === 1 ? 'revisão marcada' : 'revisões marcadas'}.`

/** A mensagem do "Outro dia" que não vale; vazio ainda não é erro. */
export function erroDoOutro(data: string, hoje: string, marcadas: string[]): string | null {
  if (!data) return null
  if (data < hoje) return 'Este dia já passou.'
  if (data > somarDias(hoje, REVISAO_MAX_DIAS)) return 'Escolha até um ano à frente.'
  return marcadas.includes(data) ? 'Este assunto já tem revisão neste dia.' : null
}

/** O que vai no registro: só as datas que valem, sem repetição. Sem nenhuma, não há pedido. */
export function pedidoDe(e: EscolhaRevisoes, diaEstudo: string, hoje: string, marcadas: string[]): PedidoRevisoes | undefined {
  const datas = opcoesDeRevisao(diaEstudo, hoje, marcadas)
    .filter((o) => o.situacao === 'livre' && e.intervalos.includes(o.dias))
    .map((o) => o.data)
  if (e.outro && !erroDoOutro(e.outro, hoje, marcadas)) datas.push(e.outro)
  return datas.length ? { datas: [...new Set(datas)].sort(), minutos: e.minutos } : undefined
}

/** "Outro dia" aberto pede uma data que valha: sem isto, o registro sairia sem a revisão e sem aviso. */
export function erroDaEscolha(e: EscolhaRevisoes, hoje: string, marcadas: string[]): string | null {
  if (e.outro === null) return null
  if (e.outro === '') return 'Escolha o dia da revisão, ou desmarque "Outro dia".'
  return erroDoOutro(e.outro, hoje, marcadas)
}

/** O que apagar ou desfazer um registro leva junto; '' quando não há revisão por fazer. */
export const avisoSaem = (n: number): string =>
  n === 0 ? '' : n === 1 ? 'Sai também 1 revisão marcada que você ainda não fez.' : `Saem também ${n} revisões marcadas que você ainda não fez.`
