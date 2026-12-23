import { describe, expect, it } from 'vitest'
import type { Partes } from '@pf/core-engine'
import { andar, mudar, pode, sessoesDe, unidadeSalva, type Conta } from '../src/renderer/src/divisao-tempo'

const ids = ['inf', 'cont', 'penal', 'port', 'rl', 'adm', 'const']
const nomes = ['Informática', 'Contabilidade', 'Penal', 'Português', 'Raciocínio Lógico', 'Administrativo', 'Constitucional']
const conta = (modo: Conta['modo'], base: number[], extra: Partial<Conta> = {}): Conta => ({ modo, blocoMin: 120, linhas: ids.map((id, i) => ({ id, nome: nomes[i]!, s: base[i]! })), ...extra })
const de = (v: number[]): Partes => ({ valores: Object.fromEntries(ids.map((id, i) => [id, v[i]!])), ajustadas: [] })
const V = [16, 11, 5, 5, 4, 2, 2]
const B = [13, 8, 3, 3, 3, 2, 2]
const ciclo = conta('ciclo', V)
const crono = conta('cronograma', B, { maximo: 34 })
const total = (p: Partes) => Object.values(p.valores).reduce((a, x) => a + x, 0)

describe('editar o tempo das matérias', () => {
  it('EX-105: 5 sessões de 2h dão 10h, e só o total muda', () => {
    const { partes } = mudar(ciclo, de(V), 'inf', 'sessoes', '5')
    expect(partes.valores).toEqual({ ...de(V).valores, inf: 20 })
    expect(total(partes)).toBe(49) // 24h30
    expect(partes.ajustadas).toEqual(['inf'])
  })
  it('em %, aceita "40" e "40%", e avisa quando arredonda', () => {
    expect(mudar(ciclo, de(V), 'inf', 'pct', '40%')).toMatchObject({ partes: { valores: { inf: 18 } }, aviso: null })
    expect(mudar(ciclo, de(V), 'inf', 'pct', '37').aviso).toBe('O tempo anda em meias horas: 37% virou 38% (8h30).')
    expect(mudar(crono, de(B), 'inf', 'pct', '40').aviso).toBe('O cronograma anda em blocos inteiros: 40% virou 41% (14 blocos).')
  })
  it('no máximo, diz por quê', () => {
    expect(mudar(ciclo, de(V), 'inf', 'pct', '99').aviso).toBe('O máximo aqui é 87%: cada uma das outras matérias fica com pelo menos 30 min.')
    const curto = conta('cronograma', B, { maximo: 20 })
    const r = mudar(curto, de(B), 'inf', 'blocos', '30')
    expect(r.partes.valores.inf).toBe(20)
    expect(r.aviso).toBe('Informática já está no máximo: 2 blocos por dia.')
  })
  it('quando as outras já estão no máximo, ou no zero, diz por que não desceu', () => {
    const duas: Conta = { ...crono, maximo: 14, linhas: crono.linhas.slice(0, 2) }
    const meio: Partes = { valores: { inf: 14, cont: 14 }, ajustadas: [] }
    expect(mudar(duas, meio, 'inf', 'blocos', '10')).toEqual({ partes: meio, aviso: 'Informática não desce daqui: as outras matérias já estão no máximo de 2 blocos por dia.' })
    expect(mudar(crono, de(B), 'inf', 'blocos', '0')).toMatchObject({ partes: { valores: { inf: 1 } }, aviso: 'O mínimo é 1 bloco.' })
    expect(mudar(ciclo, de(V), 'inf', 'sessoes', '0')).toMatchObject({ partes: { valores: { inf: 1 } }, aviso: 'O mínimo é 30 min.' })
  })
  it('horas aceitam 8h30, 8:30, 8,5 e 9; o quebrado arredonda e avisa', () => {
    for (const t of ['8h30', '8:30', '8,5']) expect(mudar(ciclo, de(V), 'inf', 'horas', t)).toMatchObject({ partes: { valores: { inf: 17 } }, aviso: null })
    expect(mudar(ciclo, de(V), 'inf', 'horas', '9').partes.valores.inf).toBe(18)
    expect(mudar(ciclo, de(V), 'inf', 'horas', '3,7')).toMatchObject({ partes: { valores: { inf: 7 } }, aviso: 'O tempo anda em meias horas: ficou 3h30.' })
    expect(mudar(ciclo, de(V), 'inf', 'horas', '999').partes.valores.inf).toBe(336) // 168h, o limite do banco
  })
  it('texto que não é valor, ou o mesmo valor, não muda nada', () => {
    for (const u of ['pct', 'sessoes', 'horas'] as const)
      for (const t of ['', 'abc', '-5']) expect(mudar(ciclo, de(V), 'inf', u, t)).toEqual({ partes: de(V), aviso: null })
    expect(mudar(ciclo, de(V), 'inf', 'pct', '36')).toEqual({ partes: de(V), aviso: null })
  })
  it('bloco que não é múltiplo de meia hora: n sessões pedidas são n mostradas', () => {
    for (const blocoMin of [80, 150])
      for (const n of [1, 2, 3, 4, 5]) expect(sessoesDe(mudar(conta('ciclo', V, { blocoMin }), de(V), 'inf', 'sessoes', String(n)).partes.valores.inf!, blocoMin)).toBe(n)
  })
  it('− e + andam um passo real', () => {
    expect(andar(ciclo, de(V), 'inf', 'pct', 1).valores.inf).toBe(17)
    expect(total(andar(ciclo, de(V), 'inf', 'pct', 1))).toBe(45)
    expect(andar(ciclo, de(V), 'cont', 'sessoes', 1).valores.cont).toBe(16)
    expect(total(andar(ciclo, de(V), 'inf', 'horas', -1))).toBe(44)
    expect(andar(crono, de(B), 'cont', 'blocos', 1).valores).toMatchObject({ cont: 9 })
  })
  it('− e + desligam nos limites, e com uma matéria só', () => {
    const uma: Conta = { ...ciclo, linhas: [ciclo.linhas[0]!] }
    expect(pode(uma, { valores: { inf: 45 }, ajustadas: [] }, 'inf', 'pct')).toEqual({ descer: false, subir: false })
    expect(mudar(uma, { valores: { inf: 45 }, ajustadas: [] }, 'inf', 'pct', '50').partes.valores.inf).toBe(45)
    expect(pode(ciclo, de([1, 26, 5, 5, 4, 2, 2]), 'inf', 'horas')).toEqual({ descer: false, subir: true })
  })
  it('mais matérias do que blocos: 0 continua possível', () => {
    const poucos = [2, 1, 1, 0, 0, 0, 0]
    const r = andar(conta('cronograma', B, { maximo: 4 }), de(poucos), 'port', 'blocos', 1)
    expect(r.valores.port).toBe(1)
    expect(total(r)).toBe(4)
  })
  // 14 blocos e 7 matérias: a prévia deixa duas com 0, mas há blocos para todas
  const comZero = [6, 4, 2, 1, 1, 0, 0]
  const quatorze = conta('cronograma', B, { maximo: 14 })
  it('uma matéria com 0 não derruba o mínimo das outras quando há blocos para todas', () => {
    const r = mudar(quatorze, de(comZero), 'inf', 'pct', '99')
    expect(r.partes.valores).toEqual(de([8, 1, 1, 1, 1, 1, 1]).valores)
    expect(r.aviso).toBe('O máximo aqui é 58%: cada uma das outras matérias fica com pelo menos 1 bloco.')
  })
  it('− numa matéria com 0 não a faz subir', () => {
    const p = de(comZero)
    expect(andar(quatorze, p, 'const', 'blocos', -1)).toBe(p)
    expect(pode(quatorze, p, 'const', 'blocos')).toEqual({ descer: false, subir: true })
  })
  it('a unidade guardada só vale se existe no modo', () => {
    expect(unidadeSalva('cronograma', 'horas')).toBe('pct')
    expect(unidadeSalva('ciclo', 'horas')).toBe('horas')
    expect(unidadeSalva('ciclo', null)).toBe('pct')
  })
})
