// SPEC 6.19 — Avaliação ao fim de cada cronograma: coleta os números do período, grava o retrato e mede os compromissos.
import {
  MIN_DIA_ESTUDADO,
  alvoProporcional,
  datasEntre,
  periodoAAvaliar,
  trechosDoCronograma,
  diaDeEstudo,
  diaDaSemana,
  inicioDaSemana,
  montarAvaliacao,
  sequenciaDeEstudo,
  somarDias,
  type Avaliacao,
  type CardSugerido,
  type Causa,
  type Compromisso,
  type CompromissoMedido,
  type DisciplinaAvaliada,
  type EntradaAvaliacao,
  chaveDoAssunto,
  type Formato,
  type TempoPorTipo,
  type TipoAtividade,
  type TomAvaliacao
} from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { cronogramaEm } from './cronograma'
import { encaixarNoDia } from './horarios'
import { gerarMetaSemanal, parametrosDe } from './motor'
import { planejamentoAtivo, type Planejamento } from './plano'
import { lerConfig, lerDisponibilidade } from './repositorios'
import { TOPICOS_DAS_EXTRAS } from './schema'

type Periodo = { inicio: string; fim: string }

const TIPOS_ESTUDO = ['teoria', 'mapeamento', 'lei_seca', 'livre']
const noPeriodo = (dia: string | null, p: Periodo): boolean => !!dia && dia >= p.inicio && dia <= p.fim

type Sessao = { dia: string; min: number; source: string; disciplina: string; topico: string | null; item: string | null; C: number | null; E: number | null; B: number | null; id: string; f: Formato }
type Item = { id: string; kind: string; tipo: TipoAtividade | null; previsto: number; feito: number | null; status: string; concluidoEm: string | null; data: string | null; expira: string | null; parcial: number; topico: string | null }

const lerSessoes = (b: Banco): Sessao[] =>
  b.raw
    .prepare('select id, dia_estudo as dia, duration_min as min, source, discipline_id as disciplina, topic_id as topico, meta_item_id as item, correct as C, wrong as E, blank as B, formato as f from study_sessions')
    .all() as Sessao[]

const lerItens = (b: Banco): Item[] =>
  b.raw
    .prepare('select id, kind, activity_type as tipo, duration_min as previsto, concluido_min as feito, status, completed_at as concluidoEm, scheduled_date as data, expires_at as expira, parcial, topic_id as topico from meta_items where revisao_marcada = 0')
    .all() as Item[]

/** Desempenho em 0–100 (6.21: líquido no Certo ou Errado, acerto na múltipla escolha), ou null sem questões. Não mistura formatos: passe sessões de um só. */
function acerto(ss: Sessao[]): { n: number; al: number | null; erradas: number } {
  let n = 0
  let liquida = 0
  let erradas = 0
  for (const s of ss) {
    if (s.C === null) continue
    n += s.C + s.E! + s.B!
    liquida += s.f === 'me' ? s.C : s.C - s.E!
    erradas += s.E!
  }
  return { n, al: n ? (liquida / n) * 100 : null, erradas }
}

/** Primeiro dia estudado: sem nenhum estudo, não há o que avaliar. */
function primeiroDia(b: Banco): string | null {
  return (b.raw.prepare('select min(dia_estudo) as d from study_sessions').get() as { d: string | null }).d
}

/** Minutos de estudo previstos para as datas: disponibilidade menos a Arena, dia a dia. */
const planoDe = (datas: string[], disp: number[], arenaMin: number): number => datas.reduce((a, d) => a + Math.max(0, (disp[diaDaSemana(d)] ?? 0) - arenaMin), 0)

