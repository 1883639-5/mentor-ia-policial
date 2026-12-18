// SPEC 4.8 — Bizu: um por assunto (tópico), com quantas páginas o usuário criar.
import { DOC_VAZIO, markdownParaDoc, normalizarDoc, textoDoDoc, type DocBizu } from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'

export type PaginaBizu = { id: string; titulo: string; conteudo: DocBizu }
export type Bizu = { topicoId: string; topico: string; disciplinaId: string; disciplina: string; editadoEm: string | null; paginas: PaginaBizu[] }
export type ResumoBizu = Omit<Bizu, 'paginas' | 'editadoEm'> & { editadoEm: string; paginas: string[] }
export type FiltroBizus = { disciplinaId?: string; topicoId?: string; texto?: string }

const LIMITE_TITULO = 120

/** "Página 3" não é gravado: o título padrão acompanha a posição da página. */
const tituloLimpo = (t: string | undefined): string => {
  const s = (t ?? '').trim().slice(0, LIMITE_TITULO)
  return /^Página \d+$/.test(s) ? '' : s
}
const tituloVisivel = (t: string, i: number): string => t || `Página ${i + 1}`

type LinhaPagina = { id: string; t: string; titulo: string; conteudo: string; ordem: number }

const paginasDe = (b: Banco, topicoId: string): LinhaPagina[] =>
  b.raw.prepare('select id, topic_id as t, titulo, conteudo_json as conteudo, ordem from bizu_paginas where topic_id = ? order by ordem').all(topicoId) as LinhaPagina[]

function pagina(b: Banco, id: string): LinhaPagina {
  const p = b.raw.prepare('select id, topic_id as t, titulo, conteudo_json as conteudo, ordem from bizu_paginas where id = ?').get(id) as LinhaPagina | undefined
  if (!p) throw new Error('Página não encontrada neste Bizu.')
  return p
}

function assunto(b: Banco, topicoId: string): Omit<Bizu, 'editadoEm' | 'paginas'> {
  const r = b.raw
    .prepare('select t.id as topicoId, t.titulo as topico, d.id as disciplinaId, d.nome as disciplina from topics t join disciplines d on d.id = t.discipline_id where t.id = ?')
    .get(topicoId) as Omit<Bizu, 'editadoEm' | 'paginas'> | undefined
  if (!r) throw new Error('Assunto não encontrado no edital.')
  return { ...r }
}

const tocar = (b: Banco, topicoId: string, agora: string): void =>
  void b.raw.prepare('insert into bizus (topic_id, editado_em) values (?, ?) on conflict (topic_id) do update set editado_em = excluded.editado_em').run(topicoId, agora)

/** Grava uma página na posição dada, empurrando as seguintes. Usar dentro de transação. */
function inserir(b: Banco, topicoId: string, ordem: number, titulo: string, conteudo: DocBizu, agora: string): string {
  const id = uuidv7(Date.parse(agora))
  tocar(b, topicoId, agora)
  b.raw.prepare('update bizu_paginas set ordem = ordem + 1 where topic_id = ? and ordem >= ?').run(topicoId, ordem)
  b.raw.prepare('insert into bizu_paginas (id, topic_id, ordem, titulo, conteudo_json, texto) values (?, ?, ?, ?, ?, ?)').run(id, topicoId, ordem, titulo, JSON.stringify(conteudo), textoDoDoc(conteudo))
  return id
}

const renumerar = (b: Banco, ids: string[]): void => {
  const st = b.raw.prepare('update bizu_paginas set ordem = ? where id = ?')
  ids.forEach((id, i) => st.run(i, id))
}

/** O Bizu do assunto. Sem páginas = ainda não existe (abrir não cria nada). */
export async function abrirBizu(b: Banco, topicoId: string): Promise<Bizu> {
  const a = assunto(b, topicoId)
  const r = b.raw.prepare('select editado_em as e from bizus where topic_id = ?').get(topicoId) as { e: string } | undefined
  return { ...a, editadoEm: r?.e ?? null, paginas: paginasDe(b, topicoId).map((p, i) => ({ id: p.id, titulo: tituloVisivel(p.titulo, i), conteudo: JSON.parse(p.conteudo) as DocBizu })) }
}

export async function criarPagina(b: Banco, topicoId: string, d: { titulo?: string }, agora: string): Promise<{ id: string }> {
  return b.transacao(async () => {
    assunto(b, topicoId)
    return { id: inserir(b, topicoId, paginasDe(b, topicoId).length, tituloLimpo(d.titulo), DOC_VAZIO, agora) }
  })
}

export async function salvarPagina(b: Banco, id: string, d: { titulo: string; conteudo: unknown }, agora: string): Promise<void> {
  const conteudo = normalizarDoc(d.conteudo)
  await b.transacao(async () => {
    const p = pagina(b, id)
    b.raw.prepare('update bizu_paginas set titulo = ?, conteudo_json = ?, texto = ? where id = ?').run(tituloLimpo(d.titulo), JSON.stringify(conteudo), textoDoDoc(conteudo), id)
    tocar(b, p.t, agora)
  })
}

export async function duplicarPagina(b: Banco, id: string, agora: string): Promise<{ id: string }> {
  return b.transacao(async () => {
    const p = pagina(b, id)
    const i = paginasDe(b, p.t).findIndex((x) => x.id === id)
    const titulo = `${tituloVisivel(p.titulo, i).slice(0, LIMITE_TITULO - 8)} (cópia)`
    return { id: inserir(b, p.t, p.ordem + 1, titulo, JSON.parse(p.conteudo) as DocBizu, agora) }
  })
}

