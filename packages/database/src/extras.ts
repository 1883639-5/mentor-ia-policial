// Matérias extras (desenho de 2026-12-26, seção 6): as que o edital não tem. Ficam no banco do concurso, presas ao bloco reservado.
// E os assuntos de qualquer matéria (SPEC 6.40): acrescentar, excluir e restaurar.
import { eq } from 'drizzle-orm'
import { chaveDoNome, diaDeEstudo, LIMITES_EXTRAS } from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { encerrarDesafios } from './mentoria'
import { avaliarModoAtraso } from './motor'
import { avancarSeFechada } from './planejamento'
import { guardarOrdem, planejamentoAtivo } from './plano'
import { BLOCO_EXTRAS, blocks, disciplines, planejamentos, topics } from './schema'

/** Depois das matérias do edital, que são numeradas a partir de 0. */
const PRIMEIRA_ORDEM = 1000
/** O acrescentado numa matéria do edital fica depois dos dela, mesmo que o edital cresça e seja recarregado. */
const ORDEM_DA_PESSOA = 100_000
export const ASSUNTO_COM_REGISTRO = 'Este assunto já tem registro. Você pode renomear.'
const DO_EDITAL = 'As matérias do edital não podem ser alteradas.'

export type NovaExtra = { nome: string; nivel: number; assuntos: { titulo: string; leiSeca: boolean }[] }

type Materia = { id: string; nome: string; bloco: string; excluida: number }

const limpo = (s: string): string => s.replace(/\s+/g, ' ').trim()

function nomeValido(s: string): string {
  const nome = limpo(s)
  if (nome.length < LIMITES_EXTRAS.nomeMin || nome.length > LIMITES_EXTRAS.nome) throw new Error(`O nome da matéria precisa ter de ${LIMITES_EXTRAS.nomeMin} a ${LIMITES_EXTRAS.nome} letras.`)
  return nome
}

/** A extra excluída que já teve este nome, se houver. Recusa o nome de uma matéria do edital ou de outra extra. */
function conferirNome(b: Banco, nome: string, menosId?: string): Materia | undefined {
  const chave = chaveDoNome(nome)
  const iguais = (b.raw.prepare('select id, nome, block_id as bloco, excluida from disciplines').all() as Materia[]).filter((d) => d.id !== menosId && chaveDoNome(d.nome) === chave)
  const doEdital = iguais.find((d) => d.bloco !== BLOCO_EXTRAS)
  if (doEdital) throw new Error(`${doEdital.nome} já está no edital.`)
  const outra = iguais.find((d) => !d.excluida)
  if (outra) throw new Error(`${outra.nome} já foi acrescentada.`)
  return iguais[0]
}

function exigirMateria(b: Banco, id: string): Materia {
  const d = b.raw.prepare('select id, nome, block_id as bloco, excluida from disciplines where id = ?').get(id) as Materia | undefined
  if (!d || d.excluida) throw new Error('Matéria não encontrada.')
  return d
}

function exigirExtra(b: Banco, id: string): Materia {
  const d = exigirMateria(b, id)
  if (d.bloco !== BLOCO_EXTRAS) throw new Error(DO_EDITAL)
  return d
}

function assunto(b: Banco, topicoId: string): { disciplinaId: string; daPessoa: number } {
  const t = b.raw.prepare('select discipline_id as disciplinaId, da_pessoa as daPessoa from topics where id = ?').get(topicoId) as { disciplinaId: string; daPessoa: number } | undefined
  if (!t) throw new Error('Tópico não encontrado.')
  return t
}

const assuntosDa = (b: Banco, disciplinaId: string) =>
  b.raw.prepare('select id, titulo, ordem, excluido_em as excluidoEm from topics where discipline_id = ?').all(disciplinaId) as { id: string; titulo: string; ordem: number; excluidoEm: string | null }[]

// ───────────────────────── acrescentar e renomear ─────────────────────────

