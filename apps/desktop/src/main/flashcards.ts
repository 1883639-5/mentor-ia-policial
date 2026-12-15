// SPEC 6.9 — importação dos CSVs de flashcards (pergunta,resposta). A disciplina vem do nome da pasta.
import { readdir, readFile } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { disciplinaDaPasta } from '@pf/core-engine'
import { importarCsv, lerConfig, type Banco, type ResultadoImportacao } from '@pf/database'

export async function pastaDosFlashcards(b: Banco): Promise<string | null> {
  const cfg = await lerConfig(b)
  if (cfg.pastaFlashcards) return cfg.pastaFlashcards
  return cfg.pastaMateriais ? join(cfg.pastaMateriais, 'A - EXTRA', 'Flashcards') : null
}

async function acharCsvs(pasta: string, profundidade = 3): Promise<string[]> {
  if (profundidade < 0) return []
  const entradas = await readdir(pasta, { withFileTypes: true })
  const out: string[] = []
  for (const e of entradas) {
    const caminho = join(pasta, e.name)
    if (e.isDirectory()) out.push(...(await acharCsvs(caminho, profundidade - 1)))
    else if (e.isFile() && e.name.toLowerCase().endsWith('.csv')) out.push(caminho)
  }
  return out.sort((a, c) => a.localeCompare(c, 'pt-BR'))
}

export async function importarFlashcards(b: Banco, agora: string): Promise<{ pasta: string; resultados: ResultadoImportacao[] }> {
  const pasta = await pastaDosFlashcards(b)
  if (!pasta) throw new Error('Configure a pasta de materiais (ou a de flashcards) em Configurações.')
  let arquivos: string[]
  try {
    arquivos = await acharCsvs(pasta)
  } catch {
    throw new Error(`Não encontrei a pasta de flashcards: ${pasta}`)
  }
  const disciplinas = b.raw.prepare('select id, nome, pasta from disciplines').all() as { id: string; nome: string; pasta: string | null }[]
  const resultados: ResultadoImportacao[] = []
  for (const arquivo of arquivos) {
    const dir = dirname(arquivo)
    const disciplinaId = dir === pasta ? null : disciplinaDaPasta(basename(dir), disciplinas)
    const texto = await readFile(arquivo, 'utf8')
    resultados.push(await importarCsv(b, { arquivo: relative(pasta, arquivo), disciplinaId, texto }, agora))
  }
  return { pasta, resultados }
}
