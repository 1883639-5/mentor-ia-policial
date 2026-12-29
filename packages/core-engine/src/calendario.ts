// SPEC 4.4 — os dias do calendário: o que foi feito fica no dia em que foi feito; o que não foi, no dia previsto.
import { agruparPorMateria } from './cronograma'
import type { Formato } from './formato'
import { minutoDoDia, type Horario } from './horarios'
import type { KindItem, TipoAtividade } from './parametros'
import type { NivelReforco } from './reforcos'
import { diaDaRevisao } from './revisoes'
import { datasEntre, disponibilidadeDasDatas, inicioDaSemana, somarDias } from './tempo'
import { linhaDoTipo, type LinhaTipo, type SessaoTipada, type TipoSessao } from './tipo-sessao'

export type TipoCalendario = LinhaTipo | 'aprofundamento'
export type SituacaoCal = 'programado' | 'projecao' | 'atrasado' | 'feito' | 'parcial' | 'nao_cumprido'
export type PlacarCal = { certas: number; erradas: number; brancos: number; formato: Formato }

export type EntradaCal = {
  chave: string
  itemId: string | null
  origem: 'card' | 'avulsa' | 'simulado' | 'arena'
  tipo: TipoCalendario
  situacao: SituacaoCal
  disciplinaId: string | null
  disciplina: string | null
  topico: string | null
  titulo: string | null
  /** nulo no que não foi programado e nos dias de estudo parcial de um card que continuou em outro */
  previstoMin: number | null
  feitoMin: number
  placar: PlacarCal | null
  nivelReforco: NivelReforco | null
  expiresAt: string | null
  ordem: number
  /** revisão marcada: soma por cima do tempo do dia */
  marcada: boolean
  /** na revisão atrasada, o dia em que deveria ter sido feita */
  eraDe: string | null
  /** 6.16: selo "Seu" */
  daPessoa: boolean
  /** 6.38: já tem estudo, mas ainda falta ("30 de 60 min") */
  aberto: boolean
  /** 6.31: a hora planejada, no dia previsto; ausente sem horários fixos e nos dias passados; null = não cabe nas faixas */
  horario?: Horario | null
  /** 6.31: da primeira à última sessão do dia, só com horários fixos */
  estudado?: Horario
}

export type DiaCal = {
  data: string
  estado: 'passado' | 'hoje' | 'futuro'
  /** o dia está no cronograma em curso */
  noCronograma: boolean
  /** disponibilidade, sem a reserva da Arena */
  disponivelMin: number
  /** programado nos blocos; as revisões marcadas ficam em `revisoesMin` */
  previstoMin: number
  revisoesMin: number
  feitoMin: number
  entradas: EntradaCal[]
  /** 6.31: a hora reservada para a Arena, só com horários fixos */
  arena?: Horario
}

export type CardCal = {
  id: string
  kind: KindItem
  activityType: TipoAtividade | null
  nivelReforco: NivelReforco | null
  disciplinaId: string | null
  disciplina: string | null
  topico: string | null
  previstoMin: number
  concluidoMin: number | null
  /** dia previsto; null = bandeja */
  data: string | null
  ordem: number
  status: 'pendente' | 'concluido' | 'adiado' | 'expirado' | 'nao_cumprido'
  parcial: boolean
  expiresAt: string | null
  /** dia de estudo em que foi concluído */
  concluidoEm: string | null
  /** é do cronograma em curso */
  emCurso: boolean
  /** revisão marcada pela pessoa: não pertence a cronograma e não vence */
  marcada?: boolean
  /** 6.16: adicionado ou com a matéria trocada pela pessoa */
  daPessoa?: boolean
}

export type SessaoCal = {
  id: string
  source: string
  tipo: TipoSessao | null
  dia: string
  inicio: string
  duracaoMin: number
  itemId: string | null
  simuladoId: string | null
  simulado: string | null
  disciplinaId: string
  disciplina: string
  topico: string | null
  certas: number | null
  erradas: number | null
  brancos: number | null
  formato: Formato
}

export type ProjecaoCal = { data: string; sessoes: { itemId: string | null; disciplinaId: string; disciplina: string; topico: string | null; tipo: TipoAtividade | null; minutos: number }[] }

export type EntradaMontagem = {
  de: string
  ate: string
  hoje: string
  cronograma: { inicio: string; fim: string } | null
  /** minutos por dia da semana, segunda (0) a domingo (6) */
  disponibilidade: number[]
  arenaMinDia: number
  cards: CardCal[]
  /** todas as dos cards recebidos, mesmo fora do intervalo, e as avulsas do intervalo */
  sessoes: SessaoCal[]
  projecao: ProjecaoCal[]
  /** 6.31: a hora dos cards e da Arena; ausente sem horários fixos */
  horarios?: { cards: Map<string, Horario | null>; arena: Map<string, Horario> }
}

