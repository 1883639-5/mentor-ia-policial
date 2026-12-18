// Mede o contraste de toda cor de texto sobre o papel e sobre cada marca-texto, nos dois temas. Mínimo 4,5.
const c = require('./cores.json')
const L = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
const razao = (a, b) => {
  const [x, y] = [L(a), L(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
let pior = 99
for (const t of ['claro', 'escuro']) {
  const textos = { padrao: t === 'claro' ? '#0f172a' : '#e6e8ec', ...Object.fromEntries(Object.entries(c.texto).map(([n, v]) => [n, v[t]])) }
  const fundos = { papel: t === 'claro' ? '#ffffff' : '#131822', ...Object.fromEntries(Object.entries(c.marca).map(([n, v]) => [n, v[t]])) }
  for (const [a, x] of Object.entries(textos))
    for (const [b, y] of Object.entries(fundos)) {
      // dentro do marca-texto o texto usa sempre a cor do tema claro
      const cor = b === 'papel' ? x : a === 'padrao' ? '#0f172a' : c.texto[a].claro
      const r = razao(cor, y)
      pior = Math.min(pior, r)
      if (r < 4.5) console.log('BAIXO', t, a, 'sobre', b, r.toFixed(2))
    }
}
console.log('pior contraste', pior.toFixed(2))
