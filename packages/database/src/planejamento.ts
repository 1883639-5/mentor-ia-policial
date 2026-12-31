// SPEC 6.15 a 6.18 e 6.20 — card aberto, planejamento (Ciclo ou Cronograma) e conteúdo escolhido pelo Mentor.
import { eq } from 'drizzle-orm'
import {
  blocosDoFluxo,
  duracoesDoBloco,
  blocosDoPeriodo,
  blocosSemDia,
  MENTORES,
  DIAS_CRONOGRAMA,
  blocoValido,
  FATIA_EXTRAS,
  calcularVolta,
  datasEntre,
  diaDeEstudo,
  disponibilidadeDasDatas,
  estornarRegistro,
  fluxoDeSessoes,
  inicioDaSemana,
  motivosDoBloco,
  montarSequenciaVolta,
  pesosComFatia,
  prioridadeDisciplina,
  projetarCiclo,
  registrarNoCiclo,
  registrarParcial,
  somarDias,
  verificarTrava,
  BLOCO_MIN,
  type ConteudoPlano,
  type Incidencia,
  type ModoPlano,
  type Parametros,
  type SessaoCiclo,
  type SessaoGuardada,
  estadoReforco,
  type NivelReforco,
  type TipoAtividade,
  type TipoSessao,
  type PedidoRevisoes,
  normalizarAnotacao,
  type Anotacao,
  type AnotacaoGravada
} from '@pf/core-engine'
import { colunasDaAnotacao } from './anotacao'
import type { Banco } from './conexao'
import { gerarAvaliacaoPendente } from './avaliacao'
import { cronogramaEm, encerrarCronograma, ordemDepoisDosDoDia, PROTEGIDO, statusReaberto } from './cronograma'
import { horasDosCards, livresDasDatas, minutosDoTempo, salvarTempo, type Tempo } from './horarios'
import { uuidv7 } from './ids'
import { avaliarModoAtraso, comAlternancia, comHorario, contextoTrava, disciplinasComPeso, gerarMetaSemanal, lerItemSemana, lerSemana, minutosDoLimite, parametrosDe, proximoSemAssunto, semASessao, semAssuntoAtivo, topicosParaMeta, valeNaTrava, verificarPrazos, type ItemSemana, type Recusa, type Semana, type StatusItem } from './motor'
import { atualizarOrdemGuardada, planejamentoAtivo, type Planejamento } from './plano'
import { apagarRevisoesDaSessao, darBaixa, desfazerBaixa, inserirRevisoes, recusarMarcada, revisoesDaSessao } from './revisoes'
import { lerConfig, lerDisponibilidade, salvarConfig, validarDuracao, validarNaoFuturo } from './repositorios'
import { metaItems, planejamentos, studySessions } from './schema'


const ESTUDO: string[] = ['teoria', 'mapeamento', 'lei_seca']

export type Linha = {
  id: string
  meta_id: string | null
  kind: 'activity' | 'reinforcement' | 'deepening'
  activity_type: TipoAtividade | null
  discipline_id: string | null
  topic_id: string | null
  duration_min: number
  scheduled_date: string | null
  day_order: number
  status: StatusItem
  concluido_min: number | null
  parcial: number
  origem_item_id: string | null
  volta: number | null
  grupo: number | null
  infracao: number
  completed_at: string | null
  expires_at: string | null
  revisao_marcada: number
  origem_session_id: string | null
  /** 6.38: concluído pela baixa automática; o tipo e o tópico de antes */
  antes_da_baixa_json: string | null
}

/** O card ainda pode receber estudo: o não cumprido também (6.16). */
const aberto = (l: Linha): boolean => l.status === 'pendente' || l.status === 'adiado' || l.status === 'nao_cumprido'

const exigirLinha = (b: Banco, id: string): Linha => {
  const l = b.raw.prepare('select * from meta_items where id = ?').get(id) as Linha | undefined
  if (!l) throw new Error('Card não encontrado.')
  return l
}

/** Questões pendentes do mesmo bloco (6.20). */
const questoesDoBloco = (b: Banco, l: Linha) =>
  l.grupo === null ? undefined : (b.raw.prepare("select id, duration_min as dur from meta_items where grupo = ? and id <> ? and activity_type = 'questoes' and status = 'pendente' order by day_order limit 1").get(l.grupo, l.id) as { id: string; dur: number } | undefined)

/** 6.20: estudo concluído com "terminei" antes do previsto passa os minutos que sobraram para as questões do mesmo bloco. */
export function passarSobraDoEstudo(b: Banco, itemId: string): void {
  const l = exigirLinha(b, itemId)
  if (l.kind !== 'activity' || !l.activity_type || !ESTUDO.includes(l.activity_type) || l.status !== 'concluido' || l.parcial) return
  const falta = l.duration_min - (l.concluido_min ?? 0)
  const q = questoesDoBloco(b, l)
  if (falta > 0 && q) b.raw.prepare('update meta_items set duration_min = duration_min + ? where id = ?').run(falta, q.id)
}

// ───────────────────────── 6.18 Incidência ─────────────────────────

/** Ajuste do usuário para a incidência de um tópico; null volta a valer a do dossiê. */
export async function definirIncidencia(b: Banco, topicoId: string, nivel: Incidencia | null): Promise<void> {
  const r = b.raw.prepare('update topics set incidencia_usuario = ? where id = ?').run(nivel, topicoId)
  if (!r.changes) throw new Error('Tópico não encontrado.')
}

// ───────────────────────── 6.16 Planejamento ─────────────────────────

/** `s`: com a fatia das extras, entre as matérias do planejamento; fora dele, a prioridade s(d). `assuntos`: quantos tópicos tem */
export type DisciplinaPlano = { id: string; nome: string; itens: number; nivel: number; w: number; s: number; ativa: boolean; extra: boolean; assuntos: number }
export type PlanejamentoLido = {
  ativo: Planejamento | null
  disciplinas: DisciplinaPlano[]
  /** `dias`: a duração guardada, que vale para o próximo cronograma */
  padrao: { modo: ModoPlano; conteudo: ConteudoPlano; dias: number }
  /** minutos por dia (seg–dom) e a reserva da Arena, para o exemplo do passo Blocos (6.20) */
  disponibilidade: number[]
  arenaMinDia: number
  /** 6.31: o plano deixa tempo para a Arena */
  arenaReserva: boolean
  /** % do tempo para as extras: a do planejamento ativo, ou o padrão */
  fatiaExtras: number
}

type MateriaComPeso = Awaited<ReturnType<typeof disciplinasComPeso>>[number]

/** O peso de cada matéria do planejamento na divisão do tempo: s(d), com a fatia para as extras. */
const pesosDoPlano = (ds: MateriaComPeso[], disciplinas: string[], fatia: number, p: Parametros): Map<string, number> =>
  new Map(
    pesosComFatia(
      ds.filter((d) => disciplinas.includes(d.id)),
      fatia,
      p
    ).map((x) => [x.id, x.s])
  )

export async function lerPlanejamento(b: Banco, _agora: string): Promise<PlanejamentoLido> {
  const ativo = await planejamentoAtivo(b)
  const p = await parametrosDe(b)
  const cfg = await lerConfig(b)
  const ds = await disciplinasComPeso(b)
  const fatiaExtras = ativo?.fatiaExtras ?? FATIA_EXTRAS.padrao
  const pesos = pesosDoPlano(ds, ativo?.disciplinas ?? ds.map((d) => d.id), fatiaExtras, p)
  const assuntos = new Map((b.raw.prepare('select discipline_id as id, count(*) as n from topics where excluido_em is null group by 1').all() as { id: string; n: number }[]).map((x) => [x.id, x.n]))
  const itens = new Map((b.raw.prepare('select id, itens_estimados as n from disciplines').all() as { id: string; n: number }[]).map((x) => [x.id, x.n]))
  return {
    ativo,
    padrao: { modo: 'cronograma', conteudo: 'mentor', dias: cfg.diasCronograma },
    disponibilidade: await lerDisponibilidade(b),
    arenaMinDia: cfg.arenaMinDia,
    arenaReserva: cfg.arenaReserva,
    fatiaExtras,
    disciplinas: ds
      .map((d) => ({ id: d.id, nome: d.nome, itens: itens.get(d.id) ?? 0, nivel: d.nivel, w: d.w, s: pesos.get(d.id) ?? prioridadeDisciplina(d, p), ativa: !ativo || ativo.disciplinas.includes(d.id), extra: d.extra, assuntos: assuntos.get(d.id) ?? 0 }))
      .sort((x, y) => y.s - x.s || y.w - x.w || x.id.localeCompare(y.id))
  }
}

