// node capturar.cjs <pasta> <largura> <altura> <hash...>   (usa o Edge instalado)
const path = require('path'), { chromium } = require(require.resolve('playwright', { paths: [path.resolve(__dirname, '../../../../apps/desktop'), path.resolve(__dirname, '../../../..')] }))
;(async () => {
  const [dir, w, h, ...hs] = process.argv.slice(2)
  const b = await chromium.launch({ channel: 'msedge' })
  const p = await b.newPage({ viewport: { width: +w, height: +h } })
  p.on('pageerror', (e) => console.log('ERRO', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()))
  for (const x of hs) {
    const arq = x.endsWith('.html') ? x : 'index.html#' + x
    await p.goto('about:blank'); await p.goto('file:///' + path.join(__dirname, arq.split('#')[0]).replace(/\\/g, '/') + (arq.includes('#') ? '#' + arq.split('#')[1] : ''))
    await p.waitForTimeout(1100)
    console.log(x, 'largura extra', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    await p.screenshot({ path: path.join(dir, x.replace(/\W+/g, '-') + '.png'), fullPage: true })
  }
  await b.close()
})()
