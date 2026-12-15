// Fase 4 — indexação e busca nos materiais (SPEC 6.14) e Caderno de Erros.
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { basename, extname, join, relative, resolve, sep } from 'node:path'
import { chaveDoCard, consultaFts, disciplinaDaPasta, fatiar, novoCartao, paginasSemTexto, removerRepetidas, separarCaderno } from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { arenaCards } from './schema'

export type TipoDocumento = 'pdf' | 'docx' | 'gdoc'
export type StatusDocumento = 'ok' | 'sem_texto' | 'erro' | 'pendente_export'

/** Texto de um documento, página a página (o .docx vem inteiro como uma "página"). */
export type Extracao = { paginas: string[] }
export type Extrator = (caminho: string, tipo: 'pdf' | 'docx') => Promise<Extracao>

export type ProgressoIndexacao = { fase: 'varrendo' | 'indexando' | 'pronto'; feitos: number; total: number; atual?: string }
export type ResumoIndexacao = { documentos: number; novos: number; atualizados: number; removidos: number; semTexto: number; erros: number; pendentesExport: number; ms: number }

export type EntradaIndexacao = {
  pasta: string
  /** pasta de backup do app, ignorada na varredura */
  pastaBackup?: string
  extrair: Extrator
  agora: string
  aoProgresso?: (p: ProgressoIndexacao) => void
}

const EXTENSOES: Record<string, TipoDocumento> = { '.pdf': 'pdf', '.docx': 'docx', '.gdoc': 'gdoc' }
const IGNORADOS = /^(~\$|\.|desktop\.ini$|thumbs\.db$)/i

async function listarArquivos(raiz: string, ignorar: string | null): Promise<{ caminho: string; tipo: TipoDocumento }[]> {
  const out: { caminho: string; tipo: TipoDocumento }[] = []
  async function andar(dir: string): Promise<void> {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (IGNORADOS.test(e.name)) continue
      const c = join(dir, e.name)
      if (e.isDirectory()) {
        if (ignorar && resolve(c) === ignorar) continue
        await andar(c)
      } else if (e.isFile()) {
        const tipo = EXTENSOES[extname(e.name).toLowerCase()]
        if (tipo) out.push({ caminho: c, tipo })
      }
    }
  }
  await andar(raiz)
  return out.sort((a, c) => a.caminho.localeCompare(c.caminho, 'pt-BR'))
}

const sha256 = (caminho: string) =>
  new Promise<string>((ok, erro) => {
    const h = createHash('sha256')
    createReadStream(caminho)
      .on('data', (d) => h.update(d))
      .on('error', erro)
      .on('end', () => ok(h.digest('hex')))
  })

type LinhaDoc = { id: string; path: string; sha256: string | null; mtimeMs: number; tamanho: number; status: StatusDocumento }

const ehCaderno = (rel: string) => /caderno[s]? de erros/i.test(rel)

