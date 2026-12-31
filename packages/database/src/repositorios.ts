// Repositórios da Fase 1: configurações, onboarding, bateria (4.3), simulado (4.7/6.8) e Briefing básico (6.12/6.13).
import { asc, desc, eq, ne, sql } from 'drizzle-orm'
import {
  calcularBateria,
  calcularSimulado,
  validarCausas,
  diaDeEstudo,
  datasEntre,
  type PedidoRevisoes,
  disponibilidadeDasDatas,
  inicioDaSemana,
  somarDias,
  sequenciaDeEstudo,
  diasRecentes,
  type DiaRecente,
  notaProjetada,
  progressoSemana,
  type Causa,
  type Formato,
  type LinhaPlacar,
  type ResultadoBateria,
  type ResultadoSimulado,
  type TipoSessao,
  normalizarAnotacao,
  type Anotacao
} from '@pf/core-engine'
import { colunasDaAnotacao } from './anotacao'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { uuidv7 } from './ids'
import { CONFIG_PADRAO, type Config } from './seed'
import { pontosSql } from './formato'
import { depoisDoEstorno, estornarSessao } from './planejamento'
import { fecharReforcos, retirarPedidos } from './motor'
import { apagarRevisoesDaSessao, inserirRevisoes } from './revisoes'
import { availability, BLOCO_EXTRAS, blocks, disciplines, sessionErrorCauses, settings, simulados, studySessions } from './schema'

// ---------- configurações ----------

export async function lerConfig(b: Banco): Promise<Config> {
  const linhas = await b.orm.select().from(settings)
  const cfg: Record<string, unknown> = { ...CONFIG_PADRAO }
  for (const l of linhas) cfg[l.key] = JSON.parse(l.valueJson)
  return cfg as Config
}

/** Os minutos que o plano deixa para a Arena em cada dia; a meta diária da Arena é `arenaMinDia`. */
export const arenaDoPlano = (c: Pick<Config, 'arenaMinDia' | 'arenaReserva'>): number => (c.arenaReserva ? c.arenaMinDia : 0)

export async function salvarConfig(b: Banco, parcial: Partial<Config>): Promise<Config> {
  await b.transacao(() => gravarConfig(b, parcial))
  return lerConfig(b)
}

/** Roda DENTRO de uma transação do chamador (`b.transacao` não aninha). */
export async function gravarConfig(b: Banco, parcial: Partial<Config>): Promise<void> {
  for (const [key, valor] of Object.entries(parcial)) {
    if (!(key in CONFIG_PADRAO)) throw new Error(`Configuração desconhecida: ${key}`)
    await b.orm
      .insert(settings)
      .values({ key, valueJson: JSON.stringify(valor) })
      .onConflictDoUpdate({ target: settings.key, set: { valueJson: JSON.stringify(valor) } })
  }
}

// ---------- edital e onboarding ----------

export type Disciplina = { id: string; nome: string; bloco: string; ordem: number; itensEstimados: number; nivelDeclarado: number | null; nivelEfetivo: number | null; /** acrescentada pela pessoa, fora do edital */ extra: boolean }
export type Bloco = { id: string; itens: number; minimoLiquido: number | null }

/** Os blocos do edital, sem o reservado das matérias extras. */
export async function listarBlocos(b: Banco): Promise<Bloco[]> {
  return b.orm.select().from(blocks).where(ne(blocks.id, BLOCO_EXTRAS)).orderBy(asc(blocks.id))
}

/** As do edital e, depois delas, as extras que não foram excluídas. */
export async function listarDisciplinas(b: Banco): Promise<Disciplina[]> {
  const linhas = await b.orm
    .select({
      id: disciplines.id,
      nome: disciplines.nome,
      bloco: disciplines.blockId,
      ordem: disciplines.ordem,
      itensEstimados: disciplines.itensEstimados,
      nivelDeclarado: disciplines.nivelDeclarado,
      nivelEfetivo: disciplines.nivelEfetivo
    })
    .from(disciplines)
    .where(eq(disciplines.excluida, false))
    .orderBy(asc(disciplines.ordem))
  return linhas.map((d) => ({ ...d, extra: d.bloco === BLOCO_EXTRAS }))
}

