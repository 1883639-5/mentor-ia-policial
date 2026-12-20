// SPEC 6.16 — o cronograma: uma linha de weekly_metas, de 7 a 30 dias, que começa no dia em que foi criado.
import { desc, eq } from 'drizzle-orm'
import { diaDeEstudo, somarDias } from '@pf/core-engine'
import type { Banco } from './conexao'
import { weeklyMetas } from './schema'

export type Cronograma = {
  id: string
  /** primeiro e último dia, inclusive */
  inicio: string
  fim: string
  modoAtraso: boolean
  /** meta de segunda a domingo, de antes da 0.10.0 */
  legado: boolean
}

const COLUNAS = { id: weeklyMetas.id, inicio: weeklyMetas.weekStart, fim: weeklyMetas.fim, modoAtraso: weeklyMetas.modoAtraso, legado: weeklyMetas.legado }

/** O cronograma que cobre a data, ou null. */
export async function cronogramaEm(b: Banco, data: string): Promise<Cronograma | null> {
  const ultimo = (await listarCronogramas(b)).find((c) => c.inicio <= data)
  return ultimo && data <= ultimo.fim ? ultimo : null
}

/** Do mais novo para o mais antigo, sem os que foram encerrados no dia em que começaram. */
export async function listarCronogramas(b: Banco): Promise<Cronograma[]> {
  return (await b.orm.select(COLUNAS).from(weeklyMetas).orderBy(desc(weeklyMetas.weekStart))).filter((c) => c.inicio <= c.fim)
}

export const ultimoCronograma = async (b: Banco): Promise<Cronograma | null> => (await listarCronogramas(b))[0] ?? null

/** O cronograma de hoje termina ontem; o próximo `gerarMetaSemanal` começa outro. */
export async function encerrarCronograma(b: Banco, agora: string): Promise<void> {
  const hoje = diaDeEstudo(agora)
  const atual = await cronogramaEm(b, hoje)
  if (atual) await b.orm.update(weeklyMetas).set({ fim: somarDias(hoje, -1) }).where(eq(weeklyMetas.id, atual.id))
}

/**
 * Status de um card reaberto: pendente, ou `nao_cumprido` quando o dia dele já passou e, depois disso, o cronograma
 * foi refeito ou acabou.
 */
export function statusReaberto(b: Banco, itemId: string, agora: string): 'pendente' | 'nao_cumprido' {
  const r = b.raw
    .prepare("select m.scheduled_date as data, w.fim, w.gerada_em as geradaEm from meta_items m join weekly_metas w on w.id = m.meta_id where m.id = ? and m.kind <> 'reinforcement' and m.volta is null")
    .get(itemId) as { data: string | null; fim: string; geradaEm: string } | undefined
  const hoje = diaDeEstudo(agora)
  return r?.data && r.data < hoje && (r.fim < hoje || diaDeEstudo(r.geradaEm) > r.data) ? 'nao_cumprido' : 'pendente'
}
