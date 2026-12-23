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
})