/** 'AAAA-MM' → semanas completas, de domingo a sábado. */
export function gradeDoMes(mes: string): { de: string; ate: string } {
  const [ano, m] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(ano!, m!, 0)).toISOString().slice(0, 10)
  return { de: inicioDaSemana(`${mes}-01`), ate: somarDias(inicioDaSemana(ultimo), 6) }
}

const VAZIA = { itemId: null, disciplinaId: null, disciplina: null, topico: null, titulo: null, previstoMin: null, feitoMin: 0, placar: null, nivelReforco: null, expiresAt: null, ordem: 0, marcada: false, eraDe: null, daPessoa: false, aberto: false }
const tipada = (s: SessaoCal): SessaoTipada => ({ source: s.source, tipo: s.tipo, temPlacar: s.certas !== null })
const minutos = (ss: SessaoCal[]) => ss.reduce((a, s) => a + s.duracaoMin, 0)

function placarDe(ss: SessaoCal[]): PlacarCal | null {
  const com = ss.filter((s) => s.certas !== null)
  if (!com.length) return null
  const soma = (f: (s: SessaoCal) => number | null) => com.reduce((a, s) => a + (f(s) ?? 0), 0)
  return { certas: soma((s) => s.certas), erradas: soma((s) => s.erradas), brancos: soma((s) => s.brancos), formato: com[0]!.formato }
}

const tipoDoCard = (c: CardCal): TipoCalendario => (c.kind === 'reinforcement' ? 'reforco' : c.kind === 'deepening' ? 'aprofundamento' : (c.activityType ?? 'sem_tipo'))
const kindDe = (t: TipoCalendario): KindItem => (t === 'reforco' ? 'reinforcement' : t === 'aprofundamento' ? 'deepening' : 'activity')

/** Da primeira à última sessão do dia; o que passa da meia-noite para em 24:00. */
function estudadoEm(ss: SessaoCal[]): Horario {
  const horas = ss.map((s) => ({ ini: minutoDoDia(s.inicio), fim: Math.min(1440, minutoDoDia(s.inicio) + s.duracaoMin) }))
  return { ini: Math.min(...horas.map((h) => h.ini)), fim: Math.max(...horas.map((h) => h.fim)) }
}

function grupos<T>(xs: T[], chave: (x: T) => string): T[][] {
  const m = new Map<string, T[]>()
  for (const x of xs) m.set(chave(x), [...(m.get(chave(x)) ?? []), x])
  return [...m.values()]
}