/**
 * Roda DENTRO de uma transação do chamador. Linha vazia ou repetida é ignorada; o título de um excluído o traz de volta.
 * Não limita as letras: o título copiado de um edital entra inteiro.
 */
async function inserirAssuntos(b: Banco, disciplinaId: string, novos: NovaExtra['assuntos'], agora: string, daPessoa = false): Promise<{ entraram: number; repetidos: number }> {
  const atuais = assuntosDa(b, disciplinaId)
  const chaves = new Set(atuais.filter((t) => !t.excluidoEm).map((t) => chaveDoNome(t.titulo)))
  const excluidos = new Map(atuais.filter((t) => t.excluidoEm).map((t) => [chaveDoNome(t.titulo), t.id]))
  let ordem = Math.max(daPessoa ? ORDEM_DA_PESSOA - 1 : -1, ...atuais.map((t) => t.ordem))
  let entraram = 0
  let repetidos = 0
  for (const a of novos) {
    const titulo = limpo(a.titulo)
    if (!titulo) continue
    const chave = chaveDoNome(titulo)
    if (chaves.has(chave)) {
      repetidos++
      continue
    }
    if (chaves.size >= LIMITES_EXTRAS.assuntos) throw new Error(`Cada matéria pode ter até ${LIMITES_EXTRAS.assuntos} assuntos.`)
    chaves.add(chave)
    const antigo = excluidos.get(chave)
    if (antigo) await b.orm.update(topics).set({ excluidoEm: null }).where(eq(topics.id, antigo))
    else await b.orm.insert(topics).values({ id: uuidv7(Date.parse(agora)), disciplineId: disciplinaId, ordem: ++ordem, titulo, leiSeca: a.leiSeca, daPessoa })
    entraram++
  }
  return { entraram, repetidos }
}

/** Todas ou nenhuma. O nome de uma extra excluída a traz de volta, com o que tinha, no nível escolhido agora. Devolve os ids, na ordem. */
export function acrescentarExtras(b: Banco, lista: NovaExtra[], agora: string): Promise<string[]> {
  return b.transacao(async () => {
    await b.orm.insert(blocks).values({ id: BLOCO_EXTRAS, itens: 0, minimoLiquido: null }).onConflictDoNothing()
    const ids: string[] = []
    for (const e of lista) {
      const nome = nomeValido(e.nome)
      if (!Number.isInteger(e.nivel) || e.nivel < 1 || e.nivel > 4) throw new Error('O nível deve ser de 1 a 4.')
      const excluida = conferirNome(b, nome)
      const { n, ultima } = b.raw.prepare('select count(case when excluida = 0 then 1 end) as n, max(ordem) as ultima from disciplines where block_id = ?').get(BLOCO_EXTRAS) as { n: number; ultima: number | null }
      if (n >= LIMITES_EXTRAS.materias) throw new Error(`Você já tem ${LIMITES_EXTRAS.materias} matérias extras, o limite por concurso.`)
      const niveis = { nivelDeclarado: e.nivel, nivelEfetivo: e.nivel }
      const id = excluida?.id ?? uuidv7(Date.parse(agora))
      if (excluida) await b.orm.update(disciplines).set({ excluida: false, ...niveis }).where(eq(disciplines.id, id))
      else await b.orm.insert(disciplines).values({ id, blockId: BLOCO_EXTRAS, nome, ordem: ultima === null ? PRIMEIRA_ORDEM : ultima + 1, itensEstimados: 0, ...niveis, pasta: null })
      await inserirAssuntos(b, id, e.assuntos, agora)
      ids.push(id)
    }
    return ids
  })
}

export function renomearExtra(b: Banco, id: string, nome: string): Promise<void> {
  return b.transacao(async () => {
    exigirExtra(b, id)
    const novo = nomeValido(nome)
    const excluida = conferirNome(b, novo, id)
    // com dois donos do mesmo nome, a excluída não voltaria mais
    if (excluida) throw new Error(`${excluida.nome} foi excluída e tem registros. Acrescente de novo para trazê-la de volta.`)
    await b.orm.update(disciplines).set({ nome: novo }).where(eq(disciplines.id, id))
  })
}

