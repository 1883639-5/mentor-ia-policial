// SPEC 6.36 — baralhos do Anki: os assuntos, a ligação com o edital e os cards que já saíram do baralho para o banco.
// O texto e as imagens ficam no pacote, guardado fora daqui, e podem não estar neste aparelho.
import { and, eq } from 'drizzle-orm'
import { diaDeEstudo, novoCartao, sugerirMateria, sugerirTopicos, textoDe, type CardDoBaralho, type Certeza, type PacoteTexto, type Rico } from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { listarDisciplinas } from './repositorios'
import { arenaCards, baralhoAssuntos, baralhoCards, baralhos } from './schema'

/** A que matéria e a que tópicos do edital um assunto do baralho corresponde. */
export type Ligacao = { caminho: string; disciplinaId: string | null; topicos: string[] }
/** O texto de cada baralho que está neste aparelho, pelo id. */
export type Pacotes = ReadonlyMap<string, PacoteTexto>

/** `total`: os do baralho e os vistos que saíram dele. `vistos`: os que já têm linha no banco. */
export type AssuntoVisao = { id: string; nome: string; disciplinaId: string | null; topicos: string[]; total: number; vistos: number; liberadoEm: string | null; estudadoEm: string | null }
export type BaralhoVisao = { id: string; nome: string; importadoEm: string; assuntos: AssuntoVisao[] }

export const idDoCard = (baralhoId: string, codigo: string): string => `bk:${baralhoId}:${codigo}`
export const ehDoBaralho = (cardId: string): boolean => cardId.startsWith('bk:')

/** O card no baralho que está neste aparelho. O código do Anki pode ter dois-pontos; o id do baralho, não. */
export function acharNoPacote(pacotes: Pacotes, cardId: string): { baralhoId: string; pacote: PacoteTexto; card: CardDoBaralho } | null {
  if (!ehDoBaralho(cardId)) return null
  const baralhoId = cardId.split(':')[1]!
  const pacote = pacotes.get(baralhoId)
  const card = pacote?.cards.find((c) => idDoCard(baralhoId, c.codigo) === cardId)
  return pacote && card ? { baralhoId, pacote, card } : null
}

const ASSUNTO_NAO_ENCONTRADO = 'Assunto não encontrado.'

// ---------- leitura ----------

type LinhaDeAssunto = AssuntoVisao & { baralhoId: string; caminho: string }

/** Conta como estudo qualquer registro num dos tópicos, menos Simulado e Arena. */
function lerAssuntos(b: Banco): LinhaDeAssunto[] {
  const topicos = new Map<string, string[]>()
  const ligados = b.raw.prepare('select l.assunto_id as a, l.topic_id as t from baralho_assunto_topicos l join topics t on t.id = l.topic_id order by t.ordem, t.id').all() as { a: string; t: string }[]
  for (const { a, t } of ligados) topicos.set(a, [...(topicos.get(a) ?? []), t])
  const linhas = b.raw
    .prepare(
      `select a.id, a.baralho_id as baralhoId, a.caminho, a.nome, d.id as disciplinaId, a.total, a.liberado_em as liberadoEm,
              (select count(*) from baralho_cards k where k.assunto_id = a.id) as vistos,
              (select max(s.started_at) from study_sessions s join baralho_assunto_topicos l on l.topic_id = s.topic_id
               where l.assunto_id = a.id and s.source not in ('simulado', 'arena')) as estudadoEm
       from baralho_assuntos a left join disciplines d on d.id = a.discipline_id and d.excluida = 0
       order by a.ordem`
    )
    .all() as Omit<LinhaDeAssunto, 'topicos'>[]
  return linhas.map((a) => ({ ...a, topicos: topicos.get(a.id) ?? [] }))
}

