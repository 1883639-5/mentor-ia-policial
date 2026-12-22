import { describe, expect, it } from 'vitest'
import { esteAparelho, plataformaDe } from '../src/nuvem/aparelho'

const memoria = () => {
  const m = new Map<string, string>()
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

// SPEC 4.18: o que cada navegador de celular e de tablet diz de si, com o `maxTouchPoints` de cada um
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)'
const APARELHOS: [userAgent: string, toques: number, nome: string, plataforma: 'computador' | 'android' | 'apple'][] = [
  [`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, 5, 'Safari no iPhone', 'apple'],
  [`${IPHONE} CriOS/140.0.7339.101 Mobile/15E148 Safari/604.1`, 5, 'Chrome no iPhone', 'apple'],
  [`${IPHONE} Version/18.0 EdgiOS/140.3485.66 Mobile/15E148 Safari/604.1`, 5, 'Edge no iPhone', 'apple'],
  [MAC, 5, 'Safari no iPad', 'apple'],
  [MAC, 0, 'Safari no Mac', 'computador'],
  [`${ANDROID} Chrome/140.0.0.0 Mobile Safari/537.36 EdgA/140.0.0.0`, 5, 'Edge no Android', 'android'],
  [`${ANDROID} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, 5, 'Samsung Internet no Android', 'android'],
  [CHROME, 10, 'Chrome no Windows', 'computador']
]

describe('o celular e o tablet', () => {
  it.each(APARELHOS)('%s com %i toques: %s', (ua, toques, nome, plataforma) => {
    expect(esteAparelho(memoria(), ua, toques).nome).toBe(nome)
    expect(plataformaDe(ua, toques)).toBe(plataforma)
  })
})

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
