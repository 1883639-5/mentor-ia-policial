import { describe, expect, it } from 'vitest'
import { continuarDe, normalizarAnotacao, temPaginas, type Anotacao } from '../src/index'

const VAZIA = { paginaDe: null, paginaAte: null, paginas: null, observacao: null }
const n = (a: Anotacao, tipo: string | null = 'teoria') => normalizarAnotacao(a, tipo)

describe('6.39 anotação do estudo', () => {
  it('EX-285 de 42 a 57 são 16 páginas; de 10 a 10, uma', () => {
    expect(n({ paginaDe: 42, paginaAte: 57 })).toMatchObject({ paginaDe: 42, paginaAte: 57, paginas: 16 })
    expect(n({ paginaDe: 10, paginaAte: 10 }).paginas).toBe(1)
  })
  it('EX-286 fim antes do começo, ou uma ponta só, é recusado', () => {
    expect(() => n({ paginaDe: 57, paginaAte: 42 })).toThrow('A última página vem antes da primeira.')
    expect(() => n({ paginaDe: 42 })).toThrow('Informe o começo e o fim das páginas.')
    expect(() => n({ paginaAte: 42 })).toThrow('Informe o começo e o fim das páginas.')
  })
  it('EX-287 só a quantidade fica sem começo nem fim', () => expect(n({ paginas: 16 })).toEqual({ ...VAZIA, paginas: 16 }))
  it('EX-288 nada preenchido, e observação só com espaços, é vazio', () => {
    expect(n({})).toEqual(VAZIA)
    expect(normalizarAnotacao(undefined, 'teoria')).toEqual(VAZIA)
    expect(n({ observacao: '  \n ' })).toEqual(VAZIA)
  })
  it('EX-289 observação é aparada e vai até 500', () => {
    expect(n({ observacao: ' parei aqui ' }).observacao).toBe('parei aqui')
    expect(n({ observacao: 'a'.repeat(500) }).observacao).toHaveLength(500)
    expect(() => n({ observacao: 'a'.repeat(501) })).toThrow('A observação passa de 500 caracteres.')
  })
  it('EX-290 no tipo Questões as páginas saem e a observação fica', () => {
    expect(n({ paginaDe: 1, paginaAte: 5, observacao: 'x' }, 'questoes')).toEqual({ ...VAZIA, observacao: 'x' })
    expect(temPaginas(null)).toBe(true)
  })
  it('limites', () => {
    expect(() => n({ paginaDe: 0, paginaAte: 3 })).toThrow('As páginas vão de 1 a 99999.')
    expect(() => n({ paginaDe: 1, paginaAte: 100000 })).toThrow('As páginas vão de 1 a 99999.')
    expect(() => n({ paginas: 10000 })).toThrow('A quantidade de páginas vai de 1 a 9999.')
    expect(() => n({ paginas: 1.5 })).toThrow('A quantidade de páginas vai de 1 a 9999.')
  })
  it('continuar da página seguinte; sem intervalo, não há de onde', () => {
    expect(continuarDe({ paginaAte: 57 })).toBe(58)
    expect(continuarDe({ paginaAte: null })).toBeNull()
  })
})
