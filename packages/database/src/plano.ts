// SPEC 6.16 — leitura do planejamento ativo (modo, matérias, conteúdo). Fica separado para o motor e o módulo de planejamento
// poderem importá-lo sem dependência circular.
import { eq } from 'drizzle-orm'
import { FATIA_EXTRAS, type ConteudoPlano, type ModoPlano } from '@pf/core-engine'
import type { Banco } from './conexao'
import { planejamentos } from './schema'

export type Planejamento = {
  id: string
  modo: ModoPlano
  conteudo: ConteudoPlano
  /** ids das disciplinas ativas; as demais ficam em espera */
  disciplinas: string[]
  /** ajustes manuais da volta do ciclo (minutos por disciplina) */
  voltaMin: Record<string, number>
  /** 6.16: blocos por matéria ajustados no Resumo do cronograma; {} sem ajuste */
  blocos: Record<string, number>
  voltaAtual: number
  inicio: string
  /** 6.20: null = blocos de 60 como antes */
  blocoMin: number | null
  maxMateriasDia: number | null
  /** % do tempo que vai para todas as matérias extras juntas; sem extra no planejamento, não entra em conta nenhuma */
  fatiaExtras: number
}

/** O planejamento ativo, ou null quando nunca foi criado um (vale o comportamento anterior: cronograma com todas as matérias). */
export async function planejamentoAtivo(b: Banco): Promise<Planejamento | null> {
  const r = (await b.orm.select().from(planejamentos).where(eq(planejamentos.ativo, true)))[0]
  if (!r) return null
  return {
    id: r.id,
    modo: r.modo,
    conteudo: r.conteudo,
    disciplinas: JSON.parse(r.disciplinasJson) as string[],
    voltaMin: r.voltaMinJson ? (JSON.parse(r.voltaMinJson) as Record<string, number>) : {},
    blocos: r.blocosJson ? (JSON.parse(r.blocosJson) as Record<string, number>) : {},
    voltaAtual: r.voltaAtual,
    inicio: r.inicio,
    blocoMin: r.blocoMin ?? null,
    maxMateriasDia: r.maxMateriasDia ?? null,
    fatiaExtras: r.fatiaExtras ?? FATIA_EXTRAS.padrao
  }
}
