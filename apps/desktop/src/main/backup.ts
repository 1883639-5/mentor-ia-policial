// SPEC 11 — backup diário (o de antes de migrar fica em @pf/database).
import { diaDeEstudo } from '@pf/core-engine'
import { fazerBackup, lerConfig, precisaBackup, salvarConfig, type Banco } from '@pf/database'
import { registrar } from './log'

/**
 * Faz o backup se a pasta estiver configurada e o último tiver 24 h ou mais (ou se forcar). Devolve o arquivo criado.
 * `destino` leva a pasta escolhida à pasta do perfil ativo.
 */
export async function backupDiario(b: Banco, agora: string, forcar: boolean, destino: (base: string) => string): Promise<string | null> {
  const cfg = await lerConfig(b)
  if (!cfg.pastaBackup) return null
  if (!forcar && !precisaBackup(cfg.ultimoBackupEm, agora)) return null
  const r = fazerBackup(b.raw, destino(cfg.pastaBackup), diaDeEstudo(agora), cfg.backupsMantidos)
  await salvarConfig(b, { ultimoBackupEm: agora })
  registrar('info', `backup criado: ${r.arquivo}; removidos: ${r.removidos.length}`)
  return r.arquivo
}