/** Excluir a última página apaga o Bizu do assunto (e o texto antigo em Markdown, para ele não voltar na conversão). */
export async function excluirPagina(b: Banco, id: string, agora: string): Promise<void> {
  await b.transacao(async () => {
    const p = pagina(b, id)
    b.raw.prepare('delete from bizu_paginas where id = ?').run(id)
    const restam = paginasDe(b, p.t).map((x) => x.id)
    if (restam.length) {
      renumerar(b, restam)
      tocar(b, p.t, agora)
    } else {
      b.raw.prepare('delete from bizus where topic_id = ?').run(p.t)
      b.raw.prepare('update topics set bizu_md = null where id = ?').run(p.t)
    }
  })
}

export async function ordenarPaginas(b: Banco, topicoId: string, ids: string[], agora: string): Promise<void> {
  await b.transacao(async () => {
    const atuais = new Set(paginasDe(b, topicoId).map((p) => p.id))
    if (ids.length !== atuais.size || new Set(ids).size !== ids.length || ids.some((id) => !atuais.has(id))) throw new Error('A ordem não bate com as páginas deste Bizu. Abra de novo e tente outra vez.')
    renumerar(b, ids)
    tocar(b, topicoId, agora)
  })
}

const simples = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Todos os Bizus, do editado há menos tempo ao mais antigo. A busca pede todas as palavras. */
export async function listarBizus(b: Banco, f: FiltroBizus): Promise<ResumoBizu[]> {
  const onde: string[] = []
  const args: string[] = []
  if (f.disciplinaId) onde.push('d.id = ?'), args.push(f.disciplinaId)
  if (f.topicoId) onde.push('t.id = ?'), args.push(f.topicoId)
  const linhas = b.raw
    .prepare(
      `select t.id as topicoId, t.titulo as topico, d.id as disciplinaId, d.nome as disciplina, z.editado_em as editadoEm, p.titulo, p.texto
       from bizus z join topics t on t.id = z.topic_id join disciplines d on d.id = t.discipline_id join bizu_paginas p on p.topic_id = z.topic_id
       ${onde.length ? `where ${onde.join(' and ')}` : ''} order by z.editado_em desc, t.id, p.ordem`
    )
    .all(...args) as (Omit<ResumoBizu, 'paginas'> & { titulo: string; texto: string })[]
  const por = new Map<string, { r: ResumoBizu; alvo: string }>()
  for (const { titulo, texto, ...r } of linhas) {
    const x = por.get(r.topicoId) ?? { r: { ...r, paginas: [] }, alvo: r.topico }
    x.r.paginas.push(tituloVisivel(titulo, x.r.paginas.length))
    x.alvo += `\n${titulo}\n${texto}`
    por.set(r.topicoId, x)
  }
  const palavras = simples(f.texto ?? '').split(/\s+/).filter(Boolean)
  return [...por.values()].filter(({ alvo }) => ((s) => palavras.every((p) => s.includes(p)))(simples(alvo))).map(({ r }) => r)
}

/** Acrescenta ao assunto o Bizu antigo escrito num bloco e tira o texto do bloco. Usar dentro de transação. */
function levarDoBloco(b: Banco, metaItemId: string, topicoId: string, md: string, agora: string): void {
  inserir(b, topicoId, paginasDe(b, topicoId).length, '', markdownParaDoc(md), agora)
  b.raw.prepare('update meta_items set bizu_md = null where id = ?').run(metaItemId)
}

/** Bizus em Markdown (até a 0.5.0) viram páginas. O texto antigo do assunto fica em `topics.bizu_md`. Devolve quantos converteu. */
export async function converterBizusAntigos(b: Banco, agora: string): Promise<number> {
  return b.transacao(async () => {
    const antigos = b.raw.prepare("select id, bizu_md as md from topics where trim(coalesce(bizu_md, '')) <> '' and id not in (select topic_id from bizus)").all() as { id: string; md: string }[]
    for (const a of antigos) inserir(b, a.id, 0, '', markdownParaDoc(a.md), agora)
    const emBlocos = b.raw
      .prepare("select id, topic_id as topicoId, bizu_md as md from meta_items where topic_id is not null and trim(coalesce(bizu_md, '')) <> '' order by created_at, id")
      .all() as { id: string; topicoId: string; md: string }[]
    for (const x of emBlocos) levarDoBloco(b, x.id, x.topicoId, x.md, agora)
    return antigos.length + emBlocos.length
  })
}

function bloco(b: Banco, metaItemId: string): { disciplinaId: string | null; md: string | null } {
  const r = b.raw.prepare('select discipline_id as disciplinaId, bizu_md as md from meta_items where id = ?').get(metaItemId) as { disciplinaId: string | null; md: string | null } | undefined
  if (!r) throw new Error('Bloco não encontrado.')
  return r
}

/** Texto antigo de um bloco sem assunto, à espera de um. Vazio = não há. */
export async function bizuAntigoDoBloco(b: Banco, metaItemId: string): Promise<string> {
  return bloco(b, metaItemId).md?.trim() ?? ''
}

/** Leva o texto antigo do bloco para uma página do assunto escolhido. Sem texto, não faz nada. */
export async function adotarBizuDoBloco(b: Banco, metaItemId: string, topicoId: string, agora: string): Promise<void> {
  await b.transacao(async () => {
    const x = bloco(b, metaItemId)
    const a = assunto(b, topicoId)
    if (x.disciplinaId && x.disciplinaId !== a.disciplinaId) throw new Error('Esse assunto é de outra matéria.')
    if (x.md?.trim()) levarDoBloco(b, metaItemId, topicoId, x.md, agora)
  })
}
