// SPEC 6.9 — acha os arquivos de flashcards na pasta; a disciplina de um CSV vem do nome da subpasta.
import { readdir, readFile } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { disciplinaDaPasta } from '@pf/core-engine'
import { lerConfig, type Banco, type ResultadoImportacao } from '@pf/database'
import { importarTextos, type ArquivoDeCards } from '@pf/servicos'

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
  let caminhos: string[]
  try {
    caminhos = await acharArquivos(pasta)
  } catch {
    throw new Error(`Não encontrei a pasta de flashcards: ${pasta}`)
  }
  const disciplinas = b.raw.prepare('select id, nome, pasta from disciplines').all() as { id: string; nome: string; pasta: string | null }[]
  const arquivos: ArquivoDeCards[] = []
  for (const caminho of caminhos) {
    const dir = dirname(caminho)
    arquivos.push({ arquivo: relative(pasta, caminho), disciplinaId: dir === pasta ? null : disciplinaDaPasta(basename(dir), disciplinas), texto: await readFile(caminho, 'utf8') })
  }
  return { pasta, resultados: await importarTextos(b, arquivos, agora) }
}