export async function indexarMateriais(b: Banco, e: EntradaIndexacao): Promise<ResumoIndexacao> {
  const t0 = Date.now()
  if (!e.pasta?.trim()) throw new Error('Configure a pasta de materiais em Configurações.')
  const raiz = resolve(e.pasta)
  try {
    if (!(await stat(raiz)).isDirectory()) throw new Error()
  } catch {
    throw new Error(`Não encontrei a pasta de materiais: ${e.pasta}`)
  }
  e.aoProgresso?.({ fase: 'varrendo', feitos: 0, total: 0 })
  const arquivos = await listarArquivos(raiz, e.pastaBackup ? resolve(e.pastaBackup) : null)
  const disciplinas = b.raw.prepare('select id, nome, pasta from disciplines').all() as { id: string; nome: string; pasta: string | null }[]
  const existentes = new Map((b.raw.prepare('select id, path, sha256, mtime_ms as mtimeMs, tamanho, status from drive_documents').all() as LinhaDoc[]).map((d) => [d.path, d]))
  const resumo: ResumoIndexacao = { documentos: arquivos.length, novos: 0, atualizados: 0, removidos: 0, semTexto: 0, erros: 0, pendentesExport: 0, ms: 0 }
  const vistos = new Set<string>()
  let feitos = 0

  for (const a of arquivos) {
    const rel = relative(raiz, a.caminho).split(sep).join('/')
    vistos.add(rel)
    e.aoProgresso?.({ fase: 'indexando', feitos, total: arquivos.length, atual: rel })
    const st = await stat(a.caminho)
    const antes = existentes.get(rel)
    const mesmo = antes && antes.mtimeMs === Math.round(st.mtimeMs) && antes.tamanho === st.size
    if (mesmo && antes.status !== 'erro') {
      feitos++
      continue
    }
    const disciplinaId = disciplinaDaPasta(rel.split('/')[0] ?? '', disciplinas)
    const hash = a.tipo === 'gdoc' ? null : await sha256(a.caminho)
    if (antes && antes.status !== 'erro' && hash && antes.sha256 === hash) {
      // só a data mudou: confirma pelo SHA-256 e não reprocessa
      b.raw.prepare('update drive_documents set mtime_ms = ?, tamanho = ? where id = ?').run(Math.round(st.mtimeMs), st.size, antes.id)
      feitos++
      continue
    }

    let status: StatusDocumento = 'ok'
    let paginas: string[] | null = null
    let erro: string | null = null
    if (a.tipo === 'gdoc') status = 'pendente_export'
    else {
      try {
        paginas = removerRepetidas((await e.extrair(a.caminho, a.tipo)).paginas)
        if (paginasSemTexto(paginas)) {
          status = 'sem_texto'
          paginas = null
        }
      } catch (x) {
        status = 'erro'
        erro = (x as Error).message
      }
    }
    if (status === 'sem_texto') resumo.semTexto++
    if (status === 'erro') resumo.erros++
    if (status === 'pendente_export') resumo.pendentesExport++
    if (!antes) resumo.novos++
    else if (antes.status !== 'erro') resumo.atualizados++ // nova tentativa de um documento com erro não conta como atualização

    await b.transacao(async () => {
      const id = antes?.id ?? uuidv7(Date.parse(e.agora) + feitos)
      const numeroDoCard = new Map<number, string>()
      if (antes) {
        for (const r of b.raw.prepare('select numero, card_id as cardId from error_notebook_entries where document_id = ? and card_id is not null').all(id) as { numero: number; cardId: string }[]) numeroDoCard.set(r.numero, r.cardId)
        b.raw.prepare('delete from drive_chunks where document_id = ?').run(id)
        b.raw.prepare('delete from error_notebook_entries where document_id = ?').run(id)
      }
      b.raw
        .prepare(
          `insert into drive_documents (id, path, tipo, sha256, mtime_ms, tamanho, discipline_id, status, paginas, erro, indexado_em) values (?,?,?,?,?,?,?,?,?,?,?)
           on conflict(id) do update set sha256 = excluded.sha256, mtime_ms = excluded.mtime_ms, tamanho = excluded.tamanho, discipline_id = excluded.discipline_id,
             status = excluded.status, paginas = excluded.paginas, erro = excluded.erro, indexado_em = excluded.indexado_em`
        )
        .run(id, rel, a.tipo, hash, Math.round(st.mtimeMs), st.size, disciplinaId, status, paginas?.length ?? null, erro, e.agora)
      if (paginas) {
        const ins = b.raw.prepare('insert into drive_chunks (document_id, pagina_ini, pagina_fim, titulo, texto) values (?,?,?,?,?)')
        for (const f of fatiar(paginas)) ins.run(id, f.paginaIni, f.paginaFim, f.titulo, f.texto)
        if (a.tipo === 'docx' && ehCaderno(rel)) {
          const insE = b.raw.prepare('insert into error_notebook_entries (id, document_id, numero, banca, orgao, cargo, ano, enunciado, discipline_id, card_id) values (?,?,?,?,?,?,?,?,?,?)')
          for (const [i, x] of separarCaderno(paginas.join('\n')).entries()) {
            const card = numeroDoCard.get(x.numero)
            const cardVivo = card && b.raw.prepare('select 1 from arena_cards where id = ?').get(card) ? card : null
            insE.run(uuidv7(Date.parse(e.agora) + feitos * 1000 + i), id, x.numero, x.banca, x.orgao, x.cargo, x.ano, x.enunciado, disciplinaId, cardVivo)
          }
        }
      }
    })
    feitos++
  }

  for (const [rel, d] of existentes) {
    if (vistos.has(rel)) continue
    b.raw.prepare('delete from drive_documents where id = ?').run(d.id)
    resumo.removidos++
  }
  e.aoProgresso?.({ fase: 'pronto', feitos: arquivos.length, total: arquivos.length })
  resumo.ms = Date.now() - t0
  return resumo
}

