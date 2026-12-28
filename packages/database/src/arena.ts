// Fase 3 — Arena de flashcards (SPEC 6.9): cards, fila do dia, resposta e importação do CSV.
import { eq } from 'drizzle-orm'
import {
  chaveDoCard,
  deEditar,
  diaDeEstudo,
  filaDoDia,
  idDoTopico,
  lerCardsIA,
  lerCsvFlashcards,
  novoCartao,
  novosDoBaralho,
  previsaoCartao,
  notaDaResposta,
  revisarCartao,
  textoDe,
  validarCard,
  type AssuntoLiberado,
  type CardDoBaralho,
  type Letra,
  type Nota,
  type NovoCard,
  type Rico,
  type TipoCard
} from '@pf/core-engine'
import { acharNoPacote, assuntosLiberados, comImagensDe, ehDoBaralho, guardarCardDoBaralho, idDoCard, type Pacotes } from './baralho'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { lerConfig } from './repositorios'
import { arenaCards, arenaReviews, baralhoCards, MOTIVOS_DE_SAIDA } from './schema'

export { MOTIVOS_DE_SAIDA }
export type MotivoSaida = (typeof MOTIVOS_DE_SAIDA)[number]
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
  /** 6.36: só nos cards de baralho do Anki. `letra`: a alternativa certa da múltipla escolha */
  rico?: { baralhoId: string; frente: Rico; verso: Rico; letras: Letra[]; letra: Letra | null }
  /** o assunto do baralho */
  assunto?: string
  /** só nos que saíram da fila */
  saida?: { motivo: MotivoSaida; nota: string | null; podeVoltar: boolean }
}

const SELECT_CARD = `
  select c.id, coalesce(k.tipo, c.tipo) as tipo, c.discipline_id as disciplinaId, d.nome as disciplina, c.topic_id as topicoId, c.frente, c.verso, c.gabarito,
         c.pegadinha, c.fundamento, c.fonte_texto as fonteTexto, c.status, c.criado_por as criadoPor, c.origem, c.due_at as dueAt,
         c.novo, c.created_at as criadoEm, c.saida_motivo as motivo, c.saida_nota as nota, c.saida_em as saiuEm, c.corrigido_em as corrigidoEm,
         k.baralho_id as baralhoId, k.frente_json as frenteJson, k.verso_json as versoJson, k.letras, k.letra, a.nome as assunto
  from arena_cards c join disciplines d on d.id = c.discipline_id
  left join baralho_cards k on k.card_id = c.id left join baralho_assuntos a on a.id = k.assunto_id`

type Extras = {
  motivo: MotivoSaida | null
  nota: string | null
  saiuEm: string | null
  corrigidoEm: string | null
  baralhoId: string | null
  frenteJson: string
  versoJson: string
  letras: string
  letra: Letra | null
  assunto: string | null
}

/** Suspenso volta quando quiser; errado ou desatualizado, só com uma correção feita depois que saiu. */
const podeVoltar = (x: Pick<Extras, 'motivo' | 'saiuEm' | 'corrigidoEm'>): boolean =>
  (x.motivo ?? 'suspenso') === 'suspenso' || (!!x.corrigidoEm && x.corrigidoEm >= (x.saiuEm ?? ''))

function paraCard(x: Record<string, unknown>): Card {
  const { motivo, nota, saiuEm, corrigidoEm, baralhoId, frenteJson, versoJson, letras, letra, assunto, ...c } = x as Omit<Card, 'assunto'> & Extras
  return {
    ...c,
    novo: !!c.novo,
    ...(baralhoId && { rico: { baralhoId, frente: JSON.parse(frenteJson) as Rico, verso: JSON.parse(versoJson) as Rico, letras: [...letras] as Letra[], letra }, assunto: assunto! }),
    ...(c.status === 'suspenso' && { saida: { motivo: motivo ?? 'suspenso', nota, podeVoltar: podeVoltar({ motivo, saiuEm, corrigidoEm }) } })
  }
}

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
  if (atual.rico || atual.tipo === 'multipla_escolha') throw new Error('Este card veio de um baralho do Anki. Use Corrigir.')
  const novo = { ...atual, tipo: atual.tipo, ...alt }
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

