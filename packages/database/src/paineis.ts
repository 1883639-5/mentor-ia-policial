// Fase 4 — painéis (SPEC 4.9, 6.12, 6.13): notas de corte, Benchmark e Prontidão, Desempenho, Padrão de Erros, Jornada e Favoritas.
import {
  CAUSAS,
  calorDoDia,
  diasEstudadosNaJanela,
  diaDeEstudo,
  inicioDaSemana,
  maiorSequencia,
  padraoDeErros,
  prontidao,
  sequenciaDeEstudo,
  serieSemanal,
  somarDias,
  tempoPorTipo,
  variacaoPP,
  type Causa,
  type TipoSessao,
  type Formato,
  type PadraoDeErros,
  type Prontidao
} from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { progressoEdital } from './dominio'
import { uuidv7 } from './ids'
import { exigirTotalDaProva, lerConfig, projecaoRecente } from './repositorios'
import { pontosSql } from './formato'
import { BLOCO_EXTRAS, cutScores } from './schema'

// ---------- notas de corte ----------

export type NotaCorte = { id: string; ano: number; cargo: string; notaLiquida: number; obs: string | null }

export async function listarNotasCorte(b: Banco): Promise<NotaCorte[]> {
  return b.raw.prepare('select id, ano, cargo, nota_liquida as notaLiquida, obs from cut_scores order by ano desc, created_at desc').all() as NotaCorte[]
}

export async function salvarNotaCorte(b: Banco, e: { ano: number; cargo: string; notaLiquida: number; obs?: string | null }, agora: string): Promise<{ id: string }> {
  const cfg = await lerConfig(b)
  exigirTotalDaProva(cfg)
  const anoAtual = Number(agora.slice(0, 4))
  if (!Number.isInteger(e.ano) || e.ano < 1990 || e.ano > anoAtual + 1) throw new Error('Informe um ano válido para a nota de corte.')
  if (!e.cargo?.trim()) throw new Error('Informe o cargo.')
  if (!Number.isFinite(e.notaLiquida) || e.notaLiquida < 0 || e.notaLiquida > cfg.itensProva) throw new Error(`A nota de corte vai de 0 a ${cfg.itensProva} (nota líquida, C − E).`)
  const id = uuidv7(Date.parse(agora))
  await b.orm.insert(cutScores).values({ id, ano: e.ano, cargo: e.cargo.trim(), notaLiquida: e.notaLiquida, obs: e.obs?.trim() || null, createdAt: agora })
  return { id }
}

export async function excluirNotaCorte(b: Banco, id: string): Promise<void> {
  b.raw.prepare('delete from cut_scores where id = ?').run(id)
}

// ---------- helpers ----------

function minutosPorDia(b: Banco, hoje: string): Record<string, number> {
  const linhas = b.raw.prepare('select dia_estudo as dia, sum(duration_min) as min from study_sessions where dia_estudo <= ? group by dia_estudo').all(hoje) as { dia: string; min: number }[]
  return Object.fromEntries(linhas.map((r) => [r.dia, r.min]))
}

// ---------- Benchmark e Prontidão (6.12) ----------

/** Só o tempo nas matérias do edital: o das extras, mesmo excluídas, não conta na prontidão. */
function minutosDoEditalPorDia(b: Banco, hoje: string): Record<string, number> {
  const linhas = b.raw
    .prepare('select s.dia_estudo as dia, sum(s.duration_min) as min from study_sessions s join disciplines d on d.id = s.discipline_id where s.dia_estudo <= ? and d.block_id <> ? group by s.dia_estudo')
    .all(hoje, BLOCO_EXTRAS) as { dia: string; min: number }[]
  return Object.fromEntries(linhas.map((r) => [r.dia, r.min]))
}

export type PainelBenchmark = {
  hoje: string
  projecao: Awaited<ReturnType<typeof projecaoRecente>> & { itensProva: number }
  corte: NotaCorte | null
  notasCorte: NotaCorte[]
  prontidao: Prontidao & { topicosConcluidos: number; topicosTotal: number; diasEstudados: number }
}

