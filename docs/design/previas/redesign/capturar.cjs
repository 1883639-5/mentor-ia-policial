// Uso: node docs/design/previas/redesign/capturar.cjs [pasta] [largura] [altura] [direção-tom]   (capturas das direções e dos tons e medição de contraste)
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')
const pasta = process.argv[2] || path.join(__dirname, 'capturas')
const width = +(process.argv[3] || 1280), height = +(process.argv[4] || 900)
fs.mkdirSync(pasta, { recursive: true })
const base = 'file:///' + path.join(__dirname, 'index.html').replace(/\\/g, '/')
;(async () => {
  const b = await chromium.launch({ channel: 'msedge' })
  await Promise.all(['divisa-amarelo', 'divisa-azul'].filter((n) => !process.argv[5] || n.startsWith(process.argv[5])).map(async (nome) => {
  const [d, tom] = nome.split('-')
  await Promise.all(['escuro', 'claro'].map(async (tema) => {
  const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', (e) => console.log('ERRO', e.message))
  for (const tela of ['briefing', 'semana', 'paineis', 'config', 'foco', 'arena', 'materiais', 'historico', 'bateria', 'erros', 'simulados', 'concurso', 'edital', 'atualizacoes', 'ajuda']) {
    await p.goto('about:blank')
    await p.goto(`${base}#${d}/${tema}/${tela}/pf-agente/${tom}`, { waitUntil: 'load' })
    if (tela === 'briefing') await p.click('[data-feito="0"]')
    if (tela === 'foco') await p.evaluate(() => { E.seg = 1540; desenhar() })
    if (tela === 'arena') await p.click('[data-v="Certo"]')
    await p.evaluate(() => { document.querySelector('#controle').style.display = 'none'; document.querySelector('#avisos').style.display = 'none'; scrollTo(0, 0); return document.fonts.ready.then(() => 0) })
    await p.mouse.move(0, 0)
    await p.waitForTimeout(250)
    const r = await p.evaluate(() => {
      const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data] }
      const lum = (c) => { const [x, y, z] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * x + 0.7152 * y + 0.0722 * z }
      const ruins = new Set()
      for (const e of document.querySelectorAll('#app *')) {
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !e.offsetParent || getComputedStyle(e).opacity === '0') continue
        let f = e, bg = [0, 0, 0, 0]
        while (f && bg[3] < 255) { bg = rgb(getComputedStyle(f).backgroundColor); f = f.parentElement }
        const a = lum(rgb(getComputedStyle(e).color).slice(0, 3)), q = lum(bg.slice(0, 3))
        const k = (Math.max(a, q) + 0.05) / (Math.min(a, q) + 0.05)
        if (k < 4.5) ruins.add(`${k.toFixed(2)} ${e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`)
      }
      const est = [...document.querySelectorAll('#app button, #app td, #app b, #app small, #app span')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('.lado')).map((e) => e.className + ':' + e.textContent.trim().slice(0, 20))
      return { larg: document.documentElement.scrollWidth, ruins: [...ruins], est }
    })
    if (r.larg > width || r.ruins.length || r.est.length) console.log(nome, tela, tema, JSON.stringify(r))
    await p.screenshot({ path: path.join(pasta, `${nome}-${tela}-${tema}.png`), fullPage: true })
  }
  await p.close()
  }))
  }))
  await b.close()
  console.log('pronto')
})()
