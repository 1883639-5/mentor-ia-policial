// SPEC 4.4 — leitura do calendário (mês, semana e dia). A regra de onde cada coisa aparece é do core (montarCalendario).
import { diaDeEstudo, inicioDoDiaUTC, montarCalendario, somarDias, type CardCal, type DiaCal, type Formato, type KindItem, type NivelReforco, type SessaoCal, type TipoAtividade, type TipoSessao } from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { horasDosCards } from './horarios'
import { parametrosDe, type StatusItem } from './motor'
import { lerCiclo } from './planejamento'
import { lerDisponibilidade } from './repositorios'

export type Calendario = {
  hoje: string
  /** primeiro dia com estudo ou com cronograma: até onde dá para voltar */
  primeiroDia: string
  cronograma: { inicio: string; fim: string } | null
  /** a revisão marcada pendente mais distante: a navegação vai até ela */
  ultimaRevisao: string | null
  /** quando o próximo cronograma começa */
  proximoEm: string | null
  dias: DiaCal[]
}

/** Seis semanas: a maior grade de um mês. */
export const MAX_DIAS_CALENDARIO = 42

export async function lerCalendario(b: Banco, de: string, ate: string, agora: string): Promise<Calendario> {
  if (ate < de) throw new Error('A data final precisa ser igual ou posterior à inicial.')
  if (ate > somarDias(de, MAX_DIAS_CALENDARIO - 1)) throw new Error(`O calendário lê até ${MAX_DIAS_CALENDARIO} dias por vez.`)
  const hoje = diaDeEstudo(agora)
  const atual = await cronogramaEm(b, hoje)
  const ciclo = ate >= hoje ? await lerCiclo(b, agora) : null

  const cards = b.raw
    .prepare(
      `select m.id, m.kind, m.activity_type as activityType, m.reinforcement_level as nivelReforco, m.discipline_id as disciplinaId, d.nome as disciplina, t.titulo as topico,
              m.duration_min as previstoMin, m.concluido_min as concluidoMin, m.scheduled_date as data, m.day_order as ordem, m.status, m.parcial, m.expires_at as expiresAt,
              m.completed_at as completedAt, m.meta_id as metaId, m.revisao_marcada as marcada, m.da_pessoa as daPessoa
         from meta_items m left join disciplines d on d.id = m.discipline_id left join topics t on t.id = m.topic_id
        where (m.scheduled_date between ? and ? or (m.completed_at >= ? and m.completed_at < ?)
           or m.id in (select meta_item_id from study_sessions where meta_item_id is not null and dia_estudo between ? and ?)
           -- 6.4: a revisão atrasada aparece em hoje, por mais antiga que seja
           or (m.revisao_marcada = 1 and m.status = 'pendente' and m.scheduled_date < ? and ? between ? and ?))
          and m.baixa_por is null`
    )
    .all(de, ate, inicioDoDiaUTC(de), inicioDoDiaUTC(somarDias(ate, 1)), de, ate, hoje, hoje, de, ate) as {
    id: string
    kind: KindItem
    activityType: TipoAtividade | null
    nivelReforco: NivelReforco | null
    disciplinaId: string | null
    disciplina: string | null
    topico: string | null
    previstoMin: number
    concluidoMin: number | null
    data: string | null
    ordem: number
    status: StatusItem
    parcial: number
    expiresAt: string | null
    completedAt: string | null
    metaId: string | null
    marcada: number
    daPessoa: number
  }[]

  // dos cards lidos, todas as sessões: um card feito em dois dias precisa saber qual foi o último
  const sessoes = b.raw
    .prepare(
      `select s.id, s.source, s.tipo, s.dia_estudo as dia, s.started_at as inicio, s.duration_min as duracaoMin, s.meta_item_id as itemId, s.simulado_id as simuladoId, x.titulo as simulado,
              s.discipline_id as disciplinaId, d.nome as disciplina, t.titulo as topico, s.correct as certas, s.wrong as erradas, s.blank as brancos, s.formato
         from study_sessions s join disciplines d on d.id = s.discipline_id left join topics t on t.id = s.topic_id left join simulados x on x.id = s.simulado_id
        where s.dia_estudo between ? and ? or s.meta_item_id in (select value from json_each(?))`
    )
    .all(de, ate, JSON.stringify(cards.map((c) => c.id))) as (Omit<SessaoCal, 'tipo' | 'formato'> & { tipo: TipoSessao | null; formato: Formato })[]

  const horas = await horasDosCards(b, de, ate, agora)
  const dias = montarCalendario({
    de,
    ate,
    hoje,
    cronograma: atual,
    disponibilidade: await lerDisponibilidade(b),
    arenaMinDia: (await parametrosDe(b)).arenaMinDia,
    cards: cards.map(({ completedAt, metaId, parcial, marcada, daPessoa, ...c }): CardCal => ({ ...c, marcada: !!marcada, daPessoa: !!daPessoa, parcial: !!parcial, concluidoEm: completedAt ? diaDeEstudo(completedAt) : null, emCurso: !!atual && metaId === atual.id })),
    sessoes,
    ...(horas ? { horarios: horas } : {}),
    projecao: ciclo ? [{ data: hoje, sessoes: ciclo.hoje }, ...ciclo.futuro] : []
  })
  const primeiro = b.raw.prepare('select min(d) as d from (select min(dia_estudo) as d from study_sessions union all select min(week_start) from weekly_metas)').get() as { d: string | null }
  const revisao = b.raw.prepare("select max(scheduled_date) as d from meta_items where revisao_marcada = 1 and status = 'pendente'").get() as { d: string | null }
  return {
    hoje,
    ultimaRevisao: revisao.d,
    primeiroDia: primeiro.d && primeiro.d < hoje ? primeiro.d : hoje,
    cronograma: atual && { inicio: atual.inicio, fim: atual.fim },
    proximoEm: atual && somarDias(atual.fim, 1),
    dias
  }
}