export async function painelBenchmark(b: Banco, agora: string): Promise<PainelBenchmark> {
  const hoje = diaDeEstudo(agora)
  const cfg = await lerConfig(b)
  const proj = await projecaoRecente(b, hoje)
  const notasCorte = await listarNotasCorte(b)
  const corte = notasCorte[0] ?? null
  const edital = (await progressoEdital(b)).filter((d) => !d.extra)
  const topicos = edital.flatMap((d) => d.topicos)
  const concluidos = topicos.filter((t) => t.pct >= 0.8).length
  const diasEstudados = diasEstudadosNaJanela(minutosDoEditalPorDia(b, hoje), hoje)
  const pr = prontidao({
    cobertura: topicos.length ? concluidos / topicos.length : 0,
    projetada: proj.completa ? proj.total : null,
    corte: corte?.notaLiquida ?? null,
    diasEstudados
  })
  return { hoje, projecao: { ...proj, itensProva: cfg.itensProva }, corte, notasCorte, prontidao: { ...pr, topicosConcluidos: concluidos, topicosTotal: topicos.length, diasEstudados } }
}

// ---------- Desempenho (4.9) ----------

export type PainelDesempenho = {
  hoje: string
  /** 6.21: o formato mostrado; o desempenho é o líquido no Certo ou Errado e o acerto na múltipla escolha */
  formato: Formato
  /** régua do formato mostrado, em fração */
  regua: number
  /** formatos com baterias ou simulados registrados, o padrão do perfil primeiro */
  formatos: Formato[]
  semanas: { inicio: string; blocos: Record<string, number> }[]
  /** `extra`: fora do edital; a excluída só vem se tiver questões nos últimos 28 dias */
  disciplinas: { id: string; nome: string; bloco: string; extra: boolean; al: number | null; variacaoPP: number | null; n: number }[]
}

/** 6.21: cada formato em separado; sem formato pedido, o padrão do perfil. */
export async function painelDesempenho(b: Banco, agora: string, formatoPedido?: Formato, semanas = 8): Promise<PainelDesempenho> {
  const hoje = diaDeEstudo(agora)
  const cfg = await lerConfig(b)
  const registrados = new Set((b.raw.prepare('select distinct formato as f from study_sessions where correct is not null').all() as { f: Formato }[]).map((r) => r.f))
  const formatos = [cfg.formatoPadrao, ...(['ce', 'me'] as const).filter((f) => f !== cfg.formatoPadrao && registrados.has(f))]
  const formato = formatoPedido ?? cfg.formatoPadrao
  const ini = somarDias(inicioDaSemana(hoje), -7 * (semanas - 1))
  const sessoes = b.raw
    .prepare(
      `select s.dia_estudo as dia, d.block_id as chave, ${pontosSql('s')} as liquida, s.correct + s.wrong + s.blank as n
       from study_sessions s join disciplines d on d.id = s.discipline_id
       where s.correct is not null and s.formato = ? and s.dia_estudo between ? and ? and d.block_id <> ?`
    )
    .all(formato, ini, hoje, BLOCO_EXTRAS) as { dia: string; chave: string; liquida: number; n: number }[]
  const serie = serieSemanal(sessoes, hoje, semanas).map((s) => ({ inicio: s.inicio, blocos: s.valores }))

  const agregado = (de: string, ate: string) =>
    new Map(
      (
        b.raw
          .prepare(
            `select s.discipline_id as id, sum(${pontosSql('s')}) as liquida, sum(s.correct + s.wrong + s.blank) as n
             from study_sessions s where s.correct is not null and s.formato = ? and s.dia_estudo between ? and ? group by s.discipline_id`
          )
          .all(formato, de, ate) as { id: string; liquida: number; n: number }[]
      ).map((r) => [r.id, r])
    )
  const atual = agregado(somarDias(hoje, -27), hoje)
  const anterior = agregado(somarDias(hoje, -55), somarDias(hoje, -28))
  const al = (m: Map<string, { liquida: number; n: number }>, id: string) => (m.get(id)?.n ? m.get(id)!.liquida / m.get(id)!.n : null)
  const ds = b.raw.prepare('select id, nome, block_id as bloco, excluida from disciplines order by ordem').all() as { id: string; nome: string; bloco: string; excluida: number }[]
  return {
    hoje,
    formato,
    regua: formato === 'me' ? cfg.reguaMe : cfg.regua,
    formatos,
    semanas: serie,
    disciplinas: ds
      .map(({ excluida, ...d }) => ({ excluida, linha: { ...d, extra: d.bloco === BLOCO_EXTRAS, al: al(atual, d.id), variacaoPP: variacaoPP(al(atual, d.id), al(anterior, d.id)), n: atual.get(d.id)?.n ?? 0 } }))
      .filter((x) => !x.excluida || x.linha.n > 0)
      .map((x) => x.linha)
  }
}