/** O próximo cronograma: o que já começou depois do período ou, se ainda não há, a duração guardada. */
async function proximoDe(b: Banco, p: Periodo, diasCronograma: number, disp: number[], arenaMin: number): Promise<{ dias: number; comDisponibilidade: number; planoMin: number }> {
  const de = somarDias(p.fim, 1)
  const c = await cronogramaEm(b, de)
  const ate = c && c.inicio === de ? c.fim : somarDias(de, diasCronograma - 1)
  const datas = datasEntre(de, ate)
  return { dias: datas.length, comDisponibilidade: datas.filter((d) => (disp[diaDaSemana(d)] ?? 0) > 0).length, planoMin: planoDe(datas, disp, arenaMin) }
}

function coletar(
  b: Banco,
  p: Periodo,
  agora: string,
  disp: number[],
  arenaMin: number,
  cfg: { fimPrimeiraPassada: string; contextoPessoal: string; formatoPadrao: Formato; reguaMe: number },
  anteriores: Compromisso[],
  tonsAnteriores: TomAvaliacao[],
  proximo: { dias: number; comDisponibilidade: number; planoMin: number },
  periodoAnterior: Periodo | null,
  plano: Planejamento | null = null
): EntradaAvaliacao {
  const hoje = diaDeEstudo(agora)
  const sessoes = lerSessoes(b)
  const itens = lerItens(b)
  const doPeriodo = sessoes.filter((s) => noPeriodo(s.dia, p))
  const estudo = doPeriodo.filter((s) => s.source !== 'arena')

  const dias = datasEntre(p.inicio, p.fim)
  const minutosDia: Record<string, number> = {}
  for (const s of sessoes) minutosDia[s.dia] = (minutosDia[s.dia] ?? 0) + s.min
  const diasEstudados = dias.filter((d) => (minutosDia[d] ?? 0) >= MIN_DIA_ESTUDADO).length
  const dispDe = (d: string) => disp[diaDaSemana(d)] ?? 0

  // Compromissos cumpridos ou não dependem de cada item concluído no período.
  const concluidos = itens.filter((i) => i.status === 'concluido' && i.concluidoEm && noPeriodo(diaDeEstudo(i.concluidoEm), p))
  const ficaram = itens.filter((i) => i.kind === 'activity' && i.status !== 'concluido' && noPeriodo(i.data, p))

  // Tempo real por tipo: o das sessões do card; bateria sem card conta em "questões"; o resto é estudo livre.
  const minDoItem = new Map<string, number>()
  for (const s of doPeriodo) if (s.item) minDoItem.set(s.item, (minDoItem.get(s.item) ?? 0) + s.min)
  const tempos = new Map<TipoAtividade, TempoPorTipo>()
  const somar = (tipo: TipoAtividade, reais: number, previsto: number, cards: number) => {
    const t = tempos.get(tipo) ?? { tipo, reaisMin: 0, previstoMin: 0, cards: 0 }
    tempos.set(tipo, { tipo, reaisMin: t.reaisMin + reais, previstoMin: t.previstoMin + previsto, cards: t.cards + cards })
  }
  const contados = new Set<string>()
  for (const i of concluidos) {
    if (i.kind !== 'activity' || !i.tipo) continue
    const reais = minDoItem.get(i.id) ?? i.feito ?? 0
    if (reais <= 0) continue
    somar(i.tipo, reais, i.previsto, 1)
    contados.add(i.id)
  }
  // 6.4: as revisões marcadas não são previstas, mas o tempo estudado nelas é de Revisão
  const marcadas = new Set((b.raw.prepare('select id from meta_items where revisao_marcada = 1').all() as { id: string }[]).map((x) => x.id))
  for (const s of estudo) {
    if (s.item && contados.has(s.item)) continue
    somar(s.item && marcadas.has(s.item) ? 'revisao' : s.C === null ? 'livre' : 'questoes', s.min, 0, 0)
  }

  const reforcos = itens.filter((i) => i.kind === 'reinforcement')
  const vencidos = reforcos.filter((i) => i.expira && noPeriodo(diaDeEstudo(i.expira), p) && (i.status === 'expirado' || (i.status === 'pendente' && i.expira < agora))).length

  // Trechos de 7 dias: em dia quando todas as atividades do trecho foram feitas até o último dia dele.
  // O que ficou por fazer (pendente ou não cumprido) conta como feito hoje, isto é, com atraso.
  let emDia = 0
  let comAtraso = 0
  let diasAtraso = 0
  const cronogramas = b.raw.prepare('select id, week_start as inicio, fim from weekly_metas where week_start <= ? and fim >= ? and fim >= week_start').all(p.fim, p.inicio) as { id: string; inicio: string; fim: string }[]
  const doTrecho = b.raw.prepare("select status, completed_at as em from meta_items where meta_id = ? and kind = 'activity' and scheduled_date between ? and ?")
  for (const m of cronogramas) {
    for (const t of trechosDoCronograma(m.inicio, m.fim)) {
      if (!noPeriodo(t.fim, p)) continue
      const doCard = doTrecho.all(m.id, t.inicio, t.fim) as { status: string; em: string | null }[]
      if (doCard.length === 0) continue
      const ultimo = doCard.map((i) => (i.status === 'concluido' && i.em ? diaDeEstudo(i.em) : hoje)).sort().at(-1)!
      if (ultimo <= t.fim) emDia++
      else {
        comAtraso++
        diasAtraso += Math.round((Date.parse(ultimo) - Date.parse(t.fim)) / 86_400_000)
      }
    }
  }

  // Disciplinas com questões no período: pior tópico, causas e erros repetidos.
  const nomes = b.raw.prepare('select id, nome from disciplines order by ordem').all() as { id: string; nome: string }[]
  const topicos = new Map((b.raw.prepare('select id, titulo from topics').all() as { id: string; titulo: string }[]).map((t) => [t.id, t.titulo]))
  const causas = b.raw
    .prepare(
      'select s.discipline_id as d, s.topic_id as t, s.formato as f, c.cause as causa, sum(c.count) as n from session_error_causes c join study_sessions s on s.id = c.session_id where s.dia_estudo between ? and ? group by s.discipline_id, s.topic_id, s.formato, c.cause'
    )
    .all(p.inicio, p.fim) as { d: string; t: string | null; f: Formato; causa: Causa; n: number }[]
  // 6.21: uma linha por matéria e formato; com os dois formatos no período, o nome diz qual é qual
  const NOME_CURTO: Record<Formato, string> = { ce: 'Certo ou Errado', me: 'múltipla escolha' }
  const disciplinas: DisciplinaAvaliada[] = nomes.flatMap((d) => {
    const daMateria = doPeriodo.filter((s) => s.disciplina === d.id && s.C !== null)
    const formatos = (['ce', 'me'] as const).filter((f) => daMateria.some((s) => s.f === f))
    return formatos.map((f) => linhaDaMateria(d, f, daMateria.filter((s) => s.f === f), formatos.length > 1))
  })
  function linhaDaMateria(d: { id: string; nome: string }, f: Formato, ss: Sessao[], dois: boolean): DisciplinaAvaliada {
    const causasF = causas.filter((c) => c.f === f)
    const geral = acerto(ss)
    const porTopico = [...new Set(ss.flatMap((s) => (s.topico ? [s.topico] : [])))]
      .map((t) => ({ t, ...acerto(ss.filter((s) => s.topico === t)) }))
      .filter((x) => x.n >= 5)
      .sort((x, y) => x.al! - y.al!)
    const soma: Partial<Record<Causa, number>> = {}
    for (const c of causasF.filter((c) => c.d === d.id)) soma[c.causa] = (soma[c.causa] ?? 0) + c.n
    return {
        id: d.id,
        nome: dois ? `${d.nome} (${NOME_CURTO[f]})` : d.nome,
        ...(f === 'me' ? { formato: f, regua: Math.round(cfg.reguaMe * 100) } : {}),
        questoes: geral.n,
        al: geral.al,
        piorTopico: porTopico[0] ? { id: porTopico[0].t, titulo: topicos.get(porTopico[0].t) ?? '', al: porTopico[0].al! } : null,
        erradas: geral.erradas,
        causas: soma,
        repetidos: causasF.filter((c) => c.d === d.id && c.t && c.n >= 3).map((c) => ({ topicoId: c.t!, topico: topicos.get(c.t!) ?? '', causa: c.causa, vezes: c.n }))
      }
  }

  // Ritmo: tópico "visto" no primeiro estudo concluído ou na primeira bateria que vale (6.10). Os assuntos das extras não são do edital.
  const deExtra = new Set((b.raw.prepare(TOPICOS_DAS_EXTRAS).all() as { id: string }[]).map((t) => t.id))
  const vistoEm = new Map<string, string>()
  const ver = (t: string, dia: string) => !deExtra.has(t) && (!vistoEm.has(t) || dia < vistoEm.get(t)!) && vistoEm.set(t, dia)
  for (const i of itens) if (i.status === 'concluido' && !i.parcial && i.topico && i.concluidoEm && i.tipo && TIPOS_ESTUDO.includes(i.tipo)) ver(i.topico, diaDeEstudo(i.concluidoEm))
  for (const s of sessoes) if (s.topico && s.C !== null && s.C + s.E! + s.B! >= 10) ver(s.topico, s.dia)
  const primeiro = primeiroDia(b) ?? p.inicio
  // as quatro últimas "semanas" são trechos de 7 dias que terminam no fim do período
  const semanasRitmo = [3, 2, 1, 0].map((k) => somarDias(p.fim, -6 - 7 * k)).filter((s) => somarDias(s, 6) >= primeiro)
  const vistosPorSemana = semanasRitmo.map((s) => [...vistoEm.values()].filter((d) => d >= s && d <= somarDias(s, 6)).length)
  const faltam = topicos.size - deExtra.size - [...vistoEm.values()].filter((d) => d <= p.fim).length

  // 6.21: o acerto geral (e a queda de 5 pontos do tom) usa o formato padrão do perfil
  const doPadrao = (s: Sessao) => s.f === cfg.formatoPadrao
  const atual = acerto(estudo.filter(doPadrao))
  // "anterior" é o período da avaliação anterior; sem ela, os mesmos dias logo antes
  const antes = periodoAnterior ?? { inicio: somarDias(p.inicio, -dias.length), fim: somarDias(p.inicio, -1) }
  const anterior = acerto(sessoes.filter((s) => doPadrao(s) && noPeriodo(s.dia, antes)))
  const minutos = estudo.reduce((a, s) => a + s.min, 0)

  const entrada: EntradaAvaliacao = {
    periodo: p,
    dias: dias.length,
    planoMin: planoDe(dias, disp, arenaMin),
    minutos,
    diasEstudados,
    diasComDisponibilidade: Math.max(diasEstudados, dias.filter((d) => dispDe(d) > 0).length),
    sequencia: sequenciaDeEstudo(minutosDia, p.fim),
    atividades: {
      concluidas: concluidos.filter((i) => i.kind === 'activity').length,
      previstas: concluidos.filter((i) => i.kind === 'activity').length + ficaram.length,
      ignoradas: ficaram.length
    },
    questoes: { total: atual.n, al: atual.al, alAnterior: anterior.al, ...(cfg.formatoPadrao === 'me' ? { formato: 'me' as const } : {}) },
    disciplinas,
    tempoPorTipo: [...tempos.values()],
    reforcos: { pendentes: reforcos.filter((i) => i.status === 'pendente').length, vencidos },
    metas: { emDia, comAtraso, diasAtraso },
    ritmo: { vistosPorSemana, faltam, hoje, fimPrimeiraPassada: cfg.fimPrimeiraPassada },
    anteriores: [],
    tonsAnteriores,
    contexto: cfg.contextoPessoal,
    ciclo: cicloDe(b, plano, p),
    proximoDias: proximo.dias,
    proximoDiasComDisponibilidade: proximo.comDisponibilidade,
    proximoPlanoMin: proximo.planoMin
  }
  const reforcosNoPrazo = reforcos.filter((i) => i.status === 'concluido' && i.concluidoEm && noPeriodo(diaDeEstudo(i.concluidoEm), p) && (!i.expira || i.concluidoEm <= i.expira)).length
  // horas e dias: o alvo vira proporcional aos dias que o período teve de fato
  entrada.anteriores = anteriores.map((c) => ({ ...c, alvo: alvoProporcional(c, entrada.dias), real: medir(c, entrada, causas, doPeriodo, reforcosNoPrazo) }))
  return entrada
}