export function lerBaralhos(b: Banco): BaralhoVisao[] {
  const assuntos = lerAssuntos(b)
  const lista = b.raw.prepare('select id, nome, importado_em as importadoEm from baralhos order by importado_em, id').all() as Omit<BaralhoVisao, 'assuntos'>[]
  return lista.map((x) => ({ ...x, assuntos: assuntos.filter((a) => a.baralhoId === x.id).map(({ baralhoId: _b, caminho: _c, ...a }) => a) }))
}

export type LiberadoNoBanco = { id: string; baralhoId: string; caminho: string; disciplinaId: string; ultimoEm: string; hoje: boolean; porVer: number }

/** Os que podem dar card novo; `porVer` é a conta feita só pelo banco. */
export function assuntosLiberados(b: Banco, hoje: string): LiberadoNoBanco[] {
  return lerAssuntos(b).flatMap((a) => {
    const porVer = a.total - a.vistos
    const ultimoEm = [a.estudadoEm, a.liberadoEm].filter((x) => x !== null).sort().at(-1)
    if (!a.disciplinaId || !ultimoEm || porVer <= 0) return []
    return { id: a.id, baralhoId: a.baralhoId, caminho: a.caminho, disciplinaId: a.disciplinaId, ultimoEm, hoje: diaDeEstudo(ultimoEm) === hoje, porVer }
  })
}

// ---------- assuntos ----------

/** Dentro de uma transação. O card já visto acompanha a matéria nova. */
function ligar(b: Banco, assuntoId: string, { disciplinaId, topicos }: Omit<Ligacao, 'caminho'>): void {
  if (disciplinaId && !b.raw.prepare('select 1 from disciplines where id = ? and excluida = 0').get(disciplinaId)) throw new Error('Matéria não encontrada.')
  const daMateria = b.raw.prepare('select 1 from topics where id = ? and discipline_id = ?')
  for (const t of topicos) if (!daMateria.get(t, disciplinaId)) throw new Error('Este assunto não é da matéria escolhida.')
  b.raw.prepare('update baralho_assuntos set discipline_id = ? where id = ?').run(disciplinaId, assuntoId)
  b.raw.prepare('delete from baralho_assunto_topicos where assunto_id = ?').run(assuntoId)
  for (const t of new Set(topicos)) b.raw.prepare('insert into baralho_assunto_topicos (assunto_id, topic_id) values (?, ?)').run(assuntoId, t)
  if (disciplinaId) b.raw.prepare('update arena_cards set discipline_id = ? where id in (select card_id from baralho_cards where assunto_id = ?)').run(disciplinaId, assuntoId)
}

function exigirAssunto(b: Banco, id: string): { disciplinaId: string | null } {
  const a = b.raw.prepare('select d.id as disciplinaId from baralho_assuntos a left join disciplines d on d.id = a.discipline_id and d.excluida = 0 where a.id = ?').get(id)
  if (!a) throw new Error(ASSUNTO_NAO_ENCONTRADO)
  return a as { disciplinaId: string | null }
}

export function ligarAssunto(b: Banco, assuntoId: string, l: Omit<Ligacao, 'caminho'>): Promise<void> {
  return b.transacao(async () => {
    exigirAssunto(b, assuntoId)
    ligar(b, assuntoId, l)
  })
}

/** Vale como estudo neste instante, sem criar registro. */
export function liberarAssunto(b: Banco, assuntoId: string, agora: string): Promise<void> {
  return b.transacao(async () => {
    if (!exigirAssunto(b, assuntoId).disciplinaId) throw new Error('Escolha a matéria deste assunto antes de liberar.')
    b.raw.prepare('update baralho_assuntos set liberado_em = ? where id = ?').run(agora, assuntoId)
  })
}

// ---------- cards ----------

