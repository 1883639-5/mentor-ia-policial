// SPEC 6.31 — Horários fixos: as faixas de estudo ficam em `settings`, a soma delas em `availability`, e a hora de cada
// card é sempre calculada das faixas e da ordem do dia. Trocar dois de lugar fica em motor.ts, junto da trava didática.
import { FUSO, descontar, datasEntre, diaDaSemana, diaDeEstudo, encaixar, minutoDoDia, separarArena, somaDasFaixas, validarFaixas, type Faixa, type Horario, type Horarios, type KindItem, type TipoAtividade, type Unidade } from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm, PROTEGIDO } from './cronograma'
import { planejamentoAtivo } from './plano'
import { gravarConfig, gravarDisponibilidade, lerConfig, lerDisponibilidade, validarMinutos } from './repositorios'

/** `minutos`: a disponibilidade de cada dia, 0 = segunda; com os horários ligados, é a soma das faixas. */
export type Tempo = Horarios & { minutos: number[] }

export async function lerTempo(b: Banco): Promise<Tempo> {
  return { ...(await lerConfig(b)).horarios, minutos: await lerDisponibilidade(b) }
}

/** Confere o que chegou e devolve os minutos de cada dia. Desligado, as faixas só ficam guardadas. */
export function minutosDoTempo(t: Tempo): number[] {
  if (t.faixas.length !== 7) throw new Error('Informe as faixas dos 7 dias.')
  if (!t.ativo) {
    validarMinutos(t.minutos)
    return t.minutos
  }
  for (const f of t.faixas) {
    const erro = validarFaixas(f)
    if (erro) throw new Error(erro)
  }
  if (t.faixas.every((f) => f.length === 0)) throw new Error('Ponha pelo menos uma faixa.')
  return t.faixas.map(somaDasFaixas)
}

/** Vale na hora. `semHorario`: blocos por fazer, de hoje até o fim do cronograma, que não cabem nas faixas novas. */
export async function salvarTempo(b: Banco, t: Tempo, agora: string): Promise<{ semHorario: number }> {
  const minutos = minutosDoTempo(t)
  await b.transacao(async () => {
    await gravarDisponibilidade(b, minutos)
    await gravarConfig(b, { horarios: { ativo: t.ativo, faixas: t.faixas } })
  })
  const hoje = diaDeEstudo(agora)
  const atual = await cronogramaEm(b, hoje)
  const horas = atual && (await horasDosCards(b, hoje, atual.fim, agora))
  if (!horas) return { semHorario: 0 }
  const fora = lerLinhas(b, hoje, atual.fim).filter((l) => l.status === 'pendente' && !l.extra && horas.cards.get(l.id) === null)
  return { semHorario: new Set(fora.map((l) => l.grupo ?? l.id)).size }
}

// ---------- a hora de cada card ----------

type Linha = {
  id: string
  data: string
  kind: KindItem
  tipo: TipoAtividade | null
  topicoId: string | null
  duracaoMin: number
  concluidoMin: number | null
  parcial: number
  status: string
  grupo: number | null
  extra: number
  expiresAt: string | null
  criadoEm: string
  concluidoEm: string | null
  /** continuação, card de falso domínio ou de desafio: refazer não o troca por outro */
  protegido: number
  geradaEm: string | null
  ordem: number
}

/** Os cards que ocupam faixa, na ordem de cada dia: sem as revisões marcadas (6.4) e sem os do Ciclo (6.17). */
const lerLinhas = (b: Banco, de: string, ate: string): Linha[] =>
  b.raw
    .prepare(
      `select m.id, m.scheduled_date as data, m.kind, m.activity_type as tipo, m.topic_id as topicoId, m.duration_min as duracaoMin, m.concluido_min as concluidoMin, m.parcial, m.status, m.grupo,
              m.extra, m.expires_at as expiresAt, m.created_at as criadoEm, m.completed_at as concluidoEm, ${PROTEGIDO} as protegido, w.gerada_em as geradaEm, m.day_order as ordem
         from meta_items m left join weekly_metas w on w.id = m.meta_id
        where m.scheduled_date between ? and ? and m.status <> 'adiado' and m.revisao_marcada = 0 and m.volta is null
        order by m.scheduled_date, m.day_order, m.id`
    )
    .all(de, ate) as Linha[]

