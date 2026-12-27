// Fase 3 — Arena de flashcards (SPEC 6.9): cards, fila do dia, resposta e importação do CSV.
import { eq } from 'drizzle-orm'
import {
  chaveDoCard,
  diaDeEstudo,
  filaDoDia,
  idDoTopico,
  lerCardsIA,
  lerCsvFlashcards,
  novoCartao,
  previsaoCartao,
  notaDaResposta,
  revisarCartao,
  validarCard,
  type Nota,
  type NovoCard,
  type TipoCard
} from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { parametrosDe } from './motor'
import { arenaCards, arenaReviews, studySessions } from './schema'

export type StatusCard = 'rascunho' | 'ativo' | 'suspenso' | 'exportado_anki'

export type Card = {
  id: string
  tipo: TipoCard
  disciplinaId: string
  disciplina: string
  topicoId: string | null
  frente: string
  verso: string | null
  gabarito: 'C' | 'E' | null
  pegadinha: string | null
  fundamento: string | null
  fonteTexto: string | null
  status: StatusCard
  criadoPor: 'ia' | 'manual' | 'importado'
  origem: string | null
  dueAt: string
  novo: boolean
  criadoEm: string
}

const SELECT_CARD = `
  select c.id, c.tipo, c.discipline_id as disciplinaId, d.nome as disciplina, c.topic_id as topicoId, c.frente, c.verso, c.gabarito,
         c.pegadinha, c.fundamento, c.fonte_texto as fonteTexto, c.status, c.criado_por as criadoPor, c.origem, c.due_at as dueAt,
         c.novo, c.created_at as criadoEm
  from arena_cards c join disciplines d on d.id = c.discipline_id`

const paraCard = (x: Record<string, unknown>): Card => ({ ...(x as unknown as Card), novo: !!x.novo })

/** Um card por revisão conta no máximo 2 min no tempo de estudo (evita contar a tela parada). */
const MAX_MS_POR_REVISAO = 120_000

// ---------- cards ----------

export type EntradaCard = NovoCard & {
  disciplinaId: string
  topicoId?: string | null
  pegadinha?: string | null
  fundamento?: string | null
  origem?: string | null
}

/** Cards da IA nascem como rascunho (fora da fila); os demais já ativos. */
export async function criarCard(b: Banco, e: EntradaCard, agora: string): Promise<{ id: string }> {
  const v = validarCard(e)
  if (!v.ok) throw new Error(v.erro)
  const id = uuidv7(Date.parse(agora))
  const estado = await novoCartao(id, agora)
  await b.orm.insert(arenaCards).values({
    id,
    tipo: e.tipo,
    disciplineId: e.disciplinaId,
    topicId: e.topicoId ?? null,
    frente: e.frente.trim(),
    verso: e.tipo === 'pergunta_resposta' ? e.verso!.trim() : null,
    gabarito: e.tipo === 'cebraspe' ? e.gabarito! : null,
    pegadinha: e.pegadinha?.trim() || null,
    fundamento: e.fundamento?.trim() || null,
    fonteChunkId: e.fonteChunkId ?? null,
    fonteTexto: e.fonteTexto?.trim() || null,
    status: e.criadoPor === 'ia' ? 'rascunho' : 'ativo',
    criadoPor: e.criadoPor,
    origem: e.origem ?? null,
    chave: chaveDoCard(e.frente),
    fsrsJson: estado.fsrsJson,
    dueAt: estado.dueAt,
    createdAt: agora
  })
  return { id }
}

export type AlteracaoCard = Partial<Pick<Card, 'frente' | 'verso' | 'gabarito' | 'pegadinha' | 'fundamento' | 'fonteTexto' | 'disciplinaId' | 'topicoId'>>