/** O que vai para o banco de um card do baralho. A múltipla escolha entra como pergunta_resposta: a tabela não aceita outro tipo. */
function colunas(c: CardDoBaralho) {
  const ce = c.tipo === 'cebraspe'
  return {
    card: { tipo: ce ? ('cebraspe' as const) : ('pergunta_resposta' as const), gabarito: ce ? (c.gabarito as 'C' | 'E') : null, frente: textoDe(c.frente), verso: textoDe(c.verso) },
    doBaralho: { tipo: c.tipo, letra: c.tipo === 'multipla_escolha' ? c.gabarito : null, letras: c.letras.join(''), frenteJson: JSON.stringify(c.frente), versoJson: JSON.stringify(c.verso) }
  }
}

/** Passa um card do baralho para o banco, ainda novo. Dentro de uma transação. */
export async function guardarCardDoBaralho(b: Banco, baralhoId: string, pacote: PacoteTexto, c: CardDoBaralho, agora: string): Promise<string> {
  const id = idDoCard(baralhoId, c.codigo)
  const assunto = await b.orm
    .select({ id: baralhoAssuntos.id, disciplinaId: baralhoAssuntos.disciplineId })
    .from(baralhoAssuntos)
    .where(and(eq(baralhoAssuntos.baralhoId, baralhoId), eq(baralhoAssuntos.caminho, pacote.assuntos[c.assunto]!.caminho)))
  if (!assunto[0]?.disciplinaId) throw new Error('Escolha a matéria deste assunto antes.')
  const { card, doBaralho } = colunas(c)
  const estado = await novoCartao(id, agora)
  // a chave é o id: o card do baralho não conta como repetido na importação de CSV
  await b.orm
    .insert(arenaCards)
    .values({ id, ...card, disciplineId: assunto[0].disciplinaId, status: 'ativo', criadoPor: 'importado', chave: id, fsrsJson: estado.fsrsJson, dueAt: estado.dueAt, createdAt: agora })
  await b.orm.insert(baralhoCards).values({ cardId: id, baralhoId, assuntoId: assunto[0].id, codigo: c.codigo, ...doBaralho })
  return id
}

// ---------- conferir antes de importar ----------

/** O baralho daqui que o arquivo atualiza: quando metade ou mais do menor dos dois já existe. Sem o pacote, vale o que está no banco. */
export function reconhecerBaralho(b: Banco, novo: PacoteTexto, pacotes: Pacotes): string | null {
  const codigos = new Set(novo.cards.map((c) => c.codigo))
  const caminhos = new Set(novo.assuntos.map((a) => a.caminho))
  const doBanco = (sql: string, id: string): string[] => (b.raw.prepare(sql).all(id) as { x: string }[]).map((l) => l.x)
  const comuns = (daqui: string[], deles: Set<string>): number => {
    const n = daqui.filter((x) => deles.has(x)).length
    return n * 2 >= Math.min(daqui.length, deles.size) ? n : 0
  }
  const ids = new Set([...(b.raw.prepare('select id from baralhos').all() as { id: string }[]).map((x) => x.id), ...pacotes.keys()])
  let melhor: { id: string; n: number } | null = null
  for (const id of ids) {
    const aqui = pacotes.get(id)?.cards.map((c) => c.codigo) ?? doBanco('select codigo as x from baralho_cards where baralho_id = ?', id)
    const n = aqui.length ? comuns(aqui, codigos) : comuns(doBanco('select caminho as x from baralho_assuntos where baralho_id = ?', id), caminhos)
    if (n > (melhor?.n ?? 0)) melhor = { id, n }
  }
  return melhor?.id ?? null
}