/** Onboarding: o nível declarado também vira o efetivo até o Falso Domínio (Fase 3) mudar. */
export async function salvarNiveis(b: Banco, niveis: Record<string, number>): Promise<void> {
  await b.transacao(async () => {
    for (const [id, nivel] of Object.entries(niveis)) {
      if (!Number.isInteger(nivel) || nivel < 1 || nivel > 4) throw new Error('O nível deve ser de 1 a 4.')
      await b.orm.update(disciplines).set({ nivelDeclarado: nivel, nivelEfetivo: nivel }).where(eq(disciplines.id, id))
    }
  })
}

/** Minutos por dia, de segunda (0) a domingo (6). */
export async function lerDisponibilidade(b: Banco): Promise<number[]> {
  const linhas = await b.orm.select().from(availability).orderBy(asc(availability.weekday))
  const r = [0, 0, 0, 0, 0, 0, 0]
  for (const l of linhas) r[l.weekday] = l.minutos
  return r
}

export function validarMinutos(minutos: number[]): void {
  if (minutos.length !== 7 || minutos.some((m) => !Number.isInteger(m) || m < 0 || m > 24 * 60)) throw new Error('Informe os minutos dos 7 dias (0 a 1440).')
}

/** Quantidade por dia: desliga os horários fixos (6.31), que não somariam mais esses minutos, e guarda as faixas. */
export async function salvarDisponibilidade(b: Banco, minutos: number[]): Promise<void> {
  validarMinutos(minutos)
  const { horarios } = await lerConfig(b)
  await b.transacao(async () => {
    await gravarDisponibilidade(b, minutos)
    if (horarios.ativo) await gravarConfig(b, { horarios: { ...horarios, ativo: false } })
  })
}

/** Roda DENTRO de uma transação do chamador. */
export async function gravarDisponibilidade(b: Banco, minutos: number[]): Promise<void> {
  for (const [weekday, m] of minutos.entries()) {
    await b.orm.insert(availability).values({ weekday, minutos: m }).onConflictDoUpdate({ target: availability.weekday, set: { minutos: m } })
  }
}

// ---------- sessões e baterias ----------

export type Gabarito = 'apos_cada' | 'ao_final' | 'nao_consultou'
export type EntradaBateria = {
  disciplinaId: string
  topicoId?: string | null
  certas: number
  erradas: number
  brancos: number
  revisouAntes: boolean
  gabarito: Gabarito
  causas: Partial<Record<Causa, number>>
  duracaoMin: number
  /** Instante UTC de início; sem ele, usa agora − duração. */
  iniciadaEm?: string
  source?: 'cronometro' | 'manual'
  /** 6.21: sem formato, vale o padrão do perfil */
  formato?: Formato
  /** sem tipo, a bateria conta como Questões */
  tipo?: TipoSessao
  /** 6.4: revisões a marcar junto */
  revisoes?: PedidoRevisoes
  /** 6.39: páginas e observação */
  anotacao?: Anotacao
}

/** Estudo lançado depois pode ter qualquer data passada, mas não futura (folga de 5 min para relógios diferentes). */
export function validarNaoFuturo(iniciadaEm: string, agora: string): void {
  if (Date.parse(iniciadaEm) > Date.parse(agora) + 5 * 60_000) throw new Error('A data do estudo não pode ser no futuro.')
}

export function validarDuracao(min: number): void {
  if (!Number.isInteger(min) || min < 0 || min > 24 * 60) throw new Error('A duração deve ser um número inteiro de minutos (0 a 1440).')
}