export type EntradaPlanejamento = {
  modo: ModoPlano
  conteudo: ConteudoPlano
  disciplinas: string[]
  voltaMin?: Record<string, number>
  /** 6.16: Cronograma: blocos por matéria; ausente = pela prioridade */
  blocos?: Record<string, number>
  /** 6.20: duração do bloco (min); ausente = 60 como antes */
  blocoMin?: number | null
  /** 6.20: máximo de matérias por dia; ausente/null = sem limite */
  maxMateriasDia?: number | null
  /** 6.16: dias do cronograma (7 a 30); ausente = a duração guardada */
  dias?: number
  /** 6.31: o tempo disponível escolhido no assistente; ausente = o que está salvo */
  tempo?: Tempo
  /** 6.31: deixar ou não tempo para a Arena, e quanto; ausente = a escolha guardada */
  arena?: { reserva: boolean; minutos: number }
  /** % do tempo para todas as extras juntas (5 a 50, de 5 em 5); ausente = 20 */
  fatiaExtras?: number
}

function validarFatia(fatia: number): void {
  const { min, max, passo } = FATIA_EXTRAS
  if (!Number.isInteger(fatia) || fatia < min || fatia > max || fatia % passo !== 0) throw new Error(`O tempo para as extras vai de ${min}% a ${max}%, de ${passo} em ${passo}.`)
}

function validarDias(dias: number): void {
  if (!Number.isInteger(dias) || dias < DIAS_CRONOGRAMA.min || dias > DIAS_CRONOGRAMA.max) throw new Error(`O cronograma vai de ${DIAS_CRONOGRAMA.min} a ${DIAS_CRONOGRAMA.max} dias.`)
}

async function validarEntrada(b: Banco, e: EntradaPlanejamento): Promise<void> {
  if (e.disciplinas.length === 0) throw new Error('Escolha ao menos uma matéria para o planejamento.')
  const conhecidas = new Set((await disciplinasComPeso(b)).map((d) => d.id))
  const desconhecida = e.disciplinas.find((d) => !conhecidas.has(d))
  if (desconhecida) throw new Error(`Matéria desconhecida: ${desconhecida}.`)
  if (e.dias !== undefined) validarDias(e.dias)
  if (e.fatiaExtras !== undefined) validarFatia(e.fatiaExtras)
  if (e.tempo) minutosDoTempo(e.tempo)
  if (e.arena?.reserva && (!Number.isInteger(e.arena.minutos) || e.arena.minutos < 5 || e.arena.minutos > 120)) throw new Error('O tempo da Arena vai de 5 a 120 min.')
  if (e.blocoMin != null && !blocoValido(e.blocoMin)) throw new Error('O bloco vai de 30 min a 24h, de 5 em 5 minutos.')
  if (e.maxMateriasDia != null && (!Number.isInteger(e.maxMateriasDia) || e.maxMateriasDia < 1 || e.maxMateriasDia > 5)) throw new Error('O limite de matérias por dia vai de 1 a 5 (ou sem limite).')
  for (const [d, m] of Object.entries(e.voltaMin ?? {})) {
    if (!e.disciplinas.includes(d) || !Number.isInteger(m) || m < 30 || m > 24 * 60 * 7) throw new Error('Ajuste da volta inválido: use minutos inteiros (30 ou mais) das matérias escolhidas.')
  }
  const blocos = Object.entries(e.blocos ?? {})
  if (blocos.length > 0 && (blocos.some(([d, n]) => !e.disciplinas.includes(d) || !Number.isInteger(n) || n < 0) || blocos.every(([, n]) => n === 0)))
    throw new Error('Ajuste dos blocos inválido: use números inteiros das matérias escolhidas.')
}

/** Minutos por semana para estudo: Σ (disponibilidade − Arena) dos 7 dias (6.17: V). */
async function totalSemanalMin(b: Banco, disponibilidade?: number[], arenaMin?: number): Promise<number> {
  const arena = arenaMin ?? (await parametrosDe(b)).arenaMinDia
  return (disponibilidade ?? (await lerDisponibilidade(b))).reduce((a, d) => a + Math.max(0, d - arena), 0)
}

/** Um card do ciclo; `sessao` agrupa os cards da mesma sessão (teoria + questões, 6.20). */
type SessaoNova = { disciplinaId: string; previstoMin: number; activityType: TipoAtividade; topicoId: string | null; sessao: number }

/**
 * Sessões que faltam da volta do ciclo, na ordem da sequência. `feitoPorDisciplina` desconta o que já foi estudado na
 * volta, para ajustar o ciclo sem perder o progresso.
 */
async function montarVolta(
  b: Banco,
  e: { disciplinas: string[]; conteudo: ConteudoPlano; voltaMin: Record<string, number>; blocoMin?: number | null; disponibilidade?: number[]; arenaMin?: number; fatiaExtras: number; voltaPessoa?: SessaoGuardada[] | null },
  feitoPorDisciplina: Record<string, number> = {}
): Promise<{ volta: { id: string; s: number; minutos: number }[]; sessoes: SessaoNova[] }> {
  const p = await parametrosDe(b)
  const materias = await disciplinasComPeso(b)
  // a ordem guardada pode ter matéria em espera; a que não existe mais sai
  const guardada = (e.voltaPessoa ?? []).filter((s) => materias.some((d) => d.id === s.disciplinaId))
  const ativas = materias.filter((d) => (guardada.length > 0 ? guardada.some((s) => s.disciplinaId === d.id) : e.disciplinas.includes(d.id)))
  const volta = calcularVolta(
    pesosComFatia(ativas, e.fatiaExtras, p),
    await totalSemanalMin(b, e.disponibilidade, e.arenaMin),
    e.voltaMin
  )
  const restante = volta.map((v) => ({ id: v.id, minutos: Math.max(0, v.minutos - (feitoPorDisciplina[v.id] ?? 0)) })).filter((v) => v.minutos > 0)
  const blocoMin = e.blocoMin ?? BLOCO_MIN
  const longo = blocoMin > BLOCO_MIN
  const sequencia = guardada.length > 0 ? guardada.map((s) => ({ disciplinaId: s.disciplinaId, previstoMin: s.minutos })) : montarSequenciaVolta(restante, blocoMin)
  const topicos = await topicosParaMeta(b, p)
  const inteiras = semAssuntoAtivo(b)
  const blocos = new Map<string, ReturnType<typeof blocosDoFluxo>>()
  for (const d of ativas) {
    const n = sequencia.filter((s) => s.disciplinaId === d.id).length
    const fluxo = fluxoDeSessoes(
      topicos.filter((t) => t.disciplinaId === d.id),
      d.nivel,
      e.conteudo,
      longo ? 3 * n : n,
      // no bloco longo cada sessão já tem os dois tipos
      d.extra || inteiras.has(d.id) ? (longo ? 'estudo' : proximoSemAssunto(b, d.id)) : undefined
    )
    blocos.set(d.id, longo ? blocosDoFluxo(fluxo, n) : fluxo.map((f) => [{ ...f, frac: 1 }]))
  }
  const usados = new Map<string, number>()
  const sessoes = sequencia.flatMap((s, sessao) => {
    const i = usados.get(s.disciplinaId) ?? 0
    usados.set(s.disciplinaId, i + 1)
    const partes = blocos.get(s.disciplinaId)![i]!
    const durs = duracoesDoBloco(s.previstoMin, partes)
    return partes.flatMap((f, k) => (durs[k]! > 0 ? [{ disciplinaId: s.disciplinaId, previstoMin: durs[k]!, activityType: f.activityType, topicoId: f.topicoId, sessao }] : []))
  })
  return { volta, sessoes }
}

export type PreviaPlanejamento = {
  modo: ModoPlano
  /** o cronograma novo */
  inicio: string
  fim: string
  /** o atual, encerrado ontem, teve dias bastantes para uma avaliação (6.19) */
  avaliaEncerrado: boolean
  /** minutos por semana para estudo (disponibilidade − Arena) */
  totalSemanalMin: number
  arenaSemanalMin: number
  /** Ciclo: minutos de cada matéria por volta; as do edital primeiro, por s(d) */
  volta: { id: string; nome: string; s: number; minutos: number; sessoes: number; extra: boolean }[]
  /** Ciclo: as primeiras sessões, na ordem */
  primeirasSessoes: { disciplina: string; topico: string | null; tipo: TipoAtividade; minutos: number }[]
  /** Cronograma: blocos por matéria no período (do tamanho escolhido; o último do dia pode ser menor); as do edital primeiro, por s(d) */
  blocosPorDisciplina: { id: string; nome: string; s: number; blocos: number; extra: boolean }[]
  /** Cronograma: até onde o ajuste de uma matéria vai (2 blocos por dia); 0 no Ciclo */
  maxBlocosPorMateria: number
  /** Cronograma: blocos mostrados que não ganham dia, pelos limites de matérias por dia e de 2 por matéria */
  semDia: { id: string; nome: string; blocos: number }[]
  /** Cronograma: blocos do tempo livre que nenhuma matéria pode receber (todas no máximo) */
  blocosSemMateria: number
  /** cards pendentes do Mentor que saem ao criar */
  cardsQueSaem: number
  reforcosQueFicam: number
}

