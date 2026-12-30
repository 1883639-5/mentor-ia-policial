// O cartão do cronômetro: aparece fora do Foco enquanto há o que acompanhar (SPEC 4.3).
import { describe, expect, it } from 'vitest'
import { avisoDoCronometroVisivel } from '../src/renderer/src/aviso-cronometro'

describe('aviso do cronômetro', () => {
  const situacoes = ['parado', 'estudando', 'pausado', 'encerrado', 'descansando', 'esperando'] as const
  it('aparece no estudo, no descanso, no fim do descanso e no fim do regressivo', () => {
    expect(situacoes.filter((s) => avisoDoCronometroVisivel(s, 'briefing'))).toEqual(['estudando', 'encerrado', 'descansando', 'esperando'])
  })
  it('não aparece no Foco, onde o relógio já está na tela', () => {
    expect(situacoes.filter((s) => avisoDoCronometroVisivel(s, 'foco'))).toEqual([])
  })
  it('não fica por cima do registro da bateria que veio do cronômetro', () => {
    expect(avisoDoCronometroVisivel('encerrado', 'bateria', true)).toBe(false)
    expect(avisoDoCronometroVisivel('estudando', 'bateria', false)).toBe(true)
  })
  it('escondido por quem já mostra o tempo', () => expect(avisoDoCronometroVisivel('estudando', 'semana', false, true)).toBe(false))
})
