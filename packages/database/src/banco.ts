// O banco do app sobre qualquer SQLite síncrono: Drizzle pelo driver sqlite-proxy e a fila de transações. Sem node:*.
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import * as schema from './schema'
import type { SqliteBruto } from './sqlite'

export type Orm = SqliteRemoteDatabase<typeof schema>

export type Banco = {
  raw: SqliteBruto
  orm: Orm
  /** Executa fn dentro de uma transação, uma por vez (as chamadas do proxy são assíncronas). */
  transacao<T>(fn: () => Promise<T>): Promise<T>
  /** Executa fn na mesma fila das transações: nunca no meio de uma. */
  foraDeTransacao<T>(fn: () => T): Promise<T>
  fechar(): void
}

export function montarBanco(raw: SqliteBruto): Banco {
  const orm = drizzle(
    async (sql, params, method) => {
      const stmt = raw.prepare(sql)
      if (method === 'run') {
        stmt.run(...params)
        return { rows: [] }
      }
      stmt.setReturnArrays(true)
      if (method === 'get') return { rows: (stmt.get(...params) as unknown[] | undefined) ?? [] }
      return { rows: stmt.all(...params) as unknown[][] }
    },
    { schema }
  )

  let fila: Promise<unknown> = Promise.resolve()
  const naFila = <T>(fn: () => T | Promise<T>): Promise<T> => {
    const rodada = fila.then(fn)
    fila = rodada.catch(() => undefined)
    return rodada
  }
  const transacao = <T>(fn: () => Promise<T>): Promise<T> =>
    naFila(async () => {
      raw.exec('begin immediate')
      try {
        const r = await fn()
        raw.exec('commit')
        return r
      } catch (e) {
        raw.exec('rollback')
        throw e
      }
    })

  return { raw, orm, transacao, foraDeTransacao: naFila, fechar: () => void (raw.isOpen && raw.close()) }
}
