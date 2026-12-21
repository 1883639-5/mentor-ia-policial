// Conexão do Windows: node:sqlite + Drizzle pelo driver sqlite-proxy (decisão da Fase 0, docs/decisoes.md).
import { DatabaseSync } from 'node:sqlite'
import { montarBanco, type Banco } from './banco'

export * from './banco'

export function abrirBanco(caminho: string): Banco {
  const raw = new DatabaseSync(caminho)
  try {
    if (caminho !== ':memory:') raw.exec('pragma journal_mode = wal')
    raw.exec('pragma foreign_keys = on; pragma busy_timeout = 5000;')
  } catch (e) {
    raw.close() // arquivo estragado: não deixar o descritor preso
    throw e
  }
  return montarBanco(raw)
}
