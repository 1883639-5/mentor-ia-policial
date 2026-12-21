// Versão web, tarefa 8 — a página que o navegador imprime.
import { documentoPdf, rodapeDoPdf } from '@pf/servicos/pdf-html'
import { describe, expect, it } from 'vitest'
import { paginaDeImpressao } from '../src/imprimir'

const doc = (materia: string) => {
  const rodape = rodapeDoPdf(`DelogoCon · Bizu · ${materia}`)
  return { html: documentoPdf({ tipo: 'Bizu', linhas: [['Matéria', materia]], corpo: '<p>x</p>', fontes: '' }), rodape, segmentos: ['PF - Agente', `${materia}.pdf`] }
}

describe('paginaDeImpressao', () => {
  it('põe A4, as margens, o rodapé e o número da página no @page', () => {
    const h = paginaDeImpressao(doc('Contabilidade'))
    expect(h).toContain('@page{size:A4;margin:0.65in 0.71in 0.75in;')
    expect(h).toContain('@bottom-left{content:"DelogoCon · Bizu · Contabilidade"')
    expect(h).toContain('@bottom-right{content:counter(page) " de " counter(pages)')
  })

  it('matéria chamada </style><script> não sai do bloco de estilo', () => {
    const h = paginaDeImpressao(doc('</style><script>alert(1)</script>'))
    expect(h).not.toContain('<script>')
    expect(h.match(/<\/style>/g)).toHaveLength(1)
  })

  it('o resto do documento fica como veio', () => {
    const d = doc('Direito')
    const h = paginaDeImpressao(d)
    expect(h.replace(/@page\{[^]*?\}\}/, '')).toBe(d.html)
  })
})