async function inserirCausas(b: Banco, sessionId: string, causas: Partial<Record<Causa, number>>): Promise<void> {
  for (const [cause, count] of Object.entries(causas)) {
    if (!count) continue
    if (!Number.isInteger(count) || count < 0) throw new Error('As causas devem ser números inteiros.')
    await b.orm.insert(sessionErrorCauses).values({ sessionId, cause: cause as Causa, count })
  }
}

export async function registrarBateria(b: Banco, e: EntradaBateria, agora: string): Promise<{ id: string; resultado: ResultadoBateria }> {
  const { id, resultado, gravar } = await prepararBateria(b, e, agora)
  await b.transacao(gravar)
  return { id, resultado }
}

/** Valida e devolve a parte que grava, para rodar dentro da transação do chamador (`b.transacao` não aninha). */
export async function prepararBateria(b: Banco, e: EntradaBateria, agora: string): Promise<{ id: string; resultado: ResultadoBateria; gravar(): Promise<void> }> {
  const formato = e.formato ?? (await lerConfig(b)).formatoPadrao
  const resultado = calcularBateria({ certas: e.certas, erradas: e.erradas, brancos: e.brancos }, undefined, formato)
  const v = validarCausas(e.erradas, e.causas)
  if (!v.ok) throw new Error(`Classifique as ${e.erradas} erradas: a soma das causas está em ${v.soma}.`)
  validarDuracao(e.duracaoMin)
  const iniciadaEm = e.iniciadaEm ?? new Date(Date.parse(agora) - e.duracaoMin * 60_000).toISOString()
  validarNaoFuturo(iniciadaEm, agora)
  const anotacao = colunasDaAnotacao(normalizarAnotacao(e.anotacao, e.tipo ?? 'questoes'))
  const id = uuidv7(Date.parse(agora))
  const gravar = async () => {
    await b.orm.insert(studySessions).values({
      ...anotacao,
      id,
      source: e.source ?? 'manual',
      disciplineId: e.disciplinaId,
      topicId: e.topicoId ?? null,
      tipo: e.tipo ?? 'questoes',
      startedAt: iniciadaEm,
      diaEstudo: diaDeEstudo(iniciadaEm),
      durationMin: e.duracaoMin,
      correct: e.certas,
      wrong: e.erradas,
      blank: e.brancos,
      formato,
      reviewedBefore: e.revisouAntes,
      gabaritoTiming: e.gabarito,
      createdAt: agora
    })
    await inserirCausas(b, id, e.causas)
    if (e.revisoes) await inserirRevisoes(b, { disciplinaId: e.disciplinaId, topicoId: e.topicoId ?? null, sessaoId: id, pedido: e.revisoes }, agora)
  }
  return { id, resultado, gravar }
}

/** Tempo de estudo sem placar (ex.: bloco de Teoria no cronômetro). */
export async function registrarTempo(
  b: Banco,
  e: { disciplinaId: string; topicoId?: string | null; duracaoMin: number; iniciadaEm: string; source?: 'cronometro' | 'manual'; tipo?: TipoSessao; revisoes?: PedidoRevisoes; anotacao?: Anotacao },
  agora: string
): Promise<{ id: string }> {
  const { id, gravar } = prepararTempo(b, e, agora)
  await b.transacao(gravar)
  return { id }
}

/** Como prepararBateria, para o estudo sem placar. */
export function prepararTempo(b: Banco, e: Parameters<typeof registrarTempo>[1], agora: string): { id: string; gravar(): Promise<void> } {
  validarDuracao(e.duracaoMin)
  if (e.duracaoMin === 0) throw new Error('Sessão sem tempo: nada a registrar.')
  validarNaoFuturo(e.iniciadaEm, agora)
  const anotacao = colunasDaAnotacao(normalizarAnotacao(e.anotacao, e.tipo ?? null))
  const id = uuidv7(Date.parse(agora))
  const gravar = async () => {
    await b.orm.insert(studySessions).values({
      ...anotacao,
      id,
      source: e.source ?? 'cronometro',
      disciplineId: e.disciplinaId,
      topicId: e.topicoId ?? null,
      tipo: e.tipo ?? null,
      startedAt: e.iniciadaEm,
      diaEstudo: diaDeEstudo(e.iniciadaEm),
      durationMin: e.duracaoMin,
      createdAt: agora
    })
    if (e.revisoes) await inserirRevisoes(b, { disciplinaId: e.disciplinaId, topicoId: e.topicoId ?? null, sessaoId: id, pedido: e.revisoes }, agora)
  }
  return { id, gravar }
}

