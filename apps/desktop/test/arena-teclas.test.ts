// SPEC 4.6 / 6.36 — o teclado da revisão e o gabarito de cada tipo de card.
import { describe, expect, it } from 'vitest'
import { acaoDaTecla, gabaritoDo, nomeDaResposta, type EstadoDoCard } from '../src/renderer/src/arena-teclas'

const base: EstadoDoCard = { tipo: 'cebraspe', letras: [], marcada: false, revelado: false, podeNotar: false, gravado: false, botaoFocado: false }
const me: EstadoDoCard = { ...base, tipo: 'multipla_escolha', letras: ['A', 'B', 'C', 'D'] }

describe('teclado da revisão', () => {
  it('em Certo ou Errado, C e E respondem, e A não faz nada', () => {
    expect(acaoDaTecla('c', base)).toEqual({ responder: 'C' })
    expect(acaoDaTecla('E', base)).toEqual({ responder: 'E' })
    expect(acaoDaTecla('a', base)).toBeNull()
  })
  it('em múltipla escolha, só as letras que o card tem', () => {
    expect(acaoDaTecla('a', me)).toEqual({ responder: 'A' })
    expect(acaoDaTecla('c', me)).toEqual({ responder: 'C' })
    expect(acaoDaTecla('e', me)).toBeNull()
    expect(acaoDaTecla('e', { ...me, letras: ['A', 'B', 'C', 'D', 'E'] })).toEqual({ responder: 'E' })
  })
  it('depois de marcar, letra não responde de novo', () => {
    expect(acaoDaTecla('a', { ...me, marcada: true })).toBeNull()
    expect(acaoDaTecla('c', { ...base, marcada: true })).toBeNull()
  })
  it('espaço mostra a resposta só em pergunta e resposta, fora de um botão', () => {
    const pr: EstadoDoCard = { ...base, tipo: 'pergunta_resposta' }
    expect(acaoDaTecla(' ', pr)).toEqual({ revelar: true })
    expect(acaoDaTecla(' ', { ...pr, botaoFocado: true })).toBeNull()
    expect(acaoDaTecla(' ', base)).toBeNull()
  })
  it('1 a 4 dão a nota só na hora dela, e Enter passa o card já gravado', () => {
    expect(acaoDaTecla('3', base)).toBeNull()
    expect(acaoDaTecla('3', { ...base, marcada: true, podeNotar: true })).toEqual({ nota: 3 })
    expect(acaoDaTecla('Enter', { ...base, marcada: true, gravado: true })).toEqual({ proximo: true })
    expect(acaoDaTecla('Enter', { ...base, marcada: true, gravado: true, botaoFocado: true })).toBeNull()
  })
})

describe('gabarito', () => {
  it('o da múltipla escolha é a letra do baralho; o do Certo ou Errado, o do card', () => {
    expect(gabaritoDo({ tipo: 'multipla_escolha', gabarito: null, rico: { letra: 'B' } })).toBe('B')
    expect(gabaritoDo({ tipo: 'cebraspe', gabarito: 'E' })).toBe('E')
  })
  it('a letra C da múltipla escolha não é "Certo"', () => {
    expect(nomeDaResposta('multipla_escolha', 'C')).toBe('C')
    expect(nomeDaResposta('cebraspe', 'C')).toBe('Certo')
    expect(nomeDaResposta('cebraspe', 'E')).toBe('Errado')
  })
})