/** 6.17: voltas do ciclo fechadas no período e o quanto da volta atual já foi feito. */
function cicloDe(b: Banco, plano: Planejamento | null, p: Periodo): EntradaAvaliacao['ciclo'] {
  if (plano?.modo !== 'ciclo') return null
  const itens = b.raw.prepare('select volta, status, duration_min as previsto, concluido_min as feito, completed_at as em from meta_items where volta is not null and created_at >= ?').all(plano.inicio) as { volta: number; status: string; previsto: number; feito: number | null; em: string | null }[]
  let fechadas = 0
  for (let v = 1; v <= plano.voltaAtual; v++) {
    const da = itens.filter((i) => i.volta === v)
    if (da.length === 0 || da.some((i) => i.status === 'pendente')) continue
    const fim = da.flatMap((i) => (i.em ? [diaDeEstudo(i.em)] : [])).sort().at(-1) ?? null
    if (noPeriodo(fim, p)) fechadas++
  }
  const atual = itens.filter((i) => i.volta === plano.voltaAtual)
  const total = atual.reduce((a, i) => a + i.previsto, 0)
  const feito = atual.reduce((a, i) => a + (i.feito ?? (i.status === 'concluido' ? i.previsto : 0)), 0)
  return { fechadas, atual: plano.voltaAtual, pct: total ? Math.min(100, Math.round((feito / total) * 100)) : 0 }
}