export async function editarCard(b: Banco, id: string, alt: AlteracaoCard): Promise<void> {
  const linha = b.raw.prepare(`${SELECT_CARD} where c.id = ?`).get(id) as Record<string, unknown> | undefined
  if (!linha) throw new Error('Card não encontrado.')
  const atual = paraCard(linha)
  const novo = { ...atual, ...alt }
  const v = validarCard({ tipo: novo.tipo, frente: novo.frente, verso: novo.verso, gabarito: novo.gabarito, criadoPor: novo.criadoPor, fonteTexto: novo.fonteTexto })
  if (!v.ok) throw new Error(v.erro)
  await b.orm
    .update(arenaCards)
    .set({
      frente: novo.frente.trim(),
      verso: novo.tipo === 'pergunta_resposta' ? novo.verso!.trim() : null,
      gabarito: novo.tipo === 'cebraspe' ? novo.gabarito : null,
      pegadinha: novo.pegadinha?.trim() || null,
      fundamento: novo.fundamento?.trim() || null,
      fonteTexto: novo.fonteTexto?.trim() || null,
      disciplineId: novo.disciplinaId,
      topicId: novo.topicoId,
      chave: chaveDoCard(novo.frente)
    })
    .where(eq(arenaCards.id, id))
}

/** rascunho → ativo (validar), ativo ⇄ suspenso. */
export async function mudarStatusCard(b: Banco, id: string, status: 'ativo' | 'suspenso'): Promise<void> {
  const r = await b.orm.select({ s: arenaCards.status }).from(arenaCards).where(eq(arenaCards.id, id))
  if (!r[0]) throw new Error('Card não encontrado.')
  if (r[0].s === 'exportado_anki') throw new Error('Card exportado para o Anki não muda de status aqui.')
  await b.orm.update(arenaCards).set({ status }).where(eq(arenaCards.id, id))
}

export async function excluirCard(b: Banco, id: string): Promise<void> {
  await b.orm.delete(arenaCards).where(eq(arenaCards.id, id))
}

/** Sem os de uma extra excluída, que ficam guardados até ela voltar. */
export async function listarCards(b: Banco, f: { status?: StatusCard; disciplinaId?: string; busca?: string } = {}): Promise<Card[]> {
  const cond = ['d.excluida = 0']
  const args: string[] = []
  if (f.status) cond.push('c.status = ?'), args.push(f.status)
  if (f.disciplinaId) cond.push('c.discipline_id = ?'), args.push(f.disciplinaId)
  if (f.busca?.trim()) cond.push('(c.frente like ? or c.verso like ?)'), args.push(`%${f.busca.trim()}%`, `%${f.busca.trim()}%`)
  return (b.raw.prepare(`${SELECT_CARD} where ${cond.join(' and ')} order by d.ordem, c.created_at`).all(...args) as Record<string, unknown>[]).map(paraCard)
}

// ---------- fila e resposta ----------

const novosHoje = (b: Banco, hoje: string) => (b.raw.prepare('select count(*) as n from arena_reviews where dia_estudo = ? and foi_novo = 1').get(hoje) as { n: number }).n

export type ResumoArena = {
  /** tamanho da fila de hoje (revisões vencidas + novos dentro do limite) */
  devidos: number
  revisoes: number
  novos: number
  revisadosHoje: number
  novosHoje: number
  acertosHoje: number
  minutosHoje: number
  metaMin: number
  ativos: number
  rascunhos: number
  suspensos: number
  porDisciplina: { disciplinaId: string; disciplina: string; ativos: number; devidos: number }[]
}

/** Os que podem entrar na fila: os de uma extra excluída ficam guardados, fora dela. */
function cardsAtivos(b: Banco) {
  return (b.raw.prepare("select c.id, c.due_at as dueAt, c.novo, c.created_at as criadoEm, c.discipline_id as d from arena_cards c join disciplines d on d.id = c.discipline_id where c.status = 'ativo' and d.excluida = 0").all() as {
    id: string
    dueAt: string
    novo: number
    criadoEm: string
    d: string
  }[]).map((c) => ({ ...c, novo: !!c.novo }))
}

