// Parte do app que só carrega ao ser usada e já não está no servidor (saiu versão nova) ou ficou sem internet.
import { createElement, Suspense } from 'react'
import { renderToReadableStream } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { carregarParte, NAO_CARREGOU } from '../src/carregar'
import { carregarDepois } from '../src/telas/carregar-depois'

const falha = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))

async function desenhar(tela: ReturnType<typeof createElement>): Promise<string> {
  const fluxo = await renderToReadableStream(createElement(Suspense, null, tela))
  await fluxo.allReady
  return new Response(fluxo).text()
}

describe('partes carregadas depois', () => {
  it('devolve o que carregou', async () => {
    await expect(carregarParte(() => Promise.resolve('fontes'))).resolves.toBe('fontes')
  })

  it('se não carregar, diz o que fazer em português', async () => {
    await expect(carregarParte(falha)).rejects.toThrow(NAO_CARREGOU)
  })

  it('a tela que carregou recebe as propriedades', async () => {
    const Tela = carregarDepois(() => Promise.resolve({ default: ({ nome }: { nome: string }) => createElement('p', null, `Olá, ${nome}`) }))
    expect(await desenhar(createElement(Tela, { nome: 'Ana' }))).toContain('Olá, Ana')
  })

  it('a tela que não carregou vira um aviso, e o resto do app continua', async () => {
    const Tela = carregarDepois(falha)
    const html = await desenhar(createElement(Tela))
    expect(html).toContain('role="alert"')
    expect(html).toContain(NAO_CARREGOU)
  })
})
