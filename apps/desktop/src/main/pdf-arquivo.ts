// SPEC 4.8 — grava o PDF exportado. A versão nova escreve por cima, para o Drive manter o mesmo arquivo.
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export function gravarPdf(base: string, segmentos: string[], dados: Uint8Array): string {
  if (!base) throw new Error('Escolha a pasta dos PDFs.')
  // a pasta escolhida não é criada aqui: se sumiu (Drive fechado), avisar é melhor que gravar no lugar errado
  if (!statSync(base, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`A pasta "${base}" não está disponível. Se ela fica no Drive, confira se o Drive está aberto.`)
  const arquivo = join(base, ...segmentos)
  try {
    mkdirSync(dirname(arquivo), { recursive: true })
    writeFileSync(arquivo, dados)
  } catch (e) {
    const codigo = (e as NodeJS.ErrnoException).code
    if (codigo === 'EBUSY' || codigo === 'EPERM' || codigo === 'EACCES') throw new Error('Não consegui gravar o PDF. Se ele estiver aberto em outro programa, feche e tente de novo.')
    throw e
  }
  return arquivo
}