/** Um assunto por linha, para colar uma lista inteira. */
export function acrescentarAssuntos(b: Banco, disciplinaId: string, linhas: string[], agora: string): Promise<{ entraram: number; repetidos: number }> {
  return b.transacao(async () => {
    const { bloco } = exigirMateria(b, disciplinaId)
    if (linhas.some((l) => limpo(l).length > LIMITES_EXTRAS.assunto)) throw new Error(`Cada assunto pode ter até ${LIMITES_EXTRAS.assunto} letras.`)
    return inserirAssuntos(
      b,
      disciplinaId,
      linhas.map((titulo) => ({ titulo, leiSeca: false })),
      agora,
      bloco !== BLOCO_EXTRAS
    )
  })
}

export function renomearAssunto(b: Banco, topicoId: string, titulo: string): Promise<void> {
  return b.transacao(async () => {
    const { disciplinaId } = assunto(b, topicoId)
    exigirExtra(b, disciplinaId)
    const novo = limpo(titulo)
    if (!novo || novo.length > LIMITES_EXTRAS.assunto) throw new Error(`O assunto precisa ter de 1 a ${LIMITES_EXTRAS.assunto} letras.`)
    const igual = assuntosDa(b, disciplinaId).find((t) => t.id !== topicoId && chaveDoNome(t.titulo) === chaveDoNome(novo))
    if (igual) throw new Error(`Esta matéria já tem o assunto ${igual.titulo}.`)
    await b.orm.update(topics).set({ titulo: novo }).where(eq(topics.id, topicoId))
  })
}

// ───────────────────────── excluir ─────────────────────────

const PENDENTE = "status in ('pendente', 'adiado')"
const COM_BIZU = "(trim(coalesce(bizu_md, '')) <> '' or id in (select topic_id from bizus))"

/** Matérias ou assuntos com estudo, erro, card da Arena, bloco concluído ou Bizu: o que não se apaga. */
export function comRegistro(b: Banco, coluna: 'discipline_id' | 'topic_id'): Set<string> {
  const linhas = b.raw
    .prepare(
      `select ${coluna} as id from study_sessions
         union select ${coluna} from caderno_erros
         union select ${coluna} from arena_cards
         union select ${coluna} from meta_items where status = 'concluido'
         union select ${coluna === 'topic_id' ? 'id' : coluna} from topics where ${COM_BIZU}`
    )
    .all() as { id: string | null }[]
  return new Set(linhas.flatMap((l) => l.id ?? []))
}

const temRegistro = (b: Banco, coluna: 'discipline_id' | 'topic_id', id: string): boolean => comRegistro(b, coluna).has(id)

/** Sem registro: o assunto some, e o card dele continua sem assunto. */
export function apagarAssunto(b: Banco, id: string): void {
  b.raw.prepare('update meta_items set topic_id = null where topic_id = ?').run(id)
  b.raw.prepare('delete from topic_prereqs where topic_id = ? or prereq_id = ?').run(id, id)
  b.raw.prepare('delete from topics where id = ?').run(id)
}

/** Ao guardar um assunto do edital: os blocos por fazer ficam sem ele, e as revisões marcadas dele, sem nada feito, saem. */
function soltarBlocos(b: Banco, topicoId: string): void {
  b.raw
    .prepare(`delete from meta_items where topic_id = ? and ${PENDENTE} and revisao_marcada = 1 and coalesce(concluido_min, 0) = 0 and id not in (select meta_item_id from study_sessions where meta_item_id is not null)`)
    .run(topicoId)
  b.raw.prepare(`update meta_items set topic_id = null where topic_id = ? and ${PENDENTE}`).run(topicoId)
}

/**
 * Matéria extra: só sai o assunto sem registro (6.33). Matéria do edital (6.40): o acrescentado sem registro é apagado;
 * os demais ficam guardados, fora da tela, da % e do Mentor, e podem ser restaurados.
 */
