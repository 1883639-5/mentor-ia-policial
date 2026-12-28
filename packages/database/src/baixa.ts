// SPEC 6.38: baixa automática. O estudo gravado sem bloco escolhido conclui o que estava previsto para a mesma matéria.
import { eq } from 'drizzle-orm'
import { diaDeEstudo, planejarBaixa, TIPOS_ATIVIDADE, type TipoAtividade } from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm, ordemDepoisDosDoDia } from './cronograma'
import { uuidv7 } from './ids'
import { avaliarModoAtraso } from './motor'
import { avancarSeFechada, passarSobraDoEstudo, reabrirCard, sobraMexida, type Linha } from './planejamento'
import { planejamentoAtivo } from './plano'
import { lerConfig, salvarConfig } from './repositorios'
import { studySessions } from './schema'

/** `data`: o dia do bloco; nula na sessão do Ciclo. */
export type BlocoBaixado = { itemId: string; disciplina: string; topicoId: string | null; topico: string | null; data: string | null; concluido: boolean; feitoMin: number; previstoMin: number }
/** `sessaoIds`: o estudo pode ter sido dividido entre blocos; a primeira é a sessão original. */
export type Baixa = { sessaoIds: string[]; blocos: BlocoBaixado[] }

const lerCard = (b: Banco, id: string): Linha => b.raw.prepare('select * from meta_items where id = ?').get(id) as Linha

/** Os blocos que o estudo pode concluir: os do dia dele e, no Ciclo, as sessões que faltam na volta e já existiam naquele dia. */
async function candidatos(b: Banco, s: typeof studySessions.$inferSelect, blocoId: string | null): Promise<Linha[]> {
  const plano = await planejamentoAtivo(b)
  const linhas = b.raw
    .prepare(
      `select * from meta_items
        where kind = 'activity' and revisao_marcada = 0 and status in ('pendente', 'adiado', 'nao_cumprido') and discipline_id = ?
          and (desafio_id is null or activity_type = ?)
          and (id = ? or (volta is null and scheduled_date = ?) or volta = ?)
        order by volta is not null, day_order, id`
    )
    .all(s.disciplineId, s.tipo, blocoId, s.diaEstudo, plano?.modo === 'ciclo' ? plano.voltaAtual : null) as (Linha & { created_at: string })[]
  return linhas.filter((l) => l.id === blocoId || l.volta === null || diaDeEstudo(l.created_at) <= s.diaEstudo)
}

/** Null = não há bloco para ele, e o estudo fica avulso. `blocoId`: o bloco pelo qual o cronômetro foi aberto. */
export async function baixarEstudo(b: Banco, sessaoId: string, agora: string, blocoId: string | null = null): Promise<Baixa | null> {
  const [s] = await b.orm.select().from(studySessions).where(eq(studySessions.id, sessaoId))
  if (!s || s.metaItemId || s.durationMin <= 0 || s.source === 'simulado' || s.source === 'arena' || s.tipo === 'reforco') return null
  const cards = await candidatos(b, s, blocoId)
  const partes = planejarBaixa(
    { topicoId: s.topicId, tipo: s.tipo, minutos: s.durationMin, temPlacar: s.correct !== null, blocoId },
    cards.map((c, ordem) => ({ id: c.id, topicoId: c.topic_id, tipo: c.activity_type!, previstoMin: c.duration_min, feitoMin: c.concluido_min ?? 0, ordem }))
  )
  if (partes.length === 0) return null

  const fim = new Date(Math.min(Date.parse(agora), Date.parse(s.startedAt) + s.durationMin * 60_000)).toISOString()
  const diaFim = diaDeEstudo(fim)
  const sessaoIds: string[] = []
  const blocos: BlocoBaixado[] = []
  let noCiclo = false
  await b.transacao(async () => {
    for (const [i, parte] of partes.entries()) {
      const card = cards.find((c) => c.id === parte.blocoId)!
      if (card.volta !== null) noCiclo = true
      const id = i === 0 ? s.id : uuidv7(Date.parse(agora) + i)
      sessaoIds.push(id)
      if (i === 0) await b.orm.update(studySessions).set({ metaItemId: card.id, durationMin: parte.minutos }).where(eq(studySessions.id, id))
      else await b.orm.insert(studySessions).values({ ...s, id, metaItemId: card.id, durationMin: parte.minutos })

      const feito = (card.concluido_min ?? 0) + parte.minutos
      if (parte.conclui) {
        const topico = s.topicId ?? card.topic_id
        // só o Estudo livre muda de tipo: o previsto do Mentor continua o que era
        const tipo = card.activity_type === 'livre' && TIPOS_ATIVIDADE.includes(s.tipo as TipoAtividade) ? s.tipo : card.activity_type
        const ordem = card.volta === null && !card.scheduled_date ? ordemDepoisDosDoDia(b, diaFim) : null
        b.raw
          .prepare("update meta_items set status = 'concluido', parcial = 0, concluido_min = ?, completed_at = ?, scheduled_date = coalesce(scheduled_date, ?), day_order = coalesce(?, day_order), topic_id = ?, activity_type = ?, antes_da_baixa_json = ? where id = ?")
          .run(feito, fim, diaFim, ordem, topico, tipo, JSON.stringify({ tipo: card.activity_type, topicoId: card.topic_id }), card.id)
        passarSobraDoEstudo(b, card.id)
      } else b.raw.prepare('update meta_items set concluido_min = ? where id = ?').run(feito, card.id)

      const nomes = b.raw.prepare('select d.nome as disciplina, t.id as topicoId, t.titulo as topico from meta_items m join disciplines d on d.id = m.discipline_id left join topics t on t.id = m.topic_id where m.id = ?').get(card.id) as { disciplina: string; topicoId: string | null; topico: string | null }
      blocos.push({ itemId: card.id, ...nomes, data: card.volta === null ? (card.scheduled_date ?? diaFim) : null, concluido: parte.conclui, feitoMin: feito, previstoMin: card.duration_min })
    }
  })
  if (noCiclo) await avancarSeFechada(b, agora)
  await avaliarModoAtraso(b, agora)
  return { sessaoIds, blocos }
}