// ---------- consulta ----------

export type DocumentoIndexado = { id: string; path: string; tipo: TipoDocumento; status: StatusDocumento; paginas: number | null; disciplinaId: string | null; erro: string | null; indexadoEm: string }

export async function listarDocumentos(b: Banco): Promise<DocumentoIndexado[]> {
  return b.raw.prepare('select id, path, tipo, status, paginas, discipline_id as disciplinaId, erro, indexado_em as indexadoEm from drive_documents order by path').all() as DocumentoIndexado[]
}

export type EstadoIndice = {
  documentos: number
  paginas: number
  semTexto: { path: string }[]
  pendentesExport: { path: string }[]
  comErro: { path: string; erro: string | null }[]
  ultimaIndexacao: string | null
}

export async function estadoDoIndice(b: Banco): Promise<EstadoIndice> {
  const t = b.raw.prepare('select count(*) as n, coalesce(sum(paginas), 0) as p, max(indexado_em) as u from drive_documents').get() as { n: number; p: number; u: string | null }
  const lista = (s: string) => b.raw.prepare('select path, erro from drive_documents where status = ? order by path').all(s) as { path: string; erro: string | null }[]
  return { documentos: t.n, paginas: t.p, semTexto: lista('sem_texto').map(({ path }) => ({ path })), pendentesExport: lista('pendente_export').map(({ path }) => ({ path })), comErro: lista('erro'), ultimaIndexacao: t.u }
}

export type ResultadoBusca = {
  chunkId: number
  documento: string
  tipo: TipoDocumento
  disciplinaId: string | null
  disciplina: string | null
  paginaIni: number
  paginaFim: number
  titulo: string | null
  partes: { texto: string; marca: boolean }[]
}

const MARCA_INI = '\u0001'
const MARCA_FIM = '\u0002'

function partesDoTrecho(s: string): { texto: string; marca: boolean }[] {
  const out: { texto: string; marca: boolean }[] = []
  let marca = false
  for (const pedaco of s.split(new RegExp(`([${MARCA_INI}${MARCA_FIM}])`))) {
    if (pedaco === MARCA_INI) marca = true
    else if (pedaco === MARCA_FIM) marca = false
    else if (pedaco) out.push({ texto: pedaco, marca })
  }
  return out
}

/** Busca FTS5 (bm25), com trecho marcado. Devolve no máximo `limite` fatias (a IA usa 5). */
export async function buscarMateriais(b: Banco, texto: string, o: { disciplinaId?: string; limite?: number } = {}): Promise<{ resultados: ResultadoBusca[]; total: number; documentos: number; ms: number }> {
  const t0 = Date.now()
  const q = consultaFts(texto)
  if (!q) return { resultados: [], total: 0, documentos: 0, ms: 0 }
  const limite = Math.max(1, Math.min(50, o.limite ?? 20))
  const filtro = o.disciplinaId ? 'and d.discipline_id = ?' : ''
  const args = o.disciplinaId ? [q, o.disciplinaId] : [q]
  const base = `from drive_chunks_fts f join drive_chunks c on c.id = f.rowid join drive_documents d on d.id = c.document_id left join disciplines di on di.id = d.discipline_id where drive_chunks_fts match ? ${filtro}`
  const tot = b.raw.prepare(`select count(*) as n, count(distinct d.id) as docs ${base}`).get(...args) as { n: number; docs: number }
  const linhas = b.raw
    .prepare(
      `select c.id as chunkId, d.path as documento, d.tipo, d.discipline_id as disciplinaId, di.nome as disciplina, c.pagina_ini as paginaIni, c.pagina_fim as paginaFim, c.titulo,
              snippet(drive_chunks_fts, 1, '${MARCA_INI}', '${MARCA_FIM}', '…', 40) as trecho
       ${base} order by bm25(drive_chunks_fts, 4.0, 1.0) limit ?`
    )
    .all(...args, limite) as (Omit<ResultadoBusca, 'partes'> & { trecho: string })[]
  return {
    resultados: linhas.map(({ trecho, ...r }) => ({ ...r, partes: partesDoTrecho(trecho) })),
    total: tot.n,
    documentos: tot.docs,
    ms: Date.now() - t0
  }
}

