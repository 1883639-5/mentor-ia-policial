// Migrador próprio: aplica, em ordem, os .sql gerados pelo drizzle-kit (embutidos no bundle pelo Vite).
import type { DatabaseSync } from 'node:sqlite'

const arquivos = import.meta.glob('../migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const MIGRACOES = Object.entries(arquivos)
  .map(([caminho, sql]) => ({ nome: caminho.split('/').pop()!.replace(/\.sql$/, ''), sql }))
  .sort((a, b) => a.nome.localeCompare(b.nome))

function aplicadas(raw: DatabaseSync): Set<string> {
  raw.exec('create table if not exists _migracoes (nome text primary key, aplicada_em text not null)')
  return new Set((raw.prepare('select nome from _migracoes').all() as { nome: string }[]).map((r) => r.nome))
}

export function migracoesPendentes(raw: DatabaseSync): string[] {
  const feitas = aplicadas(raw)
  return MIGRACOES.filter((m) => !feitas.has(m.nome)).map((m) => m.nome)
}

/** Aplica as migrações pendentes, cada uma numa transação. Devolve os nomes aplicados. */
export function migrar(raw: DatabaseSync, agora: () => string = () => new Date().toISOString()): string[] {
  const feitas = aplicadas(raw)
  const novas: string[] = []
  for (const m of MIGRACOES) {
    if (feitas.has(m.nome)) continue
    raw.exec('begin immediate')
    try {
      for (const comando of m.sql.split('--> statement-breakpoint')) {
        if (comando.trim()) raw.exec(comando)
      }
      raw.prepare('insert into _migracoes (nome, aplicada_em) values (?, ?)').run(m.nome, agora())
      raw.exec('commit')
      novas.push(m.nome)
    } catch (e) {
      raw.exec('rollback')
      throw new Error(`Falha na migração ${m.nome}: ${(e as Error).message}`)
    }
  }
  return novas
}