/** As do edital primeiro e as extras depois, cada grupo por s. */
const editalPrimeiro = (x: { id: string; s: number; extra: boolean }, y: { id: string; s: number; extra: boolean }): number => Number(x.extra) - Number(y.extra) || y.s - x.s || x.id.localeCompare(y.id)

export async function previaPlanejamento(b: Banco, e: EntradaPlanejamento, agora: string): Promise<PreviaPlanejamento> {
  await validarEntrada(b, e)
  const salvos = await parametrosDe(b)
  // a reserva escolhida no assistente vale na conta sem ser gravada
  const p = e.arena ? { ...salvos, arenaMinDia: e.arena.reserva ? e.arena.minutos : 0 } : salvos
  const ds = (await disciplinasComPeso(b)).filter((d) => e.disciplinas.includes(d.id))
  const nomes = new Map(ds.map((d) => [d.id, d.nome]))
  const extras = new Set(ds.filter((d) => d.extra).map((d) => d.id))
  const fatiaExtras = e.fatiaExtras ?? FATIA_EXTRAS.padrao
  const titulos = new Map((b.raw.prepare('select id, titulo from topics').all() as { id: string; titulo: string }[]).map((t) => [t.id, t.titulo]))
  const hoje = diaDeEstudo(agora)
  const fim = somarDias(hoje, (e.dias ?? (await lerConfig(b)).diasCronograma) - 1)
  const meta = await cronogramaEm(b, hoje)
  const avaliaEncerrado = !!meta && somarDias(meta.inicio, DIAS_CRONOGRAMA.min) <= hoje
  const cardsQueSaem = (
    b.raw
      .prepare(`select count(*) as n from meta_items where status = 'pendente' and kind in ('activity','deepening') and not ${PROTEGIDO} and (volta is not null or (coalesce(concluido_min, 0) = 0 and meta_id = ? and (scheduled_date is null or scheduled_date >= ?)))`)
      .get(meta?.id ?? '', hoje) as { n: number }
  ).n
  const reforcosQueFicam = (b.raw.prepare("select count(*) as n from meta_items where kind = 'reinforcement' and status = 'pendente'").get() as { n: number }).n
  const disponibilidade = e.tempo ? minutosDoTempo(e.tempo) : await lerDisponibilidade(b)
  const total = await totalSemanalMin(b, disponibilidade, p.arenaMinDia)
  const base = { modo: e.modo, inicio: hoje, fim, avaliaEncerrado, totalSemanalMin: total, arenaSemanalMin: p.arenaMinDia * 7, cardsQueSaem, reforcosQueFicam }
  if (e.modo === 'ciclo') {
    const v = await montarVolta(b, { disciplinas: e.disciplinas, conteudo: e.conteudo, voltaMin: e.voltaMin ?? {}, blocoMin: e.blocoMin ?? null, disponibilidade, arenaMin: p.arenaMinDia, fatiaExtras })
    return {
      ...base,
      volta: v.volta.map((x) => ({ id: x.id, nome: nomes.get(x.id) ?? x.id, s: x.s, minutos: x.minutos, sessoes: Math.ceil(x.minutos / (e.blocoMin ?? BLOCO_MIN)), extra: extras.has(x.id) })).sort(editalPrimeiro),
      primeirasSessoes: v.sessoes.slice(0, 6).map((s) => ({ disciplina: nomes.get(s.disciplinaId) ?? s.disciplinaId, topico: s.topicoId ? (titulos.get(s.topicoId) ?? null) : null, tipo: s.activityType, minutos: s.previstoMin })),
      blocosPorDisciplina: [],
      maxBlocosPorMateria: 0,
      semDia: [],
      blocosSemMateria: 0
    }
  }
  // o mesmo ensaio da criação, sem gravar: reforços ficam de fora, porque o Resumo não os conta
  const cfg = await lerConfig(b)
  const livres = await livresDasDatas(b, datasEntre(hoje, fim), agora, e.tempo, p.arenaMinDia)
  const ensaio = {
    inicio: hoje,
    fim,
    aPartirDe: hoje,
    inicioUso: cfg.inicioUso || hoje,
    disponibilidade,
    ...(livres ? { livres } : {}),
    disciplinas: comAlternancia(b, ds),
    reforcos: [],
    topicos: await topicosParaMeta(b, p),
    extraSemanal: MENTORES[cfg.nivelMentor].extraMin,
    extraUsado: [],
    conteudo: e.conteudo,
    modo: e.modo,
    ...(e.blocoMin ? { blocoMin: e.blocoMin } : {}),
    ...(e.blocos ? { pesosBlocos: e.blocos } : {}),
    maxMateriasDia: e.maxMateriasDia ?? null,
    fatiaExtras
  }
  const periodo = blocosDoPeriodo(ensaio, p)
  const semDia = blocosSemDia(ensaio, p)
  const pesos = pesosDoPlano(ds, e.disciplinas, fatiaExtras, p)
  // por prioridade, não por blocos: a linha não muda de lugar enquanto a pessoa ajusta
  const blocosPorDisciplina = ds
    .map((d) => ({ id: d.id, nome: d.nome, s: pesos.get(d.id)!, blocos: periodo.porDisciplina[d.id] ?? 0, extra: d.extra }))
    .sort(editalPrimeiro)
  return {
    ...base,
    volta: [],
    primeirasSessoes: [],
    blocosPorDisciplina,
    maxBlocosPorMateria: periodo.maximo,
    semDia: blocosPorDisciplina.flatMap((d) => (semDia[d.id] ? [{ id: d.id, nome: d.nome, blocos: semDia[d.id]! }] : [])),
    blocosSemMateria: periodo.total - blocosPorDisciplina.reduce((a, d) => a + d.blocos, 0)
  }
}

/** Grava as sessões que faltam da volta atual (6.17). Devolve quantas criou. */
async function gerarVolta(b: Banco, agora: string, feito: Record<string, number> = {}): Promise<number> {
  const plano = await planejamentoAtivo(b)
  if (!plano || plano.modo !== 'ciclo') return 0
  const { sessoes } = await montarVolta(b, plano, feito)
  const inicio = ((b.raw.prepare('select max(day_order) as m from meta_items where volta = ?').get(plano.voltaAtual) as { m: number | null }).m ?? -1) + 1
  const grupoBase = plano.blocoMin ? ((b.raw.prepare('select max(grupo) as g from meta_items').get() as { g: number | null }).g ?? 0) + 1 : null
  await b.transacao(async () => {
    for (const [i, s] of sessoes.entries()) {
      await b.orm.insert(metaItems).values({
        id: uuidv7(Date.parse(agora) + i),
        metaId: null,
        kind: 'activity',
        activityType: s.activityType,
        disciplineId: s.disciplinaId,
        topicId: s.topicoId,
        durationMin: s.previstoMin,
        scheduledDate: null,
        dayOrder: inicio + i,
        createdAt: agora,
        volta: plano.voltaAtual,
        grupo: grupoBase === null ? null : grupoBase + s.sessao
      })
    }
  })
  return sessoes.length
}

/** Fechou todas as sessões da volta: começa a seguinte (6.17). Sem nenhuma sessão ainda, só gera a atual. */
export async function avancarSeFechada(b: Banco, agora: string): Promise<boolean> {
  const plano = await planejamentoAtivo(b)
  if (!plano || plano.modo !== 'ciclo') return false
  const pend = (b.raw.prepare("select count(*) as n from meta_items where volta is not null and status = 'pendente'").get() as { n: number }).n
  if (pend > 0) return false
  const tem = (b.raw.prepare('select count(*) as n from meta_items where volta = ?').get(plano.voltaAtual) as { n: number }).n
  if (tem > 0) b.raw.prepare('update planejamentos set volta_atual = volta_atual + 1 where id = ?').run(plano.id)
  await gerarVolta(b, agora)
  return tem > 0
}

/** 6.16: vale a partir do próximo cronograma; o atual não muda. */
export async function definirDuracaoCronograma(b: Banco, dias: number): Promise<void> {
  validarDias(dias)
  await salvarConfig(b, { diasCronograma: dias })
}

/** O cronograma em curso termina ontem e, se durou o bastante, é avaliado antes de o próximo nascer (6.19). */
async function fecharAtual(b: Banco, dias: number | undefined, agora: string): Promise<void> {
  if (dias !== undefined) await definirDuracaoCronograma(b, dias)
  await encerrarCronograma(b, agora)
  await gerarAvaliacaoPendente(b, agora)
}

/** "Encerrar e começar outro": vale na hora, com o mesmo planejamento. */
export async function encerrarEComecar(b: Banco, dias: number, agora: string): Promise<{ id: string }> {
  await fecharAtual(b, dias, agora)
  const { id } = await gerarMetaSemanal(b, agora)
  return { id }
}

