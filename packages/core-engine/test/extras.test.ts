// Matérias extras (desenho de 2026-12-26, seção 6): a fatia do tempo que vai para as matérias fora do edital.
import { describe, expect, it } from 'vitest'
import { blocosPorMateria, chaveDoNome, distribuirBlocos, dividirComFatia, gerarMeta, PARAMETROS_PADRAO, pesosComFatia } from '../src/index'

const P = PARAMETROS_PADRAO
const DISC = [
  { id: 'informatica', w: 0.3, nivel: 2 },
  { id: 'contabilidade', w: 0.2, nivel: 1 },
  { id: 'portugues', w: 0.15, nivel: 3 },
  { id: 'direito', w: 0.35, nivel: 3 }
]
const ap = { id: 'ap', w: 0.15, nivel: 1, extra: true }
const dt = { id: 'dt', w: 0.15, nivel: 3, extra: true }

describe('matérias extras: a fatia do tempo', () => {
  it('EX-174 duas extras com 20%: ficam com 3 de 15', () =>
    expect(dividirComFatia(15, [...DISC, ap, dt], 20)).toEqual({ informatica: 4, contabilidade: 3, portugues: 1, direito: 4, ap: 2, dt: 1 }))
  it('EX-175 uma extra com 20%: as do edital não mudam', () =>
    expect(dividirComFatia(15, [...DISC, ap], 20)).toEqual({ informatica: 4, contabilidade: 3, portugues: 1, direito: 4, ap: 3 }))
  it('EX-176 nenhuma extra: igual ao EX-11', () => expect(dividirComFatia(15, DISC, 20)).toEqual(distribuirBlocos(15, DISC)))
  it('EX-177 só extras: a fatia não entra na conta', () => expect(dividirComFatia(10, [ap, dt], 20)).toEqual({ ap: 6, dt: 4 }))
  it('EX-184 32 blocos com 20%: 6 para as extras, sejam duas ou três', () => {
    const soma = (xs: typeof DISC) => {
      const r = dividirComFatia(32, [...DISC, ...xs], 20)
      return xs.reduce((a, x) => a + r[x.id]!, 0)
    }
    expect(soma([ap, dt])).toBe(6)
    expect(soma([ap, dt, { ...dt, id: 'crim' }])).toBe(6)
  })
  it('sobra ao menos 1 bloco de cada lado quando há 2 ou mais', () => {
    expect(dividirComFatia(2, [DISC[0]!, ap], 5)).toEqual({ informatica: 1, ap: 1 })
    expect(dividirComFatia(1, [DISC[0]!, ap], 50)).toEqual({ informatica: 1, ap: 0 })
  })
  it('sem blocos, todas ficam com 0', () => expect(dividirComFatia(0, [DISC[0]!, ap], 20)).toEqual({ informatica: 0, ap: 0 }))
  it('o que passa do máximo de um grupo vai para o outro', () => {
    expect(dividirComFatia(20, [DISC[0]!, ap], 20, P, 10)).toEqual({ informatica: 10, ap: 10 })
    expect(dividirComFatia(10, [DISC[0]!, DISC[1]!, ap], 50, P, 4)).toMatchObject({ ap: 4 })
  })
  it('tempo demais para os dois grupos: cada matéria para no máximo', () =>
    expect(dividirComFatia(30, [DISC[0]!, ap, dt], 20, P, 8)).toEqual({ informatica: 8, ap: 8, dt: 8 }))
  it('dentro do grupo, ninguém passa do máximo', () =>
    expect(dividirComFatia(20, [...DISC, ap, dt], 50, P, 5)).toMatchObject({ ap: 5, dt: 5 }))
})

describe('matérias extras: pesos', () => {
  it('pesosComFatia: a soma das extras é φ do total', () => {
    const s = new Map(pesosComFatia([...DISC, ap, dt], 20).map((x) => [x.id, x.s]))
    const extras = s.get('ap')! + s.get('dt')!
    expect(extras / [...s.values()].reduce((a, x) => a + x, 0)).toBeCloseTo(0.2, 9)
  })
  it('pesosComFatia: s(d) do edital não muda, e a ordem é a recebida', () => {
    const s = pesosComFatia([ap, ...DISC, dt], 20)
    expect(s.map((x) => x.id)).toEqual(['ap', ...DISC.map((d) => d.id), 'dt'])
    expect(s.slice(1, 5)).toEqual(pesosComFatia(DISC, 20))
    expect(s[0]!.s / s[5]!.s).toBeCloseTo(1.5, 9) // fatorNivel: nível 1 sobre nível 3
  })
  it('pesosComFatia: só extras dividem pelo fatorNivel', () =>
    expect(pesosComFatia([ap, dt], 20)).toEqual([{ id: 'ap', s: 1.5 }, { id: 'dt', s: 1 }]))
})

describe('matérias extras: blocosPorMateria e gerarMeta', () => {
  const todas = [...DISC, ap, dt]
  const zeros = Object.fromEntries(todas.map((d) => [d.id, 0]))

  it('sem ajuste, vale a fatia pedida; sem fatia, 20%', () => {
    expect(blocosPorMateria(15, todas, undefined, P, Infinity, 40)).toEqual(dividirComFatia(15, todas, 40))
    expect(blocosPorMateria(15, todas, undefined)).toEqual(dividirComFatia(15, todas, 20))
  })
  it('o ajuste da pessoa ganha da fatia', () => {
    const pesos = { informatica: 3, contabilidade: 3, portugues: 3, direito: 3, ap: 1, dt: 2 }
    expect(blocosPorMateria(15, todas, pesos, P, Infinity, 50)).toEqual(pesos)
  })
  it('gerarMeta com o que falta todo em 0 cai na divisão por peso, com a fatia', () => {
    const m = gerarMeta({ semanaInicio: '2026-12-14', aPartirDe: '2026-12-14', disponibilidade: [150, 150, 150, 150, 150, 270, 180], disciplinas: todas, reforcos: [], topicos: [], semanasDeUso: 1, pesosBlocos: zeros, fatiaExtras: 40 })
    expect(m.n).toBeGreaterThan(10)
    expect(m.porDisciplina).toEqual(dividirComFatia(m.n, todas, 40))
  })
})

describe('matérias extras: nome', () => {
  it('chaveDoNome junta acento, maiúscula e espaço', () => expect(chaveDoNome('  Língua   PORTUGUESA ')).toBe('lingua portuguesa'))
})
