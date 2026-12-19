// Percorre os cliques da prévia e mede o contraste dos textos nas quatro combinações.
const path = require('path'), { chromium } = require(require.resolve('playwright', { paths: [path.resolve(__dirname, '../../../../apps/desktop')] }))
const dir = process.argv[2], url = 'file:///' + path.join(__dirname, 'index.html').replace(/\\/g, '/')
const medir = () => {
  const lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const cor = (s) => s.match(/[\d.]+/g).map(Number), ruins = new Set()
  for (const el of document.querySelectorAll('#app *')) {
    if (el.closest('svg') || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !el.getClientRects().length) continue
    let p = el, f; while (p && (f = cor(getComputedStyle(p).backgroundColor))[3] === 0) p = p.parentElement
    if (!p) f = cor(getComputedStyle(document.body).backgroundColor)
    const a = lum(cor(getComputedStyle(el).color).slice(0, 3)), b = lum(f.slice(0, 3)), r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (r < 4.5) ruins.add(`${el.textContent.trim().slice(0, 30)} ${r.toFixed(2)}`)
  }
  return [...ruins]
}
;(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage({ viewport: { width: 1366, height: 860 } })
  p.on('pageerror', (e) => console.log('ERRO', e.message))
  const abrir = async (x) => { await p.goto('about:blank'); await p.goto(url + '#' + x); await p.waitForTimeout(700) }
  for (const c of ['amarelo/escuro', 'amarelo/claro', 'azul/escuro', 'azul/claro']) for (const t of ['briefing', 'conquistas', 'desafios', 'perfil', 'config', 'icone']) {
    await abrir(`${t}/medio/${c}`); const r = await p.evaluate(medir); if (r.length) console.log('contraste', t, c, r)
  }
  await abrir('briefing/dificil/amarelo/escuro')
  await p.click('[data-feito="0"]'); await p.waitForTimeout(1300); await p.screenshot({ path: dir + '/t1.png' })
  await p.keyboard.press('Escape'); for (const i of [1, 2, 3]) await p.click(`[data-feito="${i}"]`)
  await p.waitForTimeout(800); await p.screenshot({ path: dir + '/t2.png' })
  console.log('divisas', await p.locator('.dv-c.on').count(), '| patente', await p.textContent('.eu-b small'))
  await p.click('[data-acao="trocar"]'); console.log('troca some:', (await p.locator('[data-acao="trocar"]').count()) === 0)
  await p.click('[data-acao="aceitar"]'); await p.click('[data-acao="cumprir"]'); await p.click('[data-acao="fechar"]')
  await p.click('.eu-b'); await p.click('[data-acao="editar"]'); await p.fill('#nome', 'Aluno Teste'); await p.click('[data-av="lobo"]'); await p.waitForTimeout(500)
  console.log('nome', await p.textContent('.pf h1'), '| brasões', await p.locator('.remendo').count()); await p.screenshot({ path: dir + '/t3.png' })
  await p.click('#controle [data-ir="conquistas"]'); await p.click('[data-sel="horas"]'); await p.waitForTimeout(500); await p.screenshot({ path: dir + '/t4.png' })
  await p.setViewportSize({ width: 390, height: 844 })
  for (const t of ['briefing', 'conquistas', 'desafios', 'perfil', 'config', 'icone']) { await abrir(`${t}/facil/azul/claro`); console.log('390px', t, await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) }
  await b.close()
})()
