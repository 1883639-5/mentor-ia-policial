// O arquivo do backup (SPEC 6.35): uma marca, o cabeçalho conferido e os bancos comprimidos, um atrás do outro.
//   0   8 bytes    DELOGOBK
//   8   4 bytes    tamanho do cabeçalho (little-endian)
//   12  32 bytes   SHA-256 do cabeçalho
//   44  cabeçalho em JSON; depois, os bancos em gzip, na ordem dele
import { FORMATO_BACKUP, lerCabecalhoDoBackup, type CabecalhoDoBackup, type ConcursoNoBackup } from '@pf/core-engine'
import type { MotivoDaRecusa } from '@pf/servicos/canais'
import { passar, resumir } from './pacote'

const MARCA = new TextEncoder().encode('DELOGOBK')
const INICIO = MARCA.length + 4 + 32

/** `bancos`: já conferidos e descomprimidos, na ordem do cabeçalho. */
export type ArquivoLido = { cabecalho: CabecalhoDoBackup; bancos: Uint8Array[] }
export type ConcursoParaGuardar = Omit<ConcursoNoBackup, 'tamanho' | 'sha256'> & { banco: Uint8Array }

export async function montarArquivo(c: Omit<CabecalhoDoBackup, 'formato' | 'concursos'>, concursos: ConcursoParaGuardar[]): Promise<Uint8Array<ArrayBuffer>> {
  const comprimidos = await Promise.all(concursos.map((k) => passar(k.banco, new CompressionStream('gzip'))))
  const cabecalho: CabecalhoDoBackup = {
    formato: FORMATO_BACKUP,
    ...c,
    concursos: await Promise.all(concursos.map(async ({ banco: _, ...k }, i) => ({ ...k, tamanho: comprimidos[i]!.length, sha256: await resumir(comprimidos[i]!) })))
  }
  const json = new TextEncoder().encode(JSON.stringify(cabecalho))
  const arquivo = new Uint8Array(INICIO + json.length + comprimidos.reduce((n, b) => n + b.length, 0))
  arquivo.set(MARCA)
  new DataView(arquivo.buffer).setUint32(MARCA.length, json.length, true)
  arquivo.set(Uint8Array.from((await resumir(json)).match(/../g)!, (h) => parseInt(h, 16)), MARCA.length + 4)
  let onde = INICIO
  for (const parte of [json, ...comprimidos]) {
    arquivo.set(parte, onde)
    onde += parte.length
  }
  return arquivo
}

export async function abrirArquivo(bytes: Uint8Array, versaoDoApp: string): Promise<ArquivoLido | MotivoDaRecusa> {
  if (!MARCA.every((b, i) => bytes[i] === b)) return 'outro-arquivo'
  if (bytes.length < INICIO) return 'incompleto'
  const fim = INICIO + new DataView(bytes.buffer, bytes.byteOffset).getUint32(MARCA.length, true)
  const json = bytes.slice(INICIO, fim)
  const esperado = [...bytes.subarray(MARCA.length + 4, INICIO)].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (fim > bytes.length || (await resumir(json)) !== esperado) return 'incompleto'

  const cabecalho = lerCabecalhoDoBackup(JSON.parse(new TextDecoder().decode(json)), versaoDoApp)
  if (cabecalho === 'versao-nova') return cabecalho
  if (!cabecalho) return 'outro-arquivo'
  if (cabecalho.concursos.reduce((n, c) => n + c.tamanho, fim) !== bytes.length) return 'incompleto'

  const bancos: Uint8Array[] = []
  let onde = fim
  for (const { tamanho, sha256 } of cabecalho.concursos) {
    const comprimido = bytes.slice(onde, onde + tamanho)
    onde += tamanho
    if ((await resumir(comprimido)) !== sha256) return 'incompleto'
    try {
      bancos.push(await passar(comprimido, new DecompressionStream('gzip')))
    } catch {
      return 'incompleto'
    }
  }
  return { cabecalho, bancos }
}