/** rascunho → ativo (validar), ativo ⇄ suspenso. Para outro motivo de saída, `tirarDaFila`. */
export async function mudarStatusCard(b: Banco, id: string, status: 'ativo' | 'suspenso', agora: string = new Date().toISOString()): Promise<void> {
  const r = await b.orm.select({ s: arenaCards.status }).from(arenaCards).where(eq(arenaCards.id, id))
  if (!r[0]) throw new Error('Card não encontrado.')
  if (r[0].s === 'exportado_anki') throw new Error('Card exportado para o Anki não muda de status aqui.')
  if (r[0].s === 'suspenso' && status === 'ativo') return devolverCard(b, id, agora)
  if (status === 'suspenso') return tirarDaFila(b, id, { motivo: 'suspenso' }, agora)
  await b.orm.update(arenaCards).set({ status }).where(eq(arenaCards.id, id))
}

/** O de baralho não: continua no pacote, e voltaria como novo, sem a correção. */
export async function excluirCard(b: Banco, id: string): Promise<void> {
  if (ehDoBaralho(id)) throw new Error('Este card veio de um baralho do Anki e voltaria como novo. Use Tirar da fila.')
  await b.orm.delete(arenaCards).where(eq(arenaCards.id, id))
}

/**
 * O número da imagem é o lugar dela no pacote, que muda a cada importação: com o banco de uma e o pacote de outra
 * (backup restaurado, outro aparelho), vale o do pacote que está aqui. Card que ele não tem fica sem figura.
 */
function comImagensDoPacote<T extends Card>(cards: T[], pacotes: Pacotes): T[] {
  const indices = new Map<string, Map<string, CardDoBaralho>>()
  return cards.map((c) => {
    const id = c.rico?.baralhoId
    const pacote = id ? pacotes.get(id) : undefined
    if (!id || !pacote) return c
    let indice = indices.get(id)
    if (!indice) indices.set(id, (indice = new Map(pacote.cards.map((x) => [idDoCard(id, x.codigo), x]))))
    const la = indice.get(c.id)
    return { ...c, rico: { ...c.rico!, frente: comImagensDe(c.rico!.frente, la?.frente ?? []), verso: comImagensDe(c.rico!.verso, la?.verso ?? []) } }
  })
}

/** Sem os de uma extra excluída, que ficam guardados até ela voltar. */
export async function listarCards(b: Banco, f: { status?: StatusCard; disciplinaId?: string; busca?: string } = {}, pacotes: Pacotes = new Map()): Promise<Card[]> {
  const cond = ['d.excluida = 0']
  const args: string[] = []
  if (f.status) cond.push('c.status = ?'), args.push(f.status)
  if (f.disciplinaId) cond.push('c.discipline_id = ?'), args.push(f.disciplinaId)
  if (f.busca?.trim()) cond.push('(c.frente like ? or c.verso like ?)'), args.push(`%${f.busca.trim()}%`, `%${f.busca.trim()}%`)
  const cards = (b.raw.prepare(`${SELECT_CARD} where ${cond.join(' and ')} order by d.ordem, c.created_at`).all(...args) as Record<string, unknown>[]).map(paraCard)
  return comImagensDoPacote(cards, pacotes)
}

// ---------- fila e resposta ----------

/** Quantos cards podem entrar hoje, contando com os que já entraram. */
async function limitesDoDia(b: Banco, agora: string) {
  const hoje = diaDeEstudo(agora)
  return { hoje, novosHoje: novosHoje(b, hoje), limiteNovos: (await lerConfig(b)).novosPorDia }
}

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

/** Um card que ainda está só no baralho, com a cara dos que já estão no banco. */
function cardDoPacote(baralhoId: string, assunto: string, disciplina: { id: string; nome: string }, c: CardDoBaralho, agora: string): Card {
  return {
    id: idDoCard(baralhoId, c.codigo),
    tipo: c.tipo,
    disciplinaId: disciplina.id,
    disciplina: disciplina.nome,
    topicoId: null,
    frente: textoDe(c.frente),
    verso: textoDe(c.verso),
    gabarito: c.tipo === 'cebraspe' ? (c.gabarito as 'C' | 'E') : null,
    pegadinha: null,
    fundamento: null,
    fonteTexto: null,
    status: 'ativo',
    criadoPor: 'importado',
    origem: null,
    dueAt: agora,
    novo: true,
    criadoEm: agora,
    rico: { baralhoId, frente: c.frente, verso: c.verso, letras: c.letras, letra: c.tipo === 'multipla_escolha' ? c.gabarito : null },
    assunto
  }
}