/** O número real, neste período, de um compromisso da avaliação anterior; null quando não há o que medir. */
function medir(c: Compromisso, e: EntradaAvaliacao, causas: { t: string | null; causa: Causa; n: number }[], doPeriodo: Sessao[], reforcosNoPrazo: number): CompromissoMedido['real'] {
  const arred = (x: number) => Math.round(x * 10) / 10
  switch (c.tipo) {
    case 'horas':
      return e.minutos
    case 'dias':
      return e.diasEstudados
    case 'reforcos':
      return reforcosNoPrazo
    case 'al_geral':
      return e.questoes.al === null ? null : arred(e.questoes.al)
    case 'al_disciplina': {
      // 6.21: mede no mesmo formato em que o compromisso foi feito
      const al = e.disciplinas.find((d) => d.id === c.disciplinaId && (d.formato ?? 'ce') === (c.formato ?? 'ce'))?.al
      return al === undefined || al === null ? null : arred(al)
    }
    case 'duracao_tipo': {
      const t = e.tempoPorTipo.find((x) => x.tipo === c.tipoAtividade)
      return t && t.cards > 0 ? Math.round(t.reaisMin / t.cards) : null
    }
    case 'questoes_pct': {
      const total = e.tempoPorTipo.reduce((a, t) => a + t.reaisMin, 0)
      const q = e.tempoPorTipo.filter((t) => t.tipo === 'questoes' || t.tipo === 'teste').reduce((a, t) => a + t.reaisMin, 0)
      return total ? Math.round((q / total) * 100) : null
    }
    case 'erros_repetidos':
      // só dá para dizer que parou de errar se houve questões do tópico no período
      if (!doPeriodo.some((s) => s.topico === c.topicoId && s.C !== null)) return null
      return causas.filter((x) => x.t === c.topicoId && x.causa === c.causa).reduce((a, x) => a + x.n, 0)
  }
}

