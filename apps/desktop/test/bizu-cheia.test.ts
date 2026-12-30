import { describe, expect, it } from 'vitest'
import { passoDeSaida } from '../src/renderer/src/componentes/bizu/cheia'

describe('SPEC 4.8: sair da tela cheia do Bizu', () => {
  it('primeiro o que está por cima, depois a tela cheia, depois o Bizu', () => {
    expect(passoDeSaida({ algoAberto: true, cheia: true })).toBe('fechar_aberto')
    expect(passoDeSaida({ algoAberto: false, cheia: true })).toBe('sair_da_cheia')
    expect(passoDeSaida({ algoAberto: true, cheia: false })).toBe('fechar_aberto')
    expect(passoDeSaida({ algoAberto: false, cheia: false })).toBe('fechar_bizu')
  })
})