/** Grava o planejamento, encerra o cronograma atual e começa outro hoje. */
export async function criarPlanejamento(b: Banco, e: EntradaPlanejamento, agora: string): Promise<Planejamento> {
  await validarEntrada(b, e)
  // antes de encerrar o atual e fora da transação dele: `b.transacao` não aninha
  if (e.arena) await salvarConfig(b, { arenaReserva: e.arena.reserva, ...(e.arena.reserva ? { arenaMinDia: e.arena.minutos } : {}) })
  if (e.tempo) await salvarTempo(b, e.tempo, agora)
  // 6.16: um planejamento novo recomeça: os blocos que a pessoa pôs e não estudou saem com os outros
  b.raw
    .prepare(`delete from meta_items where da_pessoa = 1 and status = 'pendente' and volta is null and coalesce(concluido_min, 0) = 0 and (scheduled_date is null or scheduled_date >= ?) and not ${PROTEGIDO}`)
    .run(diaDeEstudo(agora))
  await fecharAtual(b, e.dias, agora)
  const id = uuidv7(Date.parse(agora))
  await b.transacao(async () => {
    await b.orm.update(planejamentos).set({ ativo: false }).where(eq(planejamentos.ativo, true))
    await b.orm.insert(planejamentos).values({
      id,
      modo: e.modo,
      conteudo: e.conteudo,
      disciplinasJson: JSON.stringify(e.disciplinas),
      voltaMinJson: e.voltaMin && Object.keys(e.voltaMin).length ? JSON.stringify(e.voltaMin) : null,
      blocosJson: e.modo === 'cronograma' && Object.values(e.blocos ?? {}).some((n) => n > 0) ? JSON.stringify(e.blocos) : null,
      voltaAtual: 1,
      blocoMin: e.blocoMin ?? null,
      maxMateriasDia: e.maxMateriasDia ?? null,
      fatiaExtras: e.fatiaExtras ?? null,
      inicio: diaDeEstudo(agora),
      ativo: true,
      criadoEm: agora
    })
    // As sessões pendentes de um ciclo anterior saem; o que já foi estudado fica.
    b.raw.prepare("delete from meta_items where volta is not null and status = 'pendente'").run()
  })
  await gerarMetaSemanal(b, agora)
  await gerarVolta(b, agora)
  return (await planejamentoAtivo(b))!
}

/** Ajusta os minutos de cada matéria na volta e refaz as sessões pendentes, descontando o que já foi estudado. */
export async function ajustarCiclo(b: Banco, voltaMin: Record<string, number>, agora: string): Promise<void> {
  const plano = await planejamentoAtivo(b)
  if (!plano || plano.modo !== 'ciclo') throw new Error('O ajuste vale só para o planejamento em Ciclo.')
  await validarEntrada(b, { modo: 'ciclo', conteudo: plano.conteudo, disciplinas: plano.disciplinas, voltaMin })
  const feito: Record<string, number> = {}
  for (const l of b.raw.prepare('select discipline_id as d, coalesce(sum(concluido_min), 0) as m from meta_items where volta = ? group by discipline_id').all(plano.voltaAtual) as { d: string; m: number }[]) feito[l.d] = l.m
  b.raw.prepare('update planejamentos set volta_min_json = ?, volta_pessoa_json = null where id = ?').run(JSON.stringify(voltaMin), plano.id)
  b.raw.prepare("delete from meta_items where volta = ? and status = 'pendente'").run(plano.voltaAtual)
  await gerarVolta(b, agora, feito)
  await avancarSeFechada(b, agora)
}

// ───────────────────────── 6.15 Registro do bloco ─────────────────────────

export type EntradaBloco = {
  itemId: string
  minutos: number
  /** "Terminei o conteúdo" (true) ou "Parei no meio" (false) */
  terminou: boolean
  iniciadaEm?: string
  source?: 'cronometro' | 'manual'
  /** sessão já gravada (ex.: bateria): em vez de criar outra, só liga ao card */
  sessaoId?: string
  /** aprofundamento e blocos livres: o que foi realmente estudado */
  disciplinaId?: string
  topicoId?: string | null
  tipo?: TipoAtividade
  /** 6.4: revisões a marcar junto */
  revisoes?: PedidoRevisoes
  /** 6.39: páginas e observação; com `sessaoId`, vale a anotação que a sessão já tem */
  anotacao?: Anotacao
}

export type ResultadoBloco = { sessaoId: string; concluido: boolean; sobraId: string | null; sobraMin: number; pendenteMin: number; contaComoVisto: boolean; voltaFechada: boolean }

/** Liga a bateria já gravada ao card. Se o card recusar, a bateria fica, sem o rótulo de um reforço que não a recebeu; devolve o aviso. */
export async function ligarBateria(b: Banco, e: { itemId: string; minutos: number; sessaoId: string }, agora: string): Promise<string | undefined> {
  try {
    await registrarBloco(b, { ...e, terminou: true }, agora)
  } catch (erro) {
    b.raw.prepare("update study_sessions set tipo = 'questoes' where id = ? and tipo = 'reforco'").run(e.sessaoId)
    return erro instanceof Error ? erro.message : String(erro)
  }
}