const ehEstudo = (l: Linha): boolean => l.kind === 'activity' && (l.tipo === 'teoria' || l.tipo === 'mapeamento' || l.tipo === 'lei_seca')

/** O minuto do instante, para cima, de 5 em 5. */
const proximoPasso = (instante: string): number => Math.ceil(minutoDoDia(instante, FUSO) / 5) * 5

/** A duração inteira, e não o que falta: registrar uma parte não muda a hora dos outros. */
function minutosDe(l: Linha, doDia: Linha[]): number {
  // 6.20: o que sobrou do estudo terminado antes já passou para as questões do bloco
  const passou = l.grupo !== null && ehEstudo(l) && l.status === 'concluido' && !l.parcial && l.concluidoMin !== null && doDia.some((q) => q.grupo === l.grupo && q.tipo === 'questoes' && (q.concluidoEm === null || q.concluidoEm >= l.concluidoEm!))
  return passou ? Math.min(l.duracaoMin, l.concluidoMin!) : l.duracaoMin
}

/** O que foi criado ou posto no dia hoje não começa antes disso. */
function desdeDe(l: Linha): number {
  const instantes = [l.criadoEm]
  // refazer só troca de lugar o reforço e o card protegido; um bloco comum que ficou já estava feito, e desfazê-lo não muda a hora dele
  const replanejado = l.kind === 'reinforcement' || !!l.protegido
  if (l.geradaEm && replanejado && !(l.status === 'concluido' && l.concluidoEm !== null && l.concluidoEm < l.geradaEm)) instantes.push(l.geradaEm)
  return Math.max(0, ...instantes.filter((t) => diaDeEstudo(t) === l.data).map(proximoPasso))
}

/** A hora de cada card de um dia (null = não coube). `livres`: as faixas do dia, sem a Arena. */
function horasDoDia(doDia: Linha[], livres: Faixa[], prereqs: Map<string, string[]>): Map<string, Horario | null> {
  const maior = Math.max(0, ...livres.map(([ini, fim]) => fim - ini))
  const min = new Map(doDia.map((l) => [l.id, minutosDe(l, doDia)]))
  const total = (ls: Linha[]) => ls.reduce((a, l) => a + min.get(l.id)!, 0)

  // os cards seguidos do mesmo bloco ficam juntos, se couberem em alguma faixa
  const blocos: Linha[][] = []
  for (const l of doDia) {
    const ultimo = blocos.at(-1)
    if (ultimo && l.grupo !== null && ultimo[0]!.grupo === l.grupo) ultimo.push(l)
    else blocos.push([l])
  }
  const juntos = blocos.flatMap((ls) => (total(ls) > maior ? ls.map((l) => [l]) : [ls]))

  const estudoDe = new Map<string, string[]>()
  for (const ls of juntos) for (const l of ls) if (l.topicoId && ehEstudo(l)) estudoDe.set(l.topicoId, [...(estudoDe.get(l.topicoId) ?? []), ls[0]!.id])

  const unidades = juntos.map((ls): Unidade => {
    const [l] = ls as [Linha, ...Linha[]]
    const antes = ls.flatMap((x) => (x.kind === 'activity' && x.topicoId ? [...(ehEstudo(x) ? [] : [x.topicoId]), ...(prereqs.get(x.topicoId) ?? [])] : []))
    return {
      id: l.id,
      min: total(ls),
      reforco: l.kind === 'reinforcement',
      extra: !!l.extra,
      desde: Math.max(...ls.map(desdeDe)),
      ...(l.kind === 'reinforcement' && l.expiresAt && diaDeEstudo(l.expiresAt) === l.data ? { ate: minutoDoDia(l.expiresAt, FUSO) } : {}),
      depois: antes.flatMap((t) => estudoDe.get(t) ?? []).filter((id) => id !== l.id)
    }
  })

  const horas = encaixar(unidades, livres)
  const r = new Map<string, Horario | null>()
  for (const ls of juntos) {
    const h = horas.get(ls[0]!.id) ?? null
    let ini = h?.ini ?? 0
    for (const l of ls) {
      r.set(l.id, h && { ini, fim: ini + min.get(l.id)! })
      ini += min.get(l.id)!
    }
  }
  return r
}