export function montarCalendario(e: EntradaMontagem): DiaCal[] {
  const feitas = new Map<string, (EntradaCal & { quando: string })[]>()
  const abertas = new Map<string, EntradaCal[]>()
  const marcadas = new Map<string, EntradaCal[]>() // revisões pendentes, depois dos blocos
  const guardar = <T>(m: Map<string, T[]>, dia: string, x: T) => void m.set(dia, [...(m.get(dia) ?? []), x])
  const cards = new Map(e.cards.map((c) => [c.id, c]))
  // a hora planejada é do dia previsto: o card feito em outro dia mostra só a de quando foi estudado
  const horarioEm = (c: CardCal, dia: string) => (c.data === dia && e.horarios?.cards.has(c.id) ? { horario: e.horarios.cards.get(c.id)! } : {})
  const estudado = (ss: SessaoCal[]) => (e.horarios ? { estudado: estudadoEm(ss) } : {})
  const sessoes = [...e.sessoes].sort((a, b) => a.inicio.localeCompare(b.inicio))

  const avulsas: SessaoCal[] = []
  const doCard = new Map<string, SessaoCal[]>()
  for (const s of sessoes) {
    if (s.simuladoId || s.source === 'arena') continue
    if (s.itemId && cards.has(s.itemId)) guardar(doCard, s.itemId, s)
    else avulsas.push(s)
  }

  for (const c of [...e.cards].sort((a, b) => a.ordem - b.ordem)) {
    const base = { ...VAZIA, chave: `c:${c.id}`, itemId: c.id, origem: 'card' as const, tipo: tipoDoCard(c), disciplinaId: c.disciplinaId, disciplina: c.disciplina, topico: c.topico, nivelReforco: c.nivelReforco, expiresAt: c.expiresAt, marcada: !!c.marcada, daPessoa: !!c.daPessoa }
    const concluido = c.status === 'concluido'
    const dias = grupos(doCard.get(c.id) ?? [], (s) => s.dia)
    dias.forEach((ss, i) => {
      const { dia, inicio } = ss[0]!
      const ultimo = concluido && i === dias.length - 1
      const noDiaPrevisto = !concluido && c.data === dia // o que falta é do mesmo dia: uma entrada só
      guardar(feitas, dia, { ...base, situacao: ultimo && !c.parcial ? 'feito' : 'parcial', previstoMin: ultimo || noDiaPrevisto ? c.previstoMin : null, feitoMin: minutos(ss), aberto: noDiaPrevisto && c.status === 'pendente', placar: placarDe(ss), ...horarioEm(c, dia), ...estudado(ss), quando: inicio })
    })
    if (concluido) {
      const dia = c.concluidoEm ?? c.data
      if (!dias.length && dia) guardar(feitas, dia, { ...base, situacao: c.parcial ? 'parcial' : 'feito', previstoMin: c.previstoMin, feitoMin: c.concluidoMin ?? c.previstoMin, ...horarioEm(c, dia), quando: dia })
    } else if (c.marcada) {
      if (c.status !== 'pendente' || !c.data) continue
      const { dia, atrasada } = diaDaRevisao(c.data, e.hoje)
      guardar(marcadas, dia, { ...base, situacao: atrasada ? 'atrasado' : 'programado', previstoMin: c.previstoMin, eraDe: atrasada ? c.data : null })
    } else if (c.data && !dias.some((ss) => ss[0]!.dia === c.data)) {
      const perdido = c.status === 'expirado' || c.status === 'nao_cumprido'
      const situacao = perdido || (c.data < e.hoje && !c.emCurso) ? 'nao_cumprido' : c.data < e.hoje ? 'atrasado' : 'programado'
      guardar(abertas, c.data, { ...base, situacao, previstoMin: Math.max(0, c.previstoMin - (c.concluidoMin ?? 0)), ...horarioEm(c, c.data) })
    }
  }
  for (const s of avulsas)
    guardar(feitas, s.dia, { ...VAZIA, chave: `s:${s.id}`, origem: 'avulsa', tipo: linhaDoTipo(tipada(s)), situacao: 'feito', disciplinaId: s.disciplinaId, disciplina: s.disciplina, topico: s.topico, feitoMin: s.duracaoMin, placar: placarDe([s]), ...estudado([s]), quando: s.inicio })
  for (const ss of grupos(sessoes.filter((s) => s.simuladoId), (s) => `${s.simuladoId}:${s.dia}`))
    guardar(feitas, ss[0]!.dia, { ...VAZIA, chave: `sim:${ss[0]!.simuladoId}`, origem: 'simulado', tipo: 'simulado', situacao: 'feito', titulo: ss[0]!.simulado, feitoMin: minutos(ss), placar: placarDe(ss), ...estudado(ss), quando: ss[0]!.inicio })
  for (const ss of grupos(sessoes.filter((s) => s.source === 'arena'), (s) => s.dia))
    guardar(feitas, ss[0]!.dia, { ...VAZIA, chave: 'arena', origem: 'arena', tipo: 'arena', situacao: 'feito', feitoMin: minutos(ss), ...estudado(ss), quando: ss[0]!.inicio })
  for (const p of e.projecao)
    p.sessoes.forEach((s, k) =>
      guardar(abertas, p.data, { ...VAZIA, chave: `p:${k}`, itemId: s.itemId, origem: 'card', tipo: s.tipo ?? 'sem_tipo', situacao: 'projecao', disciplinaId: s.disciplinaId, disciplina: s.disciplina, topico: s.topico, previstoMin: s.minutos })
    )

  const datas = datasEntre(e.de, e.ate)
  const livres = disponibilidadeDasDatas(e.disponibilidade, datas)
  return datas.map((data, i) => {
    const doDia = (feitas.get(data) ?? []).sort((a, b) => a.quando.localeCompare(b.quando)).map(({ quando: _q, ...x }) => x)
    const emSequencia = agruparPorMateria((abertas.get(data) ?? []).map((x) => ({ x, disciplinaId: x.disciplinaId, kind: kindDe(x.tipo) }))).map((g) => g.x)
    const revisoes = (marcadas.get(data) ?? []).sort((a, b) => (a.eraDe ?? data).localeCompare(b.eraDe ?? data))
    const blocos = [...doDia, ...emSequencia]
    // 6.31: com hora, a ordem é a da hora, e não a da matéria; o que não tem nenhuma vai para o fim
    const inicio = (x: EntradaCal) => x.horario?.ini ?? x.estudado?.ini ?? Infinity
    if (blocos.some((x) => x.horario !== undefined)) blocos.sort((a, b) => (inicio(a) === inicio(b) ? 0 : inicio(a) - inicio(b)))
    const entradas = [...blocos, ...revisoes].map((x, ordem) => ({ ...x, ordem }))
    const arena = e.horarios?.arena.get(data)
    return {
      data,
      estado: data < e.hoje ? 'passado' : data === e.hoje ? 'hoje' : 'futuro',
      noCronograma: !!e.cronograma && data >= e.cronograma.inicio && data <= e.cronograma.fim,
      disponivelMin: Math.max(0, livres[i]! - e.arenaMinDia),
      previstoMin: entradas.reduce((a, x) => a + (x.marcada ? 0 : (x.previstoMin ?? 0)), 0),
      revisoesMin: entradas.reduce((a, x) => a + (x.marcada ? (x.previstoMin ?? 0) : 0), 0),
      feitoMin: entradas.reduce((a, x) => a + x.feitoMin, 0),
      entradas,
      ...(arena ? { arena } : {})
    }
  })
}
