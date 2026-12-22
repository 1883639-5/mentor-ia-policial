// Versão web no ar — cabeçalhos do Firebase Hosting (SPEC 11).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Regra = { regex: string; headers: { key: string; value: string }[] }
const { hosting } = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')) as { hosting: { public: string; headers: Regra[] } }

/** O servidor de verdade só aplica a regra quando ela casa com o endereço inteiro. */
const casa = (regra: string, endereco: string): boolean => new RegExp(regra).exec(endereco)?.[0] === endereco
const cabecalhos = (endereco: string): Record<string, string> =>
  Object.fromEntries(hosting.headers.filter((r) => casa(r.regex, endereco)).flatMap((r) => r.headers.map((h) => [h.key, h.value])))

describe('hospedagem', () => {
  it('publica só a construção de produção', () => {
    expect(hosting.public).toBe('dist')
  })

  it.each(['/', '/index.html'])('%s vale na hora e não pode ser embutida em outra página', (endereco) => {
    expect(cabecalhos(endereco)).toEqual({
      'Cache-Control': 'no-cache',
      'Content-Security-Policy': "frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff'
    })
  })

  // O Hosting manda o mesmo cabeçalho quando o arquivo não existe: guardada por 1 ano, a falta continuaria valendo depois de voltar a versão.
  it('os arquivos de cada versão ficam guardados por 1 dia, e a falta de um deles não dura mais que isso', () => {
    expect(cabecalhos('/assets/index-Ab12.js')).toEqual({
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff'
    })
  })

  it('o manifesto vale na hora, e os ícones ficam 1 dia, como os outros arquivos', () => {
    expect(cabecalhos('/manifest.webmanifest')).toEqual({ 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' })
    expect(cabecalhos('/icones/icone-192.png')).toEqual({ 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' })
  })

  it.each(['/__/auth/handler', '/__/auth/iframe', '/__/auth/iframe.js'])('%s, do login do Google, não recebe nada', (endereco) => {
    expect(cabecalhos(endereco)).toEqual({})
  })

  it('nada corta a conversa com a janela do Google', () => {
    expect(JSON.stringify(hosting)).not.toMatch(/cross-origin-opener-policy/i)
  })
})
