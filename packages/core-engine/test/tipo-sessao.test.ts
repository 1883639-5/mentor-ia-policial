import { describe, expect, it } from 'vitest'
import { NOMES_LINHA, TIPOS_CRONOMETRO, TIPOS_MANUAIS, linhaDoTipo, tempoPorTipo, type TipoSessao } from '../src/index'

// Desenho 2026-12-19, seção 6: tipo de estudo em todo registro
describe('6 Tipo de estudo', () => {
  const s = (tipo: TipoSessao | null, minutos: number, extra: { source?: string; temPlacar?: boolean } = {}) => ({ source: 'manual', tipo, temPlacar: false, minutos, ...extra })

  it('soma por linha, do maior para o menor, com percentual inteiro', () => {
    expect(
      tempoPorTipo([s('teoria', 40), s('teoria', 20), s(null, 30, { temPlacar: true }), s(null, 20, { source: 'arena' }), s(null, 10)]).map((l) => [l.linha, l.minutos, l.pct])
    ).toEqual([
      ['teoria', 60, 50],
      ['questoes', 30, 25],
      ['arena', 20, 17],
      ['sem_tipo', 10, 8]
    ])
  })
  it('sem tempo não há linhas', () => {
    expect(tempoPorTipo([])).toEqual([])
    expect(tempoPorTipo([{ source: 'simulado', tipo: null, temPlacar: true, minutos: 0 }])).toEqual([])
  })
  it('simulado e arena não viram Questões', () => {
    expect(linhaDoTipo({ source: 'simulado', tipo: null, temPlacar: true })).toBe('simulado')
    expect(linhaDoTipo({ source: 'arena', tipo: 'questoes', temPlacar: true })).toBe('arena')
  })
  it('cada linha leva o nome por extenso', () => {
    expect(tempoPorTipo([s('lei_seca', 10)])[0]!.nome).toBe('Lei Seca')
    expect([NOMES_LINHA.reforco, NOMES_LINHA.simulado, NOMES_LINHA.arena, NOMES_LINHA.sem_tipo]).toEqual(['Reforço', 'Simulado', 'Arena', 'Sem tipo'])
  })
  it('o lançamento manual não oferece Questões; o cronômetro oferece, em primeiro', () => {
    expect(TIPOS_MANUAIS).toEqual(['teoria', 'mapeamento', 'lei_seca', 'revisao', 'teste', 'livre', 'reforco'])
    expect(TIPOS_CRONOMETRO).toEqual(['questoes', ...TIPOS_MANUAIS])
  })
})
