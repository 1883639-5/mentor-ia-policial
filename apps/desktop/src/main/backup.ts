// SPEC 11 — backup diário e backup antes de migrar.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { diaDeEstudo } from '@pf/core-engine'
import { fazerBackup, lerConfig, precisaBackup, salvarConfig, type Banco } from '@pf/database'
import type { DatabaseSync } from 'node:sqlite'
import { registrar } from './log'

/** Faz o backup se a pasta estiver configurada e o último tiver 24 h ou mais (ou se forcar). Devolve o arquivo criado. */
export async function backupDiario(b: Banco, agora: string, forcar = false): Promise<string | null> {
  const cfg = await lerConfig(b)
  if (!cfg.pastaBackup) return null
  if (!forcar && !precisaBackup(cfg.ultimoBackupEm, agora)) return null
  const r = fazerBackup(b.raw, cfg.pastaBackup, diaDeEstudo(agora), cfg.backupsMantidos)
  await salvarConfig(b, { ultimoBackupEm: agora })
  registrar('info', `backup criado: ${r.arquivo}; removidos: ${r.removidos.length}`)
  return r.arquivo
}

/** Cópia consistente (VACUUM INTO) antes de aplicar migrações num banco que já tem dados. */
export function copiaAntesDeMigrar(raw: DatabaseSync, pastaDados: string, agora: string): string {
  const pasta = join(pastaDados, 'antes-de-migrar')
  mkdirSync(pasta, { recursive: true })
  const destino = join(pasta, `pf-mentor-${agora.replace(/[:.]/g, '-')}.db`)
  raw.prepare('vacuum into ?').run(destino)
  return destino
}
