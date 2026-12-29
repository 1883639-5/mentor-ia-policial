// SPEC 6.40: a situação de cada assunto, pelo que foi registrado e pelo que a pessoa marcou.
import { marcaAoEscolher, type EvidenciaAssunto, type Situacao } from '@pf/core-engine'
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
export async function definirSituacao(b: Banco, topicoId: string, situacao: Situacao, agora: string): Promise<void> {
  if (!b.raw.prepare('select id from topics where id = ?').get(topicoId)) throw new Error('Tópico não encontrado.')
  const marca = marcaAoEscolher(evidenciasDosAssuntos(b).get(topicoId) ?? { teorias: [], registros: [] }, situacao, agora)
  b.raw.prepare('update topics set situacao_usuario = ?, situacao_em = ? where id = ?').run(marca?.situacao ?? null, marca?.em ?? null, topicoId)
}
