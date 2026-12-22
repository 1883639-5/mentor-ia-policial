// SPEC 8: todo texto ≥ 4,5:1. Roda dentro da página (page.evaluate), então não pode usar nada de fora.
// Usado pelas fumaças do Windows e da web. Devolve os textos abaixo disso entre os elementos de `onde`, na cor pedida e no tema atual.
export const contrastesBaixos = ({ cor, onde = '#root *, [role=dialog] *' }) => {
  const html = document.documentElement
  const antes = html.dataset.cor
  const parado = document.createElement('style')
  parado.textContent = '*{transition:none!important}'
  document.head.append(parado)
  html.dataset.cor = cor
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgb = (c) => (cv.clearRect(0, 0, 1, 1), (cv.fillStyle = c), cv.fillRect(0, 0, 1, 1), [...cv.getImageData(0, 0, 1, 1).data])
  const lum = (c) => c.slice(0, 3).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
  const ruins = new Set()
  for (const e of document.querySelectorAll(onde)) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !e.checkVisibility({ opacityProperty: true }) || e.closest(':disabled')) continue
    let f = e
    let fundo = [0, 0, 0, 0]
    while (f && fundo[3] < 255) (fundo = rgb(getComputedStyle(f).backgroundColor)), (f = f.parentElement)
    const [a, b] = [lum(rgb(getComputedStyle(e).color)), lum(fundo)]
    const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (k < 4.5) ruins.add(`${k.toFixed(2)} "${e.textContent.trim().slice(0, 30)}" ${String(e.className).slice(0, 80)}`)
  }
  html.dataset.cor = antes
  parado.remove()
  return [...ruins]
}
