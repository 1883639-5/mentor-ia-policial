// SPEC 6.36 — a estatística da Arena, separada da de questões: nenhuma tela ou conta de desempenho lê o que está aqui.
import { contasDaArena, diaDeEstudo, FIRME_DIAS, MIN_RESPOSTAS, somarDias, type ContasDaArena, type RespostaDaArena } from '@pf/core-engine'
import type { Banco } from './conexao'
import { lerConfig } from './repositorios'

/** Em dias, contando hoje; null = tudo. */
export type PeriodoDaArena = 7 | 30 | null
/** `acerto` é null com poucas respostas, para a porcentagem não enganar, e quando nada ali tem acerto. */
export type LinhaDaEstatistica = { id: string | null; nome: string; vistos: number; total: number; respostas: number; acerto: number | null; poucas: boolean }
export type EstatisticaDaArena = {
  contas: ContasDaArena
  /** `noBaralho`: todos os da Arena, próprios e de baralho, menos os rascunhos */
  cards: { noBaralho: number; vistos: number; firmes: number; foraDaFila: number }
  proximos7: { dia: string; cards: number }[]
  /** card próprio conta na matéria, sem assunto; assunto do baralho sem matéria fica na de `id` null */
  materias: (LinhaDaEstatistica & { assuntos: LinhaDaEstatistica[] })[]
  /** média diária da semana acima do tempo reservado */
  passouDoTempo: { mediaMin: number; metaMin: number } | null
}

const DIA_MS = 86_400_000
const SEMANA = 7

type CardNoBanco = { id: string; materia: string | null; assunto: string | null; status: string; novo: number; dueAt: string; ultima: string | null; fora: number }
type AssuntoNoBanco = { id: string; nome: string; materia: string | null; total: number }

function linha(id: string | null, nome: string, total: number, cards: CardNoBanco[], respostas: RespostaDaArena[]): LinhaDaEstatistica {
  const { acerto, avaliadas } = contasDaArena(respostas)
  const poucas = (avaliadas || respostas.length) < MIN_RESPOSTAS
  return { id, nome, vistos: cards.filter((c) => c.ultima).length, total, respostas: respostas.length, acerto: poucas ? null : acerto, poucas }
}

const agrupar = <T>(lista: T[], chave: (x: T) => string | null): Map<string | null, T[]> => {
  const r = new Map<string | null, T[]>()
  for (const x of lista) {
    const k = chave(x)
    const grupo = r.get(k)
    if (grupo) grupo.push(x)
    else r.set(k, [x])
  }
  return r
}