/** Os novos do baralho para as vagas que sobraram, na ordem da fila. Nada é gravado: o card só vai para o banco na resposta. */
function novosDosPacotes(b: Banco, agora: string, hoje: string, vagas: number, pacotes: Pacotes): Card[] {
  if (vagas <= 0 || !pacotes.size) return []
  const noBanco = new Set((b.raw.prepare('select card_id as id from baralho_cards').all() as { id: string }[]).map((x) => x.id))
  const nomes = new Map((b.raw.prepare('select id, nome from disciplines').all() as { id: string; nome: string }[]).map((d) => [d.id, d.nome]))
  const cards = new Map<string, Card>()
  const assuntos = assuntosLiberados(b, hoje).flatMap((a): AssuntoLiberado[] => {
    const pacote = pacotes.get(a.baralhoId)
    const n = pacote?.assuntos.findIndex((x) => x.caminho === a.caminho) ?? -1
    if (!pacote || n < 0) return []
    const porVer = pacote.cards.filter((c) => c.assunto === n && !noBanco.has(idDoCard(a.baralhoId, c.codigo))).slice(0, vagas)
    const lidos = porVer.map((c) => cardDoPacote(a.baralhoId, pacote.assuntos[n]!.nome, { id: a.disciplinaId, nome: nomes.get(a.disciplinaId)! }, c, agora))
    for (const c of lidos) cards.set(c.id, c)
    return [{ id: a.id, ultimoEm: a.ultimoEm, hoje: a.hoje, porVer: lidos.map((c) => c.id) }]
  })
  return novosDoBaralho(assuntos, vagas).map((id) => cards.get(id)!)
}

/** Vencidas, novos próprios e novos do baralho. Sem `pacotes`, só o que já está no banco. */
export async function filaArena(b: Banco, agora: string, pacotes: Pacotes = new Map()): Promise<CardFila[]> {
  const { hoje, ...limites } = await limitesDoDia(b, agora)
  const ativos = cardsAtivos(b)
  const ids = filaDoDia(ativos, { agora, ...limites })
  const novos = new Set(ativos.filter((c) => c.novo).map((c) => c.id))
  const vagas = limites.limiteNovos - limites.novosHoje - ids.filter((id) => novos.has(id)).length
  const doBanco = b.raw.prepare(`${SELECT_CARD} where c.id = ?`)
  const estado = b.raw.prepare('select fsrs_json as f from arena_cards where id = ?')
  const vistos = comImagensDoPacote(ids.map((id) => paraCard(doBanco.get(id) as Record<string, unknown>)), pacotes)
  return Promise.all([
    ...ids.map(async (id, i) => ({ ...vistos[i]!, previsao: await previsaoCartao((estado.get(id) as { f: string }).f, agora) })),
    ...novosDosPacotes(b, agora, hoje, vagas, pacotes).map(async (c) => ({ ...c, previsao: await previsaoCartao((await novoCartao(c.id, agora)).fsrsJson, agora) }))
  ])
}