/** Card da fila, já com a previsão de volta para cada nota. */
export type CardFila = Card & { previsao: Record<Nota, string> }

export async function filaArena(b: Banco, agora: string): Promise<CardFila[]> {
  const ids = filaDoDia(cardsAtivos(b), { agora, novosHoje: novosHoje(b, diaDeEstudo(agora)) })
  if (!ids.length) return []
  const porId = new Map((b.raw.prepare(`${SELECT_CARD} where c.status = 'ativo'`).all() as Record<string, unknown>[]).map((x) => [x.id as string, paraCard(x)]))
  const estados = new Map((b.raw.prepare("select id, fsrs_json as f from arena_cards where status = 'ativo'").all() as { id: string; f: string }[]).map((x) => [x.id, x.f]))
  return Promise.all(ids.filter((id) => porId.has(id)).map(async (id) => ({ ...porId.get(id)!, previsao: await previsaoCartao(estados.get(id)!, agora) })))
}

export async function resumoArena(b: Banco, agora: string): Promise<ResumoArena> {
  const hoje = diaDeEstudo(agora)
  const p = await parametrosDe(b)
  const ativos = cardsAtivos(b)
  const fila = new Set(filaDoDia(ativos, { agora, novosHoje: novosHoje(b, hoje) }))
  const doDia = b.raw.prepare('select count(*) as n, coalesce(sum(rating > 1), 0) as ok, coalesce(sum(min(elapsed_ms, ?)), 0) as ms from arena_reviews where dia_estudo = ?').get(MAX_MS_POR_REVISAO, hoje) as {
    n: number
    ok: number
    ms: number
  }
  const status = Object.fromEntries((b.raw.prepare('select c.status, count(*) as n from arena_cards c join disciplines d on d.id = c.discipline_id where d.excluida = 0 group by c.status').all() as { status: string; n: number }[]).map((x) => [x.status, x.n]))
  const discs = b.raw.prepare('select id, nome from disciplines order by ordem').all() as { id: string; nome: string }[]
  return {
    devidos: fila.size,
    revisoes: ativos.filter((c) => fila.has(c.id) && !c.novo).length,
    novos: ativos.filter((c) => fila.has(c.id) && c.novo).length,
    revisadosHoje: doDia.n,
    novosHoje: novosHoje(b, hoje),
    acertosHoje: doDia.ok,
    minutosHoje: Math.round(doDia.ms / 60_000),
    metaMin: p.arenaMinDia,
    ativos: ativos.length,
    rascunhos: status.rascunho ?? 0,
    suspensos: status.suspenso ?? 0,
    porDisciplina: discs
      .map((d) => ({ disciplinaId: d.id, disciplina: d.nome, ativos: ativos.filter((c) => c.d === d.id).length, devidos: ativos.filter((c) => c.d === d.id && fila.has(c.id)).length }))
      .filter((d) => d.ativos > 0)
  }
}

export type EntradaResposta = { cardId: string; resposta?: 'C' | 'E'; confianca?: Nota; elapsedMs: number }
export type ResultadoResposta = { nota: Nota; acertou: boolean; dueAt: string; volta: boolean }