/**
 * Apagar uma bateria que motivou a última mudança de nível desfaz a mudança:
 * volta o nível e tira o Mapeamento pendente criado por ela. Roda dentro da transação de excluirSessao.
 */
export function desfazerMudancaDaSessao(b: Banco, sessionIds: string[]): void {
  for (const sid of sessionIds) {
    const disc = b.raw.prepare('select discipline_id as d from study_sessions where id = ?').get(sid) as { d: string } | undefined
    if (!disc) continue
    const ultimo = b.raw.prepare('select id, de, sessions_json as s from level_changes where discipline_id = ? order by created_at desc, id desc limit 1').get(disc.d) as
      | { id: string; de: number; s: string }
      | undefined
    if (!ultimo || !(JSON.parse(ultimo.s) as string[]).includes(sid)) continue
    b.raw.prepare('update disciplines set nivel_efetivo = ? where id = ?').run(ultimo.de, disc.d)
    b.raw.prepare('delete from level_changes where id = ?').run(ultimo.id)
    // 6.4: a revisão marcada não é o Mapeamento: fica
    b.raw.prepare("delete from meta_items where kind = 'activity' and status in ('pendente', 'nao_cumprido') and origem_session_id = ? and revisao_marcada = 0").run(sid)
  }
}

/** Apagar a bateria desfaz o que ela pediu de reforço (o que só ela pediu sai) e desfaz a mudança de nível que ela causou (6.3). O card ligado perde o tempo (6.15). */
export async function excluirSessao(b: Banco, id: string, agora: string): Promise<void> {
  let card: { volta: number | null } | null = null
  await b.transacao(async () => {
    desfazerMudancaDaSessao(b, [id])
    card = estornarSessao(b, id, null, agora)
    const reforcos = retirarPedidos(b, id, agora)
    apagarRevisoesDaSessao(b, id) // antes da sessão: depois a ligação vira nula
    await b.orm.delete(studySessions).where(eq(studySessions.id, id))
    fecharReforcos(b, reforcos, agora)
  })
  if (card) await depoisDoEstorno(b, card, agora)
}

/** A do último registro, entre as que ainda estão na lista. */
export async function ultimaDisciplina(b: Banco): Promise<string | null> {
  const r = await b.orm
    .select({ id: studySessions.disciplineId })
    .from(studySessions)
    .innerJoin(disciplines, eq(disciplines.id, studySessions.disciplineId))
    .where(sql`${studySessions.source} <> 'simulado' and ${disciplines.excluida} = 0`)
    .orderBy(desc(studySessions.createdAt))
    .limit(1)
  return r[0]?.id ?? null
}

export type SessaoListada = {
  id: string
  source: string
  disciplina: string
  disciplinaId: string
  iniciadaEm: string
  duracaoMin: number
  certas: number | null
  erradas: number | null
  brancos: number | null
  formato: Formato
  simuladoId: string | null
  simuladoTitulo: string | null
  tipo: TipoSessao | null
}

export async function listarSessoesDoDia(b: Banco, dia: string): Promise<SessaoListada[]> {
  return b.orm
    .select({
      id: studySessions.id,
      source: studySessions.source,
      disciplina: disciplines.nome,
      disciplinaId: studySessions.disciplineId,
      iniciadaEm: studySessions.startedAt,
      duracaoMin: studySessions.durationMin,
      certas: studySessions.correct,
      erradas: studySessions.wrong,
      brancos: studySessions.blank,
      formato: studySessions.formato,
      simuladoId: studySessions.simuladoId,
      simuladoTitulo: simulados.titulo,
      tipo: studySessions.tipo
    })
    .from(studySessions)
    .innerJoin(disciplines, eq(disciplines.id, studySessions.disciplineId))
    .leftJoin(simulados, eq(simulados.id, studySessions.simuladoId))
    .where(eq(studySessions.diaEstudo, dia))
    .orderBy(asc(studySessions.startedAt))
}

