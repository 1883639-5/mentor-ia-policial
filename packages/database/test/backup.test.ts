import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { abrirBanco, fazerBackup, migrar, precisaBackup } from '../src/index'

const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo

describe('11 backup', () => {
  it('precisa de backup quando o último tem 24 h ou mais', () => {
    expect(precisaBackup('', AGORA)).toBe(true)
    expect(precisaBackup('2026-12-13T14:00:00.000Z', AGORA)).toBe(false)
    expect(precisaBackup('2026-12-13T13:00:00.000Z', AGORA)).toBe(true)
  })
  it('VACUUM INTO na pasta e mantém só os 14 mais recentes', () => {
    const b = abrirBanco(':memory:')
    migrar(b.raw)
    const pasta = mkdtempSync(join(tmpdir(), 'pf-backup-'))
    for (let d = 1; d <= 15; d++) writeFileSync(join(pasta, `pf-mentor-2026-11-${String(d).padStart(2, '0')}.db`), '')
    writeFileSync(join(pasta, 'outro-arquivo.txt'), '')
    const r = fazerBackup(b.raw, pasta, '2026-12-14')
    expect(r.arquivo.endsWith('pf-mentor-2026-12-14.db')).toBe(true)
    expect(r.removidos).toEqual(['pf-mentor-2026-11-02.db', 'pf-mentor-2026-11-01.db'])
    const r2 = fazerBackup(b.raw, pasta, '2026-12-14')
    expect(r2.arquivo.endsWith('pf-mentor-2026-12-14-2.db')).toBe(true)
    expect(readdirSync(pasta)).toContain('outro-arquivo.txt')
    b.fechar()
  })
})
