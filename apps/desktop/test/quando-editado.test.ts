// SPEC 4.9: "última edição" na aba Bizus, no dia de São Paulo.
import { describe, expect, it } from 'vitest'
import { quandoEditado } from '../src/renderer/src/formato'

const agora = new Date('2026-12-18T15:00:00.000Z') // sexta, 12:00 em São Paulo

describe('última edição do Bizu', () => {
  it('hoje e ontem mostram a hora', () => {
    expect(quandoEditado('2026-12-18T17:32:00.000Z', agora)).toBe('hoje, 14:32')
    expect(quandoEditado('2026-12-18T00:10:00.000Z', agora)).toBe('ontem, 21:10')
  })

  it('antes disso, a data', () => {
    expect(quandoEditado('2026-12-15T13:00:00.000Z', agora)).toBe('15/12/2026')
  })
})