export async function excluirAssunto(b: Banco, topicoId: string, agora: string): Promise<{ guardado: boolean }> {
  // antes de retirar o desafio dele: o que já foi cumprido rende o brevê
  await encerrarDesafios(b, agora)
  return b.transacao(async () => {
    retirarDesafios(b, topicoId, agora)
    const { disciplinaId, daPessoa } = assunto(b, topicoId)
    const extra = exigirMateria(b, disciplinaId).bloco === BLOCO_EXTRAS
    const registro = temRegistro(b, 'topic_id', topicoId)
    if (extra && registro) throw new Error(ASSUNTO_COM_REGISTRO)
    if (!extra) soltarBlocos(b, topicoId)
    if (extra || (daPessoa && !registro)) {
      apagarAssunto(b, topicoId)
      return { guardado: false }
    }
    await b.orm.update(topics).set({ excluidoEm: agora }).where(eq(topics.id, topicoId))
    return { guardado: true }
  })
}

export function restaurarAssunto(b: Banco, topicoId: string): Promise<void> {
  return b.transacao(async () => {
    assunto(b, topicoId)
    await b.orm.update(topics).set({ excluidoEm: null }).where(eq(topics.id, topicoId))
  })
}

export type ExclusaoExtra = {
  nome: string
  /** nada registrado: some com os assuntos; senão, só sai das listas e do plano */
  apaga: boolean
  /** a única matéria do planejamento em uso: não dá para excluir */
  unica: boolean
  /** pendentes que saem; teoria e questões do mesmo bloco contam como um (6.20) */
  blocos: number
  reforcos: number
  revisoes: number
  assuntos: number
  minutos: number
  bizus: number
  erros: number
  cards: number
}

/** O que sai e o que fica, para a janela de confirmação. */
export async function lerExclusaoExtra(b: Banco, id: string): Promise<ExclusaoExtra> {
  const { nome } = exigirExtra(b, id)
  const plano = await planejamentoAtivo(b)
  const um = (sql: string): number => (b.raw.prepare(sql).get(id) as { n: number }).n
  return {
    nome,
    apaga: !temRegistro(b, 'discipline_id', id),
    unica: !!plano && plano.disciplinas.length === 1 && plano.disciplinas[0] === id,
    blocos: um(`select count(distinct coalesce(grupo, id)) as n from meta_items where discipline_id = ? and ${PENDENTE} and kind <> 'reinforcement' and revisao_marcada = 0`),
    reforcos: um(`select count(*) as n from meta_items where discipline_id = ? and ${PENDENTE} and kind = 'reinforcement'`),
    revisoes: um(`select count(*) as n from meta_items where discipline_id = ? and ${PENDENTE} and revisao_marcada = 1`),
    assuntos: um('select count(*) as n from topics where discipline_id = ?'),
    minutos: um('select coalesce(sum(duration_min), 0) as n from study_sessions where discipline_id = ?'),
    bizus: um(`select count(*) as n from topics where discipline_id = ? and ${COM_BIZU}`),
    erros: um('select count(*) as n from caderno_erros where discipline_id = ?'),
    cards: um('select count(*) as n from arena_cards where discipline_id = ?')
  }
}

/** Sem registro: a matéria some, com os cards e os assuntos. */
export function apagar(b: Banco, id: string): void {
  // o que só aponta para ela: mudança de nível sem a bateria que a causou e arquivos indexados pelo nome da pasta
  b.raw.prepare('delete from level_changes where discipline_id = ?').run(id)
  for (const tabela of ['drive_documents', 'error_notebook_entries']) b.raw.prepare(`update ${tabela} set discipline_id = null where discipline_id = ?`).run(id)
  for (const sql of ['delete from meta_items where discipline_id = ?', 'delete from topics where discipline_id = ?', 'delete from disciplines where id = ?']) b.raw.prepare(sql).run(id)
}

/**
 * Com registro: fica marcada, só para o histórico. O card pendente com estudo não pode ser apagado, porque o registro
 * aponta para ele: fecha com os minutos que tem, no dia do último estudo, para não ocupar um dia que ainda vem.
 */
