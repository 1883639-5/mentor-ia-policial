// SPEC 6.4, 6.16 e 6.20 — cronograma de 7 a 30 dias: matéria em sequência no dia e trechos de 7 dias.
import { describe, expect, it } from 'vitest'
import { agruparPorMateria, gerarMeta, reordenarDia, type EntradaMeta, type ItemMeta } from '../src/index'

type Card = { id: string; disciplinaId: string | null; kind: 'activity' | 'reinforcement' | 'deepening' }
/** "A1 rB ·" → cards: a letra é a matéria, r = reforço, · = aprofundamento */
const card = (id: string): Card =>
  id === '·' ? { id, disciplinaId: null, kind: 'deepening' } : id.startsWith('r') ? { id, disciplinaId: id[1]!, kind: 'reinforcement' } : { id, disciplinaId: id[0]!, kind: 'activity' }
const dia = (s: string): Card[] => s.split(' ').map(card)
const ids = (cs: { id: string }[]) => cs.map((c) => c.id).join(' ')

describe('matéria em sequência no dia', () => {
  const agrupar = (s: string) => ids(agruparPorMateria(dia(s)))

  it('junta os cards da mesma matéria, pela primeira aparição', () => {
    expect(agrupar('A1 B1 A2 B2')).toBe('A1 A2 B1 B2')
  })
  it('a matéria com reforço abre o dia, e o reforço abre a matéria', () => {
    expect(agrupar('A1 B1 rB A2')).toBe('rB B1 A1 A2')
    expect(agrupar('C1 A1 rB rA B1')).toBe('rB B1 rA A1 C1')
  })
  it('aprofundamento, sem matéria, fica no fim', () => {
    expect(agrupar('A1 · B1')).toBe('A1 B1 ·')
  })

  const soltar = (s: string, id: string, ordem: number) => ids(reordenarDia(dia(s), card(id), ordem))
  it('card de fora entra logo após os da matéria dele, ou entre eles', () => {
    expect(soltar('A1 A2 B1', 'A3', 3)).toBe('A1 A2 A3 B1')
    expect(soltar('B1 A1 A2', 'A3', 0)).toBe('B1 A1 A2 A3')
    expect(soltar('A1 A2 B1', 'A3', 1)).toBe('A1 A3 A2 B1')
  })
  it('matéria nova no dia entra na posição pedida, sem partir outra ao meio', () => {
    expect(soltar('A1 B1', 'C1', 1)).toBe('A1 C1 B1')
    expect(soltar('A1 A2 B1', 'C1', 1)).toBe('A1 A2 C1 B1')
  })
  it('card do próprio dia solto fora do grupo leva a matéria inteira', () => {
    expect(soltar('A1 A2 B1', 'A1', 2)).toBe('B1 A1 A2')
    expect(soltar('B1 C1 A1 A2', 'A2', 0)).toBe('A1 A2 B1 C1')
  })
  it('card do próprio dia solto dentro do grupo só troca de lugar nele', () => {
    expect(soltar('A1 A2 B1', 'A1', 1)).toBe('A2 A1 B1')
  })
  it('o reforço não perde a frente do dia', () => {
    expect(soltar('rA A1 B1', 'B1', 0)).toBe('rA A1 B1')
  })
})

const MATERIAS = ['a', 'b', 'c', 'd']
const entrada = (extra: Partial<EntradaMeta> = {}): EntradaMeta => ({
  semanaInicio: '2026-12-20',
  aPartirDe: '2026-12-20',
  disponibilidade: Array(7).fill(255) as number[],
  disciplinas: MATERIAS.map((id, i) => ({ id, w: 0.4 - i / 10, nivel: 2 })),
  reforcos: [],
  topicos: [],
  semanasDeUso: 1,
  ...extra
})

const porData = (itens: ItemMeta[]): Map<string, ItemMeta[]> => {
  const m = new Map<string, ItemMeta[]>()
  for (const i of itens) if (i.data) m.set(i.data, [...(m.get(i.data) ?? []), i])
  for (const l of m.values()) l.sort((x, y) => x.ordem - y.ordem)
  return m
}

describe('6.4 ordem do dia gerado', () => {
  it('EX-38: com 4 matérias e 4 blocos por dia, nenhuma matéria reaparece depois de outra', () => {
    const r = { id: 'r', disciplinaId: 'a', topicoId: null, nivel: 'leve' as const, duracaoMin: 15, expiresAt: '2026-12-24T02:00:00.000Z' }
    const m = gerarMeta(entrada({ reforcos: [r] }))
    const dias = porData(m.itens)
    expect(dias.size).toBe(7)
    for (const itens of dias.values()) {
      const trocas = itens.map((i) => i.disciplinaId).filter((d, k, ds) => d && d !== ds[k - 1])
      expect(new Set(trocas).size).toBe(trocas.length)
    }
    expect([...dias.values()].some((l) => new Set(l.map((i) => i.disciplinaId)).size < l.length)).toBe(true) // houve matéria com 2 blocos
    expect(m.itens.find((i) => i.reforcoId === 'r')!.ordem).toBe(0)
  })

  it('pré-requisito de outra matéria fica em dia anterior: no mesmo dia a ordem não é garantida', () => {
    const t = (id: string, disciplinaId: string, prereqs: string[] = []) => ({ id, disciplinaId, ordem: 1, leiSeca: false, prereqs, teoriaConcluidaEm: null, revisaoEm: null, temBateria: false, infracao: false })
    const m = gerarMeta(entrada({ disciplinas: MATERIAS.slice(0, 2).map((id) => ({ id, w: 0.5, nivel: 2 })), topicos: [t('ta', 'a'), t('tb', 'b', ['ta'])] }))
    const em = (id: string) => m.itens.find((i) => i.topicoId === id && i.activityType === 'teoria')!.data!
    expect(em('tb') > em('ta')).toBe(true)
  })
})
