// Alinhamento dos controles (SPEC 8). Roda dentro da página (page.evaluate), então não pode usar nada de fora.
// Na mesma linha, botão, seletor, campo de texto e escolha segmentada têm a mesma altura e o mesmo centro (folga de 1 px);
// o texto do botão cabe numa linha e não passa da borda. Cartão ou linha de lista que se clica não é controle: fica de fora.
// Exceção: `data-altura-livre` no controle, com o porquê num comentário ao lado.
export const medirAlinhamento = () => {
  const visivel = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length > 0
  const nome = (e) => `"${(e.getAttribute('aria-label') || (e.matches('select') ? '' : e.textContent.trim()) || e.getAttribute('placeholder') || e.tagName.toLowerCase()).slice(0, 28)}"`
  const CONTROLE = "button, select, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=hidden]):not([type=color])"

  /** Os pedaços de texto do botão, com as caixas de cada um. */
  const textos = (b) => {
    const r = []
    const passo = document.createTreeWalker(b, NodeFilter.SHOW_TEXT)
    while (passo.nextNode()) {
      const no = passo.currentNode
      if (!no.textContent.trim() || !visivel(no.parentElement) || no.parentElement.closest('.sr-only')) continue
      const faixa = document.createRange()
      faixa.selectNodeContents(no)
      r.push([...faixa.getClientRects()].filter((c) => c.width > 0))
    }
    return r
  }
  /** Cartão clicável: texto à esquerda, ou mais de uma linha feita de blocos diferentes. */
  const cartao = (b) => {
    if (!b.matches('button')) return false
    const e = getComputedStyle(b)
    if (e.textDecorationLine.includes('underline')) return true // link no meio do texto acompanha a frase
    if (b.matches('[role=radio], [role=tab][data-cartao]') || e.flexDirection === 'column' || e.textAlign === 'left' || e.textAlign === 'start') return true
    const topos = textos(b).filter((t) => t.length).map((t) => Math.round(t[0].top / 4))
    return new Set(topos).size > 1
  }

  /** Campo sem borda dentro de uma moldura (a busca com lupa): quem se vê é a moldura. */
  const moldura = (e) => {
    const semBorda = (x) => getComputedStyle(x).borderTopWidth === '0px'
    const p = e.parentElement
    return e.matches('input') && semBorda(e) && p && !semBorda(p) && [...p.querySelectorAll(CONTROLE)].filter(visivel).length === 1 ? p : e
  }

  const raizes = [document.querySelector('main'), ...document.querySelectorAll('[role=dialog]')].filter((e) => e && visivel(e))
  // com uma janela aberta, o que está atrás dela já foi medido
  const janela = raizes.filter((e) => e.matches('[role=dialog]')).at(-1)
  const ruins = new Set()
  for (const raiz of janela ? [janela] : raizes) {
    for (const linha of [raiz, ...raiz.querySelectorAll('*')]) {
      const estilo = getComputedStyle(linha)
      if (!estilo.display.includes('flex') || !estilo.flexDirection.startsWith('row') || !visivel(linha)) continue
      const controles = []
      for (const filho of linha.children) {
        if (!visivel(filho) || filho.closest('[data-altura-livre]')) continue
        // a escolha segmentada vale pela moldura; um rótulo em volta de um só controle vale por ele
        const grupo = filho.matches('[role=group]') && getComputedStyle(filho).borderTopWidth !== '0px' ? filho : null
        const dentro = filho.matches(CONTROLE) ? [filho] : [...filho.querySelectorAll(CONTROLE)].filter(visivel)
        const e = grupo ?? (dentro.length === 1 && (filho === dentro[0] || filho === moldura(dentro[0]) || filho.matches('label')) ? dentro[0] : null)
        if (e && !e.closest('[data-altura-livre]') && !cartao(e)) controles.push([e, moldura(e).getBoundingClientRect(), filho, grupo !== null])
      }
      controles.forEach(([a, ca, , ga], i) => {
        const vizinho = controles.slice(i + 1).find(([, cb]) => ca.top < cb.bottom - 2 && cb.top < ca.bottom - 2)
        if (!vizinho) return
        const [b, cb, , gb] = vizinho
        // no toque, a moldura da escolha segmentada fica por fora dos 44 px do dedo
        const folga = ga !== gb && Math.min(ca.height, cb.height) >= 44 ? 2 : 1
        if (Math.abs(ca.height - cb.height) > folga) ruins.add(`${nome(a)} mede ${Math.round(ca.height)} e ${nome(b)}, ${Math.round(cb.height)}`)
        else if (Math.abs(ca.top + ca.height / 2 - cb.top - cb.height / 2) > 1) ruins.add(`${nome(a)} e ${nome(b)} desencontrados em ${Math.round(Math.abs(ca.top - cb.top))} px`)
      })
      // uma linha só de botões, com um deles empurrado para longe dos outros
      if (controles.length > 1 && controles.length === linha.children.length && controles.every(([e]) => e.parentElement === linha) && /normal|start/.test(estilo.justifyContent)) {
        controles.slice(1).forEach(([e, c], i) => {
          const antes = controles[i][1]
          if (c.top < antes.bottom - 2 && c.left - antes.right > (parseFloat(estilo.columnGap) || 0) + 16) ruins.add(`${nome(e)} está empurrado para longe dos outros`)
        })
      }
      // quebrou a linha e um controle ficou sozinho na de baixo, empurrado para longe da margem
      const ultimo = controles.at(-1)
      if (estilo.flexWrap === 'wrap' && controles.length > 1 && /normal|start|between/.test(estilo.justifyContent)) {
        const outros = [...linha.children].filter((e) => visivel(e) && !e.contains(ultimo[0])).map((e) => e.getBoundingClientRect())
        const sozinho = outros.every((c) => c.bottom <= ultimo[1].top + 2)
        const margem = linha.getBoundingClientRect().left + parseFloat(estilo.paddingLeft) + parseFloat(estilo.borderLeftWidth)
        if (sozinho && ultimo[2].getBoundingClientRect().left - margem > 4) ruins.add(`${nome(ultimo[0])} caiu sozinho para a direita`)
      }
    }
    for (const b of raiz.querySelectorAll('button')) {
      if (!visivel(b) || b.closest('[data-altura-livre]') || cartao(b)) continue
      const c = b.getBoundingClientRect()
      // ícone espremido pelo espaçamento do botão
      for (const i of b.querySelectorAll('svg[width]')) if (visivel(i) && i.getBoundingClientRect().width < Number(i.getAttribute('width')) - 1) ruins.add(`o ícone de ${nome(b)} está espremido`)
      for (const t of textos(b)) {
        if (new Set(t.map((x) => Math.round(x.top))).size > 1) ruins.add(`${nome(b)} quebra em mais de uma linha`)
        if (t.some((x) => x.left < c.left - 1 || x.right > c.right + 1)) ruins.add(`o texto de ${nome(b)} passa da borda`)
      }
    }
  }
  return [...ruins]
}