// ---------- simulados ----------

export type EntradaSimulado = {
  titulo: string
  data: string
  duracaoMin?: number | null
  arquivo?: string | null
  /** 6.21: vale para todas as disciplinas; sem formato, o padrão do perfil */
  formato?: Formato
  linhas: { disciplinaId: string; certas: number; erradas: number; brancos: number; causas?: Partial<Record<Causa, number>> }[]
}

/** Divide a duração do simulado entre as disciplinas, proporcional ao N (maiores restos). */
function dividirDuracao(total: number, pesos: number[]): number[] {
  const soma = pesos.reduce((a, p) => a + p, 0)
  if (!soma) return pesos.map(() => 0)
  const brutos = pesos.map((p) => (total * p) / soma)
  const base = brutos.map(Math.floor)
  let resto = total - base.reduce((a, x) => a + x, 0)
  const ordem = brutos.map((x, i) => [x - Math.floor(x), i] as const).sort((a, c) => c[0] - a[0])
  for (const [, i] of ordem) {
    if (resto <= 0) break
    base[i]!++
    resto--
  }
  return base
}

/** Subir edital: sem o total da prova não há simulado nem nota de corte. */
export function exigirTotalDaProva(cfg: Config): void {
  if (!cfg.prova.total) throw new Error('O edital não informa o total de questões. Informe em Corrigir edital.')
}

