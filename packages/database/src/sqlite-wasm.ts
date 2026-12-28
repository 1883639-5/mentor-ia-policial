// O contrato de sqlite.ts sobre o SQLite oficial para navegador, com o banco inteiro na memória. Sem node:*.
import sqlite3InitModule, { type BindableValue, type PreparedStatement, type Sqlite3Static } from '@sqlite.org/sqlite-wasm'
import { montarBanco, type Banco } from './banco'
import type { Comando, SqliteBruto } from './sqlite'

export type MotorSqlite = Awaited<ReturnType<typeof carregarSqlite>>

export type BancoWeb = Banco & {
  /** O arquivo inteiro do banco. Espera a transação em andamento. */
  exportar(): Promise<Uint8Array>
  /** Linhas gravadas desde que o banco abriu: comparar antes e depois diz se algo mudou. */
  totalDeMudancas(): number
}

export class CopiaEstragada extends Error {
  constructor(causa: unknown) {
    super(`A cópia do banco está estragada: ${causa instanceof Error ? causa.message : String(causa)}`, { cause: causa })
    this.name = 'CopiaEstragada'
  }
}

const MAXIMO_DE_COMANDOS = 200

/** Uma vez por página: cada chamada cria outra memória WASM. */
export function carregarSqlite(): Promise<Sqlite3Static> {
  return sqlite3InitModule()
}

export function abrirBancoWasm(motor: MotorSqlite, copia?: Uint8Array): BancoWeb {
  const { capi } = motor
  const db = new motor.oo1.DB(':memory:', 'c')
  if (copia) {
    try {
      carregarCopia(motor, db, copia)
    } catch (e) {
      db.close()
      throw new CopiaEstragada(e)
    }
  }
  const raw = adaptar(motor, db)
  raw.exec('pragma foreign_keys = on')
  const banco = montarBanco(raw)
  return {
    ...banco,
    exportar: () => banco.foraDeTransacao(() => capi.sqlite3_js_db_export(db)),
    totalDeMudancas: () => capi.sqlite3_total_changes(db)
  }
}

type Db = InstanceType<Sqlite3Static['oo1']['DB']>

/** `copia` vira o banco inteiro de `db`. Rejeita se ela não for um banco são. */
export function carregarCopia({ capi, wasm }: MotorSqlite, db: Db, copia: Uint8Array): void {
  // para o SQLite, arquivo vazio é um banco em branco; aqui seria perder os dados sem avisar
  if (!copia.length) throw new Error('arquivo vazio')
  const p = wasm.allocFromTypedArray(copia)
  // com FREEONCLOSE a memória é do SQLite, inclusive se a abertura falhar
  db.checkRc(capi.sqlite3_deserialize(db, 'main', p, copia.length, copia.length, capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE))
  const r = db.selectValue('pragma quick_check')
  if (r !== 'ok') throw new Error(String(r))
}

function adaptar({ capi }: MotorSqlite, db: Db): SqliteBruto {
  // o node:sqlite finaliza o comando sozinho; o WASM não. Guardar também evita compilar de novo a cada consulta.
  const guardados = new Map<string, PreparedStatement>()

  const compilado = (sql: string): PreparedStatement => {
    const stmt = guardados.get(sql) ?? db.prepare(sql)
    guardados.delete(sql) // volta para o fim da fila: sai primeiro o que está há mais tempo sem uso
    guardados.set(sql, stmt)
    if (guardados.size > MAXIMO_DE_COMANDOS) {
      const [antigo, velho] = guardados.entries().next().value!
      guardados.delete(antigo)
      velho.finalize()
    }
    return stmt
  }

  const ligar = (stmt: PreparedStatement, i: number, v: unknown): void => {
    // o node:sqlite liga todo number como real: sem isto, `? / 2` truncaria só no navegador
    if (typeof v === 'number') db.checkRc(capi.sqlite3_bind_double(stmt, i, v))
    else if (v === null || typeof v === 'string' || typeof v === 'bigint' || v instanceof Uint8Array) stmt.bind(i, v as BindableValue & string)
    else throw new TypeError(`O parâmetro ${i} não pode ser usado no SQLite: ${typeof v}`)
  }

  const usar = <T>(sql: string, p: unknown[], fn: (stmt: PreparedStatement) => T): T => {
    const stmt = compilado(sql)
    try {
      p.forEach((v, i) => ligar(stmt, i + 1, v))
      return fn(stmt)
    } finally {
      // direto na API em C: o reset da classe lança de novo o erro do passo anterior
      capi.sqlite3_reset(stmt)
      stmt.clearBindings()
    }
  }

  const prepare = (sql: string): Comando => {
    compilado(sql) // SQL inválido falha aqui, como no node:sqlite
    let listas = false
    const linha = (stmt: PreparedStatement): unknown => {
      const valores = Array.from({ length: capi.sqlite3_column_count(stmt) }, (_, i) => stmt.get(i))
      return listas ? valores : Object.fromEntries(valores.map((v, i) => [capi.sqlite3_column_name(stmt, i), v]))
    }
    return {
      get: (...p) => usar(sql, p, (stmt) => (stmt.step() ? linha(stmt) : undefined)),
      all: (...p) =>
        usar(sql, p, (stmt) => {
          const linhas: unknown[] = []
          while (stmt.step()) linhas.push(linha(stmt))
          return linhas
        }),
      run: (...p) =>
        usar(sql, p, (stmt) => {
          stmt.step()
          return { changes: capi.sqlite3_changes(db), lastInsertRowid: capi.sqlite3_last_insert_rowid(db) }
        }),
      setReturnArrays: (sim) => void (listas = sim)
    }
  }

  return {
    prepare,
    exec: (sql) => void db.exec(sql),
    close() {
      for (const stmt of guardados.values()) stmt.finalize()
      guardados.clear()
      db.close()
    },
    get isOpen() {
      return db.isOpen()
    }
  }
}
