// Medidas das telas de toque (SPEC 4.18). Roda dentro da página (page.evaluate), então não pode usar nada de fora.
// `sobra`: quanto a tela rola para o lado. `pequenos`: alvos com menos de 44 px. `cortados`: texto além da borda direita.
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
  const pequenos = todos('button, a[href], input:not([type=hidden]), select, textarea, [role=button]')
    .filter((e) => visivel(e) && !noTexto(e))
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

  return { sobra, pequenos, cortados }
}
