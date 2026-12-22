// A barra da janela instalada tem a cor da barra do app, em qualquer tema e cor (SPEC 4.17).

/** Devolve a função que para de acompanhar. */
export function pintarBarra(documento: Document): () => void {
  const raiz = documento.documentElement
  const pintar = (): void => {
    const meta = documento.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const cor = getComputedStyle(raiz).getPropertyValue('--sf').trim()
    if (meta && cor) meta.content = cor
  }
  const observador = new MutationObserver(pintar)
  observador.observe(raiz, { attributes: true, attributeFilter: ['data-tema', 'data-cor'] })
  pintar()
  return () => observador.disconnect()
}
