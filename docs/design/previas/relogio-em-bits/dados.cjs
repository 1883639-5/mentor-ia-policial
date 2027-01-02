// Brasões em pontos. PF e PM-PR: os mesmos pontos dos wallpapers do usuário. PRF e PC-PR: o brasão do app na mesma grade.
// node dados.cjs <pasta com Main.dc.html e PF.dc.html>
const fs = require('fs'), path = require('path')
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../../../apps/web')] }))
const TONS = ['#161616', '#1d1d1d', '#252525', '#2e2e2e', '#383838']
const EMBLEMA = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="1.5 0.5 45 57" width="450" height="570"><path d="M24 2 45 9v21c0 13-9 21-21 26C12 51 3 43 3 30V9z" fill="#666" stroke="#eee" stroke-width="2.5"/><path d="m13 27 11-8 11 8M13 37l11-8 11 8" fill="none" stroke="#eee" stroke-width="4"/></svg>'
function daArte(arq) {
  const c = [...fs.readFileSync(arq, 'utf8').matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+" fill="(#\w+)"/g)].map((m) => [+m[1], +m[2], TONS.indexOf(m[3]) + 1])
  const x0 = Math.min(...c.map((p) => p[0])), y0 = Math.min(...c.map((p) => p[1]))
  const w = (Math.max(...c.map((p) => p[0])) - x0) / 8 + 1, h = (Math.max(...c.map((p) => p[1])) - y0) / 8 + 1
  const g = Array.from({ length: h }, () => Array(w).fill(0))
  for (const [x, y, n] of c) g[(y - y0) / 8][(x - x0) / 8] = n
  return g.map((l) => l.join(''))
}
;(async () => {
  const arte = process.argv[2]
  const saida = { pf: daArte(path.join(arte, 'PF.dc.html')), pmpr: daArte(path.join(arte, 'Main.dc.html')) }
  const nav = await chromium.launch({ channel: 'chrome' })
  const pg = await nav.newPage()
  for (const [id, pasta] of [['prf', 'prf'], ['pcpr', 'pcpr-delegado'], ['neutro', null]]) {
    // o concurso criado pela pessoa: o emblema do app (`Emblema`, em perfil.tsx), nos tons da arte
    const figura = pasta ? 'image/png;base64,' + fs.readFileSync(path.join(__dirname, '../../../../data/perfis', pasta, 'brasao.png')).toString('base64') : 'image/svg+xml,' + encodeURIComponent(EMBLEMA)
    saida[id] = await pg.evaluate(async (b64) => {
      const im = new Image(); im.src = 'data:' + b64; await im.decode()
      const h = 87, w = Math.round((h * im.width) / im.height), k = 8
      const c = document.createElement('canvas'); c.width = w * k; c.height = h * k
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height)
      const d = g.getImageData(0, 0, c.width, c.height).data, r = []
      for (let y = 0; y < h; y++) { let l = ''
        for (let x = 0; x < w; x++) { let a = 0, s = 0
          for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = ((y * k + j) * c.width + x * k + i) * 4, q = d[p + 3] / 255; a += q; s += q * (0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]) }
          const v = s / (a || 1) / 255
          l += a / (k * k) < 0.5 ? 0 : v > 0.66 ? 5 : v > 0.5 ? 4 : v > 0.36 ? 3 : v > 0.2 ? 2 : 1 }
        r.push(l) }
      return r
    }, figura)
  }
  await nav.close()
  fs.writeFileSync(path.join(__dirname, 'dados.js'), 'const BRASOES = ' + JSON.stringify(saida) + '\n')
  // o app usa o id do concurso
  const app = { 'pf-agente': saida.pf, prf: saida.prf, 'pmpr-cadete': saida.pmpr, 'pcpr-delegado': saida.pcpr, neutro: saida.neutro }
  fs.writeFileSync(path.join(__dirname, '../../../../apps/desktop/src/renderer/src/bits/brasoes.json'), JSON.stringify(app, null, 1) + '\n')
  for (const k in saida) console.log(k, saida[k][0].length, saida[k].length, saida[k].join('').replace(/0/g, '').length)
})()
