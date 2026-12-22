// O banco comprimido e dividido em partes, como sobe para a nuvem (SPEC 6.28).
import { PARTE_MAX, PARTES_MAX } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import { desempacotar, empacotar, PacoteEstragado } from '../src/worker/pacote'

/** Bytes que não comprimem: o pacote fica do tamanho deles. */
function aleatorios(n: number): Uint8Array {
  const r = new Uint8Array(n)
  for (let i = 0; i < n; i += 65_536) crypto.getRandomValues(r.subarray(i, i + 65_536))
  return r
}
const iguais = (a: Uint8Array, b: Uint8Array) => Buffer.from(a).equals(Buffer.from(b))

describe('pacote da nuvem', () => {
  it.each([
    [400_000, 1],
    [3_000_000, 4]
  ])('%i bytes vão e voltam idênticos, em %i parte(s)', async (tamanho, partes) => {
    const banco = aleatorios(tamanho)
    const p = await empacotar(banco)
    expect(p.partes).toHaveLength(partes)
    expect(p.partes.every((x) => x.length > 0 && x.length <= PARTE_MAX)).toBe(true)
    expect(p.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(iguais(await desempacotar(p.partes, p.sha256), banco)).toBe(true)
  })

  it('o que comprime sobe menor', async () => {
    const p = await empacotar(new Uint8Array(1_000_000))
    expect(p.partes[0]!.length).toBeLessThan(10_000)
  })

  it('sha256 errado, parte faltando ou fora de ordem é pacote estragado', async () => {
    const { partes, sha256 } = await empacotar(aleatorios(2_000_000))
    await expect(desempacotar(partes, '0'.repeat(64))).rejects.toBeInstanceOf(PacoteEstragado)
    await expect(desempacotar(partes.slice(0, 2), sha256)).rejects.toBeInstanceOf(PacoteEstragado)
    await expect(desempacotar([partes[1]!, partes[0]!, partes[2]!], sha256)).rejects.toBeInstanceOf(PacoteEstragado)
  })

  it('mais de 20 partes não sobe', async () => {
    await expect(empacotar(aleatorios(PARTE_MAX * PARTES_MAX + 1))).rejects.toThrow('Os registros deste concurso passaram do tamanho que a nuvem aceita.')
  })
})