export async function registrarBloco(b: Banco, e: EntradaBloco, agora: string): Promise<ResultadoBloco> {
  const item = exigirLinha(b, e.itemId)
  const reforco = item.kind === 'reinforcement'
  // 6.4: a revisão marcada conclui com qualquer registro e não muda de tópico nem de tipo
  const marcada = !!item.revisao_marcada
  const tipoInformado = marcada ? undefined : e.tipo
  // uma bateria num reforço é tempo gasto nele: só conclui quando cobre o que falta (6.15)
  const terminou = marcada || (reforco && e.sessaoId ? false : e.terminou)
  if (reforco && (item.status === 'expirado' || (item.status === 'pendente' && item.expires_at !== null && estadoReforco(item.expires_at, agora).expirado))) throw new Error('Este reforço já expirou.')
  if (!aberto(item)) throw new Error('Este card já foi concluído.')
  validarDuracao(e.minutos)
  if (e.minutos <= 0) throw new Error('O tempo estudado precisa ser maior que zero.')
  const sessaoExistente = e.sessaoId ? (b.raw.prepare('select started_at as q, discipline_id as d from study_sessions where id = ?').get(e.sessaoId) as { q: string; d: string } | undefined) : undefined
  if (e.sessaoId && !sessaoExistente) throw new Error('Sessão não encontrada.')
  const iniciadaEm = sessaoExistente?.q ?? e.iniciadaEm ?? new Date(Date.parse(agora) - e.minutos * 60_000).toISOString()
  if (!sessaoExistente) validarNaoFuturo(iniciadaEm, agora)
  const disciplinaId = item.discipline_id ?? e.disciplinaId ?? sessaoExistente?.d
  if (!disciplinaId) throw new Error('Escolha a disciplina estudada.')
  // o reforço é do assunto e da matéria para os quais nasceu: o que vier de fora não vale
  const topicoEscolhido = reforco || marcada ? undefined : e.topicoId
  const topicoId = topicoEscolhido !== undefined ? topicoEscolhido : item.topic_id
  const tipo = item.kind === 'activity' ? (tipoInformado ?? item.activity_type) : null
  const tipoSessao = (card: { kind: string; activity_type: TipoAtividade | null }): TipoSessao | null => (card.kind === 'reinforcement' ? 'reforco' : (tipoInformado ?? card.activity_type))
  const ligarSessao = (card: { id: string; kind: string; activity_type: TipoAtividade | null }) =>
    b.raw.prepare('update study_sessions set meta_item_id = ?, tipo = coalesce(?, tipo) where id = ?').run(card.id, tipoSessao(card), e.sessaoId!)
  const anotacao = sessaoExistente ? null : colunasDaAnotacao(normalizarAnotacao(e.anotacao, tipoSessao(item)))
  const fim = new Date(Math.min(Date.parse(agora), Date.parse(iniciadaEm) + e.minutos * 60_000)).toISOString()
  const diaFim = diaDeEstudo(fim)
  const cfg = await lerConfig(b)
  const novoId = (n: number) => uuidv7(Date.parse(agora) + n)

  const gravarSessao = async (itemId: string, minutos: number, n: number, tipoDaSessao: TipoSessao | null): Promise<string> => {
    const id = novoId(n)
    await b.orm.insert(studySessions).values({
      // o estudo que transborda para outras linhas não repete as páginas
      ...(n === 0 ? anotacao : {}),
      id,
      source: e.source ?? 'manual',
      disciplineId: disciplinaId,
      topicId: topicoId ?? null,
      metaItemId: itemId,
      tipo: tipoDaSessao,
      startedAt: iniciadaEm,
      diaEstudo: diaDeEstudo(iniciadaEm),
      durationMin: minutos,
      createdAt: agora
    })
    return id
  }

  let sessaoId = e.sessaoId ?? ''
  let resultado: Omit<ResultadoBloco, 'sessaoId' | 'voltaFechada'> = { concluido: false, sobraId: null, sobraMin: 0, pendenteMin: 0, contaComoVisto: false }
  const gravar = async (): Promise<void> => {
    // O que o estudo real mudou no card (blocos livres e aprofundamentos).
    const ajustes: Partial<typeof metaItems.$inferInsert> = {}
    if (item.kind === 'activity' && tipoInformado) ajustes.activityType = tipoInformado
    if (topicoEscolhido !== undefined) ajustes.topicId = topicoEscolhido
    if (!item.discipline_id && e.disciplinaId) ajustes.disciplineId = e.disciplinaId

    if (item.volta !== null && item.kind === 'activity') {
      // 6.17: o tempo abate a sessão clicada e transborda para as seguintes da mesma matéria
      const todas = b.raw.prepare('select id, kind, activity_type, discipline_id, duration_min, concluido_min, status, day_order from meta_items where volta = ? order by day_order').all(item.volta) as {
        id: string
        kind: string
        activity_type: TipoAtividade | null
        discipline_id: string
        duration_min: number
        concluido_min: number | null
        status: string
        day_order: number
      }[]
      const lista: (SessaoCiclo & { id: string })[] = todas
        .filter((x) => x.day_order >= item.day_order)
        .map((x) => ({ id: x.id, disciplinaId: x.discipline_id, previstoMin: x.duration_min, feitoMin: x.concluido_min ?? 0, concluida: x.status === 'concluido' }))
      const r = registrarNoCiclo(lista, item.discipline_id!, e.minutos, e.terminou)
      let n = 0
      let concluidoClicado = false
      for (const [i, nova] of r.sessoes.entries()) {
        const antes = lista[i]!
        const delta = nova.feitoMin - antes.feitoMin
        if (delta === 0 && nova.concluida === antes.concluida) continue
        const ehClicado = nova.id === item.id
        if (ehClicado) concluidoClicado = nova.concluida
        if (delta > 0 && ehClicado && e.sessaoId) ligarSessao(item)
        else if (delta > 0 && !e.sessaoId) {
          // o excedente leva o tipo do card que o recebe
          const card = todas.find((x) => x.id === nova.id)!
          const id = await gravarSessao(nova.id, delta, n++, ehClicado ? tipoSessao(card) : card.activity_type)
          if (ehClicado) sessaoId = id
        }
        await b.orm
          .update(metaItems)
          .set({
            concluidoMin: nova.feitoMin,
            ...(ehClicado ? ajustes : {}),
            ...(nova.concluida ? { status: 'concluido' as const, completedAt: fim, scheduledDate: diaFim, parcial: false } : {})
          })
          .where(eq(metaItems.id, nova.id))
      }
      passarSobraDoEstudo(b, item.id)
      resultado = { concluido: concluidoClicado, sobraId: null, sobraMin: 0, pendenteMin: 0, contaComoVisto: concluidoClicado && !!tipo && ESTUDO.includes(tipo) }
      return
    }

    const r = registrarParcial({ kind: item.kind, previstoMin: item.duration_min - (item.concluido_min ?? 0), feitoMin: e.minutos, terminou, sobraMinima: cfg.sobraMinima })
    if (e.sessaoId) ligarSessao(item)
    else sessaoId = await gravarSessao(item.id, e.minutos, 0, tipoSessao(item))
    const sobraMin = item.kind === 'activity' ? r.sobraMin : 0
    await b.orm
      .update(metaItems)
      .set({
        concluidoMin: (item.concluido_min ?? 0) + e.minutos,
        ...ajustes,
        ...(r.concluido ? { status: 'concluido' as const, completedAt: fim, scheduledDate: item.scheduled_date ?? diaFim, ...(item.scheduled_date ? {} : { dayOrder: ordemDepoisDosDoDia(b, diaFim) ?? item.day_order }), parcial: item.kind === 'activity' && !terminou && !r.contaComoVisto } : {})
      })
      .where(eq(metaItems.id, item.id))
    let sobraId: string | null = null
    if (sobraMin > 0) {
      sobraId = novoId(1)
      await b.orm.insert(metaItems).values({
        id: sobraId,
        // o que falta é para agora: num card de cronograma que já acabou, a continuação nasce no atual
        metaId: (await cronogramaEm(b, diaDeEstudo(agora)))?.id ?? item.meta_id,
        kind: 'activity',
        activityType: tipo,
        disciplineId: disciplinaId,
        topicId: topicoId ?? null,
        durationMin: sobraMin,
        scheduledDate: null,
        dayOrder: 0,
        createdAt: agora,
        origemItemId: item.id
      })
    }
    passarSobraDoEstudo(b, item.id)
    if (marcada) darBaixa(b, item, fim, agora)
    resultado = { concluido: r.concluido, sobraId, sobraMin, pendenteMin: r.pendenteMin, contaComoVisto: r.contaComoVisto }
  }
  await b.transacao(async () => {
    await gravar()
    if (e.revisoes) await inserirRevisoes(b, { disciplinaId, topicoId: topicoId ?? null, sessaoId: sessaoId || null, pedido: e.revisoes }, agora)
  })
  const voltaFechada = item.volta !== null ? await avancarSeFechada(b, agora) : false
  await avaliarModoAtraso(b, agora)
  return { sessaoId, ...resultado, voltaFechada }
}

export type ReforcoAberto = { itemId: string; disciplinaId: string; topicoId: string | null; topico: string | null; nivel: NivelReforco; faltaMin: number; expiraEm: string }

/** Reforços que ainda podem receber tempo (6.15), o que vence primeiro na frente. */
export async function listarReforcosAbertos(b: Banco, agora: string): Promise<ReforcoAberto[]> {
  const linhas = b.raw
    .prepare(
      `select m.id as itemId, m.discipline_id as disciplinaId, m.topic_id as topicoId, t.titulo as topico, m.reinforcement_level as nivel,
              m.duration_min - coalesce(m.concluido_min, 0) as faltaMin, m.expires_at as expiraEm
         from meta_items m left join topics t on t.id = m.topic_id
        where m.kind = 'reinforcement' and m.status in ('pendente', 'adiado')
        order by m.expires_at, m.id`
    )
    .all() as ReforcoAberto[]
  // as linhas do node:sqlite não têm protótipo; a cópia deixa o objeto comum
  return linhas.filter((r) => !estadoReforco(r.expiraEm, agora).expirado).map((r) => ({ ...r }))
}

/** Desfaz o registro de um card: apaga as sessões e a sobra e devolve o card a pendente. */
export async function desfazerRegistroBloco(b: Banco, itemId: string, agora: string): Promise<void> {
  const item = exigirLinha(b, itemId)
  const sessoes = b.raw.prepare('select id, correct from study_sessions where meta_item_id = ?').all(itemId) as { id: string; correct: number | null }[]
  if (sessoes.length === 0 && !item.concluido_min) throw new Error('Este card não tem registro para desfazer.')
  if (sessoes.some((s) => s.correct !== null)) throw new Error('Este registro veio de uma bateria: exclua a bateria no Histórico.')
  if (sobraMexida(b, itemId)) throw new Error('A sobra deste bloco já foi movida ou registrada: desfaça isso antes.')
  await b.transacao(async () => {
    for (const s of sessoes) {
      apagarRevisoesDaSessao(b, s.id)
      b.raw.prepare('delete from study_sessions where id = ?').run(s.id)
    }
    reabrirCard(b, item, null, agora)
  })
  await avaliarModoAtraso(b, agora)
}

/** A continuação (6.15) já saiu da bandeja ou tem registro. */
export const sobraMexida = (b: Banco, itemId: string): boolean =>
  !!b.raw.prepare("select 1 from meta_items where origem_item_id = ? and (status <> 'pendente' or scheduled_date is not null or coalesce(concluido_min, 0) > 0)").get(itemId)

/** Volta o card a pendente (ou a não cumprido, `statusReaberto`): tira a continuação (que precisa estar intacta) e devolve às questões o tempo da teoria (6.20). */
export function reabrirCard(b: Banco, item: Linha, feitoMin: number | null, agora: string): void {
  const q = item.status === 'concluido' && !item.parcial && item.activity_type && ESTUDO.includes(item.activity_type) ? questoesDoBloco(b, item) : undefined
  const falta = item.duration_min - (item.concluido_min ?? 0)
  if (q && falta > 0) b.raw.prepare('update meta_items set duration_min = ? where id = ?').run(Math.max(15, q.dur - falta), q.id)
  b.raw.prepare('delete from meta_items where origem_item_id = ?').run(item.id)
  desfazerBaixa(b, item.id)
  if (item.antes_da_baixa_json) {
    const antes = JSON.parse(item.antes_da_baixa_json) as { tipo: TipoAtividade; topicoId: string | null }
    b.raw.prepare('update meta_items set activity_type = ?, topic_id = ?, antes_da_baixa_json = null where id = ?').run(antes.tipo, antes.topicoId, item.id)
  }
  b.raw
    .prepare('update meta_items set status = ?, completed_at = null, concluido_min = ?, parcial = 0, scheduled_date = case when volta is null then scheduled_date end where id = ?')
    .run(statusReaberto(b, item.id, agora), feitoMin, item.id)
  if (item.volta !== null) devolverAVolta(b, item.id, item.volta)
}

