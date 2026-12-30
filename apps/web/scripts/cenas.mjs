// Leva ao app as cenas em pixel art da prévia aprovada (SPEC 6.44): cada uma vira um módulo e ganha as duas miniaturas.
// Cena nova: `node scripts/cenas.mjs` (em apps/web) e uma linha em `cenas/catalogo.ts`.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const pasta = (p) => fileURLToPath(new URL(p, import.meta.url))
const origem = pasta('../../../docs/design/previas/cenas-pixel/')
const destino = pasta('../../desktop/src/renderer/src/cenas/')
const ABRE = '(function () {'
const trocar = (texto, de, para, nome) => {
  if (texto.split(de).length !== 2) throw new Error(`${nome}: esperava uma vez "${de}"`)
  return texto.replace(de, () => para)
}

mkdirSync(`${destino}miniaturas`, { recursive: true })
const ler = (nome) => readFileSync(origem + nome, 'utf8').replace(/\r\n/g, '\n')
const cenas = readdirSync(origem).filter((n) => /^cena-.+\.js$/.test(n))

const motor = ler('pixel.js')
writeFileSync(`${destino}pixel.js`, trocar(trocar(motor, ABRE, 'export default (function () {', 'pixel.js'), 'window.PX = {', 'return {', 'pixel.js'))
for (const nome of cenas) {
  let c = ler(nome).replace(/^\(\(\) => \{$/m, ABRE)
  c = trocar(c, ABRE, "import PX from './pixel.js'\n\nexport default (function () {", nome)
  c = c.replaceAll('window.PX', 'PX')
  c = trocar(c, '(window.CENAS = window.CENAS || []).push(cena);', 'return cena;', nome)
  if (/\b(window|document)\.[a-zA-Z]/.test(c)) throw new Error(`${nome}: a cena mexe na página`)
  writeFileSync(destino + nome, c)
}

const navegador = await chromium.launch({ channel: process.env.CANAL ?? 'chrome' })
const pagina = await navegador.newPage()
await pagina.addScriptTag({ content: motor })
for (const nome of cenas) await pagina.addScriptTag({ content: ler(nome) })
const imagens = await pagina.evaluate(() => {
  const { W, H, Tela, preparar, pintar } = window.PX
  const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  return window.CENAS.map((cena) =>
    [false, true].map((dia) => {
      const buf = new Tela(W, H)
      preparar(cena, dia)
      pintar(buf, cena, cena.evento.em + 2)
      const [cheia, meia] = [tela(W, H), tela(W / 2, H / 2)]
      cheia.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.d.buffer), W, H), 0, 0)
      meia.getContext('2d').drawImage(cheia, 0, 0, W / 2, H / 2)
      return meia.toDataURL('image/webp', 0.82).split(',')[1]
    })
  )
})
await navegador.close()
cenas.forEach((nome, i) => {
  const id = nome.slice(5, -3)
  writeFileSync(`${destino}miniaturas/${id}-noite.webp`, Buffer.from(imagens[i][0], 'base64'))
  writeFileSync(`${destino}miniaturas/${id}-dia.webp`, Buffer.from(imagens[i][1], 'base64'))
})
console.log(`${cenas.length} cenas levadas ao app`)