function lerPrereqs(b: Banco): Map<string, string[]> {
  const r = new Map<string, string[]>()
  for (const x of b.raw.prepare('select topic_id as t, prereq_id as r from topic_prereqs').all() as { t: string; r: string }[]) r.set(x.t, [...(r.get(x.t) ?? []), x.r])
  return r
}

function porData(linhas: Linha[]): Map<string, Linha[]> {
  const r = new Map<string, Linha[]>()
  for (const l of linhas) r.set(l.data, [...(r.get(l.data) ?? []), l])
  return r
}

/**
 * A hora dos cards e da Arena, de hoje em diante (o dia passado não entra). Null com os horários desligados ou no
 * Ciclo. É a única conta de horas do app: Semana, calendário, Hoje e o painel do bloco leem daqui.
 * `ensaio`: a posição de cada card numa ordem que ainda não foi gravada (a troca de horário).
 */
export async function horasDosCards(b: Banco, de: string, ate: string, agora: string, ensaio?: Map<string, number>): Promise<{ cards: Map<string, Horario | null>; arena: Map<string, Horario> } | null> {
  const cfg = await lerConfig(b)
  if (!cfg.horarios.ativo || (await planejamentoAtivo(b))?.modo === 'ciclo') return null
  const cards = new Map<string, Horario | null>()
  const arena = new Map<string, Horario>()
  const hoje = diaDeEstudo(agora)
  const inicio = de > hoje ? de : hoje
  if (inicio > ate) return { cards, arena }
  const lidas = lerLinhas(b, inicio, ate)
  if (ensaio) lidas.sort((x, y) => (ensaio.get(x.id) ?? x.ordem) - (ensaio.get(y.id) ?? y.ordem) || (x.id < y.id ? -1 : 1))
  const linhas = porData(lidas)
  const prereqs = lerPrereqs(b)
  for (const data of datasEntre(inicio, ate)) {
    const dia = separarArena(cfg.horarios.faixas[diaDaSemana(data)] ?? [], cfg.arenaMinDia)
    if (dia.arena) arena.set(data, dia.arena)
    for (const [id, h] of horasDoDia(linhas.get(data) ?? [], dia.livres, prereqs)) cards.set(id, h)
  }
  return { cards, arena }
}

/**
 * O tempo livre de cada data para o gerador (6.4): as faixas sem a Arena, sem os cards que refazer não tira e, hoje, só
 * o que resta. `tempo`: as faixas ainda não salvas, na prévia. Undefined com os horários desligados.
 */
export async function livresDasDatas(b: Banco, datas: string[], agora: string, tempo?: Horarios): Promise<Record<string, Faixa[]> | undefined> {
  const cfg = await lerConfig(b)
  const { ativo, faixas } = tempo ?? cfg.horarios
  if (!ativo) return undefined
  if (datas.length === 0) return {}
  const hoje = diaDeEstudo(agora)
  const ordenadas = [...datas].sort()
  // os que saem ou são replanejados não ocupam; os do mentor cedem o lugar
  const ficam = lerLinhas(b, ordenadas[0]!, ordenadas.at(-1)!).filter((l) => !l.extra && (l.status !== 'pendente' || (!!l.protegido && l.kind !== 'reinforcement')))
  const linhas = porData(ficam.map((l) => (l.status === 'pendente' ? { ...l, geradaEm: agora } : l)))
  const prereqs = lerPrereqs(b)
  return Object.fromEntries(
    datas.map((data) => {
      const { livres } = separarArena(faixas[diaDaSemana(data)] ?? [], cfg.arenaMinDia)
      const ocupados = [...horasDoDia(linhas.get(data) ?? [], livres, prereqs).values()].filter((h) => h !== null)
      return [data, data < hoje ? [] : descontar(livres, ocupados, data === hoje ? proximoPasso(agora) : 0)]
    })
  )
}
