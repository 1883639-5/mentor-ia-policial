import { describe, expect, it } from 'vitest'
import { avaliarReforco, fundirReforco, juntarReforcos, estadoReforco, reforcosDoSimulado, inicioDaProximaSemanaUTC, PARAMETROS_PADRAO } from '../src/index'

const P = PARAMETROS_PADRAO
const H = 3_600_000
const CRIADO = '2026-12-14T13:00:00.000Z' // 14/12 10:00 em São Paulo
const mais = (iso: string, horas: number) => new Date(Date.parse(iso) + horas * H).toISOString()

// SPEC 6.2 — Reforços
describe('6.2 Reforços', () => {
  it('EX-04: Português AL 50% → Leve, 15 min, 96 h, carmesim nas últimas 24 h', () => {
    const r = avaliarReforco({ N: 20, AL: 10 / 20, w: 0.15 }, P)
    expect(r).toEqual({ nivel: 'leve', gapPp: expect.closeTo(10, 10), promovido: false })
    const f = fundirReforco(null, 'leve', CRIADO)
    expect(f).toEqual({ nivel: 'leve', duracaoMin: 15, expiresAt: '2026-12-18T13:00:00.000Z' })
    expect(estadoReforco(f.expiresAt, '2026-12-17T12:59:00.000Z').expirando).toBe(false)
    expect(estadoReforco(f.expiresAt, '2026-12-17T13:01:00.000Z').expirando).toBe(true)
  })

  it('EX-05: Contabilidade AL 20% → Intenso (já é o máximo), 30 min, 48 h', () => {
    const r = avaliarReforco({ N: 20, AL: 4 / 20, w: 0.2 }, P)
    expect(r).toMatchObject({ nivel: 'intenso', promovido: false })
    expect(fundirReforco(null, 'intenso', CRIADO)).toEqual({ nivel: 'intenso', duracaoMin: 30, expiresAt: mais(CRIADO, 48) })
  })

  it('EX-06: Informática AL 40% → Médio promovido a Intenso pelo peso 0,30', () => {
    expect(avaliarReforco({ N: 15, AL: 6 / 15, w: 0.3 }, P)).toMatchObject({ nivel: 'intenso', promovido: true })
  })

  it('EX-07a: Médio aberto (50 h) + novo Leve → continua Médio e o prazo', () => {
    const aberto = { nivel: 'medio' as const, duracaoMin: 20, expiresAt: mais(CRIADO, 50) }
    expect(fundirReforco(aberto, 'leve', CRIADO)).toEqual(aberto)
  })

  it('EX-07b: Médio aberto (50 h) + novo Intenso → Intenso, 30 min, 48 h', () => {
    const aberto = { nivel: 'medio' as const, duracaoMin: 20, expiresAt: mais(CRIADO, 50) }
    expect(fundirReforco(aberto, 'intenso', CRIADO)).toEqual({ nivel: 'intenso', duracaoMin: 30, expiresAt: mais(CRIADO, 48) })
  })

  it('EX-07b (N mínimo): N = 8 e AL 0% → nenhum reforço', () => {
    expect(avaliarReforco({ N: 8, AL: 0, w: 0.3 }, P)).toBeNull()
  })

  it('AL na régua ou acima → nenhum reforço', () => {
    expect(avaliarReforco({ N: 20, AL: 0.6, w: 0.3 }, P)).toBeNull()
  })

  it('limites do gap: 15 é Leve, 30 é Médio, acima de 30 é Intenso', () => {
    expect(avaliarReforco({ N: 20, AL: 0.45, w: 0 }, P)!.nivel).toBe('leve')
    expect(avaliarReforco({ N: 20, AL: 0.3, w: 0 }, P)!.nivel).toBe('medio')
    expect(avaliarReforco({ N: 20, AL: 0.25, w: 0 }, P)!.nivel).toBe('intenso')
  })

  it('estado: expirado depois do prazo e horas restantes', () => {
    const e = estadoReforco('2026-12-15T03:00:00.000Z', '2026-12-14T13:00:00.000Z')
    expect(e).toEqual({ horasRestantes: 14, expirando: true, noBriefing: true, expirado: false })
    expect(estadoReforco('2026-12-15T03:00:00.000Z', '2026-12-15T03:00:00.000Z').expirado).toBe(true)
  })
})

// SPEC 6.8 — reforços gerados pelo simulado
describe('6.8 Reforços do simulado', () => {
  it('o prazo conta a partir da segunda-feira seguinte, 00:00 em São Paulo', () => {
    expect(inicioDaProximaSemanaUTC('2026-12-14T13:00:00.000Z')).toBe('2026-12-21T03:00:00.000Z')
    expect(inicioDaProximaSemanaUTC('2026-12-20T23:00:00.000Z')).toBe('2026-12-21T03:00:00.000Z')
  })

  it('EX-19: só disciplinas com N ≥ 8 e AL < régua; Raciocínio Lógico (N 6) fica de fora', () => {
    const disc = [
      ['portugues', 10, 3, 2, 0.15],
      ['direito-administrativo', 5, 2, 1, 0.07],
      ['direito-constitucional', 5, 1, 2, 0.07],
      ['direito-penal', 4, 2, 2, 0.08],
      ['legislacao-especial', 3, 1, 1, 0.05],
      ['direitos-humanos', 2, 1, 1, 0.03],
      ['rlm', 4, 1, 1, 0.05],
      ['estatistica', 5, 1, 0, 0.05],
      ['informatica', 18, 10, 8, 0.3],
      ['contabilidade', 10, 6, 8, 0.2]
    ] as const
    const r = reforcosDoSimulado(
      disc.map(([disciplinaId, c, e, b, w]) => ({ disciplinaId, N: c + e + b, AL: (c - e) / (c + e + b), w })),
      P
    )
    expect(Object.fromEntries(r.map((x) => [x.disciplinaId, x.nivel]))).toEqual({
      portugues: 'leve',
      'direito-administrativo': 'medio',
      'direito-constitucional': 'leve',
      'direito-penal': 'intenso',
      informatica: 'intenso',
      contabilidade: 'intenso'
    })
  })
})

describe('SPEC 6.2 — o reforço é a soma do que cada bateria pediu', () => {
  const leve = { nivel: 'leve', duracaoMin: 15, expiresAt: '2026-12-18T13:00:00.000Z' } as const
  const intenso = { nivel: 'intenso', duracaoMin: 30, expiresAt: '2026-12-17T13:00:00.000Z' } as const

  it('fica o maior nível, a duração dele e o menor prazo', () => {
    expect(juntarReforcos([leve, intenso])).toEqual(intenso)
    expect(juntarReforcos([{ ...leve, expiresAt: '2026-12-16T13:00:00.000Z' }, intenso])).toEqual({ ...intenso, expiresAt: '2026-12-16T13:00:00.000Z' })
  })

  it('tirando um pedido, sobra o dos outros', () => {
    expect(juntarReforcos([leve])).toEqual(leve)
  })

  it('no mesmo nível fica a maior duração', () => {
    expect(juntarReforcos([intenso, { ...intenso, duracaoMin: 45 }]).duracaoMin).toBe(45)
  })
})