export type AvaliacaoGravada = {
  id: string
  criadaEm: string
  lidaEm: string | null
  avaliacao: Avaliacao
  /** orientações que já viraram card */
  comCard: string[]
}

export type AvaliacaoResumo = { id: string; inicio: string; fim: string; tom: TomAvaliacao; lidaEm: string | null; minutos: number; al: number | null; cumpridos: number; total: number }

/** O retrato gravado. `cardsAvulsos`: cards criados a partir de um assunto que não virou compromisso. */
type Dados = Avaliacao & { cardsAvulsos?: Record<string, string> }

type Linha = { id: string; inicio: string; fim: string; tom: TomAvaliacao; dados: string; criadaEm: string; lidaEm: string | null }
const SELECT = 'select id, inicio, fim, tom, dados_json as dados, criada_em as criadaEm, lida_em as lidaEm from avaliacoes'

export async function gerarAvaliacao(b: Banco, agora: string, p: Periodo): Promise<string> {
  const cfg = await lerConfig(b)
  const disp = await lerDisponibilidade(b)
  const arena = (await parametrosDe(b)).arenaMinDia
  const antes = b.raw.prepare(`${SELECT} where inicio < ? order by inicio desc limit 2`).all(p.inicio) as Linha[]
  const anteriores = antes[0]
    ? (b.raw.prepare('select compromisso_json as j from compromissos where avaliacao_id = ? order by ordem').all(antes[0].id) as { j: string }[]).map((x) => JSON.parse(x.j) as Compromisso)
    : []
  const proximo = await proximoDe(b, p, cfg.diasCronograma, disp, arena)
  const periodoAnterior = antes[0] ? { inicio: antes[0].inicio, fim: antes[0].fim } : null
  const avaliacao = montarAvaliacao(coletar(b, p, agora, disp, arena, cfg, anteriores, antes.map((a) => a.tom), proximo, periodoAnterior, await planejamentoAtivo(b)))

  // Refazer o mesmo período mantém o "já li" e os cards que viraram da anterior.
  const velha = b.raw.prepare(`${SELECT} where inicio = ?`).get(p.inicio) as Linha | undefined
  const cards = new Map(
    velha ? (b.raw.prepare('select chave, meta_item_id as m from compromissos where avaliacao_id = ? and meta_item_id is not null').all(velha.id) as { chave: string; m: string }[]).map((x) => [x.chave, x.m]) : []
  )
  const id = velha?.id ?? uuidv7(Date.parse(agora))
  const avulsos = velha ? (JSON.parse(velha.dados) as Dados).cardsAvulsos : undefined
  const dados: Dados = avulsos ? { ...avaliacao, cardsAvulsos: avulsos } : avaliacao
  await b.transacao(async () => {
    b.raw.prepare('delete from compromissos where avaliacao_id = ?').run(id)
    b.raw.prepare('delete from avaliacoes where id = ?').run(id)
    b.raw
      .prepare('insert into avaliacoes (id, inicio, fim, tom, dados_json, criada_em, lida_em) values (?, ?, ?, ?, ?, ?, ?)')
      .run(id, p.inicio, p.fim, avaliacao.tom, JSON.stringify(dados), agora, velha?.lidaEm ?? null)
    avaliacao.orientacoes.forEach((o, k) =>
      b.raw
        .prepare('insert into compromissos (id, avaliacao_id, chave, ordem, compromisso_json, meta_item_id) values (?, ?, ?, ?, ?, ?)')
        .run(uuidv7(Date.parse(agora) + k + 1), id, o.id, k, JSON.stringify(o.compromisso), cards.get(o.id) ?? null)
    )
  })
  return id
}

