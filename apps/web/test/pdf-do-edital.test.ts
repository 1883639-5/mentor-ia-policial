// Ler o PDF do edital: PDFs mínimos, montados aqui (o repositório não guarda PDF).
import { describe, expect, it } from 'vitest'
import { lerPdf } from '../src/edital/pdf'

/** Um PDF com uma linha por página; `cofre` põe uma senha que ninguém sabe. */
function pdf(linhas: string[], cofre = false): Uint8Array {
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${linhas.length} /Kids [${linhas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...linhas.flatMap((l, i) => {
      const conteudo = `BT /F1 12 Tf 72 700 Td (${l}) Tj ET`
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
        `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`
      ]
    })
  ]
  const lixo = 'ab'.repeat(32)
  if (cofre) objetos.push(`<< /Filter /Standard /V 1 /R 2 /P -44 /O <${lixo}> /U <${lixo}> >>`)
  let texto = '%PDF-1.4\n'
  const onde = objetos.map((o, i) => {
    const aqui = texto.length
    texto += `${i + 1} 0 obj\n${o}\nendobj\n`
    return aqui
  })
  const tabela = texto.length
  texto += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${onde.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  texto += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R${cofre ? ` /Encrypt ${objetos.length} 0 R /ID [<${lixo.slice(0, 32)}> <${lixo.slice(0, 32)}>]` : ''} >>\nstartxref\n${tabela}\n%%EOF`
  return new TextEncoder().encode(texto)
}

describe('lerPdf', () => {
  it('devolve o texto de cada página, na ordem', async () => {
    expect(await lerPdf(pdf(['EDITAL 1', 'CARGO 1', '']))).toEqual({ paginas: ['EDITAL 1', 'CARGO 1', ''] })
  })
  it('diz por que não leu', async () => {
    expect(await lerPdf(new TextEncoder().encode('PK\u0003\u0004 um .docx'))).toEqual({ falha: 'nao-e-pdf' })
    expect(await lerPdf(new TextEncoder().encode('%PDF-1.4 e mais nada'))).toEqual({ falha: 'nao-e-pdf' })
    expect(await lerPdf(pdf(['segredo'], true))).toEqual({ falha: 'com-senha' })
    expect(await lerPdf(pdf(Array.from({ length: 301 }, () => 'x')))).toEqual({ falha: 'grande' })
  })
})
