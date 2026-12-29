import { describe, expect, it } from 'vitest'
import { anotacaoDe, camposDe, contaDoIntervalo, erroDaAnotacao, textoDeCelula, textoPaginas, textoUltima, type CamposDaAnotacao } from '../src/renderer/src/anotacao-textos'

const VAZIA = { paginaDe: null, paginaAte: null, paginas: null, observacao: null }
const campos = (c: Partial<CamposDaAnotacao> = {}): CamposDaAnotacao => ({ modo: 'intervalo', de: '', ate: '', quantas: '', observacao: '', ...c })

describe('SPEC 6.39: os campos da anotação', () => {
  it('parte vazia na forma pedida', () => {
    expect(camposDe(null, 'quantidade')).toEqual(campos({ modo: 'quantidade' }))
    expect(camposDe(VAZIA, 'intervalo')).toEqual(campos())
  })
  it('o que está gravado volta aos campos, na forma em que foi informado', () => {
    expect(camposDe({ paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'x' }, 'quantidade')).toEqual(campos({ de: '42', ate: '57', observacao: 'x' }))
    expect(camposDe({ ...VAZIA, paginas: 16 }, 'intervalo')).toEqual(campos({ modo: 'quantidade', quantas: '16' }))
  })
  it('tudo vazio não vira anotação', () => {
    expect(anotacaoDe(campos(), true)).toBeUndefined()
    expect(anotacaoDe(campos({ observacao: '  ' }), true)).toBeUndefined()
    expect(erroDaAnotacao(campos(), true)).toBeNull()
  })
  it('cada forma manda só o que é dela', () => {
    const tudo = { de: '42', ate: '57', quantas: '9', observacao: 'x' }
    expect(anotacaoDe(campos(tudo), true)).toEqual({ paginaDe: 42, paginaAte: 57, observacao: 'x' })
    expect(anotacaoDe(campos({ ...tudo, modo: 'quantidade' }), true)).toEqual({ paginas: 9, observacao: 'x' })
    expect(anotacaoDe(campos({ modo: 'quantidade', de: '42' }), true)).toBeUndefined()
    expect(anotacaoDe(campos({ quantas: '9' }), true)).toBeUndefined()
  })
  it('EX-295 só o "de" preenchido: diz o que falta, em vez de gravar sem as páginas', () => {
    expect(erroDaAnotacao(campos({ de: '42' }), true)).toBe('Informe o começo e o fim das páginas.')
    expect(anotacaoDe(campos({ de: '42' }), true)).toEqual({ paginaDe: 42, paginaAte: null })
  })
  it('os limites são os da regra', () => {
    expect(erroDaAnotacao(campos({ de: '57', ate: '42' }), true)).toBe('A última página vem antes da primeira.')
    expect(erroDaAnotacao(campos({ modo: 'quantidade', quantas: '0' }), true)).toBe('A quantidade de páginas vai de 1 a 9999.')
  })
  it('sem páginas (tipo Questões), o que foi digitado nelas não dá erro nem vai junto', () => {
    expect(erroDaAnotacao(campos({ de: '42' }), false)).toBeNull()
    expect(anotacaoDe(campos({ de: '42', ate: '57' }), false)).toBeUndefined()
    expect(anotacaoDe(campos({ de: '42', observacao: 'x' }), false)).toEqual({ observacao: 'x' })
  })
  it('a conta ao lado do intervalo', () => {
    expect(contaDoIntervalo(campos())).toEqual({ texto: '', erro: false })
    expect(contaDoIntervalo(campos({ de: '42' }))).toEqual({ texto: 'Falta o fim.', erro: false })
    expect(contaDoIntervalo(campos({ ate: '57' }))).toEqual({ texto: 'Falta o começo.', erro: false })
    expect(contaDoIntervalo(campos({ de: '42', ate: '57' }))).toEqual({ texto: '= 16 páginas', erro: false })
    expect(contaDoIntervalo(campos({ de: '10', ate: '10' }))).toEqual({ texto: '= 1 página', erro: false })
    expect(contaDoIntervalo(campos({ de: '57', ate: '42' }))).toEqual({ texto: 'O fim vem antes do começo.', erro: true })
  })
})

describe('SPEC 6.39: como a anotação aparece', () => {
  it('páginas', () => {
    expect(textoPaginas({ paginaDe: 42, paginaAte: 57, paginas: 16, observacao: null })).toBe('p. 42–57 · 16 páginas')
    expect(textoPaginas({ ...VAZIA, paginas: 16 })).toBe('16 páginas')
    expect(textoPaginas({ ...VAZIA, paginas: 1 })).toBe('1 página')
    expect(textoPaginas({ ...VAZIA, observacao: 'x' })).toBeNull()
  })
  it('da última vez', () => {
    const dia = '2026-12-22'
    expect(textoUltima({ paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'x', dia })).toBe('Da última vez (22/12): parou na p. 57')
    expect(textoUltima({ ...VAZIA, paginas: 16, dia })).toBe('Da última vez (22/12): leu 16 páginas')
    expect(textoUltima({ ...VAZIA, observacao: 'faltam as súmulas', dia })).toBe('Da última vez (22/12): faltam as súmulas')
  })
})

describe('SPEC 6.39: a observação no CSV', () => {
  it('um texto que começa como fórmula não vira fórmula na planilha', () => {
    for (const t of ['- refazer as questões', '=> ver a p. 3', '+ súmulas', '@caderno']) expect(textoDeCelula(t)).toBe(` ${t}`)
    expect(textoDeCelula('faltam 3 - 4 páginas')).toBe('faltam 3 - 4 páginas')
    expect(textoDeCelula(null)).toBe('')
  })
})
