// O texto de um PDF, página por página, com a mesma biblioteca do Windows. Roda no worker de `pdf.worker.ts`.
import { LIMITES_EDITAL } from '@pf/core-engine'
import { extractText, getDocumentProxy, getResolvedPDFJS } from 'unpdf'

export type PdfLido = { paginas: string[] } | { falha: 'nao-e-pdf' | 'com-senha' | 'grande' }

/** Rejeita só se a biblioteca não carregar. */
export async function lerPdf(dados: Uint8Array): Promise<PdfLido> {
  // o cabeçalho pode vir depois de alguns bytes soltos
  if (!new TextDecoder('latin1').decode(dados.subarray(0, 1024)).includes('%PDF-')) return { falha: 'nao-e-pdf' }
  await getResolvedPDFJS() // fora do try: sem internet, o problema não é o arquivo
  try {
    const pdf = await getDocumentProxy(dados, { verbosity: 0 })
    if (pdf.numPages > LIMITES_EDITAL.paginas) return { falha: 'grande' }
    return { paginas: (await extractText(pdf, { mergePages: false })).text }
  } catch (e) {
    return { falha: (e as Error | null)?.name === 'PasswordException' ? 'com-senha' : 'nao-e-pdf' }
  }
}
