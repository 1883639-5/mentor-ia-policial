import { describe, expect, it } from 'vitest'
import { diaDaRevisao, opcoesDeRevisao, validarRevisoes } from '../src/index'

describe('revisões marcadas: datas', () => {
  it('EX-108 datas de 24h, 7, 21 e 60 dias', () => {
    expect(opcoesDeRevisao('2026-12-23', '2026-12-23', []).map((o) => o.data)).toEqual(['2026-12-24', '2026-12-30', '2027-01-13', '2027-02-21'])
  })
  it('EX-109 a conta parte do dia do estudo, e a que passou fica desligada', () => {
    expect(opcoesDeRevisao('2026-12-20', '2026-12-23', []).slice(0, 2)).toEqual([
      { dias: 1, data: '2026-12-21', situacao: 'passou' },
      { dias: 7, data: '2026-12-27', situacao: 'livre' }
    ])
  })
  it('data já marcada para o assunto', () => {
    expect(opcoesDeRevisao('2026-12-23', '2026-12-23', ['2026-12-30'])[1]!.situacao).toBe('marcada')
  })
  it('valida o pedido', () => {
    const v = (datas: string[], minutos = 20, marcadas: string[] = []) => validarRevisoes({ datas, minutos }, '2026-12-23', marcadas)
    expect(v(['2026-12-30', '2026-12-24', '2026-12-30'])).toEqual(['2026-12-24', '2026-12-30'])
    expect(v(['2026-12-23', '2027-12-23'])).toHaveLength(2) // hoje e hoje + 365 valem
    expect(() => v(['2026-12-22'])).toThrow('Este dia já passou.')
    expect(() => v(['2027-12-24'])).toThrow('Escolha até um ano à frente.')
    expect(() => v(['2026-12-24'], 20, ['2026-12-24'])).toThrow('Este assunto já tem revisão neste dia.')
    expect(() => v(['2026-12-24'], 25)).toThrow('A revisão dura 5, 10, 15 ou 20 min.')
  })
  it('a não feita passa para hoje; a de hoje ou futura fica no dia dela', () => {
    expect(diaDaRevisao('2026-12-24', '2026-12-26')).toEqual({ dia: '2026-12-26', atrasada: true })
    expect(diaDaRevisao('2026-12-26', '2026-12-26')).toEqual({ dia: '2026-12-26', atrasada: false })
    expect(diaDaRevisao('2027-02-21', '2026-12-26')).toEqual({ dia: '2027-02-21', atrasada: false })
  })
})
