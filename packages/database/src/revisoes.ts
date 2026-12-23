// SPEC 6.4 — revisões marcadas: cards de Revisão com data própria, fora do cronograma (meta_id nulo).
import { diaDeEstudo, validarRevisoes, type PedidoRevisoes } from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { metaItems } from './schema'

export type Assunto = { disciplinaId: string; topicoId: string | null }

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