/** Uma vez só, depois da atualização: os estudos do cronograma em curso que ficaram sem baixa. No Ciclo não, porque as sessões não têm data. */
export async function baixarEstudosAnteriores(b: Banco, agora: string): Promise<void> {
  if ((await lerConfig(b)).baixaRetroativa !== null) return
  const hoje = diaDeEstudo(agora)
  const atual = (await planejamentoAtivo(b))?.modo === 'ciclo' ? null : await cronogramaEm(b, hoje)
  const estudos = atual
    ? (b.raw.prepare('select id from study_sessions where meta_item_id is null and dia_estudo between ? and ? order by started_at, id').all(atual.inicio, hoje) as { id: string }[])
    : []
  const concluidos = new Set<string>()
  for (const s of estudos) for (const x of (await baixarEstudo(b, s.id, agora))?.blocos ?? []) if (x.concluido) concluidos.add(x.itemId)
  await salvarConfig(b, { baixaRetroativa: concluidos.size || -1 })
}

/** A sessão reaberta é de uma volta que já fechou: a seguinte, sem estudo, sai; com estudo, a sessão entra no começo dela. */
async function devolverAVolta(b: Banco, itemId: string): Promise<void> {
  const plano = await planejamentoAtivo(b)
  const volta = lerCard(b, itemId).volta
  if (volta === null || plano?.modo !== 'ciclo' || volta >= plano.voltaAtual) return
  const comEstudo = b.raw.prepare("select 1 from meta_items where volta > ? and (status = 'concluido' or coalesce(concluido_min, 0) > 0)").get(volta)
  if (comEstudo) {
    b.raw.prepare('update meta_items set volta = ?, day_order = (select min(day_order) - 1 from meta_items where volta = ?) where id = ?').run(plano.voltaAtual, plano.voltaAtual, itemId)
    return
  }
  b.raw.prepare('delete from meta_items where volta > ?').run(volta)
  b.raw.prepare('update planejamentos set volta_atual = ? where id = ?').run(volta, plano.id)
}

/** "Não era esse": o bloco volta a aberto, e o estudo fica avulso, com as partes juntas de novo. */
export async function desfazerBaixaDoEstudo(b: Banco, sessaoIds: string[], agora: string): Promise<void> {
  const marcas = sessaoIds.map(() => '?').join(', ')
  const sessoes = b.raw
    .prepare(`select id, meta_item_id as item, duration_min as min, started_at || '|' || created_at || '|' || discipline_id as estudo from study_sessions where id in (${marcas}) and meta_item_id is not null order by id`)
    .all(...sessaoIds) as { id: string; item: string; min: number; estudo: string }[]
  await b.transacao(async () => {
    for (const s of sessoes) {
      const card = lerCard(b, s.item)
      if (card.kind !== 'activity' || card.revisao_marcada) throw new Error('Reforço e revisão marcada não se desligam do estudo: desfaça o registro.')
      if (sobraMexida(b, card.id)) throw new Error('A sobra deste bloco já foi movida ou registrada: desfaça isso antes.')
      const feito = Math.max(0, (card.concluido_min ?? 0) - s.min) || null
      if (card.status === 'concluido') {
        reabrirCard(b, card, feito, agora)
        await devolverAVolta(b, card.id)
      } else b.raw.prepare('update meta_items set concluido_min = ? where id = ?').run(feito, card.id)
      b.raw.prepare('update study_sessions set meta_item_id = null where id = ?').run(s.id)
    }
    const primeira = new Map<string, string>()
    for (const s of sessoes) {
      const dona = primeira.get(s.estudo)
      if (!dona) {
        primeira.set(s.estudo, s.id)
        continue
      }
      b.raw.prepare('update study_sessions set duration_min = duration_min + ? where id = ?').run(s.min, dona)
      b.raw.prepare('delete from study_sessions where id = ?').run(s.id)
    }
  })
  await avaliarModoAtraso(b, agora)
}