/**
 * A sessão reaberta é de uma volta que já fechou (6.17). A volta seguinte, sem estudo nem edição da pessoa, sai; senão, a sessão
 * entra no começo dela. Presa na volta antiga, ela não apareceria e travaria o ciclo.
 */
function devolverAVolta(b: Banco, itemId: string, volta: number): void {
  const plano = b.raw.prepare('select id, modo, volta_atual as atual from planejamentos where ativo = 1').get() as { id: string; modo: string; atual: number } | undefined
  if (plano?.modo !== 'ciclo' || volta >= plano.atual) return
  const mexida = b.raw.prepare("select 1 from meta_items where volta > ? and (status = 'concluido' or coalesce(concluido_min, 0) > 0 or da_pessoa = 1)").get(volta)
  if (mexida) {
    b.raw.prepare('update meta_items set volta = ?, day_order = (select min(day_order) - 1 from meta_items where volta = ?) where id = ?').run(plano.atual, plano.atual, itemId)
    return
  }
  b.raw.prepare('delete from meta_items where volta > ?').run(volta)
  b.raw.prepare('update planejamentos set volta_atual = ? where id = ?').run(volta, plano.id)
}

// ───────────────────────── 6.15 Estorno pelo Histórico ─────────────────────────

export type EfeitoNoCard = 'reabre' | 'expira' | null

/** O que vai acontecer com o card da sessão; `nova` nula = a sessão será excluída. Não grava nada. */
function planejarEstorno(b: Banco, sessaoId: string, nova: { duracaoMin: number; iniciadaEm: string } | null, agora: string) {
  const s = b.raw.prepare('select meta_item_id as item, duration_min as dur, started_at as ini, correct from study_sessions where id = ?').get(sessaoId) as { item: string | null; dur: number; ini: string; correct: number | null } | undefined
  if (!s?.item || nova?.duracaoMin === s.dur) return null
  const item = b.raw.prepare('select * from meta_items where id = ?').get(s.item) as Linha | undefined
  if (!item) return null
  const outras = b.raw.prepare('select count(*) as n, coalesce(sum(duration_min), 0) as m from study_sessions where meta_item_id = ? and id <> ?').get(item.id, sessaoId) as { n: number; m: number }
  const r = estornarRegistro({
    kind: item.kind,
    previstoMin: item.duration_min,
    feitoMin: item.concluido_min ?? 0,
    concluido: item.status === 'concluido',
    outrasMin: outras.m,
    // o registro de bloco credita pelo menos 1 minuto (bateria sem duração)
    antesMin: Math.max(1, s.dur),
    depoisMin: nova ? Math.max(1, nova.duracaoMin) : 0,
    restamSessoes: !!nova || outras.n > 0,
    porTempo: item.antes_da_baixa_json !== null
  })

  let reabre = r.reabre
  let expira = false
  if (reabre && item.kind === 'reinforcement') {
    // o prazo que vale é o que sobra sem o pedido desta sessão
    const prazo = semASessao(b, item.id, sessaoId).expiresAt
    expira = prazo !== null && estadoReforco(prazo, agora).expirado
    // 6.2: um reforço aberto por tópico; o que só a própria sessão pediu sai junto com ela
    const outros = b.raw
      .prepare("select id from meta_items where kind = 'reinforcement' and status = 'pendente' and id <> ? and discipline_id = ? and topic_id is ?")
      .all(item.id, item.discipline_id, item.topic_id) as { id: string }[]
    if (!expira && outros.some((o) => semASessao(b, o.id, sessaoId).resta)) reabre = false
  } else if (reabre && sobraMexida(b, item.id)) reabre = false

  const fim = new Date(Math.min(Date.parse(agora), Date.parse(nova?.iniciadaEm ?? s.ini) + (nova?.duracaoMin ?? 0) * 60_000)).toISOString()
  // o reforço de uma bateria editada só se fecha depois de reavaliada (fecharReforcos)
  const depoisDaBateria = item.kind === 'reinforcement' && s.correct !== null
  const conclui = r.conclui && !depoisDaBateria && aberto(item) && (item.expires_at === null || fim <= item.expires_at)
  return { item, feitoMin: r.feitoMin, reabre, expira: reabre && expira, conclui, fim }
}

/**
 * Chamada antes de excluir ou regravar a sessão, dentro da mesma transação.
 * Devolve o card mexido, para `depoisDoEstorno`.
 */
export function estornarSessao(b: Banco, sessaoId: string, nova: { duracaoMin: number; iniciadaEm: string } | null, agora: string): { id: string; volta: number | null } | null {
  const p = planejarEstorno(b, sessaoId, nova, agora)
  if (!p) return null
  const { item, feitoMin } = p
  if (p.reabre) reabrirCard(b, item, feitoMin || null, agora)
  else if (p.conclui) {
    const dia = diaDeEstudo(p.fim)
    b.raw
      .prepare("update meta_items set status = 'concluido', completed_at = ?, concluido_min = ?, parcial = 0, day_order = case when volta is null and scheduled_date is null then coalesce(?, day_order) else day_order end, scheduled_date = coalesce(case when volta is null then scheduled_date end, ?) where id = ?")
      .run(p.fim, feitoMin, ordemDepoisDosDoDia(b, dia), dia, item.id)
    passarSobraDoEstudo(b, item.id)
  } else {
    // concluído com 0 fica 0: nulo contaria como o previsto inteiro
    b.raw.prepare('update meta_items set concluido_min = ? where id = ?').run(item.status === 'concluido' ? feitoMin : feitoMin || null, item.id)
  }
  return item
}

/** Depois da transação: prazo vencido do reforço reaberto, volta do Ciclo e Modo Atraso. */
export async function depoisDoEstorno(b: Banco, card: { volta: number | null }, agora: string): Promise<void> {
  await verificarPrazos(b, agora)
  if (card.volta !== null) await avancarSeFechada(b, agora)
  await avaliarModoAtraso(b, agora)
}

/** Para a confirmação de exclusão e o aviso da edição. `duracaoMin` nula = excluir. */
export async function preverEstorno(b: Banco, sessaoId: string, duracaoMin: number | null, agora: string): Promise<{ efeito: EfeitoNoCard; revisoes: number }> {
  const s = b.raw.prepare('select started_at as ini from study_sessions where id = ?').get(sessaoId) as { ini: string } | undefined
  const p = s && planejarEstorno(b, sessaoId, duracaoMin === null ? null : { duracaoMin, iniciadaEm: s.ini }, agora)
  // 6.4: excluir o registro tira as revisões que ele marcou e ainda não foram feitas
  const revisoes = duracaoMin === null ? revisoesDaSessao(b, sessaoId).length : 0
  return { efeito: !p?.reabre ? null : p.expira ? 'expira' : 'reabre', revisoes }
}

/** 6.38: o estudo está num bloco que ele mesmo recebeu pela baixa automática, e não num registro feito no card. */
export const veioDaBaixa = (b: Banco, sessaoId: string): boolean =>
  !!b.raw
    .prepare(
      `select 1 from study_sessions s join meta_items m on m.id = s.meta_item_id
        where s.id = ? and m.kind = 'activity' and coalesce(m.revisao_marcada, 0) = 0
          and case when m.status = 'concluido' then m.antes_da_baixa_json is not null else coalesce(m.concluido_min, 0) > 0 end`
    )
    .get(sessaoId)

export type DetalheBloco = {
  id: string
  item: ItemSemana
  motivos: string[]
  incidencia: { nivel: Incidencia; origem: 'dossie' | 'usuario'; fonte: string | null } | null
  registradoMin: number
  sessoes: ({ id: string; quando: string; minutos: number } & AnotacaoGravada)[]
  podeDesfazer: boolean
  /** 6.38: o estudo chegou pela baixa automática, e "Não era esse" o solta */
  comBaixa: boolean
  /** AL = desempenho do formato da bateria: líquido no Certo ou Errado, acerto na múltipla escolha (6.21) */
  ultimaBateria: { em: string; N: number; AL: number; formato: 'ce' | 'me' } | null
  /** 6.4: na revisão marcada, o dia do estudo que a criou */
  marcadaEm: string | null
  /** revisões ainda não feitas que os registros deste card marcaram */
  revisoesPendentes: number
}

const VISTO = "status = 'concluido' and parcial = 0 and activity_type in ('teoria','mapeamento','lei_seca')"