/** Gera a avaliação do último cronograma fechado, se ainda não existir. Devolve o id da nova, ou null. */
export async function gerarAvaliacaoPendente(b: Banco, agora: string): Promise<string | null> {
  const primeiro = primeiroDia(b)
  if (!primeiro) return null
  // o último que terminou antes de hoje; um encerrado no próprio dia em que começou não tem dias
  const f = b.raw.prepare('select week_start as inicio, fim, legado from weekly_metas where fim < ? and fim >= week_start order by fim desc limit 1').get(diaDeEstudo(agora)) as
    | { inicio: string; fim: string; legado: number }
    | undefined
  // Na atualização, com a meta antiga (legado) ainda em curso, a semana antiga já fechada espera:
  // sai uma só avaliação, quando a em curso fechar (desenho, seção 8).
  if (f?.legado && (await cronogramaEm(b, diaDeEstudo(agora)))?.legado) return null
  const ultimaFim = (b.raw.prepare('select max(fim) as f from avaliacoes').get() as { f: string | null }).f
  const p = periodoAAvaliar({ fechado: f ? { inicio: f.inicio, fim: f.fim, legado: !!f.legado } : null, ultimaFim, primeiroDia: primeiro })
  if (!p || b.raw.prepare('select 1 from avaliacoes where inicio = ?').get(p.inicio)) return null
  return gerarAvaliacao(b, agora, p)
}

