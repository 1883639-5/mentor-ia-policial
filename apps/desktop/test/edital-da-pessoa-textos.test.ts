// Subir edital: o que a tela diz em cada situação (prévia subir-edital, telas 3, 4 e 6).
import { describe, expect, it } from 'vitest'
import type { FalhaDaLeitura } from '../src/shared/canais'
import { avisoDaFalha, contar, detalheDoArquivo, paginasDoCargo, paraConferir, pagina, quantosCriados } from '../src/renderer/src/componentes/edital-da-pessoa/textos'

const FALHAS: Record<FalhaDaLeitura, true> = {
  'sem-internet': true,
  'cota-do-dia': true,
  ocupado: true,
  incompleta: true,
  'nao-e-pdf': true,
  'com-senha': true,
  grande: true,
  'sem-conteudo': true,
  'sem-arquivo': true,
  'outro-arquivo': true
}

describe('avisos da leitura', () => {
  it('a cota do dia manda voltar amanhã, diz que a leitura está guardada e não oferece tentar de novo', () => {
    const a = avisoDaFalha('cota-do-dia')
    expect(a.texto).toContain('A leitura de hoje acabou. Tente de novo amanhã. O que você já leu está guardado.')
    expect(a.acoes).toEqual(['entendi'])
  })
  it('cada falha tem título, texto e uma saída', () => {
    const titulos = Object.keys(FALHAS).map((f) => {
      const a = avisoDaFalha(f as FalhaDaLeitura)
      expect(a.titulo.length).toBeGreaterThan(5)
      expect(a.texto).toMatch(/\.$/)
      expect(a.acoes.length).toBeGreaterThan(0)
      return a.titulo
    })
    expect(new Set(titulos).size).toBe(titulos.length)
  })
  it('só o que pode dar certo na segunda vez oferece tentar de novo', () => {
    expect(Object.keys(FALHAS).filter((f) => avisoDaFalha(f as FalhaDaLeitura).acoes.includes('de-novo'))).toEqual(['sem-internet', 'ocupado', 'incompleta'])
  })
  it('sem o arquivo na memória, ou com outro no lugar, pede o mesmo PDF', () => {
    expect(avisoDaFalha('sem-arquivo').acoes).toEqual(['o-mesmo'])
    expect(avisoDaFalha('outro-arquivo').acoes).toEqual(['o-mesmo'])
  })
})

describe('números na tela', () => {
  it('página', () => {
    expect(pagina(14)).toBe('p. 14')
  })
  it('singular e plural', () => {
    expect(paraConferir(1)).toBe('1 item para conferir')
    expect(paraConferir(12)).toBe('12 itens para conferir')
    expect(contar(0, 'assunto', 'assuntos')).toBe('0 assuntos')
  })
  it('o arquivo mostra as páginas; o rascunho já lido não sabe mais quantas eram', () => {
    expect(detalheDoArquivo(62)).toBe('62 páginas')
    expect(detalheDoArquivo(1)).toBe('1 página')
  })
  it('o cargo mostra a página do quadro de provas e a do começo do conteúdo', () => {
    const c = { nome: 'Perito', paginasDoQuadroDeProvas: [14, 15], paginasDoConteudo: [38, 39], tituloDoConteudo: '', tituloSeguinte: '' }
    expect(paginasDoCargo(c)).toBe('p. 14 e 38')
    expect(paginasDoCargo({ ...c, paginasDoQuadroDeProvas: [] })).toBe('p. 38')
    expect(paginasDoCargo({ ...c, paginasDoQuadroDeProvas: [38] })).toBe('p. 38')
  })
  it('a linha "Outro concurso" conta os já criados', () => {
    expect(quantosCriados(0)).toBe('Suba o edital')
    expect(quantosCriados(1)).toBe('Suba o edital · 1 de 5 criados')
  })
})
