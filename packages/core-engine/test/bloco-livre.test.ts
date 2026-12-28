// SPEC 6.20 — a duração do bloco é livre, de 30 min a 24h, de 5 em 5.
import { describe, expect, it } from 'vitest'
import { blocoValido, duracoesDoBloco, tamanhosDoDia } from '../src/index'

describe('6.20 duração livre do bloco', () => {
  it('EX-210 aceita de 30 min a 24h, em múltiplos de 5', () => {
    for (const min of [30, 45, 60, 100, 180, 240, 345, 1440]) expect(blocoValido(min), String(min)).toBe(true)
    for (const min of [0, 25, 62, 90.5, 1445, NaN, -60]) expect(blocoValido(min), String(min)).toBe(false)
  })

  it('EX-211 bloco de 4h num dia de 9h são dois de 4h e um de 1h; num dia de 3h, um bloco com o dia inteiro', () => {
    expect(tamanhosDoDia(540, 240)).toEqual([240, 240, 60])
    expect(tamanhosDoDia(180, 240)).toEqual([180])
  })

  it('EX-211 bloco de 4h: teoria 2h40 e questões 1h20', () => {
    expect(duracoesDoBloco(240, [
      { topicoId: 't', activityType: 'teoria', frac: 2 / 3 },
      { topicoId: 't', activityType: 'questoes', frac: 1 / 3 }
    ])).toEqual([160, 80])
  })
})
