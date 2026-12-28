import { describe, expect, it } from 'vitest'
import { novosDoBaralho, type AssuntoLiberado } from '../src'

const n = (k: string, q: number) => Array.from({ length: q }, (_, i) => `${k}${i + 1}`)
const assunto = (id: string, ultimoEm: string, hoje: boolean, q: number): AssuntoLiberado => ({ id, ultimoEm, hoje, porVer: n(id, q) })
const A210 = assunto('a', '2026-12-28T10:00:00.000Z', true, 210)

describe('SPEC 6.36: novos do dia', () => {
  it('EX-221: um assunto, 210 por ver → 20 dele, na ordem', () => expect(novosDoBaralho([A210], 20)).toEqual(n('a', 20)))
  it('EX-222: dois hoje → 10 de cada, alternados, a partir do mais recente', () => {
    const r = novosDoBaralho([A210, assunto('b', '2026-12-28T12:00:00.000Z', true, 30)], 20)
    expect(r.slice(0, 4)).toEqual(['b1', 'a1', 'b2', 'a2'])
    expect(r.filter((x) => x.startsWith('a'))).toHaveLength(10)
  })
  it('EX-223: 6 do de hoje e 14 do de ontem', () =>
    expect(novosDoBaralho([assunto('o', '2026-12-27T12:00:00.000Z', false, 50), assunto('h', '2026-12-28T12:00:00.000Z', true, 6)], 20)).toEqual([...n('h', 6), ...n('o', 14)]))
  it('EX-224: já viu 8 → no máximo 12', () => expect(novosDoBaralho([A210], 12)).toHaveLength(12))
  it('EX-225: nada liberado → nenhum', () => expect(novosDoBaralho([], 20)).toEqual([]))
  it('os de outros dias vão um assunto por vez, do mais recente para o mais antigo', () =>
    expect(novosDoBaralho([assunto('x', '2026-12-01T12:00:00.000Z', false, 9), assunto('y', '2026-12-20T12:00:00.000Z', false, 3)], 5)).toEqual(['y1', 'y2', 'y3', 'x1', 'x2']))
  it('um dos de hoje acaba antes: o outro segue', () =>
    expect(novosDoBaralho([assunto('a', '2026-12-28T12:00:00.000Z', true, 1), assunto('b', '2026-12-28T11:00:00.000Z', true, 9)], 4)).toEqual(['a1', 'b1', 'b2', 'b3']))
  it('sem vaga, nenhum', () => {
    expect(novosDoBaralho([A210], 0)).toEqual([])
    expect(novosDoBaralho([A210], -3)).toEqual([])
  })
})
