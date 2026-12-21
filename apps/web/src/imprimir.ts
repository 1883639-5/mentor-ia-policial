// Versão web, tarefa 8 — o PDF sai pela impressão do navegador ("Salvar como PDF"), num iframe escondido.
import type { Documento } from '@pf/servicos'

/** CSS não aceita `<` solto numa string dentro de <style>: `</style>` fecharia o bloco. */
const cssTexto = (s: string): string => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\3c ').replace(/[\r\n]+/g, ' ')

/** O rodapé vem como HTML do printToPDF do Windows; o texto é o do primeiro <span>. */
function textoDoRodape(rodape: string): string {
  const m = /<span[^>]*>([^<]*)<\/span>/.exec(rodape)
  return (m?.[1] ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
}

/** O documento do Windows, com a folha e o rodapé que o Chrome sabe pôr no papel (margens iguais às do printToPDF). */
export function paginaDeImpressao(d: Documento): string {
  const caixa = 'font:8pt Arial,sans-serif;color:#526071'
  const css = `@page{size:A4;margin:0.65in 0.71in 0.75in;@bottom-left{content:"${cssTexto(textoDoRodape(d.rodape))}";${caixa}}@bottom-right{content:counter(page) " de " counter(pages);${caixa}}}`
  const fim = d.html.indexOf('</style></head>')
  return fim < 0 ? d.html : d.html.slice(0, fim) + css + d.html.slice(fim)
}

/** Abre a impressão do navegador. Resolve quando a janela de impressão volta; o iframe some no `afterprint`. */
export async function imprimir(d: Documento): Promise<void> {
  const nome = (d.segmentos.at(-1) ?? 'DelogoCon').replace(/\.pdf$/i, '')
  const quadro = document.createElement('iframe')
  quadro.setAttribute('sandbox', 'allow-same-origin allow-modals')
  quadro.setAttribute('aria-hidden', 'true')
  quadro.tabIndex = -1
  quadro.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  const carregou = new Promise<void>((ok) => quadro.addEventListener('load', () => ok(), { once: true }))
  quadro.srcdoc = paginaDeImpressao(d)
  document.body.append(quadro)
  const tituloAntes = document.title
  let limpo = false
  const limpar = (): void => {
    if (limpo) return
    limpo = true
    document.title = tituloAntes
    quadro.remove()
  }
  try {
    await carregou
    const janela = quadro.contentWindow!
    await janela.document.fonts.ready
    janela.addEventListener('afterprint', limpar, { once: true })
    // o Chrome sugere o título da página de cima como nome do arquivo
    document.title = nome
    janela.focus()
    janela.print()
    setTimeout(limpar, 5 * 60_000)
  } catch (e) {
    limpar()
    throw e
  } finally {
    document.title = tituloAntes
  }
}
