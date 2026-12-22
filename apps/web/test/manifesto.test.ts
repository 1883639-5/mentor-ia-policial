// O manifesto, os ícones e a página que os aponta (SPEC 4.17).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const web = fileURLToPath(new URL('..', import.meta.url))
const publica = join(web, 'public')
const marca = join(web, '../desktop/build/icone.svg')
const ler = (caminho: string): string => (existsSync(caminho) ? readFileSync(caminho, 'utf8') : '')
const manifesto = JSON.parse(ler(join(publica, 'manifest.webmanifest')) || '{}')
const pagina = ler(join(web, 'index.html'))

describe('o app pode ser instalado', () => {
  it('tem o que o Chrome e o Edge exigem', () => {
    expect(manifesto).toMatchObject({
      name: 'DelogoCon', short_name: 'DelogoCon', lang: 'pt-BR', id: '/', start_url: '/', scope: '/',
      display: 'standalone', background_color: '#141312', theme_color: '#211f1c'
    })
    expect(manifesto).not.toHaveProperty('prefer_related_applications')
    expect(manifesto.icons).toEqual([
      { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icones/icone-512-recorte.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ])
  })

  it('cada PNG existe e tem o tamanho que o manifesto diz', () => {
    expect(manifesto.icons).toHaveLength(3)
    for (const { src, sizes } of manifesto.icons) {
      const png = readFileSync(join(publica, src))
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes) // largura e altura no cabeçalho IHDR
    }
  })

  it('o iPhone tem o ícone dele, de 180 × 180', () => {
    expect(pagina).toContain('<link rel="apple-touch-icon" href="/icones/icone-180.png" />')
    const png = readFileSync(join(publica, 'icones/icone-180.png'))
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe('180x180')
  })

  it('a página aponta para o manifesto e para a marca atual', () => {
    expect(pagina).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(pagina).toContain('<link rel="icon" href="/icones/icone.svg" type="image/svg+xml" />')
    expect(pagina).toContain('<meta name="theme-color" content="#211f1c" />')
    expect(ler(join(publica, 'icones/icone.svg'))).toBe(ler(marca))
  })
})
