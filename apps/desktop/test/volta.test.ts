import { describe, expect, it } from 'vitest'
import { voltaConcluida } from '../src/renderer/src/componentes/mural/volta'

describe('6.43: o aviso de volta nova no Mural', () => {
  it('avisa quando a volta do mesmo concurso avança', () => {
    const vistas = new Map<string, number>()
    expect(voltaConcluida(vistas, 'pf', 1)).toBeNull()
    expect(voltaConcluida(vistas, 'pf', 2)).toBe(1)
    expect(voltaConcluida(vistas, 'pf', 2)).toBeNull()
  })

  it('trocar de concurso não conta como volta concluída', () => {
    const vistas = new Map<string, number>()
    voltaConcluida(vistas, 'pf', 1)
    expect(voltaConcluida(vistas, 'prf', 3)).toBeNull()
    expect(voltaConcluida(vistas, 'pf', 1)).toBeNull()
  })

  it('sem Ciclo não há volta', () => {
    const vistas = new Map<string, number>([['pf', 2]])
    expect(voltaConcluida(vistas, 'pf', null)).toBeNull()
    expect(voltaConcluida(vistas, 'pf', 1)).toBeNull()
  })
})
