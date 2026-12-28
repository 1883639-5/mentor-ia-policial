// SPEC 6.13 — os quadradinhos do Panorama: os últimos 28 dias, com o que conta (30 min) e o que é da sequência atual.
import { describe, expect, it } from 'vitest'
import { diasRecentes, sequenciaDeEstudo } from '../src/index'

const MIN = { '2026-12-10': 45, '2026-12-11': 29, '2026-12-12': 35, '2026-12-13': 60 }
const de = (r: ReturnType<typeof diasRecentes>, dia: string) => r.find((d) => d.dia === dia)!

describe('6.13 quadradinhos dos últimos dias', () => {
  it('EX-212 são 28, do mais antigo até hoje', () => {
    const r = diasRecentes(MIN, '2026-12-14')
    expect(r).toHaveLength(28)
    expect(r[0]!.dia).toBe('2026-11-17')
    expect(r[27]!.dia).toBe('2026-12-14')
  })

  it('EX-212 com 29 min não conta; com 30, conta', () => {
    const r = diasRecentes({ ...MIN, '2026-12-09': 30 }, '2026-12-14')
    expect(de(r, '2026-12-11').situacao).toBe('nao')
    expect(de(r, '2026-12-09').situacao).toBe('estudado')
    expect(de(r, '2026-12-11').minutos).toBe(29)
  })

  it('EX-212 a sequência atual (12 e 13) se distingue do dia 10; hoje sem estudo não a quebra', () => {
    const r = diasRecentes(MIN, '2026-12-14')
    expect(r.filter((d) => d.situacao === 'sequencia').map((d) => d.dia)).toEqual(['2026-12-12', '2026-12-13'])
    expect(r.filter((d) => d.situacao === 'sequencia')).toHaveLength(sequenciaDeEstudo(MIN, '2026-12-14'))
    expect(de(r, '2026-12-10').situacao).toBe('estudado')
    expect(de(r, '2026-12-14').situacao).toBe('nao')
  })

  it('EX-212 hoje com 30 min entra na sequência', () => {
    expect(de(diasRecentes({ ...MIN, '2026-12-14': 30 }, '2026-12-14'), '2026-12-14').situacao).toBe('sequencia')
  })
})