/** Recalcula uma avaliação já gravada, com os mesmos dias. */
export async function refazerAvaliacao(b: Banco, id: string, agora: string): Promise<string> {
  const r = b.raw.prepare(`${SELECT} where id = ?`).get(id) as Linha | undefined
  if (!r) throw new Error('Avaliação não encontrada.')
  return gerarAvaliacao(b, agora, { inicio: r.inicio, fim: r.fim })
}

/** A avaliação pedida, ou a mais recente. */
export function lerAvaliacao(b: Banco, id?: string): AvaliacaoGravada | null {
  const r = (id ? b.raw.prepare(`${SELECT} where id = ?`).get(id) : b.raw.prepare(`${SELECT} order by inicio desc limit 1`).get()) as Linha | undefined
  if (!r) return null
  const comCard = (b.raw.prepare('select chave from compromissos where avaliacao_id = ? and meta_item_id in (select id from meta_items)').all(r.id) as { chave: string }[]).map((x) => x.chave)
  const { cardsAvulsos = {}, ...avaliacao } = JSON.parse(r.dados) as Dados
  const existe = b.raw.prepare('select 1 from meta_items where id = ?')
  for (const [chave, item] of Object.entries(cardsAvulsos)) if (existe.get(item)) comCard.push(chave)
  return { id: r.id, criadaEm: r.criadaEm, lidaEm: r.lidaEm, avaliacao, comCard }
}

export function listarAvaliacoes(b: Banco): AvaliacaoResumo[] {
  return (b.raw.prepare(`${SELECT} order by inicio desc`).all() as Linha[]).map((r) => {
    const a = JSON.parse(r.dados) as Avaliacao
    const medidos = a.compromissos.filter((c) => c.resultado !== 'sem_medida')
    return { id: r.id, inicio: r.inicio, fim: r.fim, tom: r.tom, lidaEm: r.lidaEm, minutos: a.desempenho.minutos, al: a.desempenho.al, cumpridos: medidos.filter((c) => c.resultado === 'cumprido').length, total: medidos.length }
  })
}

export function marcarAvaliacaoLida(b: Banco, id: string, agora: string): void {
  b.raw.prepare('update avaliacoes set lida_em = coalesce(lida_em, ?) where id = ?').run(agora, id)
}

export type ResumoMentor = {
  /** a avaliação mais recente, para o Briefing */
  ultima: { id: string; periodo: Periodo; tom: TomAvaliacao; lida: boolean; recadoCurto: string; cumpridos: number; total: number; orientacoes: number } | null
  /** compromissos do cronograma em curso, medidos até agora */
  andamento: { dia: number; de: number; confereEm: string; itens: CompromissoMedido[] } | null
}