function esconder(b: Banco, id: string, agora: string): void {
  b.raw.prepare('update disciplines set excluida = 1 where id = ?').run(id)
  b.raw
    .prepare(`delete from meta_items where discipline_id = ? and ${PENDENTE} and coalesce(concluido_min, 0) = 0 and id not in (select meta_item_id from study_sessions where meta_item_id is not null)`)
    .run(id)
  for (const c of b.raw.prepare(`select id, volta, scheduled_date as data from meta_items where discipline_id = ? and ${PENDENTE}`).all(id) as { id: string; volta: number | null; data: string | null }[]) {
    const s = b.raw.prepare('select started_at as inicio, duration_min as min from study_sessions where meta_item_id = ? order by started_at desc limit 1').get(c.id) as { inicio: string; min: number } | undefined
    const fim = s ? new Date(Math.min(Date.parse(agora), Date.parse(s.inicio) + s.min * 60_000)).toISOString() : agora
    const dia = diaDeEstudo(fim)
    if (c.volta !== null) b.raw.prepare("update meta_items set status = 'concluido', parcial = 1, completed_at = ?, scheduled_date = ? where id = ?").run(fim, dia, c.id)
    else b.raw.prepare("update meta_items set status = 'nao_cumprido', priority_delay = null, scheduled_date = ? where id = ?").run(c.data && c.data < dia ? c.data : dia, c.id)
  }
}

export async function tirarDoPlano(b: Banco, id: string): Promise<void> {
  const plano = await planejamentoAtivo(b)
  // antes da saída: a matéria em espera também pode estar na ordem guardada da volta (6.17)
  if (plano?.voltaPessoa?.some((s) => s.disciplinaId === id)) guardarOrdem(b, plano.id, plano.voltaPessoa.filter((s) => s.disciplinaId !== id))
  if (!plano?.disciplinas.includes(id)) return
  const sem = (v: Record<string, number>) => Object.fromEntries(Object.entries(v).filter(([d]) => d !== id))
  const voltaMin = sem(plano.voltaMin)
  const blocos = sem(plano.blocos)
  await b.orm
    .update(planejamentos)
    .set({
      disciplinasJson: JSON.stringify(plano.disciplinas.filter((d) => d !== id)),
      voltaMinJson: Object.keys(voltaMin).length ? JSON.stringify(voltaMin) : null,
      blocosJson: Object.values(blocos).some((n) => n > 0) ? JSON.stringify(blocos) : null
    })
    .where(eq(planejamentos.id, plano.id))
}

/** O desafio da matéria que sai, oferecido ou aceito, é retirado como um recusado: sem punição. */
export function retirarDesafios(b: Banco, id: string, agora: string): void {
  // id de matéria ou de assunto: o do desafio, ou um da lista dele
  b.raw
    .prepare("update desafios set status = 'recusado', encerrado_em = ? where status in ('oferta', 'aceito') and (json_extract(dados_json, '$.disciplinaId') = ? or json_extract(dados_json, '$.topicoId') = ? or exists (select 1 from json_each(dados_json, '$.ids') where value = ?))")
    .run(agora, id, id, id)
}

/** Devolve quantos blocos pendentes saíram. */
export async function excluirExtra(b: Banco, id: string, agora: string): Promise<{ blocos: number }> {
  // antes de retirar o desafio dela: o que já foi cumprido, e nenhuma tela leu ainda, rende o brasão
  await encerrarDesafios(b, agora)
  const blocos = await b.transacao(async () => {
    const e = await lerExclusaoExtra(b, id)
    if (e.unica) throw new Error('É a única matéria do planejamento em uso. Crie outro planejamento antes de excluir.')
    await tirarDoPlano(b, id)
    retirarDesafios(b, id, agora)
    if (e.apaga) apagar(b, id)
    else esconder(b, id, agora)
    return e.blocos
  })
  await avancarSeFechada(b, agora)
  await avaliarModoAtraso(b, agora)
  return { blocos }
}
