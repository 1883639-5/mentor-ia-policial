// SPEC 6.25 — os lendários de 2027: datas, partes e medida.
import { describe, expect, it } from 'vitest'
import { IDS_LENDARIOS, type IdLendario } from '../src/desafios'
import { LENDARIOS, medirLendario } from '../src/lendarios'

const l = (id: IdLendario) => LENDARIOS.find((x) => x.id === id)!
const nada = { minutosPorDia: {}, questoes: 0, simulados: 0 }

describe('6.25 lendários', () => {
  it('são os seis de 2027, na ordem das datas', () => {
    expect(LENDARIOS.map((x) => x.id)).toEqual([...IDS_LENDARIOS])
    expect(LENDARIOS.map((x) => `${x.inicio.slice(5)} ${x.fim.slice(5)}`)).toEqual(['01-10 01-23', '02-06 02-10', '04-01 04-21', '07-01 07-31', '09-01 09-07', '12-20 12-31'])
    expect(LENDARIOS.every((x) => x.inicio.startsWith('2027-') && x.fim.startsWith('2027-'))).toBe(true)
  })

  it('EX-331 Alvorada pede as duas partes', () => {
    const dias = (n: number, min: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2027-01-${10 + i}`, min]))
    expect(medirLendario(l('alvorada-2027'), { ...nada, minutosPorDia: dias(10, 120) }).cumprido).toBe(true)
    const curto = medirLendario(l('alvorada-2027'), { ...nada, minutosPorDia: dias(10, 60) })
    expect(curto.cumprido).toBe(false)
    expect(curto.partes).toEqual([{ feito: 10, alvo: 10, unidade: 'dias' }, { feito: 600, alvo: 1200, unidade: 'min' }])
    expect(medirLendario(l('alvorada-2027'), { ...nada, minutosPorDia: { ...dias(9, 133), '2027-01-19': 29 } }).partes[0]!.feito).toBe(9)
  })

  it('EX-332 Sete de setembro pede 7 dias seguidos com 1h', () => {
    const semana = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`2027-09-0${i + 1}`, 60]))
    expect(medirLendario(l('setembro-2027'), { ...nada, minutosPorDia: semana }).cumprido).toBe(true)
    expect(medirLendario(l('setembro-2027'), { ...nada, minutosPorDia: { ...semana, '2027-09-04': 59 } }).partes[0]!.feito).toBe(3)
  })

  it('o que é de fora das datas não conta', () => {
    expect(medirLendario(l('setembro-2027'), { ...nada, minutosPorDia: { '2027-08-31': 90, '2027-09-08': 90 } }).partes[0]!.feito).toBe(0)
  })

  it('questões e simulado são partes como as outras', () => {
    expect(medirLendario(l('inverno-2027'), { ...nada, questoes: 1000 })).toEqual({ partes: [{ feito: 1000, alvo: 1000, unidade: 'questões' }], cumprido: true })
    const dez = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2027-12-${20 + i}`, 30]))
    expect(medirLendario(l('guarda-2027'), { ...nada, minutosPorDia: dez }).cumprido).toBe(false)
    expect(medirLendario(l('guarda-2027'), { ...nada, minutosPorDia: dez, simulados: 1 }).cumprido).toBe(true)
  })
})
