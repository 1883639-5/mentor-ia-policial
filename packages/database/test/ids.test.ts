import { describe, expect, it } from 'vitest'
import { uuidv7 } from '../src/index'

describe('uuidv7', () => {
  it('leva os 48 bits do instante, a versão 7 e a variante da RFC 9562', () => {
    // exemplo da RFC 9562, apêndice A.6: 0x017F22E279B0 = 2022-02-22T19:22:22.000Z
    expect(uuidv7(0x017f22e279b0)).toMatch(/^017f22e2-79b0-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
  it('ordena pela criação e não se repete', () => {
    expect(uuidv7(2 ** 32 - 1) < uuidv7(2 ** 32)).toBe(true)
    expect(uuidv7(5)).not.toBe(uuidv7(5))
  })
})
