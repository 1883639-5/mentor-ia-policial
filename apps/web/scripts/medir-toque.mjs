// Medidas das telas de toque (SPEC 4.18). Roda dentro da página (page.evaluate), então não pode usar nada de fora.
// `sobra`: quanto a tela rola para o lado. `pequenos`: alvos com menos de 44 px. `cortados`: texto além da borda direita.
// `vazados`: texto que passa do botão, do cartão ou do recipiente que o corta, mesmo sem chegar à borda da tela.
// `onde`: mede só dentro desses seletores (a barra, o alto, uma janela); sem ele, a tela toda.
export const medirToque = ({ onde } = {}) => {
  const visivel = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length > 0
  const nome = (e) => `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent.trim() || e.getAttribute('type') || '').slice(0, 30)}"`
  // com uma janela aberta, o que está atrás dela não se toca nem se lê: mede só a de cima
  const janela = [...document.querySelectorAll('[role=dialog]')].filter(visivel).at(-1)
  const raizes = onde ? [...document.querySelectorAll(onde)] : [janela ? janela.parentElement : document.body]
  const todos = (seletor) => raizes.flatMap((r) => [...r.querySelectorAll(seletor)])

  const principal = document.querySelector('main')
  const sobra = Math.max(document.documentElement.scrollWidth - innerWidth, janela ? janela.scrollWidth - janela.clientWidth : principal ? principal.scrollWidth - principal.clientWidth : 0)

  /** Link no meio de um parágrafo acompanha a altura da letra, e isso é esperado. */
  const noTexto = (e) => e.tagName === 'A' && e.parentElement.closest('p, li') !== null && e.parentElement.textContent.trim() !== e.textContent.trim()
  /** O campo transparente dentro de um rótulo: quem se vê e se toca é o rótulo. */
  const rotulado = (e) => e.matches('input') && !!e.closest('label') && visivel(e.closest('label'))
  const pequenos = todos('button, a[href], input:not([type=hidden]), select, textarea, [role=button]')
    .filter((e) => (visivel(e) || rotulado(e)) && !noTexto(e))
    .map((e) => ({ e, r: (e.closest('label') ?? e).getBoundingClientRect() }))
    // `data-alvo-estreito`: a semana da Jornada, um alvo alto e fino de propósito; só a altura conta
    .filter(({ e, r }) => (r.width < 43.5 && !e.hasAttribute('data-alvo-estreito')) || r.height < 43.5)
    .map(({ e, r }) => `${nome(e)} ${Math.round(r.width)}×${Math.round(r.height)}`)

  /** Um recipiente que rola de lado por si (tabela larga, faixa de abas): o que passa dele se alcança rolando. A tela e a janela não contam. */
  const rolaDeLado = (e) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (p.tagName !== 'MAIN' && s.position !== 'fixed' && (s.overflowX === 'auto' || s.overflowX === 'scroll') && p.scrollWidth > p.clientWidth && p.getBoundingClientRect().right <= innerWidth + 1) return true
    }
    return false
  }
  const temTexto = (e) => e.matches('input, select, textarea, button') || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
  const cortados = todos('*')
    .filter((e) => temTexto(e) && visivel(e) && e.getBoundingClientRect().right > innerWidth + 1 && !rolaDeLado(e))
    .map((e) => `${nome(e)} até ${Math.round(e.getBoundingClientRect().right)}`)

  const vazados = todos('*')
    .filter((e) => visivel(e) && !e.closest('svg, select, .sr-only'))
    .flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()))
    .flatMap((n) => {
      const trecho = document.createRange()
      trecho.selectNodeContents(n)
      const linhas = [...trecho.getClientRects()]
      const [esquerda, direita] = [Math.min(...linhas.map((l) => l.left)), Math.max(...linhas.map((l) => l.right))]
      for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p)
        const c = p.getBoundingClientRect()
        // reticências, o que rola de lado e o texto só para o leitor de tela (caixa de 1 px) são de propósito
        if (s.textOverflow === 'ellipsis' || c.width <= 1 || ((s.overflowX === 'auto' || s.overflowX === 'scroll') && p.scrollWidth > p.clientWidth)) return []
        const temBorda = p.tagName === 'BUTTON' || parseFloat(s.borderRightWidth) > 0 || s.overflowX === 'hidden' || s.overflowX === 'clip'
        if (temBorda && (direita > c.right + 1 || esquerda < c.left - 1)) return [`"${n.textContent.trim().slice(0, 30)}" passa ${Math.round(Math.max(direita - c.right, c.left - esquerda))} px`]
      }
      return []
    })

  return { sobra, pequenos, cortados, vazados }
}
