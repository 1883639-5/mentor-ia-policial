import { createElement, type ReactNode } from 'react'
import { renderToReadableStream } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { JanelaDoTexto } from '../src/telas/Privacidade'

// a janela de verdade sai por um portal, que o desenho no servidor não faz
vi.mock('../../desktop/src/renderer/src/componentes/modal', () => ({ Modal: (p: { children: ReactNode }) => p.children }))

describe('O que o app guarda (SPEC 6.29 e 6.36)', () => {
  it('a janela diz o que acontece com o baralho do Anki', async () => {
    const html = await new Response(await renderToReadableStream(createElement(JanelaDoTexto, { aoFechar: () => undefined }))).text()
    expect(html).toContain('Baralho do Anki, se você importar:')
    expect(html).toContain('Ninguém mais os lê dentro do app')
  })
})
