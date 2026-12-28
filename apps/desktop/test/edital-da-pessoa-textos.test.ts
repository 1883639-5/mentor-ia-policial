// Subir edital: o que a tela diz em cada situação (prévia subir-edital, telas 3, 4 e 6).
import { describe, expect, it } from 'vitest'
import type { FalhaDaLeitura } from '../src/shared/canais'
import { avisoDaFalha, avisoDasPontas, contar, detalheDoArquivo, itensDoBloco, listaDaExclusao, motivoDoAssunto, planoDaMateria, questoesDaMateria, paginasDoCargo, paraConferir, pagina, quantosCriados } from '../src/renderer/src/componentes/edital-da-pessoa/textos'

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

describe('conferir', () => {
  const a = { id: 'a1', titulo: 'x', pagina: 41, leiSeca: false, situacao: 'conferir' as const }
  it('por que o assunto ficou para conferir', () => {
    expect(motivoDoAssunto({ ...a, motivo: 'nao-achei' })).toBe('não encontrei na página 41')
    expect(motivoDoAssunto({ ...a, motivo: 'cortado' })).toBe('parece cortado: no PDF, página 41, o texto continua')
    expect(motivoDoAssunto({ ...a, pagina: null })).toBe('não encontrei no PDF')
  })
  it('o número calculado nunca aparece como dado do edital', () => {
    const c = { total: 60, porBloco: true, itensDoBloco: {}, plano: { m1: 15 }, problemas: [] }
    expect(planoDaMateria('m1', c)).toBe('o plano usa 15')
    expect(planoDaMateria('m1', { ...c, total: null })).toBe('o plano dá o mesmo peso a todas')
    expect(planoDaMateria('m1', { ...c, problemas: ['As matérias somam 105 questões, e a prova tem 100.'] })).toBe('confira a soma das questões')
  })
})

describe('o que o app não consegue conferir', () => {
  const materia = (nome: string, ...paginas: (number | null)[]) => ({
    id: 'm1', nome, questoes: { valor: null, pagina: null, situacao: 'confere' as const }, situacao: 'confere' as const, sobras: [],
    assuntos: paginas.map((pagina, i) => ({ id: `a${i}`, titulo: 'x', pagina, leiSeca: false, situacao: 'confere' as const }))
  })
  it('diz onde a leitura começou e onde terminou, para a pessoa comparar com o PDF', () => {
    expect(avisoDasPontas([materia('Português', 12, 13), materia('Física', 14), materia('Direito Penal', 15, 16)])).toBe(
      'O app não percebe se faltou algo antes de Português (página 12) ou depois do último assunto de Direito Penal (página 16). Compare com o PDF.'
    )
  })
  it('sem a página, fica só o nome', () => {
    expect(avisoDasPontas([materia('Português', null)])).toBe('O app não percebe se faltou algo antes ou depois dos assuntos de Português. Compare com o PDF.')
    expect(avisoDasPontas([materia('Português', null), materia('Física')])).toBe(
      'O app não percebe se faltou algo antes de Português ou depois do último assunto de Física. Compare com o PDF.'
    )
  })
})

describe('questões nas telas Edital e Concurso', () => {
  const n = (valor: number | null) => ({ valor, pagina: null, situacao: 'pessoa' as const })
  const m = (id: string, valor: number | null) => ({ id, nome: id, questoes: n(valor), situacao: 'pessoa' as const, assuntos: [], sobras: [] })
  const e = (total: number | null, blocos: [number | null, (number | null)[]][]) => ({
    cargo: 'x', instituicao: 'y', banca: null, formato: 'me' as const, total: n(total), pesos: null, proximo: 90,
    blocos: blocos.map(([q, ms], i) => ({ id: ['I', 'II'][i]!, nome: '', questoes: n(q), materias: ms.map((v, j) => m(`m${i}${j}`, v)) }))
  })
  it('informada aparece como número; calculada diz que é do plano', () => {
    const x = e(30, [[30, [10, null]]])
    expect(questoesDaMateria(x, 'm00')).toEqual({ valor: 10, nota: null })
    expect(questoesDaMateria(x, 'm01')).toEqual({ valor: null, nota: 'o plano usa 20' })
    expect(questoesDaMateria(e(null, [[null, [null, null]]]), 'm00')).toEqual({ valor: null, nota: 'o plano dá o mesmo peso a todas' })
  })
  it('bloco: o que o edital diz, ou a soma das matérias quando todas estão informadas', () => {
    expect(itensDoBloco(e(60, [[20, [null]], [null, [15, 25]]]), 'I')).toBe(20)
    expect(itensDoBloco(e(60, [[20, [null]], [null, [15, 25]]]), 'II')).toBe(40)
    expect(itensDoBloco(e(60, [[null, [null]], [null, [null]]]), 'I')).toBeNull()
  })
})

describe('excluir', () => {
  const vazio = { nome: 'Perito', minutos: 0, questoes: 0, erros: 0, cards: 0, bizus: 0, simulados: 0, agendaLigada: false }
  it('lista só o que existe', () => {
    expect(listaDaExclusao(vazio, 1, false)).toEqual(['o edital, com 1 matéria', 'o planejamento e o cronograma'])
  })
  it('estudo, erros, simulados, cards e Bizus, com singular e plural', () => {
    expect(listaDaExclusao({ ...vazio, minutos: 380, questoes: 84, erros: 1, simulados: 2, cards: 12, bizus: 3 }, 7, true)).toEqual([
      'o edital, com 7 matérias',
      'o planejamento e o cronograma',
      '6h20 de estudo e 84 questões',
      '1 erro do caderno',
      '2 simulados',
      '12 cards da Arena e 3 Bizus',
      'o tempo do cronômetro que ainda não foi registrado'
    ])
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
