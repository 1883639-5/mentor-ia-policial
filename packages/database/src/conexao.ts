// Conexão: node:sqlite + Drizzle pelo driver sqlite-proxy (decisão da Fase 0, docs/decisoes.md).
import { DatabaseSync } from 'node:sqlite'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import * as schema from './schema'

export type Orm = SqliteRemoteDatabase<typeof schema>

export type Banco = {
  raw: DatabaseSync
  orm: Orm
  /** Executa fn dentro de uma transação, uma por vez (as chamadas do proxy são assíncronas). */
  transacao<T>(fn: () => Promise<T>): Promise<T>
  fechar(): void
}

export function abrirBanco(caminho: string): Banco {
  const raw = new DatabaseSync(caminho)
  try {
    if (caminho !== ':memory:') raw.exec('pragma journal_mode = wal')
    raw.exec('pragma foreign_keys = on; pragma busy_timeout = 5000;')
  } catch (e) {
    raw.close() // arquivo estragado: não deixar o descritor preso
    throw e
  }

  const orm = drizzle(
    async (sql, params, method) => {
      const stmt = raw.prepare(sql)
      const args = params as never[]
      if (method === 'run') {
        stmt.run(...args)
        return { rows: [] }
      }
      stmt.setReturnArrays(true)
      if (method === 'get') return { rows: (stmt.get(...args) as unknown[] | undefined) ?? [] }
      return { rows: stmt.all(...args) as unknown as unknown[][] }
    },
    { schema }
  )

  let fila: Promise<unknown> = Promise.resolve()
  const transacao = <T>(fn: () => Promise<T>): Promise<T> => {
    const rodada = fila.then(async () => {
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
    fila = rodada.catch(() => undefined)
    return rodada
  }

  return { raw, orm, transacao, fechar: () => void (raw.isOpen && raw.close()) }
}
