// SPEC 6.43 — os cards do Mural. Só leitura: as colunas saem do core-engine (`montarMural`).
import { diaDeEstudo, estadoReforco, inicioDaSemana, inicioDoDiaUTC, travaParaComecar, type CardMural, type KindItem, type NivelReforco, type TipoAtividade } from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { contextoTrava } from './motor'
import { planejamentoAtivo } from './plano'

export type DadosDoMural = { hoje: string; ciclo: boolean; volta: number | null; cards: CardMural[] }

type Linha = {
  id: string
  kind: KindItem
  activityType: TipoAtividade | null
  nivelReforco: NivelReforco | null
  disciplinaId: string | null
  disciplina: string | null
  topicoId: string | null
  topico: string | null
  previstoMin: number
  concluidoMin: number | null
  data: string | null
  ordem: number
  status: string
  volta: number | null
  completedAt: string | null
  parcial: number
  expiresAt: string | null
  marcada: number
  daPessoa: number
}

export async function lerMural(b: Banco, agora: string): Promise<DadosDoMural> {
  const hoje = diaDeEstudo(agora)
  const plano = await planejamentoAtivo(b)
  const ciclo = plano?.modo === 'ciclo'
  const volta = ciclo ? plano.voltaAtual : null
  const meta = ciclo ? null : await cronogramaEm(b, hoje)
  const desde = inicioDoDiaUTC(meta?.inicio ?? inicioDaSemana(hoje))
  // o Ciclo também tem cronograma, e é nele que o reforço com dia fica
  const comReforcos = ciclo ? await cronogramaEm(b, hoje) : null

  // abertos: os do cronograma em curso, os da volta atual, os reforços sem meta e as revisões marcadas.
  // concluídos: desde o começo do cronograma; no Ciclo, das sessões, só as da volta atual
  const linhas = b.raw
    .prepare(
      `select m.id, m.kind, m.activity_type as activityType, m.reinforcement_level as nivelReforco, m.discipline_id as disciplinaId, d.nome as disciplina,
              m.topic_id as topicoId, t.titulo as topico, m.duration_min as previstoMin, m.concluido_min as concluidoMin, m.scheduled_date as data, m.day_order as ordem,
              m.status, m.volta, m.completed_at as completedAt, m.parcial, m.expires_at as expiresAt, m.revisao_marcada as marcada, m.da_pessoa as daPessoa
         from meta_items m left join disciplines d on d.id = m.discipline_id left join topics t on t.id = m.topic_id
        where m.baixa_por is null and (
              (m.status in ('pendente', 'adiado') and (
                    m.meta_id = ?1 or m.volta = ?2 or (m.kind = 'reinforcement' and (m.meta_id is null or m.meta_id = ?5))
                    or (m.revisao_marcada = 1 and m.scheduled_date <= ?3)))
           or (m.status = 'concluido' and ((m.volta is not null and m.volta = ?2) or (m.volta is null and m.completed_at >= ?4))))
        order by m.scheduled_date, m.day_order, m.id`
    )
    .all(meta?.id ?? null, volta, meta?.fim ?? '9999-12-31', desde, comReforcos?.id ?? null) as Linha[]

  const registros = new Map(
    (
      b.raw
        .prepare('select meta_item_id as id, sum(duration_min) as min, sum(correct is not null) as baterias, sum(correct) as certas, sum(wrong) as erradas from study_sessions where meta_item_id is not null group by 1')
        .all() as { id: string; min: number; baterias: number; certas: number | null; erradas: number | null }[]
    ).map((r) => [r.id, r])
  )
  const vale = linhas.filter((l) => !(l.status !== 'concluido' && l.kind === 'reinforcement' && l.expiresAt !== null && estadoReforco(l.expiresAt, agora).expirado))
  const abertos = vale.filter((l) => l.status !== 'concluido').map((l) => ({ id: l.id, topicoId: l.topicoId, activityType: l.activityType, data: l.data }))
  const ctx = contextoTrava(b)

  const cards = vale.map((l): CardMural => {
    const feito = l.status === 'concluido'
    const r = registros.get(l.id)
    return {
      id: l.id,
      kind: l.kind,
      activityType: l.activityType,
      nivelReforco: l.nivelReforco,
      disciplinaId: l.disciplinaId,
      disciplina: l.disciplina,
      topicoId: l.topicoId,
      topico: l.topico,
      previstoMin: l.previstoMin,
      // como no calendário: feito sem registro conta o previsto
      feitoMin: feito ? (r ? r.min : (l.concluidoMin ?? l.previstoMin)) : (l.concluidoMin ?? 0),
      data: l.data,
      ordem: l.ordem,
      daVolta: ciclo && l.volta !== null,
      concluidoEm: feito ? l.completedAt : null,
      feitoEm: feito && l.completedAt ? diaDeEstudo(l.completedAt) : null,
      parcial: !!l.parcial,
      expiresAt: l.expiresAt,
      revisaoMarcada: !!l.marcada,
      daPessoa: !!l.daPessoa,
      temRegistro: !!r,
      temBateria: !!r && r.baterias > 0,
      placar: r && r.baterias > 0 ? { certas: r.certas ?? 0, erradas: r.erradas ?? 0 } : null,
      trava: feito ? null : travaParaComecar({ id: l.id, topicoId: l.topicoId, activityType: l.activityType, data: l.data }, abertos, ctx)
    }
  })
  return { hoje, ciclo, volta, cards }
}