/** Os números de `filaArena`, contando os novos do baralho só pelo banco: o pacote pode não estar aqui. */
export async function resumoArena(b: Banco, agora: string): Promise<ResumoArena> {
  const { hoje, ...limites } = await limitesDoDia(b, agora)
  const ativos = cardsAtivos(b)
  const fila = new Set(filaDoDia(ativos, { agora, ...limites }))
  const novosNoBanco = ativos.filter((c) => fila.has(c.id) && c.novo).length
  const vagas = Math.max(0, limites.limiteNovos - limites.novosHoje - novosNoBanco)
  const materiaDe = new Map<string, string>()
  const assuntos = assuntosLiberados(b, hoje).map((a) => {
    const porVer = Array.from({ length: Math.min(a.porVer, vagas) }, (_, i) => `${a.id}/${i}`)
    for (const id of porVer) materiaDe.set(id, a.disciplinaId)
    return { ...a, porVer }
  })
  const doBaralho = novosDoBaralho(assuntos, vagas).map((id) => materiaDe.get(id)!)
  const doDia = b.raw.prepare('select count(*) as n, coalesce(sum(rating > 1), 0) as ok, coalesce(sum(min(elapsed_ms, ?)), 0) as ms from arena_reviews where dia_estudo = ?').get(MAX_MS_POR_REVISAO, hoje) as {
    n: number
    ok: number
    ms: number
  }
  const status = Object.fromEntries((b.raw.prepare('select c.status, count(*) as n from arena_cards c join disciplines d on d.id = c.discipline_id where d.excluida = 0 group by c.status').all() as { status: string; n: number }[]).map((x) => [x.status, x.n]))
  const discs = b.raw.prepare('select id, nome from disciplines order by ordem').all() as { id: string; nome: string }[]
  return {
    devidos: fila.size + doBaralho.length,
    revisoes: ativos.filter((c) => fila.has(c.id) && !c.novo).length,
    novos: novosNoBanco + doBaralho.length,
    revisadosHoje: doDia.n,
    novosHoje: limites.novosHoje,
    acertosHoje: doDia.ok,
    minutosHoje: Math.round(doDia.ms / 60_000),
    metaMin: (await lerConfig(b)).arenaMinDia,
    ativos: ativos.length,
    rascunhos: status.rascunho ?? 0,
    suspensos: status.suspenso ?? 0,
    porDisciplina: discs
      .map((d) => ({ disciplinaId: d.id, disciplina: d.nome, ativos: ativos.filter((c) => c.d === d.id).length, devidos: ativos.filter((c) => c.d === d.id && fila.has(c.id)).length + doBaralho.filter((m) => m === d.id).length }))
      .filter((d) => d.ativos + d.devidos > 0)
  }
}

export type EntradaResposta = { cardId: string; resposta?: Letra; confianca?: Nota; elapsedMs: number }
export type ResultadoResposta = { nota: Nota; acertou: boolean; dueAt: string; volta: boolean }

/** Passa o card do baralho para o banco, se ainda não estiver lá. Dentro de uma transação. */
async function garantirNoBanco(b: Banco, id: string, agora: string, pacotes: Pacotes): Promise<void> {
  if (b.raw.prepare('select 1 from arena_cards where id = ?').get(id)) return
  const achado = acharNoPacote(pacotes, id)
  if (!achado) throw new Error('Card não encontrado.')
  await guardarCardDoBaralho(b, achado.baralhoId, achado.pacote, achado.card, agora)
}

function notaDe(c: { tipo: TipoCard; gabarito: 'C' | 'E' | null; letra: Letra | null; letras: string | null }, { resposta, confianca }: EntradaResposta): Nota {
  const certeza = confianca as 2 | 3 | 4 | undefined
  if (c.tipo === 'pergunta_resposta') return notaDaResposta({ tipo: c.tipo, confianca: confianca! })
  if (c.tipo === 'cebraspe') {
    if (resposta !== 'C' && resposta !== 'E') throw new Error('Responda Certo ou Errado.')
    return notaDaResposta({ tipo: c.tipo, gabarito: c.gabarito!, resposta, confianca: certeza })
  }
  if (!resposta || !c.letras!.includes(resposta)) throw new Error('Escolha uma das alternativas.')
  return notaDaResposta({ tipo: c.tipo, gabarito: c.letra!, resposta, confianca: certeza })
}