export async function estatisticaDaArena(b: Banco, periodo: PeriodoDaArena, agora: string): Promise<EstatisticaDaArena> {
  const hoje = diaDeEstudo(agora)
  // o card de assunto que ficou sem matéria vai para "Sem matéria", com o assunto dele
  const cards = b.raw
    .prepare(
      `select c.id, case when a.id is null then c.discipline_id else da.id end as materia, a.id as assunto, c.status, c.novo, c.due_at as dueAt, d.excluida as fora,
              (select max(r.reviewed_at) from arena_reviews r where r.card_id = c.id) as ultima
       from arena_cards c join disciplines d on d.id = c.discipline_id
       left join baralho_cards k on k.card_id = c.id left join baralho_assuntos a on a.id = k.assunto_id
       left join disciplines da on da.id = a.discipline_id and da.excluida = 0
       where c.status not in ('rascunho', 'exportado_anki') and (d.excluida = 0 or a.id is not null)`
    )
    .all() as CardNoBanco[]
  const assuntos = b.raw
    .prepare(
      `select a.id, a.nome, d.id as materia, a.total
       from baralho_assuntos a join baralhos b on b.id = a.baralho_id left join disciplines d on d.id = a.discipline_id and d.excluida = 0
       order by b.importado_em, b.id, a.ordem`
    )
    .all() as AssuntoNoBanco[]
  const materias = b.raw.prepare('select id, nome from disciplines where excluida = 0 order by ordem').all() as { id: string; nome: string }[]

  const doCard = new Map(cards.map((c) => [c.id, c]))
  const respostas = (
    b.raw
      .prepare(
        `select r.card_id as cardId, coalesce(k.tipo, c.tipo) as tipo, r.dia_estudo as dia, r.reviewed_at as em, r.certa, r.rating as nota, r.elapsed_ms as ms, r.fora_da_conta as foraDaConta
         from arena_reviews r join arena_cards c on c.id = r.card_id left join baralho_cards k on k.card_id = c.id where r.dia_estudo >= ? order by r.id`
      )
      .all(periodo === null ? '' : somarDias(hoje, 1 - periodo)) as (Omit<RespostaDaArena, 'certa' | 'foraDaConta'> & { certa: number | null; foraDaConta: number })[]
  )
    .filter((r) => doCard.has(r.cardId))
    .map((r): RespostaDaArena => ({ ...r, certa: r.certa === null ? null : !!r.certa, foraDaConta: !!r.foraDaConta }))

  const cardsDaMateria = agrupar(cards, (c) => c.materia)
  const cardsDoAssunto = agrupar(cards, (c) => c.assunto)
  const respostasDaMateria = agrupar(respostas, (r) => doCard.get(r.cardId)!.materia)
  const respostasDoAssunto = agrupar(respostas, (r) => doCard.get(r.cardId)!.assunto)
  const assuntosDaMateria = agrupar(assuntos, (a) => a.materia)

  const naFila = cards.filter((c) => c.status === 'ativo' && !c.novo)
  // o que a fila não mostra, por a matéria dele ter saído, também não vem nos próximos dias
  const porDia = agrupar(naFila.filter((c) => !c.fora), (c) => {
    const dia = diaDeEstudo(c.dueAt)
    return dia < hoje ? hoje : dia
  })
  const totalDosAssuntos = assuntos.reduce((n, a) => n + a.total, 0)
  const proprios = (lista: CardNoBanco[]): number => lista.filter((c) => !c.assunto).length

  // study_sessions, e não as respostas: remover um baralho não apaga o tempo
  const { min } = b.raw.prepare("select coalesce(sum(duration_min), 0) as min from study_sessions where source = 'arena' and dia_estudo between ? and ?").get(somarDias(hoje, 1 - SEMANA), hoje) as { min: number }
  const mediaMin = Math.round(min / SEMANA)
  const metaMin = (await lerConfig(b)).arenaMinDia

  return {
    contas: contasDaArena(respostas),
    cards: {
      noBaralho: totalDosAssuntos + proprios(cards),
      vistos: cards.filter((c) => c.ultima).length,
      firmes: naFila.filter((c) => c.ultima && Date.parse(c.dueAt) - Date.parse(c.ultima) >= FIRME_DIAS * DIA_MS).length,
      foraDaFila: cards.filter((c) => c.status === 'suspenso').length
    },
    proximos7: Array.from({ length: SEMANA }, (_, i) => somarDias(hoje, i)).map((dia) => ({ dia, cards: porDia.get(dia)?.length ?? 0 })),
    materias: [...materias, { id: null, nome: 'Sem matéria' }].flatMap(({ id, nome }) => {
      const [daMateria, daqui] = [cardsDaMateria.get(id) ?? [], assuntosDaMateria.get(id) ?? []]
      const total = daqui.reduce((n, a) => n + a.total, 0) + proprios(daMateria)
      if (!total) return []
      return [
        {
          ...linha(id, nome, total, daMateria, respostasDaMateria.get(id) ?? []),
          assuntos: daqui.map((a) => linha(a.id, a.nome, a.total, cardsDoAssunto.get(a.id) ?? [], respostasDoAssunto.get(a.id) ?? []))
        }
      ]
    }),
    passouDoTempo: mediaMin > metaMin ? { mediaMin, metaMin } : null
  }
}
