import { describe, expect, it } from 'vitest'
import { gerarMeta, distribuirBlocos, PARAMETROS_PADRAO, type EntradaMeta, type ItemMeta } from '../src/index'

const P = PARAMETROS_PADRAO
const SEMANA = '2026-12-14' // segunda
const DISP = [150, 150, 150, 150, 150, 270, 180]
const DISC = [
  { id: 'informatica', w: 0.3, nivel: 2 },
  { id: 'contabilidade', w: 0.2, nivel: 1 },
  { id: 'portugues', w: 0.15, nivel: 3 },
  { id: 'direito', w: 0.35, nivel: 3 }
]
const REFORCOS = [
  { id: 'r-int', disciplinaId: 'contabilidade', topicoId: null, nivel: 'intenso' as const, duracaoMin: 30, expiresAt: '2026-12-16T02:00:00.000Z' }, // terça 23:00
  { id: 'r-leve', disciplinaId: 'portugues', topicoId: null, nivel: 'leve' as const, duracaoMin: 15, expiresAt: '2026-12-18T02:00:00.000Z' } // quinta 23:00
]

const base = (extra: Partial<EntradaMeta> = {}): EntradaMeta => ({
  semanaInicio: SEMANA,
  aPartirDe: SEMANA,
  disponibilidade: DISP,
  disciplinas: DISC,
  reforcos: REFORCOS,
  topicos: [],
  semanasDeUso: 1,
  ...extra
})

const doDia = (itens: ItemMeta[], data: string) => itens.filter((i) => i.data === data)
const blocosPorDisciplina = (itens: ItemMeta[]) => {
  const r: Record<string, number> = {}
  for (const i of itens) if (i.kind === 'activity') r[i.disciplinaId] = (r[i.disciplinaId] ?? 0) + 1
  return r
}

// SPEC 6.4 — Meta semanal
describe('6.4 Meta semanal', () => {
  it('EX-11 passo 1 a 3: capacidade, reforços primeiro e aprofundamentos', () => {
    const m = gerarMeta(base(), P)
    expect(m.dias.map((d) => [d.blocos, d.sobra])).toEqual([
      [1, 0],
      [2, 15],
      [2, 15],
      [2, 15],
      [2, 15],
      [4, 15],
      [2, 15]
    ])
    const seg = doDia(m.itens, '2026-12-14')
    expect(seg.filter((i) => i.kind === 'reinforcement').map((i) => i.reforcoId)).toEqual(['r-int', 'r-leve'])
    expect(seg.filter((i) => i.kind === 'deepening')).toHaveLength(1)
    expect(doDia(m.itens, '2026-12-20').filter((i) => i.kind === 'deepening')).toHaveLength(1)
    expect(m.itens.filter((i) => i.kind === 'deepening')).toHaveLength(2)
    // conferência da segunda: Arena 15 + bloco 60 + Intenso 30 + Leve 15 + aprofundamento 30 = 150
    expect(15 + seg.reduce((a, i) => a + i.duracaoMin, 0)).toBe(150)
  })

  it('EX-11 passo 4: 15 blocos pelo maior resto → Inf 5, Cont 4, Port 2, Dir 4', () => {
    expect(distribuirBlocos(15, DISC)).toEqual({ informatica: 5, contabilidade: 4, portugues: 2, direito: 4 })
    const m = gerarMeta(base(), P)
    expect(m.n).toBe(15)
    expect(blocosPorDisciplina(m.itens)).toEqual({ informatica: 5, contabilidade: 4, portugues: 2, direito: 4 })
    expect(m.bandeja).toEqual([])
  })

  it('EX-11 passo 6: nenhum dia passa dos blocos nem tem 3 blocos da mesma disciplina', () => {
    const m = gerarMeta(base(), P)
    for (const d of m.dias) {
      const blocos = doDia(m.itens, d.data).filter((i) => i.kind === 'activity')
      expect(blocos.length).toBeLessThanOrEqual(d.blocos)
      const cont = blocosPorDisciplina(blocos)
      for (const n of Object.values(cont)) expect(n).toBeLessThanOrEqual(2)
    }
  })

  it('sem tópicos no edital: Teoria para nível ≤ 2, Mapeamento para nível ≥ 3, depois Questões', () => {
    const m = gerarMeta(base(), P)
    const tipos = (id: string) => m.itens.filter((i) => i.kind === 'activity' && i.disciplinaId === id).map((i) => i.activityType)
    expect(tipos('informatica')).toEqual(['teoria', 'questoes', 'teoria', 'questoes', 'teoria'])
    expect(tipos('portugues')).toEqual(['mapeamento', 'questoes'])
  })

  it('reforço sem sobra até o prazo tira um bloco do primeiro dia possível', () => {
    const m = gerarMeta(base({ reforcos: [REFORCOS[0]!] }), P)
    expect(m.dias[0]).toMatchObject({ blocos: 1 })
    expect(doDia(m.itens, '2026-12-14').some((i) => i.reforcoId === 'r-int')).toBe(true)
  })

  it('gerada no meio da semana: dias anteriores ficam sem blocos', () => {
    const m = gerarMeta(base({ aPartirDe: '2026-12-17', reforcos: [] }), P)
    expect(m.dias.slice(0, 3).map((d) => d.blocos)).toEqual([0, 0, 0])
    expect(m.n).toBe(2 + 2 + 4 + 2)
  })

  it('tempo menor que a Arena não gera capacidade negativa', () => {
    const m = gerarMeta(base({ disponibilidade: [10, 0, 0, 0, 0, 0, 0], reforcos: [] }), P)
    expect(m.dias[0]).toMatchObject({ blocos: 0, sobra: 0 })
    expect(m.n).toBe(0)
  })
})