/** Registra a resposta, reagenda pelo FSRS e soma o tempo do dia na sessão "arena" da disciplina (6.13). */
export function responderCard(b: Banco, e: EntradaResposta, agora: string, pacotes: Pacotes = new Map()): Promise<ResultadoResposta> {
  const hoje = diaDeEstudo(agora)
  const elapsed = Math.max(0, Math.round(e.elapsedMs))
  return b.transacao(async () => {
    await garantirNoBanco(b, e.cardId, agora, pacotes)
    const c = b.raw
      .prepare(
        `select coalesce(k.tipo, c.tipo) as tipo, c.gabarito, k.letra, k.letras, c.fsrs_json as f, c.novo, c.discipline_id as d, c.status
         from arena_cards c left join baralho_cards k on k.card_id = c.id where c.id = ?`
      )
      .get(e.cardId) as { tipo: TipoCard; gabarito: 'C' | 'E' | null; letra: Letra | null; letras: string | null; f: string; novo: number; d: string; status: string }
    if (c.status !== 'ativo') throw new Error('Só cards ativos entram na revisão.')
    const nota = notaDe(c, e)
    const estado = await revisarCartao(c.f, nota, agora)
    const avaliado = c.tipo !== 'pergunta_resposta'
    await b.orm.insert(arenaReviews).values({
      id: uuidv7(Date.parse(agora)),
      cardId: e.cardId,
      reviewedAt: agora,
      diaEstudo: hoje,
      resposta: avaliado ? e.resposta! : null,
      rating: nota,
      elapsedMs: elapsed,
      foiNovo: !!c.novo,
      certa: avaliado ? nota > 1 : null
    })
    await b.orm.update(arenaCards).set({ fsrsJson: estado.fsrsJson, dueAt: estado.dueAt, novo: false }).where(eq(arenaCards.id, e.cardId))
    somarNaSessaoArena(b, c.d, hoje, agora, elapsed)
    return { nota, acertou: nota > 1, dueAt: estado.dueAt, volta: diaDeEstudo(estado.dueAt) === hoje }
  })
}

/**
 * Uma linha de study_sessions (source arena) por disciplina e dia, com os minutos das revisões. Soma só esta resposta:
 * o que já estava contado não cai quando o card dela é apagado.
 */
