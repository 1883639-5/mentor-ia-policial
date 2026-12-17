// O cartão "Cronômetro ativo" (prévia caderno-cronometro/c1): só aparece com o tempo correndo e fora do Foco.
import { describe, expect, it } from 'vitest'
import { avisoDoCronometroVisivel } from '../src/renderer/src/aviso-cronometro'

describe('aviso do cronômetro', () => {
  it('aparece com o tempo correndo em qualquer tela que não seja o Foco', () => {
    for (const tela of ['briefing', 'semana', 'paineis', 'bateria', 'config'] as const) expect(avisoDoCronometroVisivel({ correndoDesde: 1000 }, tela)).toBe(true)
  })
  it('não aparece no Foco, onde o relógio já está na tela', () => {
    expect(avisoDoCronometroVisivel({ correndoDesde: 1000 }, 'foco')).toBe(false)
  })
  it('não aparece com o cronômetro pausado ou parado', () => {
    expect(avisoDoCronometroVisivel({ correndoDesde: null }, 'briefing')).toBe(false)
  })
})
