// Ícones da versão web, feitos da marca do app (apps/desktop/build/icone.svg).
// Os PNGs entram no git: rode `pnpm --filter @pf/web icones` quando a marca mudar (usa o Chrome).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const web = fileURLToPath(new URL('..', import.meta.url))
const marca = join(web, '../desktop/build/icone.svg')
const destino = join(web, 'public/icones')

const original = readFileSync(marca, 'utf8')
// o fundo vai até a borda e o desenho encolhe para caber no círculo seguro (80% do lado) de quem recorta o ícone
const recorte = original
  .replace(/<rect [^>]*\/>/, '<rect width="512" height="512" fill="#211f1c"/><g transform="translate(256 256) scale(0.72) translate(-256 -256)">')
  .replace('</svg>', '</g></svg>')

// o iPhone recorta sozinho os cantos: o fundo vai até a borda, e o desenho fica do tamanho que está
const doIphone = original.replace(/<rect [^>]*\/>/, '<rect width="512" height="512" fill="#211f1c"/>')

mkdirSync(destino, { recursive: true })
copyFileSync(marca, join(destino, 'icone.svg'))

const navegador = await chromium.launch({ channel: process.env.CANAL || 'chrome' })
const pagina = await navegador.newPage()
for (const [nome, lado, svg] of [['icone-192', 192, original], ['icone-512', 512, original], ['icone-512-recorte', 512, recorte], ['icone-180', 180, doIphone]]) {
  await pagina.setViewportSize({ width: lado, height: lado })
  await pagina.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${svg}`)
  writeFileSync(join(destino, `${nome}.png`), await pagina.screenshot({ omitBackground: true }))
}
await navegador.close()