/** A matéria e os tópicos de cada assunto, na ordem do pacote. `id`: o baralho que ele atualiza, cujas ligações continuam. */
export async function sugerirLigacoes(b: Banco, pacote: PacoteTexto, id: string | null): Promise<(Ligacao & { certeza: Certeza })[]> {
  const feitas = new Map(lerAssuntos(b).flatMap((a) => (a.baralhoId === id && a.disciplinaId ? [[a.caminho, a] as const] : [])))
  const materias = await listarDisciplinas(b)
  const topicos = b.raw.prepare('select id, titulo, discipline_id as materia from topics where excluido_em is null order by ordem, id').all() as { id: string; titulo: string; materia: string }[]
  return pacote.assuntos.map(({ caminho, nome, niveis }) => {
    const feita = feitas.get(caminho)
    if (feita) return { caminho, disciplinaId: feita.disciplinaId, topicos: feita.topicos, certeza: 'boa' }
    const disciplinaId = sugerirMateria(niveis, materias)
    const { ids, certeza } = sugerirTopicos(nome, topicos.filter((t) => t.materia === disciplinaId))
    return { caminho, disciplinaId, topicos: ids, certeza }
  })
}

// ---------- importar e remover ----------

const semLugar = (r: Rico): string => JSON.stringify(r, (chave, valor: unknown) => (chave === 'm' ? 0 : valor))
/** As imagens de `r` passam a ser, na ordem, as de `de`. O número delas é o lugar no pacote, que muda a cada importação. */
export function comImagensDe(r: Rico, de: Rico): Rico {
  const imagens = de.flatMap((x) => (x.t === 'img' ? [x.m] : []))
  return r.map((x) => (x.t === 'img' ? { t: 'img', m: imagens.shift() ?? null } : x))
}

type Visto = { cardId: string; assuntoId: string; codigo: string; tipo: string; letra: string | null; letras: string; frenteJson: string; versoJson: string; gabarito: string | null; corrigidoEm: string | null }

/** Os cards que já estavam no banco recebem o texto novo, sem perder o progresso. Devolve quantos mudaram para quem lê. */
function atualizarVistos(b: Banco, baralhoId: string, pacote: PacoteTexto, idDoAssunto: (caminho: string) => string): number {
  const vistos = b.raw
    .prepare(
      `select k.card_id as cardId, k.assunto_id as assuntoId, k.codigo, k.tipo, k.letra, k.letras, k.frente_json as frenteJson, k.verso_json as versoJson, c.gabarito, c.corrigido_em as corrigidoEm
       from baralho_cards k join arena_cards c on c.id = k.card_id where k.baralho_id = ?`
    )
    .all(baralhoId) as Visto[]
  const porCodigo = new Map(pacote.cards.map((c) => [c.codigo, c]))
  const mudarTexto = b.raw.prepare('update baralho_cards set assunto_id = ?, tipo = ?, letra = ?, letras = ?, frente_json = ?, verso_json = ? where card_id = ?')
  const mudarCard = b.raw.prepare('update arena_cards set tipo = ?, gabarito = ?, frente = ?, verso = ? where id = ?')
  const mudarMateria = b.raw.prepare('update arena_cards set discipline_id = coalesce((select discipline_id from baralho_assuntos where id = ?), discipline_id) where id = ?')
  let atualizados = 0
  for (const v of vistos) {
    const c = porCodigo.get(v.codigo)
    const [frente, verso] = [JSON.parse(v.frenteJson) as Rico, JSON.parse(v.versoJson) as Rico]
    const assuntoId = c ? idDoAssunto(pacote.assuntos[c.assunto]!.caminho) : v.assuntoId
    if (!c || v.corrigidoEm) {
      const [f, w] = [comImagensDe(frente, c?.frente ?? []), comImagensDe(verso, c?.verso ?? [])]
      mudarTexto.run(assuntoId, v.tipo, v.letra, v.letras, JSON.stringify(f), JSON.stringify(w), v.cardId)
    } else {
      const { card, doBaralho: n } = colunas(c)
      const igual = v.tipo === n.tipo && v.letra === n.letra && v.letras === n.letras && v.gabarito === card.gabarito && semLugar(frente) === semLugar(c.frente) && semLugar(verso) === semLugar(c.verso)
      if (!igual) atualizados++
      mudarTexto.run(assuntoId, n.tipo, n.letra, n.letras, n.frenteJson, n.versoJson, v.cardId)
      mudarCard.run(card.tipo, card.gabarito, card.frente, card.verso, v.cardId)
    }
    if (assuntoId !== v.assuntoId) mudarMateria.run(assuntoId, v.cardId)
  }
  return atualizados
}

