// Um .apkg de mentira, no formato do Anki de hoje. Nada aqui vem de baralho de verdade.
import { DatabaseSync } from 'node:sqlite'
import { crc32, deflateRawSync, zstdCompressSync } from 'node:zlib'

export type BaralhoInventado = {
  caminho: string[]
  notas: string[][]
  /** Frente e Verso, se não disser. */
  campos?: string[]
  /** [frente, verso] de cada card da nota */
  modelos?: [string, string][]
  cloze?: boolean
}
export type ApkgInventado = { baralhos: BaralhoInventado[]; midias?: Record<string, Uint8Array>; formato?: 'novo' | 'antigo'; comprimirZip?: boolean; /** cards de baralho (os pares) e de modelo (os ímpares) que não existem */ soltos?: number; /** o zip diz que cada entrada tem 1 byte */ mentirTamanho?: boolean; /** começo do código das notas; g, se não disser */ codigo?: string }

/** 1 × 1 ponto. */
export const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))

const varint = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...varint(n >>> 7)])
const campo = (n: number, v: string | Uint8Array): Uint8Array => {
  const b = Buffer.from(v)
  return Buffer.concat([Buffer.from([...varint((n << 3) | 2), ...varint(b.length)]), b])
}
const inteiro = (n: number, v: number): Uint8Array => Buffer.from([...varint(n << 3), ...varint(v)])

function colecao(baralhos: BaralhoInventado[], soltos: number, codigo: string): Uint8Array {
  const db = new DatabaseSync(':memory:')
  // "nocase " tem o tamanho de "unicase", que o node:sqlite não conhece: a troca é feita nos bytes prontos
  db.exec(`
    create table notes (id integer primary key, guid text not null, mid integer not null, flds text not null, tags text not null);
    create table cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, type integer not null, due integer not null, odid integer not null);
    create table decks (id integer primary key not null, name text not null collate nocase );
    create unique index idx_decks_name on decks (name);
    create table notetypes (id integer not null primary key, name text not null collate nocase , config blob not null);
    create table fields (ntid integer not null, ord integer not null, name text not null collate nocase , primary key (ntid, ord)) without rowid;
    create table templates (ntid integer not null, ord integer not null, name text not null collate nocase , config blob not null, primary key (ntid, ord)) without rowid;
    create index idx_fields on fields (name, ntid);
  `)
  let id = 0
  for (const [i, { caminho, notas, campos = ['Frente', 'Verso'], modelos = [['{{Frente}}', '{{FrontSide}}{{Verso}}']], cloze }] of baralhos.entries()) {
    const [did, mid] = [i + 1, 100 + i]
    db.prepare('insert into decks values (?, ?)').run(did, caminho.join('\x1f'))
    db.prepare('insert into notetypes values (?, ?, ?)').run(mid, `Modelo ${i}`, cloze ? inteiro(1, 1) : new Uint8Array())
    for (const [k, c] of campos.entries()) db.prepare('insert into fields values (?, ?, ?)').run(mid, k, c)
    for (const [k, [f, v]] of (modelos as [string, string][]).entries()) db.prepare('insert into templates values (?, ?, ?, ?)').run(mid, k, `Card ${k}`, Buffer.concat([campo(1, f), campo(2, v)]))
    for (const valores of notas) {
      const nid = ++id
      db.prepare('insert into notes values (?, ?, ?, ?, ?)').run(nid, `${codigo}${nid}`, mid, valores.join('\x1f'), '')
      const ords = cloze ? [...new Set([...valores.join().matchAll(/\{\{c(\d+)::/g)].map((m) => Number(m[1]) - 1))] : modelos.map((_m, k) => k)
      // o id do card é ao contrário da ordem do baralho, que está em `due`
      for (const ord of ords) db.prepare('insert into cards values (?, ?, ?, ?, 0, ?, 0)').run(1_000_000 - nid * 10 - ord, nid, did, ord, nid)
    }
  }
  for (let i = 0; i < soltos; i++) {
    const [did, mid] = i % 2 ? [1, 999] : [999, 100]
    db.prepare('insert into notes values (?, ?, ?, ?, ?)').run(9000 + i, `s${i}`, mid, 'f\x1fv', '')
    db.prepare('insert into cards values (?, ?, ?, 0, 0, ?, 0)').run(9000 + i, 9000 + i, did, i)
  }
  const bytes = Buffer.from(db.serialize())
  db.close()
  for (let p = bytes.indexOf('nocase '); p >= 0; p = bytes.indexOf('nocase ', p)) bytes.write('unicase', p)
  bytes[18] = bytes[19] = 2 // o Anki grava em modo WAL
  return bytes
}

function zipar(entradas: [string, Uint8Array][], comprimir: boolean, mentir: boolean): Uint8Array {
  const locais: Uint8Array[] = []
  const diretorio: Uint8Array[] = []
  let inicio = 0
  for (const [nome, dados] of entradas) {
    const n = Buffer.from(nome)
    const gravados = comprimir ? deflateRawSync(dados) : Buffer.from(dados)
    const comum = Buffer.alloc(26)
    comum.writeUInt16LE(20, 0)
    comum.writeUInt16LE(comprimir ? 8 : 0, 4)
    comum.writeUInt32LE(crc32(dados), 10)
    comum.writeUInt32LE(gravados.length, 14)
    comum.writeUInt32LE(mentir ? 1 : dados.length, 18)
    comum.writeUInt16LE(n.length, 22)
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), comum, n, gravados])
    const resto = Buffer.alloc(14)
    resto.writeUInt32LE(inicio, 10)
    diretorio.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), comum, resto, n]))
    locais.push(local)
    inicio += local.length
  }
  const d = Buffer.concat(diretorio)
  const fim = Buffer.alloc(18)
  fim.writeUInt16LE(entradas.length, 4)
  fim.writeUInt16LE(entradas.length, 6)
  fim.writeUInt32LE(d.length, 8)
  fim.writeUInt32LE(inicio, 12)
  return new Uint8Array(Buffer.concat([...locais, d, Buffer.from('PK\x05\x06', 'latin1'), fim]))
}

export function apkgInventado({ baralhos, midias = {}, formato = 'novo', comprimirZip = false, soltos = 0, mentirTamanho = false, codigo = 'g' }: ApkgInventado): Uint8Array {
  const nomes = Object.keys(midias)
  const media = Buffer.concat(nomes.map((nome) => campo(1, Buffer.concat([campo(1, nome), inteiro(2, midias[nome]!.length)]))))
  const entradas: [string, Uint8Array][] = [
    ['meta', inteiro(1, 3)],
    ['collection.anki2', Buffer.from('aviso para o Anki antigo')],
    ...(formato === 'novo' ? ([['collection.anki21b', zstdCompressSync(colecao(baralhos, soltos, codigo))]] as [string, Uint8Array][]) : []),
    ...nomes.map((nome, i): [string, Uint8Array] => [String(i), zstdCompressSync(midias[nome]!)]),
    ['media', zstdCompressSync(media)]
  ]
  return zipar(entradas, comprimirZip, mentirTamanho)
}
