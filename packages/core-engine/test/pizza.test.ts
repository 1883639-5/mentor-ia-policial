import { describe, expect, it } from 'vitest'
import { coresDasMaterias, fatiasDaVolta } from '../src/index'

const s = (disciplinaId: string, minutos: number, status: 'feita' | 'proxima' | 'pendente' = 'pendente') => ({ itemId: `${disciplinaId}-${minutos}-${status}`, disciplinaId, minutos, status })

describe('6.46 ciclo em pizza', () => {
  it('EX-383 o tamanho da fatia é o tempo da sessão, na ordem da volta', () => {
    const f = fatiasDaVolta([s('a', 60, 'feita'), s('b', 60, 'proxima'), s('a', 120)])
    expect(f.map((x) => [x.ini, x.fim])).toEqual([[0, 0.25], [0.25, 0.5], [0.5, 1]])
    expect(f.map((x) => x.status)).toEqual(['feita', 'proxima', 'pendente'])
  })
  it('uma sessão só é a pizza inteira; sem sessão, nada', () => {
    expect(fatiasDaVolta([s('a', 60)])).toMatchObject([{ ini: 0, fim: 1 }])
    expect(fatiasDaVolta([])).toEqual([])
  })
  it('EX-384 a cor segue a ordem do edital, e não a da volta; da nona matéria em diante, sem cor', () => {
    const ordem = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
    expect(coresDasMaterias(['c', 'a'], ordem)).toEqual({ a: 1, c: 2 })
    expect(coresDasMaterias([...ordem].reverse(), ordem)).toMatchObject({ a: 1, h: 8, i: null, j: null })
    // a matéria que saiu da lista vem depois das que estão nela
    expect(coresDasMaterias(['fora', 'b'], ordem)).toEqual({ b: 1, fora: 2 })
  })
})
