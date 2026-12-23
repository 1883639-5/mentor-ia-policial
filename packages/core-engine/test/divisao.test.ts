import { describe, expect, it } from 'vitest'
import { ajustarParte, porcentagens, repartir, type Partes } from '../src/index'

const ids = ['inf', 'cont', 'penal', 'port', 'rl', 'adm', 'const']
const volta = [16, 11, 5, 5, 4, 2, 2] // meias horas: 480, 330, 150, 150, 120, 60 e 60 min
const itens = ids.map((id, i) => ({ id, s: volta[i]! }))
const partes = (v: number[], ajustadas: string[] = []): Partes => ({ valores: Object.fromEntries(ids.map((id, i) => [id, v[i]!])), ajustadas })
const lista = (p: Partes) => ids.map((id) => p.valores[id]!)
const soma = (v: number[]) => v.reduce((a, x) => a + x, 0)

describe('divisão do tempo entre as matérias (SPEC 6.16 e 6.17)', () => {
  it('EX-102: 480, 330, 150, 150, 120, 60 e 60 min somam 100%', () => {
    expect(porcentagens([480, 330, 150, 150, 120, 60, 60])).toEqual([36, 25, 11, 11, 9, 4, 4])
  })
  it('EX-103: 13, 8, 3, 3, 3, 2 e 2 blocos somam 100%', () => {
    expect(porcentagens([13, 8, 3, 3, 3, 2, 2])).toEqual([38, 23, 9, 9, 9, 6, 6])
  })
  it('EX-104: Informática em 40% leva 9h e as outras dividem 13h30', () => {
    const antes = partes(volta)
    const r = ajustarParte({ itens, partes: antes, id: 'inf', passos: 18, minimo: 1 })
    expect(lista(r)).toEqual([18, 10, 5, 4, 4, 2, 2])
    expect(r.ajustadas).toEqual(['inf'])
    expect(antes).toEqual(partes(volta))
  })
  it('as já ajustadas ficam, e só as outras cedem', () => {
    const r = ajustarParte({ itens, partes: partes([18, 10, 5, 4, 4, 2, 2], ['inf']), id: 'cont', passos: 12, minimo: 1 })
    expect(r.valores.inf).toBe(18)
    expect(r.valores.cont).toBe(12)
    expect(soma(lista(r))).toBe(45)
    expect(new Set(r.ajustadas)).toEqual(new Set(['inf', 'cont']))
  })
  it('EX-106: com todas ajustadas, os ajustes anteriores são soltos', () => {
    const r = ajustarParte({ itens, partes: partes(volta, ids), id: 'inf', passos: 18, minimo: 1 })
    expect(lista(r)).toEqual([18, 10, 5, 4, 4, 2, 2])
    expect(r.ajustadas).toEqual(['inf'])
  })
  it('o pedido grande demais para no máximo, com um passo para cada outra', () => {
    expect(lista(ajustarParte({ itens, partes: partes(volta), id: 'inf', passos: 45, minimo: 1 }))).toEqual([39, 1, 1, 1, 1, 1, 1])
  })
  it('`maximo` segura a matéria mexida e as que recebem', () => {
    const tres = [{ id: 'a', s: 3 }, { id: 'b', s: 2 }, { id: 'c', s: 1 }]
    const p: Partes = { valores: { a: 6, b: 4, c: 2 }, ajustadas: [] }
    expect(ajustarParte({ itens: tres, partes: p, id: 'a', passos: 11, minimo: 1, maximo: 8 }).valores.a).toBe(8)
    expect(ajustarParte({ itens: tres, partes: p, id: 'a', passos: 1, minimo: 1, maximo: 6 }).valores).toEqual({ a: 1, b: 6, c: 5 })
  })
  it('mais matérias do que blocos: aceita 0 e nunca fica negativo', () => {
    const r = ajustarParte({ itens, partes: partes([2, 1, 1, 0, 0, 0, 0]), id: 'port', passos: 2, minimo: 0 })
    expect(r.valores.port).toBe(2)
    expect(soma(lista(r))).toBe(4)
    expect(Math.min(...lista(r))).toBe(0)
  })
  it('prioridade 0 não vira NaN', () => {
    expect(repartir(4, [0, 0])).toEqual([2, 2])
    expect(porcentagens([0, 0])).toEqual([0, 0])
    const zero = ids.map((id) => ({ id, s: 0 }))
    expect(soma(lista(ajustarParte({ itens: zero, partes: partes(volta), id: 'inf', passos: 18, minimo: 1 })))).toBe(45)
  })
  it('uma matéria só fica com tudo', () => {
    const p: Partes = { valores: { inf: 45 }, ajustadas: [] }
    expect(ajustarParte({ itens: [itens[0]!], partes: p, id: 'inf', passos: 10, minimo: 1 }).valores).toEqual({ inf: 45 })
  })
})
