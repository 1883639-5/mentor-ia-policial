// O banco comprimido e dividido em partes que cabem num documento do Firestore (SPEC 6.28).
import { PARTE_MAX, PARTES_MAX } from '@pf/core-engine'

/** `sha256` é do comprimido, em hexadecimal. */
export type Pacote = { partes: Uint8Array[]; sha256: string }

/** O que chegou não é o que foi enviado. */
export class PacoteEstragado extends Error {
  override readonly name = 'PacoteEstragado'
  constructor(causa?: unknown) {
    super('A cópia que veio da nuvem está incompleta.', { cause: causa })
  }
}

type Bytes = Uint8Array<ArrayBuffer>

export async function passar(dados: Uint8Array, por: CompressionStream | DecompressionStream): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([dados as Bytes]).stream().pipeThrough(por)).arrayBuffer())
}

export async function resumir(dados: Bytes): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', dados))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function empacotar(banco: Uint8Array): Promise<Pacote> {
  const comprimido = await passar(banco, new CompressionStream('gzip'))
  const quantas = Math.ceil(comprimido.length / PARTE_MAX)
  if (quantas > PARTES_MAX) throw new Error('Os registros deste concurso passaram do tamanho que a nuvem aceita.')
  return {
    partes: Array.from({ length: quantas }, (_, i) => comprimido.slice(i * PARTE_MAX, (i + 1) * PARTE_MAX)),
    sha256: await resumir(comprimido)
  }
}

export async function desempacotar(partes: Uint8Array[], sha256: string): Promise<Uint8Array> {
  const comprimido = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let inicio = 0
  for (const p of partes) {
    comprimido.set(p, inicio)
    inicio += p.length
  }
  if ((await resumir(comprimido)) !== sha256) throw new PacoteEstragado()
  try {
    return await passar(comprimido, new DecompressionStream('gzip'))
  } catch (e) {
    throw new PacoteEstragado(e)
  }
}