/** Registra a resposta, reagenda pelo FSRS e soma o tempo do dia na sessão "arena" da disciplina (6.13). */
export async function responderCard(b: Banco, e: EntradaResposta, agora: string): Promise<ResultadoResposta> {
  const c = b.raw.prepare("select tipo, gabarito, fsrs_json as f, novo, discipline_id as d, status from arena_cards where id = ?").get(e.cardId) as
    | { tipo: TipoCard; gabarito: 'C' | 'E' | null; f: string; novo: number; d: string; status: string }
    | undefined
  if (!c) throw new Error('Card não encontrado.')
  if (c.status !== 'ativo') throw new Error('Só cards ativos entram na revisão.')
  if (c.tipo === 'cebraspe' && e.resposta !== 'C' && e.resposta !== 'E') throw new Error('Responda Certo ou Errado.')
  const nota =
    c.tipo === 'cebraspe'
      ? notaDaResposta({ tipo: 'cebraspe', gabarito: c.gabarito!, resposta: e.resposta!, confianca: e.confianca as 2 | 3 | 4 | undefined })
      : notaDaResposta({ tipo: 'pergunta_resposta', confianca: e.confianca! })
  const estado = await revisarCartao(c.f, nota, agora)
  const hoje = diaDeEstudo(agora)
  const elapsed = Math.max(0, Math.round(e.elapsedMs))

  await b.transacao(async () => {
    await b.orm.insert(arenaReviews).values({
      id: uuidv7(Date.parse(agora)),
      cardId: e.cardId,
      reviewedAt: agora,
      diaEstudo: hoje,
      resposta: c.tipo === 'cebraspe' ? e.resposta! : null,
      rating: nota,
      elapsedMs: elapsed,
      foiNovo: !!c.novo
    })
    await b.orm.update(arenaCards).set({ fsrsJson: estado.fsrsJson, dueAt: estado.dueAt, novo: false }).where(eq(arenaCards.id, e.cardId))
    atualizarSessaoArena(b, c.d, hoje, agora)
  })
  const fimDoDia = diaDeEstudo(estado.dueAt) === hoje
  return { nota, acertou: nota > 1, dueAt: estado.dueAt, volta: fimDoDia }
}

