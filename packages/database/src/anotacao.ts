import { normalizarAnotacao, type Anotacao, type AnotacaoGravada } from '@pf/core-engine'
import type { Banco } from './conexao'

/** 6.39: as quatro colunas de study_sessions que guardam a anotação. */
export function colunasDaAnotacao(a: AnotacaoGravada): { pageFrom: number | null; pageTo: number | null; pageCount: number | null; note: string | null } {
  return { pageFrom: a.paginaDe, pageTo: a.paginaAte, pageCount: a.paginas, note: a.observacao }
}

/** Troca a anotação inteira de um estudo já gravado. O assunto escolhido junto vai para o estudo, se ele não tem um. */
export function anotarSessao(b: Banco, sessaoId: string, a: Anotacao, topicoId?: string | null): AnotacaoGravada {
  const s = b.raw.prepare('select source, tipo, discipline_id as d, topic_id as t from study_sessions where id = ?').get(sessaoId) as
    | { source: string; tipo: string | null; d: string; t: string | null }
    | undefined
  if (!s) throw new Error('Sessão não encontrada.')
  if (s.source === 'arena' || s.source === 'simulado') throw new Error('Esse registro não recebe anotação.')
  const gravada = normalizarAnotacao(a, s.tipo)
  if (!s.t && topicoId) {
    const topico = b.raw.prepare('select discipline_id as d from topics where id = ?').get(topicoId) as { d: string } | undefined
    if (topico?.d !== s.d) throw new Error('O tópico precisa ser da mesma disciplina.')
  }
  b.raw
    .prepare('update study_sessions set page_from = ?, page_to = ?, page_count = ?, note = ?, topic_id = ? where id = ?')
    .run(gravada.paginaDe, gravada.paginaAte, gravada.paginas, gravada.observacao, s.t ?? topicoId ?? null, sessaoId)
  return gravada
}

export type UltimaAnotacao = AnotacaoGravada & { dia: string }

/** "Da última vez": o registro anotado mais recente do tópico; sem tópico, o da matéria. O estudo sem tópico vale o do bloco em que deu baixa (6.38). */
export function ultimaAnotacao(b: Banco, e: { disciplinaId: string; topicoId: string | null }): UltimaAnotacao | null {
  const linha = b.raw
    .prepare(
      `select page_from as paginaDe, page_to as paginaAte, page_count as paginas, note as observacao, dia_estudo as dia
         from study_sessions as s
        where discipline_id = ? ${e.topicoId ? 'and coalesce(topic_id, (select m.topic_id from meta_items m where m.id = s.meta_item_id)) = ?' : ''} and (page_count is not null or note is not null)
        order by started_at desc, created_at desc, id desc limit 1`
    )
    .get(...(e.topicoId ? [e.disciplinaId, e.topicoId] : [e.disciplinaId])) as UltimaAnotacao | undefined
  // as linhas do node:sqlite não têm protótipo; a cópia deixa o objeto comum
  return linha ? { ...linha } : null
}