// ---------- Padrão de Erros (4.9) ----------

export type PainelErros = {
  hoje: string
  causas: readonly Causa[]
  linhas: { id: string; nome: string; causas: Partial<Record<Causa, number>>; total: number }[]
  total: number
  destaques: PadraoDeErros
}

export async function painelErros(b: Banco, agora: string): Promise<PainelErros> {
  const hoje = diaDeEstudo(agora)
  const soma = (de: string, ate: string) =>
    b.raw
      .prepare(
        `select s.discipline_id as id, c.cause as causa, sum(c.count) as n
         from session_error_causes c join study_sessions s on s.id = c.session_id
         where s.dia_estudo between ? and ? group by s.discipline_id, c.cause`
      )
      .all(de, ate) as { id: string; causa: Causa; n: number }[]
  const atual = soma(somarDias(hoje, -27), hoje)
  const anterior: Partial<Record<Causa, number>> = {}
  for (const r of soma(somarDias(hoje, -55), somarDias(hoje, -28))) anterior[r.causa] = (anterior[r.causa] ?? 0) + r.n
  const ds = b.raw.prepare('select id, nome from disciplines order by ordem').all() as { id: string; nome: string }[]
  const linhas = ds
    .map((d) => {
      const causas: Partial<Record<Causa, number>> = {}
      for (const r of atual) if (r.id === d.id) causas[r.causa] = r.n
      return { id: d.id, nome: d.nome, causas, total: Object.values(causas).reduce((a, n) => a + (n ?? 0), 0) }
    })
    .filter((l) => l.total > 0)
  const destaques = padraoDeErros(
    linhas.map((l) => ({ disciplina: l.nome, causas: l.causas })),
    anterior
  )
  return { hoje, causas: CAUSAS, linhas, total: destaques.total, destaques }
}

// ---------- Jornada (6.13) ----------

export type PainelJornada = {
  hoje: string
  dias: { dia: string; minutos: number; calor: 0 | 1 | 2 | 3 | 4 }[]
  sequencia: number
  maiorSequencia: { dias: number; inicio: string | null; fim: string | null }
  diasEstudados: number
  horas: number
  minutosHoje: number
}

/** Mapa do ano: 53 semanas fechando na semana de hoje, começando num domingo. */
export async function painelJornada(b: Banco, agora: string): Promise<PainelJornada> {
  const hoje = diaDeEstudo(agora)
  const min = minutosPorDia(b, hoje)
  const ini = somarDias(inicioDaSemana(hoje), -7 * 52)
  const dias: PainelJornada['dias'] = []
  for (let d = ini; d <= hoje; d = somarDias(d, 1)) dias.push({ dia: d, minutos: min[d] ?? 0, calor: calorDoDia(min[d] ?? 0) })
  const janela = Object.fromEntries(dias.map((x) => [x.dia, x.minutos]))
  return {
    hoje,
    dias,
    sequencia: sequenciaDeEstudo(min, hoje),
    maiorSequencia: maiorSequencia(janela),
    diasEstudados: dias.filter((x) => x.minutos >= 30).length,
    horas: dias.reduce((a, x) => a + x.minutos, 0) / 60,
    minutosHoje: min[hoje] ?? 0
  }
}

