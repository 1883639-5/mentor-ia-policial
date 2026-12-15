// Extração de texto dos materiais (SPEC 6.14): PDF por página (unpdf) e .docx (mammoth).
import { readFile } from 'node:fs/promises'
import { extractText, getDocumentProxy } from 'unpdf'
import mammoth from 'mammoth'
import type { Extrator } from '@pf/database'

export const extrairDocumento: Extrator = async (caminho, tipo) => {
  const buf = await readFile(caminho)
  if (tipo === 'docx') return { paginas: [(await mammoth.extractRawText({ buffer: buf })).value] }
  const pdf = await getDocumentProxy(new Uint8Array(buf))
  try {
    const { text } = await extractText(pdf, { mergePages: false })
    return { paginas: text }
  } finally {
    await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.()
  }
}