function somarNaSessaoArena(b: Banco, disciplinaId: string, dia: string, agora: string, elapsedMs: number): void {
  const r = b.raw
    .prepare(
      `select coalesce(sum(min(r.elapsed_ms, ?)), 0) as ms, min(r.reviewed_at) as inicio
       from arena_reviews r join arena_cards c on c.id = r.card_id where r.dia_estudo = ? and c.discipline_id = ?`
    )
    .get(MAX_MS_POR_REVISAO, dia, disciplinaId) as { ms: number; inicio: string }
  const minutos = (ms: number): number => Math.round(ms / 60_000)
  const aMais = minutos(r.ms) - minutos(r.ms - Math.min(elapsedMs, MAX_MS_POR_REVISAO))
  if (!aMais) return
  const atual = b.raw.prepare("select id from study_sessions where source = 'arena' and discipline_id = ? and dia_estudo = ?").get(disciplinaId, dia) as { id: string } | undefined
  if (atual) b.raw.prepare('update study_sessions set duration_min = duration_min + ? where id = ?').run(aMais, atual.id)
  else
    b.raw
      .prepare('insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv7(Date.parse(agora)), 'arena', disciplinaId, r.inicio, dia, aMais, agora)
}

// ---------- tirar da fila, devolver e corrigir (6.36) ----------

/** Errado e desatualizado: as respostas já dadas deixam de contar no acerto. O tempo fica. */
export function tirarDaFila(b: Banco, id: string, s: { motivo: MotivoSaida; nota?: string }, agora: string, pacotes: Pacotes = new Map()): Promise<void> {
  return b.transacao(async () => {
    await garantirNoBanco(b, id, agora, pacotes)
    const [antes] = await b.orm.select({ motivo: arenaCards.saidaMotivo }).from(arenaCards).where(eq(arenaCards.id, id))
    await b.orm.update(arenaCards).set({ status: 'suspenso', saidaMotivo: s.motivo, saidaNota: s.nota?.trim() || null, saidaEm: agora }).where(eq(arenaCards.id, id))
    const foraDaConta = s.motivo !== 'suspenso'
    // suspender não mexe nas respostas, a não ser para desfazer um motivo trocado agora
    if (foraDaConta || (antes!.motivo && antes!.motivo !== 'suspenso')) await b.orm.update(arenaReviews).set({ foraDaConta }).where(eq(arenaReviews.cardId, id))
  })
}

/** O suspenso volta de onde parou; o errado ou desatualizado, depois de corrigido, volta como novo. */
export function devolverCard(b: Banco, id: string, agora: string): Promise<void> {
  return b.transacao(async () => {
    const [c] = await b.orm.select({ status: arenaCards.status, motivo: arenaCards.saidaMotivo, saiuEm: arenaCards.saidaEm, corrigidoEm: arenaCards.corrigidoEm }).from(arenaCards).where(eq(arenaCards.id, id))
    if (!c) throw new Error('Card não encontrado.')
    if (c.status !== 'suspenso') throw new Error('Este card já está na fila.')
    if (!podeVoltar(c)) throw new Error('Corrija o card antes de devolver à fila.')
    const comoNovo = (c.motivo ?? 'suspenso') === 'suspenso' ? {} : { ...(await novoCartao(id, agora)), novo: true }
    await b.orm.update(arenaCards).set({ status: 'ativo', saidaMotivo: null, saidaNota: null, saidaEm: null, ...comoNovo }).where(eq(arenaCards.id, id))
  })
}

export type Correcao = { frente: string; verso: string; gabarito: Letra | null }

/** O texto e o gabarito da pessoa valem sobre os do baralho, mesmo importando de novo. O progresso não muda. */
export function corrigirCard(b: Banco, id: string, c: Correcao, agora: string, pacotes: Pacotes = new Map()): Promise<void> {
  return b.transacao(async () => {
    await garantirNoBanco(b, id, agora, pacotes)
    const atual = paraCard(b.raw.prepare(`${SELECT_CARD} where c.id = ?`).get(id) as Record<string, unknown>)
    if (!atual.rico) await editarCard(b, id, { frente: c.frente, verso: c.verso, gabarito: c.gabarito as 'C' | 'E' | null })
    else {
      if (!c.frente.trim()) throw new Error('A frente do card não pode ficar vazia.')
      if (atual.tipo === 'cebraspe' && c.gabarito !== 'C' && c.gabarito !== 'E') throw new Error('Escolha o gabarito: Certo ou Errado.')
      if (atual.tipo === 'multipla_escolha' && !atual.rico.letras.includes(c.gabarito!)) throw new Error('Escolha a alternativa certa.')
      const [frente, verso] = [deEditar(c.frente, atual.rico.frente), deEditar(c.verso, atual.rico.verso)]
      // a resposta que o app não corrige é o verso: sem ele o card não se responde (imagem vale)
      if (atual.tipo === 'pergunta_resposta' && !verso.length) throw new Error('O verso do card não pode ficar vazio.')
      await b.orm
        .update(arenaCards)
        .set({ frente: textoDe(frente), verso: textoDe(verso), gabarito: atual.tipo === 'cebraspe' ? (c.gabarito as 'C' | 'E') : null })
        .where(eq(arenaCards.id, id))
      await b.orm
        .update(baralhoCards)
        .set({ frenteJson: JSON.stringify(frente), versoJson: JSON.stringify(verso), letra: atual.tipo === 'multipla_escolha' ? c.gabarito : null })
        .where(eq(baralhoCards.cardId, id))
    }
    await b.orm.update(arenaCards).set({ corrigidoEm: agora }).where(eq(arenaCards.id, id))
  })
}

// ---------- importação (6.9) ----------

/** O id dos cards próprios (UUID v7) guarda a ordem; o dos cards de baralho, não. */
const ULTIMO_ID = "select max(id) as id from arena_cards where id not like 'bk:%'"

export type ResultadoImportacao = { arquivo: string; disciplinaId: string | null; novos: number; repetidos: number; ignoradas: number[]; erros?: string[]; avisos?: string[] }

/** Importa um CSV `pergunta,resposta` como cards pergunta_resposta ativos. Cards repetidos (mesma frente na disciplina) são pulados. */
export async function importarCsv(b: Banco, e: { arquivo: string; disciplinaId: string | null; texto: string }, agora: string): Promise<ResultadoImportacao> {
  const { cards, ignoradas } = lerCsvFlashcards(e.texto)
  if (!e.disciplinaId) return { arquivo: e.arquivo, disciplinaId: null, novos: 0, repetidos: 0, ignoradas }
  const existentes = new Set((b.raw.prepare('select chave from arena_cards where discipline_id = ?').all(e.disciplinaId) as { chave: string }[]).map((x) => x.chave))
  let novos = 0
  let repetidos = 0
  // ids em sequência depois do último card: a fila de novos segue a ordem dos arquivos importados
  const ultimo = (b.raw.prepare(ULTIMO_ID).get() as { id: string | null }).id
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
  const ultimo = (b.raw.prepare(ULTIMO_ID).get() as { id: string | null }).id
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
