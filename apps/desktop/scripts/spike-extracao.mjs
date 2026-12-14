// Fase 0: extrai o texto de TODOS os PDFs e .docx da pasta de materiais, fatia (SPEC 6.14),
// indexa num banco FTS5 temporário e roda buscas de exemplo. Só lê os materiais; nada é alterado.
//
// Uso: node scripts/spike-extracao.mjs "<pasta de materiais>" "<arquivo de saída .json>" [banco.db]
import { readFile, readdir, stat, rm } from 'node:fs/promises'
import { writeFileSync } from 'node:fs'
import { join, extname, relative } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { getDocumentProxy, extractText } from 'unpdf'
import mammoth from 'mammoth'

const [pasta, saida, bancoArg] = process.argv.slice(2)
if (!pasta || !saida) {
  console.error('Uso: node scripts/spike-extracao.mjs <pasta> <saida.json> [banco.db]')
  process.exit(2)
}
const banco = bancoArg ?? saida.replace(/\.json$/i, '.db')

const TAM = 3000
const SOBREPOSICAO = 300
const MIN_CHARS_PAGINA = 50

async function listar(dir) {
  const out = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...(await listar(p)))
    else if (['.pdf', '.docx'].includes(extname(e.name).toLowerCase())) out.push(p)
  }
  return out
}

// Fatia preferindo quebrar em fim de parágrafo/frase perto do limite.
function fatiar(texto) {
  const limpo = texto.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  const fatias = []
  let i = 0
  while (i < limpo.length) {
    let fim = Math.min(i + TAM, limpo.length)
    if (fim < limpo.length) {
      const janela = limpo.slice(i + TAM * 0.6, fim)
      const quebra = Math.max(janela.lastIndexOf('\n\n'), janela.lastIndexOf('. '))
      if (quebra > 0) fim = i + TAM * 0.6 + quebra + 1
    }
    fatias.push(limpo.slice(i, fim).trim())
    if (fim >= limpo.length) break
    i = Math.max(fim - SOBREPOSICAO, i + 1)
  }
  return fatias.filter((f) => f.length > 0)
}

const arquivos = await listar(pasta)
await rm(banco, { force: true })
const db = new DatabaseSync(banco)
db.exec(`
  create table documentos (id integer primary key, caminho text, tipo text, paginas integer, chars integer, status text, ms integer);
  create table fatias (id integer primary key, documento_id integer, pagina integer, texto text);
  create virtual table fatias_fts using fts5(texto, content='fatias', content_rowid='id', tokenize = "unicode61 remove_diacritics 2");
`)
const insDoc = db.prepare('insert into documentos (caminho, tipo, paginas, chars, status, ms) values (?, ?, ?, ?, ?, ?)')
const insFatia = db.prepare('insert into fatias (documento_id, pagina, texto) values (?, ?, ?)')
const insFts = db.prepare('insert into fatias_fts (rowid, texto) values (?, ?)')

const resultados = []
const inicioGeral = Date.now()
for (const [n, arq] of arquivos.entries()) {
  const rel = relative(pasta, arq)
  const t0 = Date.now()
  const tipo = extname(arq).slice(1).toLowerCase()
  const r = { arquivo: rel, tipo, bytes: (await stat(arq)).size }
  try {
    let paginas = []
    if (tipo === 'pdf') {
      const pdf = await getDocumentProxy(new Uint8Array(await readFile(arq)))
      const { text } = await extractText(pdf, { mergePages: false })
      paginas = text
      await pdf.destroy?.()
    } else {
      const buf = await readFile(arq)
      const html = (await mammoth.convertToHtml({ buffer: buf })).value
      r.titulos = (html.match(/<h[1-6]/g) ?? []).length
      r.tabelas = (html.match(/<table/g) ?? []).length
      paginas = [(await mammoth.extractRawText({ buffer: buf })).value]
    }
    const chars = paginas.reduce((s, p) => s + p.length, 0)
    r.paginas = paginas.length
    r.chars = chars
    r.mediaCharsPagina = Math.round(chars / Math.max(1, paginas.length))
    r.paginasSemTexto = paginas.filter((p) => p.trim().length < MIN_CHARS_PAGINA).length
    r.status = tipo === 'pdf' && r.mediaCharsPagina < MIN_CHARS_PAGINA ? 'sem_texto' : 'ok'
    r.ms = Date.now() - t0
    const docId = insDoc.run(rel, tipo, r.paginas, chars, r.status, r.ms).lastInsertRowid
    if (r.status === 'ok') {
      db.exec('begin')
      paginas.forEach((p, idx) => {
        for (const f of fatiar(p)) {
          const id = insFatia.run(docId, idx + 1, f).lastInsertRowid
          insFts.run(id, f)
        }
      })
      db.exec('commit')
    }
  } catch (e) {
    r.status = 'erro'
    r.erro = String(e?.message ?? e).slice(0, 200)
    r.ms = Date.now() - t0
    insDoc.run(rel, tipo, null, null, 'erro', r.ms)
  }
  resultados.push(r)
  if ((n + 1) % 20 === 0) console.log(`${n + 1}/${arquivos.length} arquivos…`)
}

const consultas = ['equação fundamental do patrimônio', 'anulação ato administrativo', 'firewall', 'inquérito policial', 'crase']
const buscas = consultas.map((q) => {
  const t0 = performance.now()
  const linhas = db
    .prepare(
      `select d.caminho, f.pagina, snippet(fatias_fts, 0, '[', ']', '…', 10) as trecho
       from fatias_fts join fatias f on f.id = fatias_fts.rowid join documentos d on d.id = f.documento_id
       where fatias_fts match ? order by bm25(fatias_fts) limit 3`
    )
    .all(q.split(/\s+/).map((t) => `"${t}"`).join(' '))
  return { consulta: q, ms: Math.round((performance.now() - t0) * 10) / 10, resultados: linhas }
})

const totFatias = db.prepare('select count(*) n from fatias').get().n
db.close()
const tamBanco = (await stat(banco)).size

const resumo = {
  arquivos: resultados.length,
  pdf: resultados.filter((r) => r.tipo === 'pdf').length,
  docx: resultados.filter((r) => r.tipo === 'docx').length,
  ok: resultados.filter((r) => r.status === 'ok').length,
  semTexto: resultados.filter((r) => r.status === 'sem_texto').map((r) => r.arquivo),
  erros: resultados.filter((r) => r.status === 'erro').map((r) => ({ arquivo: r.arquivo, erro: r.erro })),
  paginas: resultados.reduce((s, r) => s + (r.paginas ?? 0), 0),
  fatias: totFatias,
  bancoMB: Math.round((tamBanco / 1048576) * 10) / 10,
  segundosTotal: Math.round((Date.now() - inicioGeral) / 1000),
  maisLento: [...resultados].sort((a, b) => b.ms - a.ms).slice(0, 3).map((r) => ({ arquivo: r.arquivo, ms: r.ms, paginas: r.paginas }))
}
writeFileSync(saida, JSON.stringify({ resumo, buscas, arquivos: resultados }, null, 2), 'utf8')
console.log(JSON.stringify({ resumo, buscas }, null, 2))
