// O bastante de zip para abrir um .apkg: entradas gravadas como estão ou com deflate, sem zip64.

const FIM = 0x06054b50
const NO_DIRETORIO = 0x02014b50
const LOCAL = 0x04034b50
const TAMANHO_DO_FIM = 22
const COMENTARIO_MAX = 65_535

/** Soma o que sai da descompressão e lança quando passa do limite. O tamanho que o arquivo diz ter não serve: ele pode mentir. */
export type Gasto = (bytes: number) => void
export function criarGasto(limite: number): Gasto {
  let total = 0
  return (bytes) => {
    total += bytes
    if (total > limite) throw new Error('aberto, o arquivo fica grande demais')
  }
}

export function juntar(pedacos: Uint8Array[]): Uint8Array {
  const r = new Uint8Array(pedacos.reduce((n, p) => n + p.length, 0))
  let inicio = 0
  for (const p of pedacos) {
    r.set(p, inicio)
    inicio += p.length
  }
  return r
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
function crc32(dados: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < dados.length; i++) c = CRC[(c ^ dados[i]!) & 255]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

async function inflar(dados: Uint8Array, gastar: Gasto): Promise<Uint8Array> {
  const pedacos: Uint8Array[] = []
  const saida = new Blob([dados as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  try {
    for (let r = await saida.read(); !r.done; r = await saida.read()) {
      gastar(r.value.length)
      pedacos.push(r.value)
    }
  } finally {
    void saida.cancel().catch(() => undefined)
  }
  return juntar(pedacos)
}

/** Rejeita se o arquivo não for um zip inteiro. */
export async function abrirZip(b: Uint8Array, gastar: Gasto): Promise<Map<string, Uint8Array>> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let fim = b.length - TAMANHO_DO_FIM
  while (fim >= 0 && v.getUint32(fim, true) !== FIM) if (--fim < b.length - TAMANHO_DO_FIM - COMENTARIO_MAX) fim = -1
  if (fim < 0) throw new Error('zip sem o fim')

  const r = new Map<string, Uint8Array>()
  let p = v.getUint32(fim + 16, true)
  for (let faltam = v.getUint16(fim + 10, true); faltam > 0; faltam--) {
    if (v.getUint32(p, true) !== NO_DIRETORIO) throw new Error('zip estragado')
    const metodo = v.getUint16(p + 10, true)
    const [crc, gravado, inteiro] = [v.getUint32(p + 16, true), v.getUint32(p + 20, true), v.getUint32(p + 24, true)]
    const [doNome, doExtra, doComentario] = [v.getUint16(p + 28, true), v.getUint16(p + 30, true), v.getUint16(p + 32, true)]
    const local = v.getUint32(p + 42, true)
    const nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + doNome))
    p += 46 + doNome + doExtra + doComentario

    if (v.getUint32(local, true) !== LOCAL) throw new Error('zip estragado')
    // o cabeçalho local pode ter um extra de outro tamanho
    const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
    if (inicio + gravado > b.length) throw new Error('zip cortado')
    if (metodo !== 0 && metodo !== 8) throw new Error(`zip com compressão ${metodo}`)
    const cru = b.subarray(inicio, inicio + gravado)
    // gravada como está, a entrada é um pedaço do próprio arquivo: não ocupa nada a mais
    const dados = metodo === 0 ? cru : await inflar(cru, gastar)
    if (dados.length !== inteiro || crc32(dados) !== crc) throw new Error('zip estragado')
    r.set(nome, dados)
  }
  return r
}
