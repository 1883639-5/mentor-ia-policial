import { describe, expect, it } from 'vitest'
import { registrosDoDia } from '../src/renderer/src/sessoes'
import type { SessaoListada } from '../src/shared/canais'

const sessao = (o: Partial<SessaoListada>): SessaoListada => ({
  id: '1',
  source: 'manual',
  disciplina: 'Informática',
  disciplinaId: 'informatica',
  iniciadaEm: '2026-12-19T11:00:00.000Z',
  duracaoMin: 30,
  certas: null,
  erradas: null,
  brancos: null,
  formato: 'ce',
  simuladoId: null,
  simuladoTitulo: null,
  tipo: null,
  ...o
})
const detalhe = (o: Partial<SessaoListada>) => registrosDoDia([sessao(o)])[0]!.detalhe
const placar = { certas: 8, erradas: 2, brancos: 0 }

// Desenho 2026-12-19, seção 6: cada registro do dia diz o tipo de estudo
describe('6 Sessão de hoje', () => {
  it('sem placar, o detalhe é o tipo', () => {
    expect(detalhe({ tipo: 'lei_seca' })).toBe('Lei Seca')
    expect(detalhe({ tipo: 'reforco' })).toBe('Reforço')
  })
  it('sessão antiga sem tipo continua como Cronômetro, e a Arena diz Arena', () => {
    expect(detalhe({ tipo: null })).toBe('Cronômetro')
    expect(detalhe({ tipo: null, source: 'arena' })).toBe('Arena')
  })
  it('com placar, questões são Bateria e os outros tipos levam o próprio nome', () => {
    expect(detalhe({ ...placar, tipo: 'questoes' })).toBe('Bateria 8 C · 2 E · 0 B')
    expect(detalhe({ ...placar, tipo: null })).toBe('Bateria 8 C · 2 E · 0 B')
    expect(detalhe({ ...placar, tipo: 'teste' })).toBe('Teste 8 C · 2 E · 0 B')
    expect(detalhe({ ...placar, tipo: 'reforco' })).toBe('Reforço 8 C · 2 E · 0 B')
  })
})