describe('6.4 passo 5 — tipo de cada bloco com tópicos', () => {
  const t = (id: string, ordem: number, extra: object = {}) => ({ id, disciplinaId: 'contabilidade', ordem, leiSeca: false, prereqs: [] as string[], teoriaConcluidaEm: null as string | null, revisaoEm: null as string | null, temBateria: false, infracao: false, ...extra })

  it('prioridade: infração → revisão → questões do já estudado → próximo tópico liberado', () => {
    const topicos = [
      t('patrimonio', 1, { teoriaConcluidaEm: '2026-11-20', temBateria: true, infracao: true }),
      t('contas', 2, { teoriaConcluidaEm: '2026-12-01', temBateria: true }),
      t('escrituracao', 3, { teoriaConcluidaEm: '2026-12-10' }),
      t('dre', 4, { prereqs: ['escrituracao'] }),
      t('balanco', 5, { prereqs: ['dre'] })
    ]
    const m = gerarMeta(base({ disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 1 }], reforcos: [], topicos, disponibilidade: [75, 75, 75, 75, 75, 0, 0] }), P)
    const itens = m.itens.filter((i) => i.kind === 'activity').map((i) => `${i.activityType}:${i.topicoId}`)
    expect(itens).toEqual(['questoes:patrimonio', 'revisao:patrimonio', 'questoes:escrituracao', 'teoria:dre', 'teoria:balanco'])
  })

  it('nível ≥ 3 usa Mapeamento; Lei Seca substitui a Teoria quando nível ≥ 2', () => {
    const topicos = [t('a', 1, { leiSeca: true }), t('b', 2)]
    const map = gerarMeta(base({ disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 3 }], reforcos: [], topicos, disponibilidade: [75, 75, 0, 0, 0, 0, 0] }), P)
    expect(map.itens.map((i) => `${i.activityType}:${i.topicoId}`)).toEqual(['lei_seca:a', 'mapeamento:b'])
    const n1 = gerarMeta(base({ disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 1 }], reforcos: [], topicos, disponibilidade: [75, 75, 0, 0, 0, 0, 0] }), P)
    expect(n1.itens.map((i) => `${i.activityType}:${i.topicoId}`)).toEqual(['teoria:a', 'teoria:b'])
  })

  it('tópico bloqueado por pré-requisito não estudado nem agendado fica de fora', () => {
    const topicos = [t('dre', 1, { prereqs: ['escrituracao'] }), t('escrituracao', 2)]
    const m = gerarMeta(base({ disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 1 }], reforcos: [], topicos, disponibilidade: [75, 75, 0, 0, 0, 0, 0] }), P)
    expect(m.itens.map((i) => `${i.activityType}:${i.topicoId}`)).toEqual(['teoria:escrituracao', 'teoria:dre'])
  })

  it('a partir da 3ª semana, o último bloco da disciplina com mais blocos vira Teste', () => {
    const m = gerarMeta(base({ semanasDeUso: 3 }), P) // EX-11: Informática tem 5 blocos, a maior
    const inf = m.itens.filter((i) => i.kind === 'activity' && i.disciplinaId === 'informatica')
    expect(inf.at(-1)!.activityType).toBe('teste')
    expect(m.itens.filter((i) => i.activityType === 'teste')).toHaveLength(1)
  })
})

describe('6.4 revisão automática × revisão marcada', () => {
  // teoria concluída 8 dias antes da semana e já com bateria: só a Revisão os puxa
  const visto = (id: string, ordem: number, extra: object = {}) => ({ id, disciplinaId: 'contabilidade', ordem, leiSeca: false, prereqs: [] as string[], teoriaConcluidaEm: '2026-12-06', revisaoEm: null, temBateria: true, infracao: false, ...extra })
  it.each([
    ['blocos curtos', {}],
    ['blocos longos', { conteudo: 'mentor' as const, blocoMin: 120, disponibilidade: [135, 135, 0, 0, 0, 0, 0] }]
  ])('EX-115 tópico com revisão marcada não ganha a automática (%s)', (_nome, extra) => {
    const revisoes = (topicos: ReturnType<typeof visto>[]) =>
      gerarMeta(base({ disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 1 }], reforcos: [], disponibilidade: [75, 75, 0, 0, 0, 0, 0], topicos, ...extra }), P)
        .itens.filter((x) => x.activityType === 'revisao')
        .map((x) => x.topicoId)
    expect(new Set(revisoes([visto('a', 1)]))).toEqual(new Set(['a']))
    expect(revisoes([visto('a', 1, { revisaoMarcada: true })])).toEqual([])
    expect(new Set(revisoes([visto('a', 1, { revisaoMarcada: true }), visto('b', 2)]))).toEqual(new Set(['b']))
  })
})
