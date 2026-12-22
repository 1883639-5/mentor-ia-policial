// Etapa B, tarefa 10: navegação do calendário (mês, semana e dia). Semana de domingo a sábado.
import { describe, expect, it } from 'vitest'
import { andar, intervaloDaVisao, podeAndar, rotuloDaVisao, visaoInicial } from '../src/renderer/src/calendario'

describe('intervaloDaVisao', () => {
  it('semana: de domingo a sábado', () => {
    expect(intervaloDaVisao('semana', '2026-12-23')).toEqual({ de: '2026-12-20', ate: '2026-12-26' })
    expect(intervaloDaVisao('semana', '2026-12-20')).toEqual({ de: '2026-12-20', ate: '2026-12-26' })
    expect(intervaloDaVisao('semana', '2026-12-26')).toEqual({ de: '2026-12-20', ate: '2026-12-26' })
  })
  it('mês: semanas completas, até 42 dias', () => {
    expect(intervaloDaVisao('mes', '2026-12-20')).toEqual({ de: '2026-11-29', ate: '2027-01-02' })
    const { de, ate } = intervaloDaVisao('mes', '2027-05-10')
    expect(de).toBe('2027-04-25')
    expect(ate).toBe('2027-06-05')
    expect((Date.parse(ate) - Date.parse(de)) / 864e5 + 1).toBeLessThanOrEqual(42)
  })
  it('dia: o próprio dia', () => {
    expect(intervaloDaVisao('dia', '2026-12-23')).toEqual({ de: '2026-12-23', ate: '2026-12-23' })
  })
})

describe('andar', () => {
  it('mês: 31/01 + 1 mês = 28/02 (e vai e volta pelos limites do ano)', () => {
    expect(andar('mes', '2027-01-31', 1)).toBe('2027-02-28')
    expect(andar('mes', '2028-01-31', 1)).toBe('2028-02-29')
    expect(andar('mes', '2026-12-20', 1)).toBe('2027-01-20')
    expect(andar('mes', '2027-01-05', -1)).toBe('2026-12-05')
    expect(andar('mes', '2027-03-31', -1)).toBe('2027-02-28')
  })
  it('semana: 7 dias; dia: 1 dia', () => {
    expect(andar('semana', '2026-12-23', 1)).toBe('2026-12-30')
    expect(andar('semana', '2026-12-23', -1)).toBe('2026-12-16')
    expect(andar('dia', '2026-12-31', 1)).toBe('2027-01-01')
    expect(andar('dia', '2027-01-01', -1)).toBe('2026-12-31')
  })
})

describe('podeAndar', () => {
  const limite = { primeiroDia: '2026-11-23', fim: '2027-01-03' }
  it('não anda antes do primeiro dia nem depois do fim', () => {
    expect(podeAndar('dia', '2026-11-23', -1, limite)).toBe(false)
    expect(podeAndar('dia', '2026-11-24', -1, limite)).toBe(true)
    expect(podeAndar('dia', '2027-01-03', 1, limite)).toBe(false)
    expect(podeAndar('dia', '2027-01-02', 1, limite)).toBe(true)
  })
  it('semana: vale a semana que ainda toca o intervalo', () => {
    expect(podeAndar('semana', '2026-12-01', -1, limite)).toBe(true) // 22 a 28/11 ainda tem o 23/11
    expect(podeAndar('semana', '2026-11-25', -1, limite)).toBe(false) // 15 a 21/11 é toda antes dele
    expect(podeAndar('semana', '2026-12-30', 1, limite)).toBe(true) // 03/01 está na semana de 03/01 a 09/01
    expect(podeAndar('semana', '2027-01-04', 1, limite)).toBe(false)
  })
  it('mês: vale o mês que ainda toca o intervalo', () => {
    expect(podeAndar('mes', '2026-12-20', -1, limite)).toBe(true) // novembro tem o 23/11
    expect(podeAndar('mes', '2026-11-25', -1, limite)).toBe(false)
    expect(podeAndar('mes', '2026-12-20', 1, limite)).toBe(true) // janeiro tem o 03/01
    expect(podeAndar('mes', '2027-01-10', 1, limite)).toBe(false)
  })
})

describe('rotuloDaVisao', () => {
  it('escreve o mês, a semana e o dia em português', () => {
    expect(rotuloDaVisao('mes', '2026-12-20')).toBe('dezembro de 2026')
    expect(rotuloDaVisao('semana', '2026-12-23')).toBe('20/12 a 26/12')
    expect(rotuloDaVisao('dia', '2026-12-20')).toBe('domingo, 20 de dezembro')
  })
})

describe('visão com que o Cronograma abre (SPEC 4.18)', () => {
  it.each([
    [null, 'celular', false, 'dia'],
    [null, 'tablet', false, 'dia'],
    [null, 'tablet', true, 'semana'],
    [null, 'computador', true, 'mes'],
    ['mes', 'celular', false, 'mes'],
    ['xis', 'computador', true, 'mes']
  ] as const)('visão salva %s em %s (larga: %s): %s', (salva, f, larga, v) => expect(visaoInicial(salva, f, larga)).toBe(v))
})
