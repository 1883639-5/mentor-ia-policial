// SPEC 11 — log diário com rotação de 7 dias. Nunca registrar conteúdo de material nem tokens.
import { appendFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

let pasta = ''

export function iniciarLog(pastaDados: string): void {
  pasta = join(pastaDados, 'logs')
  mkdirSync(pasta, { recursive: true })
  const arquivos = readdirSync(pasta).filter((n) => /^\d{4}-\d{2}-\d{2}\.log$/.test(n)).sort()
  for (const n of arquivos.slice(0, Math.max(0, arquivos.length - 7))) rmSync(join(pasta, n))
}

export function registrar(nivel: 'info' | 'erro', texto: string): void {
  const agora = new Date().toISOString()
  const linha = `${agora} ${nivel.toUpperCase()} ${texto}\n`
  if (nivel === 'erro') console.error(linha.trim())
  if (!pasta) return
  try {
    appendFileSync(join(pasta, `${agora.slice(0, 10)}.log`), linha, 'utf8')
  } catch {
    // log nunca derruba o app
  }
}
