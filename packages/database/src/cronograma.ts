// SPEC 6.16 — o cronograma: uma linha de weekly_metas, de 7 a 30 dias, que começa no dia em que foi criado.
import { and, desc, eq, isNull, ne } from 'drizzle-orm'
import { diaDeEstudo, reordenarDia, somarDias } from '@pf/core-engine'
import type { Banco } from './conexao'
import { metaItems, weeklyMetas } from './schema'

/** Cards que a regeração não refaz: continuação (6.15), os que nasceram de uma sessão (6.3) e os de desafio (6.25). */
export const PROTEGIDO = '(origem_item_id is not null or origem_session_id is not null or desafio_id is not null)'

/** O que Refazer cronograma deixa no lugar: os protegidos, os da pessoa (6.16) e os que já receberam parte do estudo (6.38). */
export const FICA_AO_REFAZER = `(${PROTEGIDO} or da_pessoa = 1 or (status = 'pendente' and coalesce(concluido_min, 0) > 0))`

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
 * foi refeito ou acabou. O de uma extra excluída também não volta: ela saiu do plano.
 */
export function statusReaberto(b: Banco, itemId: string, agora: string): 'pendente' | 'nao_cumprido' {
  if (b.raw.prepare('select 1 from meta_items m join disciplines d on d.id = m.discipline_id where m.id = ? and d.excluida = 1').get(itemId)) return 'nao_cumprido'
  const r = b.raw
    .prepare("select m.scheduled_date as data, w.fim, w.gerada_em as geradaEm from meta_items m join weekly_metas w on w.id = m.meta_id where m.id = ? and m.kind <> 'reinforcement' and m.volta is null")
    .get(itemId) as { data: string | null; fim: string; geradaEm: string } | undefined
  const hoje = diaDeEstudo(agora)
  return r?.data && r.data < hoje && (r.fim < hoje || diaDeEstudo(r.geradaEm) > r.data) ? 'nao_cumprido' : 'pendente'
}

/** 6.31: os horários fixos estão ligados? */
export const horariosLigados = (b: Banco): boolean => !!b.raw.prepare("select 1 from settings where key = 'horarios' and json_extract(value_json, '$.ativo') = 1").get()

/**
 * 6.31: a ordem do card que sai da bandeja já feito, depois de todos os do dia, para não tomar a hora de nenhum. Null
 * com os horários desligados: a ordem fica como está.
 */
export function ordemDepoisDosDoDia(b: Banco, data: string): number | null {
  if (!horariosLigados(b)) return null
  return ((b.raw.prepare('select max(day_order) as o from meta_items where scheduled_date = ? and volta is null').get(data) as { o: number | null }).o ?? -1) + 1
}

