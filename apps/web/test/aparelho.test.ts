import { describe, expect, it } from 'vitest'
import { esteAparelho } from '../src/nuvem/aparelho'

const memoria = () => {
  const m = new Map<string, string>()
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

describe('este aparelho', () => {
  it.each([
    [CHROME, 'Chrome no Windows'],
    [`${CHROME} Edg/140.0.0.0`, 'Edge no Windows'],
    [`${CHROME} OPR/120.0.0.0`, 'Opera no Windows'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox no Linux'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 'Safari no Mac'],
    ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', 'Chrome no Chromebook'],
    ['Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', 'Chrome no Android'],
    ['curl/8.0', 'Outro navegador'],
    ['', 'Outro navegador']
  ])('%s', (ua, nome) => expect(esteAparelho(memoria(), ua).nome).toBe(nome))

  it('o identificador é o mesmo nas próximas aberturas, e diferente em outro navegador', () => {
    const m = memoria()
    const { id } = esteAparelho(m, CHROME)
    expect(id).toMatch(/^[\w-]{8,64}$/)
    expect(m.m.get('delogocon/aparelho')).toBe(id)
    expect(esteAparelho(m, CHROME).id).toBe(id)
    expect(esteAparelho(memoria(), CHROME).id).not.toBe(id)
  })

  it('sem localStorage, funciona para esta página', () => {
    const quebrada = {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('SecurityError')
      }
    }
    expect(esteAparelho(quebrada, CHROME).id).toMatch(/^[\w-]{8,64}$/)
  })
})
