import { describe, expect, it } from 'vitest'
import type { LeituraCronometro, SituacaoCronometro } from '@pf/core-engine'
import { partesDoRelogio, rotuloDoMostrador, tempoFalado } from '../src/renderer/src/cronometro'

const leitura = (situacao: SituacaoCronometro, mostradorSeg: number): LeituraCronometro => ({ situacao, mostradorSeg, estudadoMs: 0, fracao: 0, rodada: 1, desde: null })

describe('o que o mostrador diz (6.30)', () => {
  it('tempo por extenso', () => {
    expect([0, 61, 1476, 4500, 3605, 3661].map(tempoFalado)).toEqual([
      '0 segundos',
      '1 minuto e 1 segundo',
      '24 minutos e 36 segundos',
      '1 hora e 15 minutos',
      '1 hora e 5 segundos',
      '1 hora, 1 minuto e 1 segundo'
    ])
  })
  it('o nome do mostrador em cada caso', () => {
    expect(rotuloDoMostrador(leitura('estudando', 1476), 'livre')).toBe('24 minutos e 36 segundos')
    expect(rotuloDoMostrador(leitura('estudando', 1476), 'regressivo')).toBe('Faltam 24 minutos e 36 segundos')
    expect(rotuloDoMostrador(leitura('descansando', 180), 'pomodoro')).toBe('Descanso, faltam 3 minutos')
    expect(rotuloDoMostrador(leitura('encerrado', 0), 'regressivo')).toBe('Tempo encerrado')
    expect(rotuloDoMostrador(leitura('esperando', 0), 'pomodoro')).toBe('Descanso encerrado')
  })
  it('os grupos do relógio: a hora só aparece quando existe', () => {
    expect(partesDoRelogio(4500)).toEqual(['1', '15', '00'])
    expect(partesDoRelogio(1476)).toEqual(['24', '36'])
    expect(partesDoRelogio(36000)).toEqual(['10', '00', '00'])
  })
})
