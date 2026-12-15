// SPEC 6.9 — importação dos CSVs de flashcards (pergunta,resposta; a disciplina vem do nome da pasta)
// e dos arquivos .json de cards da IA (a disciplina vem dentro do arquivo; entram como rascunho).
import { readdir, readFile } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { disciplinaDaPasta } from '@pf/core-engine'
import { importarCardsIA, importarCsv, lerConfig, type Banco, type ResultadoImportacao } from '@pf/database'

export async function pastaDosFlashcards(b: Banco): Promise<string | null> {
  const cfg = await lerConfig(b)
  if (cfg.pastaFlashcards) return cfg.pastaFlashcards
  return cfg.pastaMateriais ? join(cfg.pastaMateriais, 'A - EXTRA', 'Flashcards') : null
}

async function acharArquivos(pasta: string, profundidade = 3): Promise<string[]> {
  if (profundidade < 0) return []
  const entradas = await readdir(pasta, { withFileTypes: true })
  const out: string[] = []
  for (const e of entradas) {
    const caminho = join(pasta, e.name)
    if (e.isDirectory()) out.push(...(await acharArquivos(caminho, profundidade - 1)))
    else if (e.isFile() && /\.(csv|json)$/i.test(e.name)) out.push(caminho)
  }
  return out.sort((a, c) => a.localeCompare(c, 'pt-BR'))
}

export async function importarFlashcards(b: Banco, agora: string): Promise<{ pasta: string; resultados: ResultadoImportacao[] }> {
  const pasta = await pastaDosFlashcards(b)
  if (!pasta) throw new Error('Configure a pasta de materiais (ou a de flashcards) em Configurações.')
  let arquivos: string[]
  try {
    arquivos = await acharArquivos(pasta)
  } catch {
    throw new Error(`Não encontrei a pasta de flashcards: ${pasta}`)
  }
  const disciplinas = b.raw.prepare('select id, nome, pasta from disciplines').all() as { id: string; nome: string; pasta: string | null }[]
  const resultados: ResultadoImportacao[] = []
  for (const arquivo of arquivos) {
    const nome = relative(pasta, arquivo)
    const texto = await readFile(arquivo, 'utf8')
    if (arquivo.toLowerCase().endsWith('.json')) {
      try {
        resultados.push(await importarCardsIA(b, { arquivo: nome, texto }, agora))
      } catch (e) {
        resultados.push({ arquivo: nome, disciplinaId: null, novos: 0, repetidos: 0, ignoradas: [], erros: [(e as Error).message] })
      }
      continue
    }
    const dir = dirname(arquivo)
    const disciplinaId = dir === pasta ? null : disciplinaDaPasta(basename(dir), disciplinas)
    resultados.push(await importarCsv(b, { arquivo: nome, disciplinaId, texto }, agora))
  }
  return { pasta, resultados }
}