/**
 * Importa, ou importa de novo o baralho de mesmo `id`. Assunto que já existia sem linha em `ligacoes` fica como estava.
 * `novos`: quantos cards o baralho tem a mais do que antes.
 */
export function gravarBaralho(b: Banco, e: { id: string; pacote: PacoteTexto; ligacoes: Ligacao[] }, agora: string): Promise<{ novos: number; atualizados: number }> {
  const { id, pacote } = e
  return b.transacao(async () => {
    const somar = (): number => (b.raw.prepare('select coalesce(sum(total), 0) as n from baralho_assuntos where baralho_id = ?').get(id) as { n: number }).n
    const antes = somar()
    await b.orm.insert(baralhos).values({ id, nome: pacote.nome, importadoEm: agora }).onConflictDoUpdate({ target: baralhos.id, set: { nome: pacote.nome, importadoEm: agora } })

    const existentes = new Map((b.raw.prepare('select id, caminho from baralho_assuntos where baralho_id = ?').all(id) as { id: string; caminho: string }[]).map((a) => [a.caminho, a.id]))
    const ligacoes = new Map(e.ligacoes.map((l) => [l.caminho, l]))
    b.raw.prepare('update baralho_assuntos set ordem = ordem + ? where baralho_id = ?').run(pacote.assuntos.length, id) // os que saíram vão para o fim
    for (const [ordem, a] of pacote.assuntos.entries()) {
      const assuntoId = existentes.get(a.caminho) ?? uuidv7(Date.parse(agora) + ordem)
      existentes.set(a.caminho, assuntoId)
      await b.orm.insert(baralhoAssuntos).values({ id: assuntoId, baralhoId: id, ordem, caminho: a.caminho, nome: a.nome, total: 0 }).onConflictDoUpdate({ target: baralhoAssuntos.id, set: { ordem, nome: a.nome } })
      const l = ligacoes.get(a.caminho)
      if (l) ligar(b, assuntoId, l)
    }

    const atualizados = atualizarVistos(b, id, pacote, (caminho) => existentes.get(caminho)!)

    const doPacote = new Map<string, number>()
    for (const c of pacote.cards) {
      const { caminho } = pacote.assuntos[c.assunto]!
      doPacote.set(caminho, (doPacote.get(caminho) ?? 0) + 1)
    }
    const codigos = new Set(pacote.cards.map((c) => c.codigo))
    const foraDoPacote = new Map<string, number>()
    for (const v of b.raw.prepare('select assunto_id as a, codigo from baralho_cards where baralho_id = ?').all(id) as { a: string; codigo: string }[])
      if (!codigos.has(v.codigo)) foraDoPacote.set(v.a, (foraDoPacote.get(v.a) ?? 0) + 1)
    for (const [caminho, assuntoId] of existentes) b.raw.prepare('update baralho_assuntos set total = ? where id = ?').run((doPacote.get(caminho) ?? 0) + (foraDoPacote.get(assuntoId) ?? 0), assuntoId)
    b.raw.prepare('delete from baralho_assuntos where baralho_id = ? and total = 0').run(id)
    return { novos: Math.max(0, somar() - antes), atualizados }
  })
}

/** Apaga o baralho, os cards dele e as respostas. O tempo de estudo já registrado fica. */
export function removerBaralho(b: Banco, id: string): Promise<void> {
  return b.transacao(async () => {
    b.raw.prepare('delete from arena_cards where id in (select card_id from baralho_cards where baralho_id = ?)').run(id)
    b.raw.prepare('delete from baralhos where id = ?').run(id)
  })
}
