// Etapa B, tarefa 10: navegação do calendário (mês, semana e dia). Semana de domingo a sábado.
import { describe, expect, it } from 'vitest'
import type { DiaCal, EntradaCal } from '@pf/core-engine'
import { andar, fimDaNavegacao, intervaloDaVisao, podeAndar, rotuloDaVisao, visaoInicial } from '../src/renderer/src/calendario'
import { diaSoltavel, diaVazio, naoCumprida, situacaoTexto } from '../src/renderer/src/componentes/calendario/entrada'
import type { Calendario } from '../src/shared/canais'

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

describe('revisões marcadas no calendário', () => {
  const dia = (d: Partial<DiaCal>): DiaCal => ({ data: '2027-02-21', estado: 'futuro', noCronograma: false, entradas: [], previstoMin: 0, revisoesMin: 0, feitoMin: 0, disponivelMin: 240, ...d }) as DiaCal
  const revisao = { marcada: true, situacao: 'atrasado', eraDe: '2026-12-24', feitoMin: 0 } as EntradaCal
  const cal = { primeiroDia: '2026-11-23' } as Calendario

  it('uma marcada solta em qualquer dia de hoje em diante; um bloco, só dentro do cronograma', () => {
    expect(diaSoltavel(dia({}), true)).toBe(true)
    expect(diaSoltavel(dia({}), false)).toBe(false)
    expect(diaSoltavel(dia({ estado: 'passado' }), true)).toBe(false)
  })
  it('a atrasada diz de que dia era, sem contar como não cumprida', () => {
    expect(situacaoTexto(revisao)).toBe('atrasada, era 24/12')
    expect(naoCumprida(revisao)).toBe(false)
  })
  it('o dia só com revisão não está vazio', () => {
    expect(diaVazio(dia({}), cal)).toBe(true)
    expect(diaVazio(dia({ entradas: [revisao] }), cal)).toBe(false)
  })
  it('a navegação alcança a última revisão, além do fim do cronograma', () => {
    expect(fimDaNavegacao('2027-01-03', '2027-02-21', '2026-12-23')).toBe('2027-02-21')
    expect(fimDaNavegacao('2027-01-03', '2026-12-24', '2026-12-23')).toBe('2027-01-03')
    expect(fimDaNavegacao(null, null, '2026-12-23')).toBe('2026-12-23')
  })
})