export async function detalheDoBloco(b: Banco, itemId: string, agora: string): Promise<DetalheBloco> {
  const item = exigirLinha(b, itemId)
  const horas = item.scheduled_date ? (await horasDosCards(b, item.scheduled_date, item.scheduled_date, agora))?.cards : undefined
  const sessoes = b.raw.prepare('select id, started_at as quando, duration_min as minutos, correct, page_from as paginaDe, page_to as paginaAte, page_count as paginas, note as observacao from study_sessions where meta_item_id = ? order by started_at').all(itemId) as ({ id: string; quando: string; minutos: number; correct: number | null } & AnotacaoGravada)[]
  const t = item.topic_id
    ? (b.raw.prepare('select incidencia as d, incidencia_usuario as u, incidencia_fonte as fonte from topics where id = ?').get(item.topic_id) as { d: Incidencia | null; u: Incidencia | null; fonte: string | null } | undefined)
    : undefined
  const nivel = t ? (t.u ?? t.d) : null
  const visto = item.topic_id ? !!b.raw.prepare(`select 1 from meta_items where topic_id = ? and ${VISTO} limit 1`).get(item.topic_id) : false
  const abre = item.topic_id
    ? (
        b.raw
          .prepare(`select distinct t.titulo from topic_prereqs p join topics t on t.id = p.topic_id where p.prereq_id = ? and t.excluido_em is null and not exists (select 1 from meta_items m where m.topic_id = t.id and m.${VISTO.replaceAll(' and ', ' and m.')})`)
          .all(item.topic_id) as { titulo: string }[]
      ).map((x) => x.titulo)
    : []
  const sobras = b.raw.prepare('select status, scheduled_date as data, concluido_min as feito from meta_items where origem_item_id = ?').all(itemId) as { status: string; data: string | null; feito: number | null }[]
  const bat = item.topic_id
    ? (b.raw.prepare('select started_at as em, correct as c, wrong as e, blank as bl, formato as f from study_sessions where topic_id = ? and correct is not null order by started_at desc limit 1').get(item.topic_id) as { em: string; c: number; e: number; bl: number; f: 'ce' | 'me' } | undefined)
    : undefined
  const N = bat ? bat.c + bat.e + bat.bl : 0
  const origem = item.revisao_marcada && item.origem_session_id ? (b.raw.prepare('select dia_estudo as dia from study_sessions where id = ?').get(item.origem_session_id) as { dia: string } | undefined) : undefined
  return {
    id: itemId,
    marcadaEm: origem?.dia ?? null,
    revisoesPendentes: sessoes.reduce((n, s) => n + revisoesDaSessao(b, s.id).length, 0),
    item: comHorario(lerItemSemana(b, itemId)!, horas),
    motivos: motivosDoBloco({ kind: item.kind, activityType: item.activity_type, incidencia: nivel, incidenciaOrigem: t?.u ? 'usuario' : 'dossie', visto, infracao: !!item.infracao, abre, continuacao: item.origem_item_id !== null }),
    incidencia: nivel ? { nivel, origem: t?.u ? 'usuario' : 'dossie', fonte: t?.u ? null : (t?.fonte ?? null) } : null,
    registradoMin: item.concluido_min ?? 0,
    sessoes: sessoes.map(({ correct: _, ...s }) => ({ ...s })),
    podeDesfazer: sessoes.length > 0 && sessoes.every((s) => s.correct === null) && sobras.every((s) => s.status === 'pendente' && s.data === null && !(s.feito ?? 0)),
    comBaixa:
      item.kind === 'activity' && !item.revisao_marcada && sessoes.length > 0 && (item.status === 'concluido' ? item.antes_da_baixa_json !== null : (item.concluido_min ?? 0) > 0),
    ultimaBateria: bat && N > 0 ? { em: bat.em, N, AL: (bat.f === 'me' ? bat.c : bat.c - bat.e) / N, formato: bat.f } : null
  }
}

/** `disciplinaId`: trocar a matéria. `confirmado`: seguir mesmo contra a trava didática. */
export type AlteracaoItem = { duracaoMin?: number; disciplinaId?: string; confirmado?: boolean; topicoId?: string | null; tipo?: TipoAtividade; materialPath?: string | null }

export const temEstudo = (b: Banco, id: string): boolean => !!b.raw.prepare('select 1 from study_sessions where meta_item_id = ?').get(id)

/** A matéria existe e não foi excluída (vale também a que está em espera no planejamento). */
export function exigirMateria(b: Banco, id: string): void {
  if (!b.raw.prepare('select 1 from disciplines where id = ? and excluida = 0').get(id)) throw new Error('Matéria não encontrada.')
}

export function exigirTopicoDa(b: Banco, topicoId: string, disciplinaId: string | null): void {
  const t = b.raw.prepare('select discipline_id as d from topics where id = ?').get(topicoId) as { d: string } | undefined
  if (!t) throw new Error('Tópico não encontrado.')
  if (disciplinaId && t.d !== disciplinaId) throw new Error('O tópico precisa ser da mesma disciplina do card.')
}

/** Edita um card pendente. Mudar tópico ou tipo de um card agendado passa pela trava didática (6.5). */
export async function editarItem(b: Banco, id: string, alt: AlteracaoItem, agora: string): Promise<{ ok: true } | Recusa> {
  const item = exigirLinha(b, id)
  recusarMarcada(b, id)
  if (item.status === 'concluido') throw new Error('Card concluído não pode ser editado: desfaça o registro antes.')
  if (alt.duracaoMin !== undefined && (!Number.isInteger(alt.duracaoMin) || alt.duracaoMin < 1 || alt.duracaoMin > 24 * 60)) throw new Error('A duração deve ser um número inteiro de minutos (1 a 1440).')
  if (item.kind === 'reinforcement' && (alt.tipo !== undefined || alt.topicoId !== undefined)) throw new Error('Reforço não muda de tópico nem de tipo: ele nasceu de uma bateria.')
  if (alt.tipo !== undefined && item.kind !== 'activity') throw new Error('Só blocos de atividade têm tipo.')
  const disciplinaNova = alt.disciplinaId !== undefined && alt.disciplinaId !== item.discipline_id ? alt.disciplinaId : null
  if (disciplinaNova) {
    if (item.kind !== 'activity') throw new Error('Só blocos de atividade trocam de matéria.')
    if ((item.concluido_min ?? 0) > 0 || temEstudo(b, id)) throw new Error('Este card tem estudo registrado: desfaça o registro antes de trocar a matéria.')
    exigirMateria(b, disciplinaNova)
  }
  if (alt.topicoId) exigirTopicoDa(b, alt.topicoId, disciplinaNova ?? item.discipline_id)
  const topicoNovo = alt.topicoId !== undefined ? alt.topicoId : disciplinaNova ? null : item.topic_id
  const tipoNovo = alt.tipo ?? item.activity_type
  if (item.scheduled_date && !alt.confirmado && (alt.topicoId !== undefined || alt.tipo !== undefined)) {
    const semana = await lerSemana(b, agora)
    const r = verificarTrava(
      { id, topicoId: topicoNovo, activityType: tipoNovo, data: item.scheduled_date, ordem: item.day_order },
      semana.itens.filter(valeNaTrava).map((x) => ({ id: x.id, topicoId: x.topicoId, activityType: x.activityType, data: x.data!, ordem: x.ordem })),
      contextoTrava(b)
    )
    if (!r.ok) return { ...r, trava: true }
  }
  await b.orm
    .update(metaItems)
    .set({
      ...(alt.duracaoMin !== undefined ? { durationMin: alt.duracaoMin } : {}),
      // a matéria nova sai do bloco de teoria e questões da antiga
      ...(disciplinaNova ? { disciplineId: disciplinaNova, topicId: null, materialPath: null, grupo: null, daPessoa: true } : {}),
      ...(alt.topicoId !== undefined ? { topicId: alt.topicoId } : {}),
      ...(alt.tipo !== undefined ? { activityType: alt.tipo } : {}),
      ...(alt.materialPath !== undefined ? { materialPath: alt.materialPath } : {})
    })
    .where(eq(metaItems.id, id))
  if (item.volta !== null) await atualizarOrdemGuardada(b)
  await avaliarModoAtraso(b, agora)
  return { ok: true }
}

/** Exclui um card criado pelo Mentor. Reforço não: ele tem prazo. */
export async function excluirItem(b: Banco, id: string, agora: string): Promise<void> {
  const item = exigirLinha(b, id)
  if (item.kind === 'reinforcement') throw new Error('Reforço não pode ser excluído: ele tem prazo.')
  if (item.status === 'concluido') throw new Error('Card concluído não pode ser excluído: desfaça o registro antes.')
  if (temEstudo(b, id)) throw new Error('Este card tem estudo registrado: desfaça o registro antes de excluir.')
  b.raw.prepare('delete from meta_items where id = ?').run(id)
  if (item.volta !== null) {
    await atualizarOrdemGuardada(b)
    await avancarSeFechada(b, agora)
  }
  await avaliarModoAtraso(b, agora)
}