export async function resumoMentor(b: Banco, agora: string): Promise<ResumoMentor> {
  const g = lerAvaliacao(b)
  if (!g) return { ultima: null, andamento: null }
  const a = g.avaliacao
  const medidos = a.compromissos.filter((c) => c.resultado !== 'sem_medida')
  const ultima = {
    id: g.id,
    periodo: a.periodo,
    tom: a.tom,
    lida: g.lidaEm !== null,
    recadoCurto: a.recado.split(/(?<=\.)\s/).slice(0, 2).join(' '),
    cumpridos: medidos.filter((c) => c.resultado === 'cumprido').length,
    total: medidos.length,
    orientacoes: a.orientacoes.length
  }
  // o cronograma em curso, se começou depois do período avaliado
  const hoje = diaDeEstudo(agora)
  const atual = await cronogramaEm(b, hoje)
  if (!atual || atual.inicio <= a.periodo.fim) return { ultima, andamento: null }
  const { inicio, fim } = atual
  const anteriores = (b.raw.prepare('select compromisso_json as j from compromissos where avaliacao_id = ? order by ordem').all(g.id) as { j: string }[]).map((x) => JSON.parse(x.j) as Compromisso)
  const disp = await lerDisponibilidade(b)
  const arena = (await parametrosDe(b)).arenaMinDia
  const cfg = await lerConfig(b)
  const e = coletar(b, { inicio, fim }, agora, disp, arena, cfg, anteriores, [], await proximoDe(b, atual, cfg.diasCronograma, disp, arena), a.periodo)
  const dia = Math.round((Date.parse(hoje) - Date.parse(inicio)) / 86_400_000) + 1
  return { ultima, andamento: { dia, de: datasEntre(inicio, fim).length, confereEm: somarDias(fim, 1), itens: e.anteriores } }
}

/** "Pôr na semana": cria o card da orientação (ou do assunto) no dia de hoje; chamar de novo não duplica. */
export async function porNaSemana(b: Banco, avaliacaoId: string, chave: string, agora: string): Promise<{ itemId: string; criado: boolean }> {
  const r = b.raw.prepare(`${SELECT} where id = ?`).get(avaliacaoId) as Linha | undefined
  if (!r) throw new Error('Avaliação não encontrada.')
  const dados = JSON.parse(r.dados) as Dados
  const c = b.raw.prepare('select id, meta_item_id as m from compromissos where avaliacao_id = ? and chave = ?').get(avaliacaoId, chave) as { id: string; m: string | null } | undefined
  const assunto = dados.assuntos.revisar.find((x) => chaveDoAssunto(x.disciplinaId, x.formato) === chave)
  const card: CardSugerido | undefined =
    dados.orientacoes.find((o) => o.id === chave)?.card ??
    (assunto && { disciplinaId: assunto.disciplinaId, topicoId: assunto.piorTopico?.id ?? null, tipo: 'questoes', minutos: 60 })
  if (!card) throw new Error('Esta orientação não vira card.')
  if (!b.raw.prepare('select 1 from disciplines where id = ? and excluida = 0').get(card.disciplinaId)) throw new Error('Esta matéria foi excluída.')
  const atual = c?.m ?? dados.cardsAvulsos?.[chave]
  if (atual && b.raw.prepare('select 1 from meta_items where id = ?').get(atual)) return { itemId: atual, criado: false }

  const hoje = diaDeEstudo(agora)
  const meta = (await cronogramaEm(b, hoje)) ?? (await gerarMetaSemanal(b, agora))
  const itemId = uuidv7(Date.parse(agora))
  await b.transacao(async () => {
    b.raw
      .prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, status, created_at) values (?, ?, 'activity', ?, ?, ?, ?, 'pendente', ?)")
      .run(itemId, meta.id, card.tipo, card.disciplinaId, card.topicoId, card.minutos, agora)
    await encaixarNoDia(b, itemId, hoje, agora)
    if (c) b.raw.prepare('update compromissos set meta_item_id = ? where id = ?').run(itemId, c.id)
    else b.raw.prepare('update avaliacoes set dados_json = ? where id = ?').run(JSON.stringify({ ...dados, cardsAvulsos: { ...dados.cardsAvulsos, [chave]: itemId } }), avaliacaoId)
  })
  return { itemId, criado: true }
}
