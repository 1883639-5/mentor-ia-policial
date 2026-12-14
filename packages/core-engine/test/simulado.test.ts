import { describe, expect, it } from 'vitest'
import { calcularSimulado, type LinhaPlacar } from '../src/index'

const BLOCOS = [
  { id: 'I', itens: 60 },
  { id: 'II', itens: 36 },
  { id: 'III', itens: 24 }
] as const

const linha = (disciplinaId: string, bloco: string, certas: number, erradas: number, brancos: number): LinhaPlacar => ({ disciplinaId, bloco, certas, erradas, brancos })

const EX19: LinhaPlacar[] = [
  linha('portugues', 'I', 10, 3, 2),
  linha('direito-administrativo', 'I', 5, 2, 1),
  linha('direito-constitucional', 'I', 5, 1, 2),
  linha('direito-penal', 'I', 4, 2, 2),
  linha('legislacao-especial', 'I', 3, 1, 1),
  linha('direitos-humanos', 'I', 2, 1, 1),
  linha('rlm', 'I', 4, 1, 1),
  linha('estatistica', 'I', 5, 1, 0),
  linha('informatica', 'II', 18, 10, 8),
  linha('contabilidade', 'III', 10, 6, 8)
]

// SPEC 6.8 — Simulado (placar por disciplina)
describe('6.8 Simulado', () => {
  it('EX-19: placar por bloco e total', () => {
    const r = calcularSimulado(EX19, [...BLOCOS], 120)
    expect(r.erros).toEqual([])
    const b = Object.fromEntries(r.porBloco.map((x) => [x.id, x]))
    expect(b.I).toMatchObject({ certas: 38, erradas: 12, brancos: 10, N: 60, L: 26 })
    expect(b.I!.AL).toBeCloseTo(26 / 60, 10)
    expect(b.II).toMatchObject({ N: 36, L: 8 })
    expect(b.II!.AL).toBeCloseTo(8 / 36, 10)
    expect(b.III).toMatchObject({ N: 24, L: 4 })
    expect(r.total).toMatchObject({ N: 120, L: 38 })
  })

  it('EX-19b: itens anulados não são lançados e a validação aceita N menor', () => {
    const linhas = EX19.map((l) => (l.disciplinaId === 'direito-administrativo' ? linha('direito-administrativo', 'I', 5, 1, 0) : l))
    const r = calcularSimulado(linhas, [...BLOCOS], 120)
    expect(r.erros).toEqual([])
    expect(r.porBloco.find((x) => x.id === 'I')!.N).toBe(58)
  })

  it('bloco com mais itens que o permitido gera erro', () => {
    const linhas = [...EX19, linha('portugues-extra', 'I', 1, 0, 0)]
    const r = calcularSimulado(linhas, [...BLOCOS], 120)
    expect(r.erros).toContain('Bloco I tem 61 itens lançados; o máximo é 60.')
    expect(r.porBloco.find((x) => x.id === 'I')!.excedeu).toBe(true)
  })

  it('disciplina com C + E + B = 0 é ignorada', () => {
    const r = calcularSimulado([linha('portugues', 'I', 0, 0, 0), linha('rlm', 'I', 4, 1, 1)], [...BLOCOS], 120)
    expect(r.porDisciplina.map((d) => d.disciplinaId)).toEqual(['rlm'])
  })

  it('simulado sem nenhum item lançado é inválido', () => {
    const r = calcularSimulado([linha('portugues', 'I', 0, 0, 0)], [...BLOCOS], 120)
    expect(r.erros).toContain('Lance o placar de pelo menos uma disciplina.')
  })
})