// ---------- Favoritas (4.9) ----------

// ---------- tempo por tipo de estudo ----------

/** `cronograma`: do começo do cronograma em curso até hoje (6.16); sem cronograma, só hoje */
export type PeriodoTipos = 'cronograma' | 'mes' | 'tudo'

export type PainelTipos = { periodo: PeriodoTipos; totalMin: number; linhas: ReturnType<typeof tempoPorTipo> }

export async function painelTipos(b: Banco, periodo: PeriodoTipos, agora: string): Promise<PainelTipos> {
  const hoje = diaDeEstudo(agora)
  const desde = periodo === 'cronograma' ? ((await cronogramaEm(b, hoje))?.inicio ?? hoje) : periodo === 'mes' ? `${hoje.slice(0, 7)}-01` : ''
  const sessoes = b.raw.prepare('select source, tipo, duration_min as minutos, correct from study_sessions where dia_estudo >= ?').all(desde) as { source: string; tipo: TipoSessao | null; minutos: number; correct: number | null }[]
  const linhas = tempoPorTipo(sessoes.map((s) => ({ source: s.source, tipo: s.tipo, minutos: s.minutos, temPlacar: s.correct !== null })))
  return { periodo, totalMin: linhas.reduce((a, l) => a + l.minutos, 0), linhas }
}

export type Favorita ={ id: string; tipo: string; disciplina: string; topico: string | null; bizu: string | null; etiquetas: string[]; data: string }

const limparEtiquetas = (xs: string[]) => [...new Set(xs.map((x) => x.trim().toLowerCase().replace(/^#/, '')).filter(Boolean))]

export async function listarFavoritas(b: Banco, etiqueta?: string): Promise<Favorita[]> {
  const linhas = b.raw
    .prepare(
      `select m.id, m.kind, m.activity_type as tipo, d.nome as disciplina, t.titulo as topico, coalesce((select p.texto from bizu_paginas p where p.topic_id = m.topic_id and trim(p.texto) <> '' order by p.ordem limit 1), m.bizu_md) as bizu, m.tags_json as tags, m.scheduled_date as data
       from meta_items m join disciplines d on d.id = m.discipline_id left join topics t on t.id = m.topic_id
       where m.is_favorite = 1 order by m.scheduled_date desc, m.id`
    )
    .all() as { id: string; kind: string; tipo: string | null; disciplina: string; topico: string | null; bizu: string | null; tags: string | null; data: string }[]
  const lista = linhas.map((l) => ({ id: l.id, tipo: l.tipo ?? l.kind, disciplina: l.disciplina, topico: l.topico, bizu: l.bizu?.trim() || null, etiquetas: l.tags ? (JSON.parse(l.tags) as string[]) : [], data: l.data }))
  return etiqueta ? lista.filter((f) => f.etiquetas.includes(etiqueta.toLowerCase().replace(/^#/, ''))) : lista
}

function existeBloco(b: Banco, id: string): void {
  if (!b.raw.prepare('select 1 from meta_items where id = ?').get(id)) throw new Error('Bloco não encontrado.')
}

export async function marcarFavorita(b: Banco, metaItemId: string, favorita: boolean): Promise<void> {
  existeBloco(b, metaItemId)
  b.raw.prepare('update meta_items set is_favorite = ? where id = ?').run(favorita ? 1 : 0, metaItemId)
}

export async function definirEtiquetas(b: Banco, metaItemId: string, etiquetas: string[]): Promise<string[]> {
  existeBloco(b, metaItemId)
  const limpas = limparEtiquetas(etiquetas)
  b.raw.prepare('update meta_items set tags_json = ? where id = ?').run(limpas.length ? JSON.stringify(limpas) : null, metaItemId)
  return limpas
}