// ---------- Caderno de Erros ----------

export type EntradaCaderno = {
  id: string
  numero: number
  banca: string
  orgao: string
  cargo: string
  ano: number
  enunciado: string
  disciplinaId: string | null
  disciplina: string | null
  documento: string
  virouCard: boolean
}

export async function listarCaderno(b: Banco, f: { disciplinaId?: string } = {}): Promise<EntradaCaderno[]> {
  const linhas = b.raw
    .prepare(
      `select e.id, e.numero, e.banca, e.orgao, e.cargo, e.ano, e.enunciado, e.discipline_id as disciplinaId, di.nome as disciplina, d.path as documento, e.card_id as cardId
       from error_notebook_entries e join drive_documents d on d.id = e.document_id left join disciplines di on di.id = e.discipline_id
       ${f.disciplinaId ? 'where e.discipline_id = ?' : ''} order by d.path, e.numero`
    )
    .all(...(f.disciplinaId ? [f.disciplinaId] : [])) as (Omit<EntradaCaderno, 'virouCard'> & { cardId: string | null })[]
  return linhas.map(({ cardId, ...l }) => ({ ...l, virouCard: !!cardId }))
}

/** Um clique: cria um card em rascunho com o texto do erro no verso. A pergunta você escreve ao validar. */
export async function criarRascunhoDoCaderno(b: Banco, entradaId: string, agora: string): Promise<{ ok: true; cardId: string }> {
  const e = b.raw
    .prepare(
      `select e.id, e.numero, e.banca, e.orgao, e.cargo, e.ano, e.enunciado, e.discipline_id as disciplinaId, e.card_id as cardId, d.path
       from error_notebook_entries e join drive_documents d on d.id = e.document_id where e.id = ?`
    )
    .get(entradaId) as { id: string; numero: number; banca: string; orgao: string; cargo: string; ano: number; enunciado: string; disciplinaId: string | null; cardId: string | null; path: string } | undefined
  if (!e) throw new Error('Questão do Caderno de Erros não encontrada.')
  if (e.cardId) throw new Error('Essa questão já virou card.')
  if (!e.disciplinaId) throw new Error('Essa questão está numa pasta sem disciplina. Ajuste a pasta do documento em Configurações.')
  const cardId = uuidv7(Date.parse(agora))
  const estado = await novoCartao(cardId, agora)
  const frente = `Revise o erro nº ${e.numero} (${e.banca}/${e.orgao}/${e.ano}). Escreva aqui a pergunta que esse erro responde.`
  await b.transacao(async () => {
    await b.orm.insert(arenaCards).values({
      id: cardId,
      tipo: 'pergunta_resposta',
      disciplineId: e.disciplinaId!,
      frente,
      verso: e.enunciado || '(sem texto)',
      fonteTexto: `Caderno de Erros, ${basename(e.path)}, nº ${e.numero} (${e.banca}/${e.orgao}/${e.cargo}/${e.ano})`,
      status: 'rascunho',
      criadoPor: 'importado',
      origem: e.path,
      chave: chaveDoCard(`${e.path}#${e.numero}`),
      fsrsJson: estado.fsrsJson,
      dueAt: estado.dueAt,
      createdAt: agora
    })
    b.raw.prepare('update error_notebook_entries set card_id = ? where id = ?').run(cardId, e.id)
  })
  return { ok: true, cardId }
}
