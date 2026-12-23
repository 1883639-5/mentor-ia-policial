// SPEC 6.4 — revisões marcadas: cards de Revisão com data própria, fora do cronograma (meta_id nulo).
import { diaDeEstudo, validarRevisoes, type PedidoRevisoes } from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { metaItems } from './schema'

export type Assunto = { disciplinaId: string; topicoId: string | null }

/** Card de revisão marcada: quem conta é a disciplina e o tópico dele. */
type Alvo = { id: string; discipline_id: string | null; topic_id: string | null }

/** datas pendentes do assunto (sem tópico, a matéria) */
export function revisoesDoAssunto(b: Banco, a: Assunto): string[] {
  return (b.raw.prepare("select scheduled_date as data from meta_items where revisao_marcada = 1 and status = 'pendente' and discipline_id = ? and topic_id is ? order by scheduled_date").all(a.disciplinaId, a.topicoId) as { data: string }[]).map((x) => x.data)
}

/** Roda DENTRO de uma transação do chamador (`b.transacao` não aninha). Devolve os ids. */
export async function inserirRevisoes(b: Banco, e: Assunto & { sessaoId: string | null; pedido: PedidoRevisoes }, agora: string): Promise<string[]> {
  const datas = validarRevisoes(e.pedido, diaDeEstudo(agora), revisoesDoAssunto(b, e))
  const ids: string[] = []
  for (const [n, data] of datas.entries()) {
    // o +10 deixa os ids depois dos que o registro do bloco cria no mesmo instante
    const id = uuidv7(Date.parse(agora) + 10 + n)
    await b.orm.insert(metaItems).values({
      id,
      metaId: null,
      kind: 'activity',
      activityType: 'revisao',
      disciplineId: e.disciplinaId,
      topicId: e.topicoId,
      durationMin: e.pedido.minutos,
      scheduledDate: data,
      createdAt: agora,
      origemSessionId: e.sessaoId,
      revisaoMarcada: true
    })
    ids.push(id)
  }
  return ids
}

export const ehMarcada = (b: Banco, id: string): boolean => !!b.raw.prepare('select 1 from meta_items where id = ? and revisao_marcada = 1').get(id)

/** A revisão marcada não muda de tópico, de tipo nem de duração, e não vai para a bandeja. */
export function recusarMarcada(b: Banco, id: string): void {
  if (ehMarcada(b, id)) throw new Error('Revisão marcada não se edita: mova ou exclua.')
}

/** A revisão feita dá baixa também nas atrasadas do mesmo assunto, para não acumular: o tempo conta só nela. */
export function darBaixa(b: Banco, feita: Alvo, quando: string, agora: string): void {
  b.raw
    .prepare("update meta_items set status = 'concluido', completed_at = ?, concluido_min = 0, baixa_por = ? where revisao_marcada = 1 and status = 'pendente' and id <> ? and discipline_id = ? and topic_id is ? and scheduled_date < ?")
    .run(quando, feita.id, feita.id, feita.discipline_id, feita.topic_id, diaDeEstudo(agora))
}

/** Desfazer a revisão feita devolve as atrasadas em que ela deu baixa. */
export function desfazerBaixa(b: Banco, id: string): void {
  b.raw.prepare("update meta_items set status = 'pendente', completed_at = null, concluido_min = null, baixa_por = null where baixa_por = ?").run(id)
}

/** pendentes criadas pela sessão */
export function revisoesDaSessao(b: Banco, sessaoId: string): string[] {
  return (b.raw.prepare("select id from meta_items where revisao_marcada = 1 and status = 'pendente' and origem_session_id = ?").all(sessaoId) as { id: string }[]).map((x) => x.id)
}

/** Roda dentro da transação que apaga a sessão, ANTES dela: depois a ligação vira nula. */
export function apagarRevisoesDaSessao(b: Banco, sessaoId: string): void {
  for (const id of revisoesDaSessao(b, sessaoId)) b.raw.prepare('delete from meta_items where id = ?').run(id)
}

/** Cronômetro: marca depois de gravar. O tópico escolhido também vai para a sessão, se ela não tem um. */
export async function marcarRevisoes(b: Banco, e: { sessaoId: string; topicoId?: string | null; pedido: PedidoRevisoes }, agora: string): Promise<{ marcadas: number }> {
  const s = b.raw.prepare('select discipline_id as d, topic_id as t from study_sessions where id = ?').get(e.sessaoId) as { d: string; t: string | null } | undefined
  if (!s) throw new Error('Sessão não encontrada.')
  if (!s.t && e.topicoId) {
    const topico = b.raw.prepare('select discipline_id as d from topics where id = ?').get(e.topicoId) as { d: string } | undefined
    if (topico?.d !== s.d) throw new Error('O tópico precisa ser da mesma disciplina.')
  }
  const topicoId = s.t ?? e.topicoId ?? null
  let marcadas = 0
  await b.transacao(async () => {
    if (topicoId !== s.t) b.raw.prepare('update study_sessions set topic_id = ? where id = ?').run(topicoId, e.sessaoId)
    marcadas = (await inserirRevisoes(b, { disciplinaId: s.d, topicoId, sessaoId: e.sessaoId, pedido: e.pedido }, agora)).length
  })
  return { marcadas }
}

export async function moverRevisao(b: Banco, id: string, data: string, agora: string): Promise<void> {
  const c = b.raw.prepare('select discipline_id as disciplinaId, topic_id as topicoId, duration_min as minutos, scheduled_date as data, status from meta_items where id = ? and revisao_marcada = 1').get(id) as
    | (Assunto & { minutos: number; data: string; status: string })
    | undefined
  if (!c) throw new Error('Revisão não encontrada.')
  if (c.status !== 'pendente') throw new Error('Só uma revisão pendente pode ser movida.')
  const outras = revisoesDoAssunto(b, c).filter((d) => d !== c.data)
  validarRevisoes({ datas: [data], minutos: c.minutos }, diaDeEstudo(agora), outras)
  b.raw.prepare('update meta_items set scheduled_date = ? where id = ?').run(data, id)
}

/**
 * O estudo mudou de matéria ou tópico: as revisões que ele marcou e ainda esperam vão junto, senão iriam creditar o
 * assunto errado. A data que o assunto novo já tem sai. Roda dentro da transação do chamador.
 */
export function levarRevisoes(b: Banco, sessaoId: string, a: Assunto): void {
  b.raw
    .prepare(
      "delete from meta_items where revisao_marcada = 1 and status = 'pendente' and origem_session_id = ? and scheduled_date in (select scheduled_date from meta_items where revisao_marcada = 1 and status = 'pendente' and discipline_id = ? and topic_id is ? and origem_session_id is not ?)"
    )
    .run(sessaoId, a.disciplinaId, a.topicoId, sessaoId)
  b.raw
    .prepare("update meta_items set discipline_id = ?, topic_id = ? where revisao_marcada = 1 and status = 'pendente' and origem_session_id = ?")
    .run(a.disciplinaId, a.topicoId, sessaoId)
}