// ───────────────────────── 6.17 Leitura do Ciclo ─────────────────────────

export type SessaoVisao = { itemId: string | null; disciplinaId: string; disciplina: string; topicoId: string | null; topico: string | null; tipo: TipoAtividade | null; minutos: number; voltaNova: boolean; grupo: number | null }

export type CicloVisao = {
  volta: number
  /** tamanho de uma sessão (6.20) */
  blocoMin: number
  /**
   * `s`: o peso na divisão do tempo (com a fatia das extras), que divide o tempo de quem cede no ajuste. `noPlano`: falso
   * para a matéria que saiu do planejamento e ainda tem estudo nesta volta; ela não entra no ajuste.
   */
  resumo: { disciplinaId: string; disciplina: string; noPlano: boolean; s: number; previstoMin: number; feitoMin: number; status: 'fechada' | 'proxima' | 'aberta'; proximoTopico: string | null }[]
  sequencia: { itemId: string; disciplinaId: string; minutos: number; status: 'feita' | 'proxima' | 'pendente' }[]
  /** 6.17: as sessões da volta para editar: teoria e questões do mesmo bloco numa linha só, as feitas à parte */
  sessoes: { ids: string[]; disciplinaId: string; disciplina: string; topico: string | null; minutos: number; feitoMin: number; feita: boolean }[]
  ordemGuardada: 'nunca' | 'ligada' | 'desligada'
  hoje: SessaoVisao[]
  futuro: { data: string; sessoes: SessaoVisao[] }[]
}

export async function lerCiclo(b: Banco, agora: string): Promise<CicloVisao | null> {
  let plano = await planejamentoAtivo(b)
  if (!plano || plano.modo !== 'ciclo') return null
  await avancarSeFechada(b, agora)
  plano = (await planejamentoAtivo(b))!
  const hoje = diaDeEstudo(agora)
  const p = await parametrosDe(b)
  const materias = await disciplinasComPeso(b)
  const ds = new Map(materias.map((d) => [d.id, d]))
  const pesos = pesosDoPlano(materias, plano.disciplinas, plano.fatiaExtras, p)
  // o que foi feito de uma matéria que saiu do planejamento continua na volta
  const peso = (id: string): number => pesos.get(id) ?? (ds.has(id) ? prioridadeDisciplina(ds.get(id)!, p) : 0)
  // da tabela, e não de `materias`: a extra excluída some da lista, mas o que foi feito dela continua com o nome
  const nomes = new Map((b.raw.prepare('select id, nome from disciplines').all() as { id: string; nome: string }[]).map((d) => [d.id, d.nome]))
  const titulos = new Map((b.raw.prepare('select id, titulo from topics').all() as { id: string; titulo: string }[]).map((t) => [t.id, t.titulo]))
  const linhas = b.raw.prepare('select * from meta_items where volta = ? order by day_order').all(plano.voltaAtual) as Linha[]
  const pendentes = linhas.filter((l) => l.status === 'pendente')
  const proxima = pendentes[0]

  const ordem = [...new Set(linhas.map((l) => l.discipline_id!))].sort((x, y) => peso(y) - peso(x) || x.localeCompare(y))
  const doPlano = new Set(plano.disciplinas)
  const resumo = ordem.map((d) => {
    const dele = linhas.filter((l) => l.discipline_id === d)
    const abertas = dele.filter((l) => l.status === 'pendente')
    return {
      disciplinaId: d,
      disciplina: nomes.get(d)!,
      noPlano: doPlano.has(d),
      s: peso(d),
      previstoMin: dele.reduce((a, l) => a + l.duration_min, 0),
      feitoMin: dele.reduce((a, l) => a + (l.concluido_min ?? 0), 0),
      status: (abertas.length === 0 ? 'fechada' : proxima?.discipline_id === d ? 'proxima' : 'aberta') as 'fechada' | 'proxima' | 'aberta',
      proximoTopico: abertas[0]?.topic_id ? (titulos.get(abertas[0].topic_id) ?? null) : null
    }
  })
  const sequencia = linhas.map((l) => ({
    itemId: l.id,
    disciplinaId: l.discipline_id!,
    minutos: l.duration_min,
    status: (l.status === 'concluido' ? 'feita' : l.id === proxima?.id ? 'proxima' : 'pendente') as 'feita' | 'proxima' | 'pendente'
  }))

  const sessoes: CicloVisao['sessoes'] = []
  const doBloco = new Map<string, CicloVisao['sessoes'][number]>()
  for (const l of linhas) {
    const feita = l.status !== 'pendente'
    const chave = l.grupo === null ? l.id : `${l.grupo}-${feita}`
    const ja = doBloco.get(chave)
    if (ja) {
      ja.ids.push(l.id)
      ja.minutos += l.duration_min
      ja.feitoMin += l.concluido_min ?? 0
      continue
    }
    const s = { ids: [l.id], disciplinaId: l.discipline_id!, disciplina: nomes.get(l.discipline_id!)!, topico: l.topic_id ? (titulos.get(l.topic_id) ?? null) : null, minutos: l.duration_min, feitoMin: l.concluido_min ?? 0, feita }
    doBloco.set(chave, s)
    sessoes.push(s)
  }
  const ordemGuardada = plano.voltaPessoa === null ? 'nunca' : plano.voltaPessoa.length > 0 ? 'ligada' : 'desligada'

  // Capacidade líquida de cada dia, de hoje ao fim do cronograma: disponibilidade − Arena − reforços pendentes − o que já foi estudado hoje.
  const disp = await lerDisponibilidade(b)
  const minutosHoje = minutosDoLimite(b, hoje)
  const reforcosPorDia = new Map(
    (
      b.raw
        .prepare("select scheduled_date as d, coalesce(sum(duration_min - coalesce(concluido_min, 0)), 0) as m from meta_items where kind = 'reinforcement' and status = 'pendente' and scheduled_date is not null group by scheduled_date")
        .all() as { d: string; m: number }[]
    ).map((r) => [r.d, r.m])
  )
  const datas = datasEntre(hoje, (await cronogramaEm(b, hoje))?.fim ?? somarDias(inicioDaSemana(hoje), 6))
  const livres = disponibilidadeDasDatas(disp, datas)
  const caps = datas.map((d, k) => Math.max(0, livres[k]! - p.arenaMinDia - (reforcosPorDia.get(d) ?? 0) - (k === 0 ? minutosHoje : 0)))

  const seguinte = (await montarVolta(b, plano)).sessoes.map((s) => ({ disciplinaId: s.disciplinaId, previstoMin: s.previstoMin, feitoMin: 0, concluida: false }))
  const lista: SessaoCiclo[] = pendentes.map((l) => ({ disciplinaId: l.discipline_id!, previstoMin: l.duration_min, feitoMin: l.concluido_min ?? 0, concluida: false }))
  const proj = projetarCiclo(lista, caps, seguinte, plano.maxMateriasDia)
  const paraVisao = (s: { disciplinaId: string; minutos: number; voltaNova: boolean; indice: number | null }): SessaoVisao => {
    const l = s.indice !== null ? pendentes[s.indice] : undefined
    return {
      itemId: l?.id ?? null,
      disciplinaId: s.disciplinaId,
      disciplina: nomes.get(s.disciplinaId)!,
      topicoId: l?.topic_id ?? null,
      topico: l?.topic_id ? (titulos.get(l.topic_id) ?? null) : null,
      tipo: l?.activity_type ?? null,
      minutos: s.minutos,
      voltaNova: s.voltaNova,
      grupo: l?.grupo ?? null
    }
  }
  return { volta: plano.voltaAtual, blocoMin: plano.blocoMin ?? BLOCO_MIN, resumo, sequencia, sessoes, ordemGuardada, hoje: proj[0]!.map(paraVisao), futuro: datas.slice(1).map((data, k) => ({ data, sessoes: proj[k + 1]!.map(paraVisao) })) }
}

export type SemanaCompleta = Semana & {
  planejamento: { id: string; modo: ModoPlano; conteudo: ConteudoPlano; disciplinas: string[]; voltaAtual: number; inicio: string; blocoMin: number | null; maxMateriasDia: number | null } | null
  ciclo: CicloVisao | null
}

/** A semana com o planejamento ativo e, no modo Ciclo, a volta, a sugestão de hoje e a projeção. */
export async function lerSemanaCompleta(b: Banco, agora: string): Promise<SemanaCompleta> {
  const plano = await planejamentoAtivo(b)
  const ciclo = await lerCiclo(b, agora)
  const semana = await lerSemana(b, agora)
  return { ...semana, planejamento: plano ? { id: plano.id, modo: plano.modo, conteudo: plano.conteudo, disciplinas: plano.disciplinas, voltaAtual: plano.voltaAtual, inicio: plano.inicio, blocoMin: plano.blocoMin, maxMateriasDia: plano.maxMateriasDia } : null, ciclo }
}
