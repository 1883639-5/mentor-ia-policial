// SPEC 6.36 — a coleção de um .apkg do Anki de hoje: um banco SQLite, com os modelos em protobuf. Só lê.
import type { ModeloAnki } from '@pf/core-engine'
import { carregarCopia, type MotorSqlite } from './sqlite-wasm'

/** Um card: a nota mais qual card dela (`ord`). `codigo` é o da nota. */
export type NotaDoAnki = { codigo: string; caminho: string[]; modelo: ModeloAnki; valores: string[]; ord: number }
/** `soltos`: cards de um baralho ou modelo que não veio no arquivo. */
export type ColecaoAnki = { notas: NotaDoAnki[]; soltos: number }

/** Os campos de uma mensagem protobuf: número → valores, na ordem. */
export function lerProtobuf(b: Uint8Array): Map<number, (number | Uint8Array)[]> {
  const r = new Map<number, (number | Uint8Array)[]>()
  let p = 0
  const varint = (): number => {
    let v = 0
    for (let casa = 1; ; casa *= 128) {
      const byte = b[p++]
      if (byte === undefined) throw new Error('mensagem cortada')
      v += (byte & 127) * casa
      if (byte < 128) return v
    }
  }
  while (p < b.length) {
    const chave = varint()
    const tipo = chave % 8
    let valor: number | Uint8Array
    if (tipo === 0) valor = varint()
    else {
      const tamanho = tipo === 2 ? varint() : tipo === 1 ? 8 : tipo === 5 ? 4 : NaN
      if (!(p + tamanho <= b.length)) throw new Error('mensagem cortada')
      valor = b.subarray(p, (p += tamanho))
    }
    const campo = Math.floor(chave / 8)
    r.set(campo, [...(r.get(campo) ?? []), valor])
  }
  return r
}

export const textoProtobuf = (v: number | Uint8Array | undefined): string => (v instanceof Uint8Array ? new TextDecoder().decode(v) : '')

const PARTE = '\x1f'
const CLOZE = 1

/** Na ordem do baralho: pelo nome, com os números em ordem de número, e dentro dele pela posição. */
export function lerColecaoAnki(motor: MotorSqlite, bytes: Uint8Array): ColecaoAnki {
  const { capi, wasm } = motor
  const db = new motor.oo1.DB(':memory:', 'c')
  try {
    // a ordenação do Anki precisa existir antes da primeira consulta. Só decide a ordem dos índices: nada aqui depende dela
    const ler = (n: number, p: number): string => new TextDecoder().decode(wasm.heap8u().slice(p, p + n)).toLowerCase()
    const comparar = (_ctx: number, n1: number, p1: number, n2: number, p2: number): number => {
      const [a, b] = [ler(n1, p1), ler(n2, p2)]
      return a < b ? -1 : a > b ? 1 : 0
    }
    db.checkRc(capi.sqlite3_create_collation_v2(db, 'unicase', capi.SQLITE_UTF8, 0, comparar, 0))
    // o Anki grava em modo WAL, e banco assim não abre na memória
    const copia = bytes.slice()
    copia[18] = copia[19] = 1
    carregarCopia(motor, db, copia)

    const linhas = <T>(sql: string): T[] => db.selectObjects(sql) as T[]
    const campos = new Map<number, string[]>()
    for (const c of linhas<{ m: number; nome: string }>('select ntid as m, name as nome from fields order by ntid, ord')) campos.set(c.m, [...(campos.get(c.m) ?? []), c.nome])
    const tipos = new Map(linhas<{ id: number; config: Uint8Array }>('select id, config from notetypes').map((t) => [t.id, lerProtobuf(t.config).get(1)?.[0] === CLOZE]))
    const modelos = new Map<string, ModeloAnki>()
    for (const t of linhas<{ m: number; ord: number; config: Uint8Array }>('select ntid as m, ord, config from templates')) {
      const c = lerProtobuf(t.config)
      modelos.set(`${t.m}/${t.ord}`, { cloze: tipos.get(t.m) ?? false, campos: campos.get(t.m) ?? [], frente: textoProtobuf(c.get(1)?.[0]), verso: textoProtobuf(c.get(2)?.[0]) })
    }
    const baralhos = new Map(linhas<{ id: number; nome: string }>('select id, name as nome from decks').map((d) => [d.id, d.nome.split(PARTE)]))
    // card novo tem a posição em `due`; no já estudado, `due` é uma data. Num baralho filtrado, o de verdade está em `odid`
    const cards = linhas<{ codigo: string; m: number; valores: string; ord: number; baralho: number }>(
      `select n.guid as codigo, n.mid as m, n.flds as valores, c.ord, case when c.odid <> 0 then c.odid else c.did end as baralho
       from cards c join notes n on n.id = c.nid order by case when c.type = 0 then c.due else n.id end, n.id, c.ord`
    )
    const ordem = new Intl.Collator('pt-BR', { numeric: true })
    const comparaCaminho = (a: string[], b: string[]): number => {
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        const d = ordem.compare(a[i]!, b[i]!)
        if (d) return d
      }
      return a.length - b.length
    }
    const posicao = new Map([...baralhos].sort((a, b) => comparaCaminho(a[1], b[1])).map(([id], i) => [id, i]))
    const notas = cards
      .flatMap((c) => {
        const modelo = modelos.get(`${c.m}/${c.ord}`) ?? modelos.get(`${c.m}/0`)
        const caminho = baralhos.get(c.baralho)
        if (!modelo || !caminho) return []
        return [{ codigo: c.codigo, caminho, modelo, valores: c.valores.split(PARTE), ord: c.ord, posicao: posicao.get(c.baralho)! }]
      })
      .sort((a, b) => a.posicao - b.posicao)
      .map(({ posicao: _posicao, ...nota }) => nota)
    return { notas, soltos: cards.length - notas.length }
  } finally {
    db.close()
  }
}
