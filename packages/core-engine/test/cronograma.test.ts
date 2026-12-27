// SPEC 6.4, 6.16 e 6.20 — cronograma de 7 a 30 dias: matéria em sequência no dia e trechos de 7 dias.
import { describe, expect, it } from 'vitest'
import { agruparPorMateria, blocosDoPeriodo, blocosSemDia, diaDoReforco, gerarCronograma, gerarMeta, reordenarDia, trechoDe, trechosDoCronograma, type EntradaCronograma, type EntradaMeta, type ItemMeta, type TopicoMeta } from '../src/index'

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
  it('EX-70: com 4 matérias e 4 blocos por dia, nenhuma matéria reaparece depois de outra', () => {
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

const top = (id: string, disciplinaId: string, ordem: number, extra: Partial<TopicoMeta> = {}): TopicoMeta => ({ id, disciplinaId, ordem, leiSeca: false, prereqs: [], teoriaConcluidaEm: null, revisaoEm: null, temBateria: false, infracao: false, ...extra })
const cron = (extra: Partial<EntradaCronograma> = {}): EntradaCronograma => ({
  inicio: '2026-12-20',
  fim: '2027-01-08',
  aPartirDe: '2026-12-20',
  inicioUso: '2026-12-20',
  disponibilidade: Array(7).fill(75) as number[],
  disciplinas: [{ id: 'a', w: 1, nivel: 1 }],
  reforcos: [],
  topicos: [],
  extraSemanal: 0,
  extraUsado: [],
  ...extra
})

describe('6.16 trechos de 7 dias', () => {
  it('EX-71: 20 dias viram trechos de 7, 7 e 6', () => {
    expect(trechosDoCronograma('2026-12-20', '2027-01-08')).toEqual([
      { inicio: '2026-12-20', fim: '2026-12-26' },
      { inicio: '2026-12-27', fim: '2027-01-02' },
      { inicio: '2027-01-03', fim: '2027-01-08' }
    ])
    expect(trechoDe('2026-12-20', '2027-01-08', '2027-01-02')).toEqual({ inicio: '2026-12-27', fim: '2027-01-02' })
    expect(trechoDe('2026-12-20', '2027-01-08', '2027-01-09')).toBeNull()
    expect(trechoDe('2026-12-20', '2027-01-08', '2026-12-19')).toBeNull()
  })

  it('EX-72: cadeia de pré-requisitos atravessa os trechos sem repetir estudo', () => {
    const topicos = [top('t1', 'a', 1), top('t2', 'a', 2, { prereqs: ['t1'] }), top('t3', 'a', 3, { prereqs: ['t2'] })]
    // 1 bloco em cada domingo: cada trecho só tem lugar para um tópico
    const c = gerarCronograma(cron({ topicos, inicioUso: '2026-12-27', disponibilidade: [0, 0, 0, 0, 0, 0, 75] }))
    expect(c.itens.filter((i) => i.kind === 'activity').map((i) => [i.data, i.activityType, i.topicoId])).toEqual([
      ['2026-12-20', 'teoria', 't1'],
      ['2026-12-27', 'revisao', 't1'],
      ['2027-01-03', 'questoes', 't1']
    ])
    const cheio = gerarCronograma(cron({ topicos })).itens.filter((i) => i.activityType === 'teoria')
    expect(cheio.map((i) => i.topicoId)).toEqual(['t1', 't2', 't3'])
    expect(cheio.map((i) => i.data)).toEqual([...cheio.map((i) => i.data)].sort())
  })

  it('no máximo 1 revisão por matéria e 1 teste por trecho', () => {
    const vistos = [1, 2, 3, 4].map((k) => top(`v${k}`, 'a', k, { teoriaConcluidaEm: '2026-11-01', temBateria: true }))
    const c = gerarCronograma(cron({ topicos: vistos, inicioUso: '2026-12-06' }))
    for (const t of trechosDoCronograma('2026-12-20', '2027-01-08')) {
      const daqui = c.itens.filter((i) => i.data! >= t.inicio && i.data! <= t.fim)
      expect(daqui.filter((i) => i.activityType === 'revisao')).toHaveLength(1)
      expect(daqui.filter((i) => i.activityType === 'teste')).toHaveLength(1)
    }
    const revisados = c.itens.filter((i) => i.activityType === 'revisao').map((i) => i.topicoId)
    expect(new Set(revisados).size).toBe(3)
  })

  it('o teste só entra a partir da terceira semana de uso, contada no início do trecho', () => {
    const testes = gerarCronograma(cron()).itens.filter((i) => i.activityType === 'teste')
    expect(testes).toHaveLength(1)
    expect(testes[0]!.data! >= '2027-01-03').toBe(true)
  })

  it('reforço que não cabe num trecho tenta no seguinte e sai uma vez só', () => {
    const r = { id: 'r', disciplinaId: 'a', topicoId: null, nivel: 'leve' as const, duracaoMin: 30, expiresAt: '2026-12-30T02:00:00.000Z' } // dia 10 = 29/12
    const c = gerarCronograma(cron({ reforcos: [r], aPartirDe: '2026-12-21', disponibilidade: [0, 0, 0, 0, 0, 0, 75] }))
    const meus = c.itens.filter((i) => i.reforcoId === 'r')
    expect(meus.map((i) => i.data)).toEqual(['2026-12-27'])
    expect(c.bandeja.filter((i) => i.reforcoId === 'r')).toEqual([])
    const cedo = gerarCronograma(cron({ reforcos: [r] })).itens.filter((i) => i.reforcoId === 'r')
    expect(cedo.map((i) => i.data)).toEqual(['2026-12-20'])
  })

  it('só a bandeja do último trecho volta, com o reforço que não coube em nenhum', () => {
    const r = { id: 'r', disciplinaId: 'a', topicoId: null, nivel: 'leve' as const, duracaoMin: 30, expiresAt: '2026-12-30T02:00:00.000Z' }
    const c = gerarCronograma(cron({ reforcos: [r], disponibilidade: Array(7).fill(0) as number[] }))
    expect(c.itens).toEqual([])
    expect(c.bandeja.map((i) => i.reforcoId)).toEqual(['r'])
  })

  it('do dia 9 em diante: nada antes, e o extra do trecho desconta o que já foi usado', () => {
    const rs = ['r1', 'r2', 'r3', 'r4'].map((id) => ({ id, disciplinaId: 'a', topicoId: null, nivel: 'leve' as const, duracaoMin: 30, expiresAt: '2027-01-20T02:00:00.000Z' }))
    const c = gerarCronograma(cron({ reforcos: rs, aPartirDe: '2026-12-28', extraSemanal: 70, extraUsado: [{ data: '2026-12-27', minutos: 40 }, { data: '2026-12-21', minutos: 60 }] }))
    expect(c.itens.every((i) => i.data! >= '2026-12-28')).toBe(true)
    const extraNo = (de: string, ate: string) => c.itens.filter((i) => i.extra && i.data! >= de && i.data! <= ate).reduce((a, i) => a + i.duracaoMin, 0)
    expect(extraNo('2026-12-27', '2027-01-02')).toBe(30) // 70 − 40
  })

  it('trecho de 6 dias tem extra proporcional', () => {
    const r = { id: 'r', disciplinaId: 'a', topicoId: null, nivel: 'leve' as const, duracaoMin: 61, expiresAt: '2027-01-20T02:00:00.000Z' }
    const no3 = (duracaoMin: number) => gerarCronograma(cron({ reforcos: [{ ...r, duracaoMin }], aPartirDe: '2027-01-03', extraSemanal: 70 })).itens.find((i) => i.reforcoId === 'r')?.extra ?? false
    expect([no3(60), no3(61)]).toEqual([true, false]) // round(70 × 6 / 7) = 60
  })

  it('o número do bloco não se repete entre trechos', () => {
    const c = gerarCronograma(cron({ blocoMin: 60 }))
    const blocos = c.itens.flatMap((i) => (i.bloco ? [`${i.bloco}`] : []))
    expect(blocos.length).toBeGreaterThan(14)
    expect(new Set(blocos).size).toBe(blocos.length)
    expect(new Set(c.itens.map((i) => i.chave)).size).toBe(c.itens.length)
  })

  it('7 dias dão o mesmo resultado de gerarMeta', () => {
    const topicos = [top('t1', 'a', 1), top('t2', 'b', 1, { prereqs: ['t1'] })]
    const disciplinas = MATERIAS.map((id, i) => ({ id, w: 0.4 - i / 10, nivel: 2 }))
    const disponibilidade = [60, 90, 120, 150, 180, 210, 240] // segunda a domingo
    const c = gerarCronograma(cron({ fim: '2026-12-26', topicos, disciplinas, disponibilidade }))
    const m = gerarMeta(entrada({ topicos, disciplinas, disponibilidade: [240, 60, 90, 120, 150, 180, 210] }))
    expect({ itens: c.itens, bandeja: c.bandeja, dias: c.dias }).toEqual({ itens: m.itens, bandeja: m.bandeja, dias: m.dias })
  })
})

describe('6.16 blocos de cada matéria no período (gerarCronograma)', () => {
  const sete = ['inf', 'cont', 'penal', 'port', 'rl', 'adm', 'const'].map((id) => ({ id, w: 1 / 7, nivel: 3 }))
  const pedido = { inf: 13, cont: 8, penal: 3, port: 3, rl: 3, adm: 2, const: 2 }
  // 22/12/2026 (terça) a 10/01/2027: 2 blocos de 2h por dia e 1 na quarta e na quinta = 34
  const vinte = { inicio: '2026-12-22', fim: '2027-01-10', aPartirDe: '2026-12-22', inicioUso: '2026-12-22', disponibilidade: [255, 255, 135, 135, 255, 255, 255], disciplinas: sete, topicos: [], reforcos: [], blocoMin: 120, maxMateriasDia: 3 }
  const contar = (itens: ItemMeta[]) => {
    const vistos = new Map<string, Set<number>>()
    for (const i of itens) if (i.kind === 'activity') vistos.set(i.disciplinaId, (vistos.get(i.disciplinaId) ?? new Set()).add(i.bloco!))
    return Object.fromEntries([...vistos].map(([d, b]) => [d, b.size]))
  }

  it('EX-107: os blocos pedidos para 20 dias saem inteiros na soma dos trechos', () => {
    expect(blocosDoPeriodo({ ...vinte, pesosBlocos: pedido })).toEqual({ total: 34, maximo: 34, porDisciplina: pedido })
    expect(contar(gerarCronograma(cron({ ...vinte, pesosBlocos: pedido })).itens)).toEqual(pedido)
  })
  it('sem ajuste, o que é criado também bate com o Resumo', () => {
    const disciplinas = sete.map((d, i) => ({ ...d, w: [0.3, 0.2, 0.12, 0.12, 0.1, 0.08, 0.08][i]! }))
    const c = contar(gerarCronograma(cron({ ...vinte, disciplinas })).itens)
    expect(c).toEqual(blocosDoPeriodo({ ...vinte, disciplinas }).porDisciplina)
  })
  // 7 dias, 5 blocos de 1h por dia: 35 blocos, e uma matéria vai até 14
  const semana = { ...vinte, fim: '2026-12-28', disponibilidade: Array(7).fill(315) as number[], blocoMin: 60, maxMateriasDia: undefined }
  const quatro = (pesos: number[]) => pesos.map((w, i) => ({ id: 'abcd'[i]!, w, nivel: 3 }))

  it('o Resumo não passa de 2 blocos por dia: o que sobra vai para as outras', () => {
    const disciplinas = quatro([0.45, 0.2, 0.2, 0.15])
    const r = blocosDoPeriodo({ ...semana, disciplinas })
    expect(r).toEqual({ total: 35, maximo: 14, porDisciplina: { a: 14, b: 8, c: 7, d: 6 } })
  })
  it('quando os dias livres já têm 2 da matéria, um bloco troca de dia e todos entram', () => {
    const e = cron({ ...semana, disciplinas: quatro([0.45, 0.2, 0.2, 0.15]) })
    const itens = gerarCronograma(e).itens
    expect(contar(itens)).toEqual({ a: 14, b: 8, c: 7, d: 6 })
    expect(blocosSemDia(e)).toEqual({})
    for (const data of new Set(itens.map((i) => i.data))) {
      const doDia = Object.values(contar(itens.filter((i) => i.data === data)))
      expect(doDia.every((n) => n <= 2)).toBe(true)
      expect(doDia.reduce((x, n) => x + n, 0)).toBe(5)
    }
  })
  it('o que mesmo assim não ganha dia é contado: mostrado menos criado', () => {
    // uma matéria por dia: só 2 blocos por dia têm lugar
    const e = cron({ ...semana, disciplinas: quatro([0.45, 0.2, 0.2, 0.15]), maxMateriasDia: 1 })
    const criado = Object.values(contar(gerarCronograma(e).itens)).reduce((x, n) => x + n, 0)
    expect(criado).toBe(14)
    expect(Object.values(blocosSemDia(e)).reduce((x, n) => x + n, 0)).toBe(35 - 14)
    expect(blocosSemDia(cron({ ...vinte, pesosBlocos: pedido }))).toEqual({})
  })
  it('um ajuste guardado também respeita o máximo do novo período', () => {
    expect(blocosDoPeriodo({ ...semana, disciplinas: quatro([0.25, 0.25, 0.25, 0.25]), pesosBlocos: { a: 20, b: 5, c: 5, d: 5 } }).porDisciplina).toEqual({ a: 14, b: 7, c: 7, d: 7 })
  })
  it('tempo demais para as matérias: cada uma para no máximo, e o resto fica de fora', () => {
    const disciplinas = quatro([0.9, 0.1])
    expect(blocosDoPeriodo({ ...semana, disciplinas })).toEqual({ total: 35, maximo: 14, porDisciplina: { a: 14, b: 14 } })
  })
  it('o ajuste vale como proporção em outra duração', () => {
    const r = blocosDoPeriodo({ ...vinte, fim: '2026-12-28', pesosBlocos: pedido })
    expect(r.total).toBe(12)
    expect(r.porDisciplina).toEqual({ inf: 4, cont: 3, penal: 1, port: 1, rl: 1, adm: 1, const: 1 })
  })
})

describe('matérias extras no cronograma', () => {
  const disciplinas = [
    { id: 'informatica', w: 0.3, nivel: 2 },
    { id: 'contabilidade', w: 0.2, nivel: 1 },
    { id: 'portugues', w: 0.15, nivel: 3 },
    { id: 'direito', w: 0.35, nivel: 3 },
    { id: 'ap', w: 0.15, nivel: 1, extra: true },
    { id: 'dt', w: 0.15, nivel: 3, extra: true }
  ]
  // 14 dias com 3 blocos de 1h = 42 blocos, em dois trechos
  const e = cron({ fim: '2027-01-02', disponibilidade: Array(7).fill(195) as number[], blocoMin: 60, disciplinas })
  const contar = (itens: ItemMeta[]) => {
    const r: Record<string, number> = {}
    for (const i of itens) if (i.kind === 'activity') r[i.disciplinaId] = (r[i.disciplinaId] ?? 0) + 1
    return r
  }

  it('14 dias: os trechos somam os blocos que o Resumo mostra, com a fatia pedida', () => {
    for (const [fatiaExtras, dasExtras] of [[20, 8], [40, 17]] as const) {
      const r = blocosDoPeriodo({ ...e, fatiaExtras })
      expect(r.total).toBe(42)
      expect(r.porDisciplina['ap']! + r.porDisciplina['dt']!).toBe(dasExtras)
      expect(contar(gerarCronograma({ ...e, fatiaExtras }).itens)).toEqual(r.porDisciplina)
    }
  })
  it('com ajuste da pessoa, vale o ajuste e a fatia é ignorada', () => {
    const pesosBlocos = { informatica: 10, contabilidade: 10, portugues: 6, direito: 10, ap: 2, dt: 4 }
    expect(blocosDoPeriodo({ ...e, pesosBlocos, fatiaExtras: 50 }).porDisciplina).toEqual(pesosBlocos)
    expect(contar(gerarCronograma({ ...e, pesosBlocos, fatiaExtras: 50 }).itens)).toEqual(pesosBlocos)
  })
})

describe('matéria sem tópicos em vários trechos de 7 dias', () => {
  // 4 trechos com um bloco de 1h por dia de estudo; `x` não tem tópicos
  const tipos = (diasPorSemana: number, fatiaExtras: number, x: { w: number; extra?: boolean; blocosAntes?: number }) => {
    const e: EntradaCronograma = {
      ...entrada(),
      disciplinas: [{ id: 'a', w: 0.4, nivel: 2 }, { id: 'x', nivel: 2, ...x }],
      disponibilidade: Array.from({ length: 7 }, (_, i) => (i < diasPorSemana ? 90 : 0)),
      inicio: '2026-12-20',
      fim: '2027-01-16',
      inicioUso: '2026-12-20',
      extraSemanal: 0,
      extraUsado: [],
      fatiaExtras
    }
    const dela = gerarCronograma(e).itens.filter((i) => i.disciplinaId === 'x').sort((i, j) => i.data!.localeCompare(j.data!))
    return trechosDoCronograma(e.inicio, e.fim).map((t) => dela.filter((i) => i.data! >= t.inicio && i.data! <= t.fim).map((i) => i.activityType))
  }

  it('a extra com um bloco por trecho alterna estudo e Questões de um trecho para o outro', () => {
    expect(tipos(5, 20, { w: 0.1, extra: true })).toEqual([['teoria'], ['questoes'], ['teoria'], ['questoes']])
  })
  it('a extra com três blocos por trecho continua a ordem', () => {
    expect(tipos(6, 50, { w: 0.1, extra: true })).toEqual([
      ['teoria', 'questoes', 'teoria'],
      ['questoes', 'teoria', 'questoes'],
      ['teoria', 'questoes', 'teoria'],
      ['questoes', 'teoria', 'questoes']
    ])
  })
  it('a extra parte dos blocos que já tinha antes do cronograma', () => {
    expect(tipos(5, 20, { w: 0.1, extra: true, blocosAntes: 1 })).toEqual([['questoes'], ['teoria'], ['questoes'], ['teoria']])
  })
  it('a do edital recomeça pelo estudo em cada trecho, como sempre', () => {
    expect(tipos(5, 20, { w: 0.1 })).toEqual([['teoria'], ['teoria'], ['teoria'], ['teoria']])
  })
})

describe('6.8 dia do reforço que entra depois', () => {
  const d = (data: string, disponivel: number, agendado: number) => ({ data, disponivel, agendado })
  const dias = [d('2026-12-26', 60, 0), d('2026-12-27', 60, 0), d('2026-12-28', 60, 0), d('2026-12-29', 0, 0), d('2026-12-30', 60, 45)]
  const e = { de: '2026-12-27', ate: '2026-12-30', duracaoMin: 60 }

  it('primeiro dia em que cabe; com o primeiro já contado, o segundo vai para o dia seguinte', () => {
    expect(diaDoReforco(dias, e)).toBe('2026-12-27')
    expect(diaDoReforco(dias.map((x) => (x.data === '2026-12-27' ? { ...x, agendado: 60 } : x)), e)).toBe('2026-12-28')
  })
  it('não coube em nenhum: o de maior folga em que há estudo, o mais cedo no empate', () => {
    expect(diaDoReforco(dias, { ...e, duracaoMin: 90 })).toBe('2026-12-27')
    expect(diaDoReforco(dias, { ...e, de: '2026-12-29', duracaoMin: 90 })).toBe('2026-12-30')
  })
  it('sem dia no intervalo, ou só com dias sem estudo: null', () => {
    expect(diaDoReforco(dias, { ...e, de: '2026-12-31', ate: '2027-01-02' })).toBeNull()
    expect(diaDoReforco(dias, { ...e, de: '2026-12-29', ate: '2026-12-29' })).toBeNull()
  })
})
