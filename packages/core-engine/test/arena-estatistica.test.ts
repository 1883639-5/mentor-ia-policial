import { describe, expect, it } from 'vitest'
import { contasDaArena, type RespostaDaArena } from '../src'

const ce = (cardId: string, hora: string, certa: boolean, o: Partial<RespostaDaArena> = {}): RespostaDaArena => ({
  cardId, tipo: 'cebraspe', dia: '2026-12-28', em: `2026-12-28T${hora}:00.000Z`, certa, nota: certa ? 3 : 1, ms: 60_000, foraDaConta: false, ...o
})

describe('SPEC 6.36: contas da estatística da Arena', () => {
  it('EX-229: errou e depois acertou no dia → um erro', () =>
    expect(contasDaArena([ce('x', '10:05', true), ce('x', '10:00', false)])).toMatchObject({ respostas: 2, avaliadas: 1, acerto: 0 }))
  it('em outro dia conta de novo', () =>
    expect(contasDaArena([ce('x', '10:00', false), ce('x', '10:00', true, { dia: '2026-12-29', em: '2026-12-29T10:00:00.000Z' })])).toMatchObject({ avaliadas: 2, acerto: 0.5 }))
  it('EX-230: 3 respostas fora da conta saem do acerto, e o tempo fica', () =>
    expect(contasDaArena([...['10:00', '10:01', '10:02'].map((h) => ce('x', h, false, { foraDaConta: true })), ce('y', '11:00', true)])).toMatchObject({ respostas: 4, avaliadas: 1, acerto: 1, minutos: 4 }))
  it('múltipla escolha entra no acerto', () => expect(contasDaArena([ce('m', '10:00', true, { tipo: 'multipla_escolha' })])).toMatchObject({ avaliadas: 1, acerto: 1 }))
  it('pergunta e resposta fica à parte', () => {
    const pr = (cardId: string, nota: 1 | 2 | 3 | 4) => ce(cardId, '10:00', true, { tipo: 'pergunta_resposta', certa: null, nota })
    expect(contasDaArena([pr('p', 1), pr('q', 3)])).toMatchObject({ respostas: 2, avaliadas: 0, acerto: null, autoavaliadas: { respostas: 2, lembradas: 1 } })
  })
  it('com dúvida é a parte das respostas dadas com nota 2', () => expect(contasDaArena([ce('x', '10:00', true, { nota: 2 }), ce('y', '10:01', true)]).comDuvida).toBe(0.5))
  it('o card esquecido aberto conta no máximo 2 minutos', () => expect(contasDaArena([ce('x', '10:00', true, { ms: 3_600_000 })]).minutos).toBe(2))
  it('sem resposta nenhuma', () => expect(contasDaArena([])).toEqual({ respostas: 0, acerto: null, comDuvida: null, minutos: 0, avaliadas: 0, autoavaliadas: { respostas: 0, lembradas: 0 } }))
})

describe('SPEC 6.36: card que mudou de tipo ao importar de novo', () => {
  it('cada resposta conta de um lado só: o de como foi respondida', () => {
    const corrigida = ce('a', '10:00', false, { tipo: 'pergunta_resposta', nota: 1 })
    const autoavaliada = ce('b', '10:00', true, { tipo: 'cebraspe', certa: null, nota: 3 })
    const c = contasDaArena([corrigida, autoavaliada])
    expect(c.avaliadas).toBe(1)
    expect(c.autoavaliadas).toEqual({ respostas: 1, lembradas: 1 })
  })
})