export async function lancarSimulado(b: Banco, e: EntradaSimulado, agora: string): Promise<{ id: string; resultado: ResultadoSimulado }> {
  const titulo = e.titulo.trim()
  if (!titulo) throw new Error('Dê um título ao simulado.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.data)) throw new Error('Data inválida.')
  if (e.duracaoMin != null) validarDuracao(e.duracaoMin)

  const discs = new Map((await listarDisciplinas(b)).map((d) => [d.id, d]))
  const linhas: LinhaPlacar[] = e.linhas.map((l) => {
    const d = discs.get(l.disciplinaId)
    if (!d) throw new Error(`Disciplina desconhecida: ${l.disciplinaId}`)
    if (d.extra) throw new Error('Matéria extra não entra no simulado.')
    return { disciplinaId: l.disciplinaId, bloco: d.bloco, certas: l.certas, erradas: l.erradas, brancos: l.brancos }
  })
  const cfg = await lerConfig(b)
  exigirTotalDaProva(cfg)
  const formato = e.formato ?? cfg.formatoPadrao
  const listaBlocos = await listarBlocos(b)
  const resultado = calcularSimulado(linhas, cfg.prova.porBloco ? listaBlocos : listaBlocos.map((bl) => ({ ...bl, itens: null })), cfg.itensProva, formato)
  if (resultado.erros.length) throw new Error(resultado.erros.join(' '))
  for (const l of e.linhas) {
    if (l.causas && Object.values(l.causas).some(Boolean)) {
      const v = validarCausas(l.erradas, l.causas)
      if (!v.ok) throw new Error(`${discs.get(l.disciplinaId)!.nome}: a soma das causas (${v.soma}) difere das erradas (${l.erradas}).`)
    }
  }

  const id = uuidv7(Date.parse(agora))
  // O simulado conta no dia informado; o horário nominal é meio-dia em São Paulo.
  const iniciadoEm = `${e.data}T15:00:00.000Z`
  const validas = e.linhas.filter((l) => l.certas + l.erradas + l.brancos > 0)
  const duracoes = dividirDuracao(e.duracaoMin ?? 0, validas.map((l) => l.certas + l.erradas + l.brancos))
  await b.transacao(async () => {
    await b.orm.insert(simulados).values({ id, titulo, data: e.data, durationMin: e.duracaoMin ?? null, filePath: e.arquivo ?? null, formato, createdAt: agora })
    for (const [i, l] of validas.entries()) {
      const sid = uuidv7(Date.parse(agora))
      await b.orm.insert(studySessions).values({
        id: sid,
        source: 'simulado',
        disciplineId: l.disciplinaId,
        simuladoId: id,
        startedAt: iniciadoEm,
        diaEstudo: e.data,
        durationMin: duracoes[i]!,
        correct: l.certas,
        wrong: l.erradas,
        blank: l.brancos,
        formato,
        reviewedBefore: false,
        createdAt: agora
      })
      if (l.causas) await inserirCausas(b, sid, l.causas)
    }
  })
  return { id, resultado }
}

/** L = pontos do formato: líquidos no Certo ou Errado, acertos na múltipla escolha (6.21). */
export type SimuladoListado = { id: string; titulo: string; data: string; duracaoMin: number | null; formato: Formato; N: number; L: number }

export async function listarSimulados(b: Banco): Promise<SimuladoListado[]> {
  return b.orm
    .select({
      id: simulados.id,
      titulo: simulados.titulo,
      data: simulados.data,
      duracaoMin: simulados.durationMin,
      formato: simulados.formato,
      N: sql<number>`coalesce(sum(${studySessions.correct} + ${studySessions.wrong} + ${studySessions.blank}), 0)`,
      L: sql<number>`coalesce(sum(case when ${simulados.formato} = 'me' then ${studySessions.correct} else ${studySessions.correct} - ${studySessions.wrong} end), 0)`
    })
    .from(simulados)
    .leftJoin(studySessions, eq(studySessions.simuladoId, simulados.id))
    .groupBy(simulados.id)
    .orderBy(desc(simulados.data), desc(simulados.createdAt))
}

export async function excluirSimulado(b: Banco, id: string, agora: string): Promise<void> {
  await b.transacao(async () => {
    const sessoes = b.raw.prepare('select id from study_sessions where simulado_id = ?').all(id) as { id: string }[]
    const reforcos = sessoes.flatMap((s) => retirarPedidos(b, s.id, agora))
    await b.orm.delete(studySessions).where(eq(studySessions.simuladoId, id))
    fecharReforcos(b, reforcos, agora)
    await b.orm.delete(simulados).where(eq(simulados.id, id))
  })
}

// ---------- Briefing básico ----------

export type ResumoBriefing = {
  hoje: string
  minutosHoje: number
  sequencia: number
  /** 6.13: os quadradinhos do Panorama, do mais antigo até hoje */
  diasRecentes: DiaRecente[]
  /** minutos estudados no cronograma em curso, do começo até hoje (o nome vem do tempo da semana) */
  minutosSemana: number
  /** a disponibilidade somada dos dias do cronograma */
  metaSemanaMin: number
  progressoSemana: number | null
  projecao: { formato: Formato; total: number; completa: boolean; falta: FaltaNaProva; itensProva: number; porBloco: { id: string; itens: number; AL: number | null; projetada: number | null; antigo: boolean }[] }
  sessoesHoje: SessaoListada[]
}

/** o que o edital da pessoa não informa e impede a nota projetada; null nos concursos do app */
export type FaltaNaProva = 'total' | 'blocos' | null

type Agg = { bloco: string; liquida: number; n: number }

/**
 * 6.12: janela de 28 dias; bloco sem dados usa a última janela de 28 dias que tem dados ("dado antigo").
 * 6.21: só o formato padrão do perfil entra; na múltipla escolha a projeção é de acertos.
 */
export async function projecaoRecente(b: Banco, hoje: string): Promise<{ formato: Formato; total: number; completa: boolean; falta: FaltaNaProva; porBloco: { id: string; itens: number; AL: number | null; projetada: number | null; antigo: boolean }[] }> {
  const { formatoPadrao: formato, prova } = await lerConfig(b)
  const agregar = (de: string, ate: string, bloco?: string): Agg[] =>
    b.raw
      .prepare(
        `select d.block_id as bloco, sum(${pontosSql('s')}) as liquida, sum(s.correct + s.wrong + s.blank) as n
         from study_sessions s join disciplines d on d.id = s.discipline_id
         where s.correct is not null and s.formato = ? and s.dia_estudo between ? and ? ${bloco ? 'and d.block_id = ?' : ''}
         group by d.block_id`
      )
      .all(...(bloco ? [formato, de, ate, bloco] : [formato, de, ate])) as Agg[]

  const recentes = new Map(agregar(somarDias(hoje, -27), hoje).map((a) => [a.bloco, a]))
  const listaBlocos = await listarBlocos(b)
  const antigos = new Set<string>()
  for (const bl of listaBlocos) {
    if (recentes.has(bl.id)) continue
    const ultimo = b.raw
      .prepare('select max(s.dia_estudo) as dia from study_sessions s join disciplines d on d.id = s.discipline_id where s.correct is not null and s.formato = ? and d.block_id = ?')
      .get(formato, bl.id) as { dia: string | null }
    if (!ultimo.dia) continue
    const a = agregar(somarDias(ultimo.dia, -27), ultimo.dia, bl.id)[0]
    if (a) {
      recentes.set(bl.id, a)
      antigos.add(bl.id)
    }
  }
  const p = notaProjetada(listaBlocos.map((bl) => ({ id: bl.id, itens: bl.itens, liquida: recentes.get(bl.id)?.liquida ?? 0, N: recentes.get(bl.id)?.n ?? 0 })))
  const falta: FaltaNaProva = !prova.total ? 'total' : !prova.porBloco ? 'blocos' : null
  const porBloco = p.porBloco.map((x) => ({ ...x, antigo: antigos.has(x.id) }))
  // com número calculado pelo app no lugar do que o edital não diz, não há nota projetada
  if (falta) return { formato, total: 0, completa: false, falta, porBloco: porBloco.map((x) => ({ ...x, projetada: null })) }
  return { formato, total: p.total, completa: p.completa, falta, porBloco }
}

export async function resumoBriefing(b: Banco, agora: string): Promise<ResumoBriefing> {
  const hoje = diaDeEstudo(agora)
  // 6.16: o período é o cronograma em curso; sem ele, a semana de domingo a sábado
  const atual = await cronogramaEm(b, hoje)
  const domingo = inicioDaSemana(hoje)
  const inicio = atual?.inicio ?? domingo
  const periodo = datasEntre(inicio, atual?.fim ?? somarDias(domingo, 6))

  const porDia = b.raw.prepare('select dia_estudo as dia, sum(duration_min) as min from study_sessions where dia_estudo <= ? group by dia_estudo').all(hoje) as { dia: string; min: number }[]
  const minutos: Record<string, number> = Object.fromEntries(porDia.map((r) => [r.dia, r.min]))
  const minutosSemana = porDia.filter((r) => r.dia >= inicio).reduce((a, r) => a + r.min, 0)
  const disp = await lerDisponibilidade(b)
  const metaSemanaMin = disponibilidadeDasDatas(disp, periodo).reduce((a, m) => a + m, 0)

  const p = await projecaoRecente(b, hoje)
  const cfg = await lerConfig(b)

  return {
    hoje,
    minutosHoje: minutos[hoje] ?? 0,
    sequencia: sequenciaDeEstudo(minutos, hoje),
    diasRecentes: diasRecentes(minutos, hoje),
    minutosSemana,
    metaSemanaMin,
    progressoSemana: progressoSemana(minutosSemana, [metaSemanaMin]),
    projecao: { formato: p.formato, total: p.total, completa: p.completa, falta: p.falta, itensProva: cfg.itensProva, porBloco: p.porBloco },
    sessoesHoje: await listarSessoesDoDia(b, hoje)
  }
}
