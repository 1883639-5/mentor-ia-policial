// SPEC 6.40: a situação de cada assunto, pelo que foi registrado e pelo que a pessoa marcou.
import { marcaAoEscolher, type EvidenciaAssunto, type SituacaoTopico } from '@pf/core-engine'
import type { Banco } from './conexao'

/** Os instantes de estudo de cada assunto: os de teoria concluída e os de qualquer registro. */
export function evidenciasDosAssuntos(b: Banco): Map<string, EvidenciaAssunto> {
  const mapa = new Map<string, EvidenciaAssunto>()
  const linhas = b.raw
    .prepare(
      `select topic_id as t, coalesce(completed_at, created_at) as em,
          (parcial = 0 and kind = 'activity' and coalesce(activity_type, '') in ('teoria', 'mapeamento')) as teoria
         from meta_items where status = 'concluido' and topic_id is not null
       union all
       select topic_id as t, started_at as em, 0 as teoria from study_sessions where topic_id is not null`
    )
    .all() as { t: string; em: string; teoria: number }[]
  for (const l of linhas) {
    let ev = mapa.get(l.t)
    if (!ev) mapa.set(l.t, (ev = { teorias: [], registros: [] }))
    ev.registros.push(l.em)
    if (l.teoria) ev.teorias.push(l.em)
  }
  return mapa
}

/** Grava a escolha da pessoa; escolher o que o app já diz apaga a marca. */
export async function definirSituacao(b: Banco, topicoId: string, situacao: SituacaoTopico, agora: string): Promise<void> {
  if (!b.raw.prepare('select id from topics where id = ?').get(topicoId)) throw new Error('Tópico não encontrado.')
  const marca = marcaAoEscolher(evidenciasDosAssuntos(b).get(topicoId) ?? { teorias: [], registros: [] }, situacao, agora)
  b.raw.prepare('update topics set situacao_usuario = ?, situacao_em = ? where id = ?').run(marca?.situacao ?? null, marca?.em ?? null, topicoId)
  if (situacao === 'finalizado') soltarTeoria(b, topicoId)
}

/** O bloco de estudo que o Mentor já tinha posto, sem nada feito, fica no dia como estudo da matéria, sem o assunto. */
function soltarTeoria(b: Banco, topicoId: string): void {
  b.raw
    .prepare(
      `update meta_items set topic_id = null
       where topic_id = ? and status in ('pendente', 'adiado') and da_pessoa = 0 and coalesce(concluido_min, 0) = 0 and volta is null and origem_item_id is null and revisao_marcada = 0
         and activity_type in ('teoria', 'mapeamento', 'lei_seca') and id not in (select meta_item_id from study_sessions where meta_item_id is not null)`
    )
    .run(topicoId)
}