/** Uma linha de study_sessions (source arena) por disciplina e dia, com os minutos das revisões. */
function atualizarSessaoArena(b: Banco, disciplinaId: string, dia: string, agora: string): void {
  const r = b.raw
    .prepare(
      `select coalesce(sum(min(r.elapsed_ms, ?)), 0) as ms, min(r.reviewed_at) as inicio
       from arena_reviews r join arena_cards c on c.id = r.card_id where r.dia_estudo = ? and c.discipline_id = ?`
    )
    .get(MAX_MS_POR_REVISAO, dia, disciplinaId) as { ms: number; inicio: string }
  const min = Math.round(r.ms / 60_000)
  const atual = b.raw.prepare("select id from study_sessions where source = 'arena' and discipline_id = ? and dia_estudo = ?").get(disciplinaId, dia) as { id: string } | undefined
  if (atual) b.raw.prepare('update study_sessions set duration_min = ? where id = ?').run(min, atual.id)
  else if (min > 0)
    b.raw
      .prepare('insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv7(Date.parse(agora)), 'arena', disciplinaId, r.inicio, dia, min, agora)
}

// ---------- importação (6.9) ----------

export type ResultadoImportacao = { arquivo: string; disciplinaId: string | null; novos: number; repetidos: number; ignoradas: number[]; erros?: string[]; avisos?: string[] }

/** Importa um CSV `pergunta,resposta` como cards pergunta_resposta ativos. Cards repetidos (mesma frente na disciplina) são pulados. */
export async function importarCsv(b: Banco, e: { arquivo: string; disciplinaId: string | null; texto: string }, agora: string): Promise<ResultadoImportacao> {
  const { cards, ignoradas } = lerCsvFlashcards(e.texto)
  if (!e.disciplinaId) return { arquivo: e.arquivo, disciplinaId: null, novos: 0, repetidos: 0, ignoradas }
  const existentes = new Set((b.raw.prepare('select chave from arena_cards where discipline_id = ?').all(e.disciplinaId) as { chave: string }[]).map((x) => x.chave))
  let novos = 0
  let repetidos = 0
  // ids em sequência depois do último card: a fila de novos segue a ordem dos arquivos importados
  const ultimo = (b.raw.prepare('select max(id) as id from arena_cards').get() as { id: string | null }).id
  const base = Math.max(Date.parse(agora), ultimo ? parseInt(ultimo.replace(/-/g, '').slice(0, 12), 16) + 1 : 0)
  const preparados: (typeof arenaCards.$inferInsert)[] = []
  for (const c of cards) {
    const chave = chaveDoCard(c.frente)
    if (existentes.has(chave)) {
      repetidos++
      continue
    }
    existentes.add(chave)
    // +1 ms por card: o id (UUID v7) guarda a ordem do arquivo, que vira a ordem dos novos na fila
    const id = uuidv7(base + novos)
    const estado = await novoCartao(id, agora)
    preparados.push({
      id,
      tipo: 'pergunta_resposta',
      disciplineId: e.disciplinaId,
      frente: c.frente,
      verso: c.verso,
      status: 'ativo',
      criadoPor: 'importado',
      origem: e.arquivo,
      chave,
      fsrsJson: estado.fsrsJson,
      dueAt: estado.dueAt,
      createdAt: agora
    })
    novos++
  }
  await b.transacao(async () => {
    for (const p of preparados) await b.orm.insert(arenaCards).values(p)
  })
  return { arquivo: e.arquivo, disciplinaId: e.disciplinaId, novos, repetidos, ignoradas }
}


/** Importa um arquivo de cards da IA (JSON). Entram como rascunho, com fonte; nada vai para a fila antes de você validar. */
export async function importarCardsIA(b: Banco, e: { arquivo: string; texto: string }, agora: string): Promise<ResultadoImportacao & { erros: string[]; avisos: string[] }> {
  const lido = lerCardsIA(e.texto)
  const disciplinaId = lido.disciplinaId
  if (!b.raw.prepare('select 1 from disciplines where id = ?').get(disciplinaId)) throw new Error(`A disciplina "${disciplinaId}" não existe no edital.`)
  const existentes = new Set((b.raw.prepare('select chave from arena_cards where discipline_id = ?').all(disciplinaId) as { chave: string }[]).map((x) => x.chave))
  const topicos = new Set((b.raw.prepare('select id from topics where discipline_id = ?').all(disciplinaId) as { id: string }[]).map((x) => x.id))
  const ultimo = (b.raw.prepare('select max(id) as id from arena_cards').get() as { id: string | null }).id
  const base = Math.max(Date.parse(agora), ultimo ? parseInt(ultimo.replace(/-/g, '').slice(0, 12), 16) + 1 : 0)
  const avisos: string[] = []
  const preparados: (typeof arenaCards.$inferInsert)[] = []
  let repetidos = 0
  for (const [i, c] of lido.cards.entries()) {
    const chave = chaveDoCard(c.frente)
    if (existentes.has(chave)) {
      repetidos++
      continue
    }
    existentes.add(chave)
    let topicId: string | null = null
    if (c.topico) {
      const id = idDoTopico(disciplinaId, c.topico)
      if (topicos.has(id)) topicId = id
      else avisos.push(`Card ${i + 1}: o tópico "${c.topico}" não existe no edital; o card ficou sem tópico.`)
    }
    const id = uuidv7(base + preparados.length)
    const estado = await novoCartao(id, agora)
    preparados.push({
      id,
      tipo: c.tipo,
      disciplineId: disciplinaId,
      topicId,
      frente: c.frente,
      verso: c.tipo === 'pergunta_resposta' ? c.verso! : null,
      gabarito: c.tipo === 'cebraspe' ? c.gabarito! : null,
      pegadinha: c.pegadinha,
      fundamento: c.fundamento,
      fonteTexto: c.fonteTexto,
      status: 'rascunho',
      criadoPor: 'ia',
      origem: e.arquivo,
      chave,
      fsrsJson: estado.fsrsJson,
      dueAt: estado.dueAt,
      createdAt: agora
    })
  }
  await b.transacao(async () => {
    for (const p of preparados) await b.orm.insert(arenaCards).values(p)
  })
  return { arquivo: e.arquivo, disciplinaId, novos: preparados.length, repetidos, ignoradas: [], erros: lido.erros, avisos }
}
