// SPEC 11 — backup com VACUUM INTO, mantendo os N mais recentes.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'

const PADRAO = /^pf-mentor-(\d{4}-\d{2}-\d{2})(?:-(\d+))?\.db$/

export function precisaBackup(ultimoBackupEm: string, agora: string, horas = 24): boolean {
  return !ultimoBackupEm || Date.parse(agora) - Date.parse(ultimoBackupEm) >= horas * 3_600_000
}

/** Cria pf-mentor-AAAA-MM-DD.db (ou -2, -3… se já existir) e apaga os mais antigos além de `manter`. */
export function fazerBackup(raw: DatabaseSync, pasta: string, dia: string, manter = 14): { arquivo: string; removidos: string[] } {
  if (!pasta) throw new Error('Pasta de backup não configurada.')
  mkdirSync(pasta, { recursive: true })
  let arquivo = join(pasta, `pf-mentor-${dia}.db`)
  for (let n = 2; existsSync(arquivo); n++) arquivo = join(pasta, `pf-mentor-${dia}-${n}.db`)
  raw.prepare('vacuum into ?').run(arquivo)

  const existentes = readdirSync(pasta)
    .map((nome) => ({ nome, m: PADRAO.exec(nome) }))
    .filter((x) => x.m)
    .sort((a, c) => (a.m![1]! === c.m![1]! ? Number(c.m![2] ?? 1) - Number(a.m![2] ?? 1) : c.m![1]!.localeCompare(a.m![1]!)))
  const removidos = existentes.slice(manter).map((x) => x.nome)
  for (const nome of removidos) rmSync(join(pasta, nome))
  return { arquivo, removidos }
}

/** Cópia consistente (VACUUM INTO) antes de aplicar migrações num banco que já tem dados. */
export function copiaAntesDeMigrar(raw: DatabaseSync, pastaDados: string, agora: string): string {
  const pasta = join(pastaDados, 'antes-de-migrar')
  mkdirSync(pasta, { recursive: true })
  const destino = join(pasta, `pf-mentor-${agora.replace(/[:.]/g, '-')}.db`)
  raw.prepare('vacuum into ?').run(destino)
  return destino
}
