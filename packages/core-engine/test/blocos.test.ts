import { describe, expect, it } from 'vitest'
import {
  blocosDoFluxo,
  duracoesDoBloco,
  gerarMeta,
  montarSequenciaVolta,
  projetarCiclo,
  tamanhosDoDia,
  type EntradaMeta,
  type ItemMeta,
  type SessaoPlanejada,
  type TopicoMeta
} from '../src/index'

const topico = (id: string, ordem: number, extra: Partial<TopicoMeta> = {}): TopicoMeta => ({
  id,
  disciplinaId: 'contabilidade',
  ordem,
  leiSeca: false,
  prereqs: [],
  teoriaConcluidaEm: null,
  revisaoEm: null,
  temBateria: false,
  infracao: false,
  ...extra
})

const SEIS = ['informatica', 'contabilidade', 'portugues', 'rlm', 'constitucional', 'administrativo'].map((id, i) => ({ id, w: 0.1 + i * 0.02, nivel: 2 }))

const base = (extra: Partial<EntradaMeta> = {}): EntradaMeta => ({
  semanaInicio: '2026-12-14',
  aPartirDe: '2026-12-14',
  disponibilidade: [315, 315, 315, 315, 315, 315, 315],
  disciplinas: SEIS,
  reforcos: [],
  topicos: [],
  semanasDeUso: 1,
  ...extra
})

const materiasPorDia = (itens: ItemMeta[]) => {
  const m = new Map<string, Set<string>>()
  for (const i of itens) if (i.kind === 'activity' && i.data) (m.get(i.data) ?? m.set(i.data, new Set()).get(i.data)!).add(i.disciplinaId)
  return [...m.values()].map((s) => s.size)
}

describe('SPEC 6.20 — tamanho dos blocos do dia', () => {
  it('EX-34: 3h30 livres com blocos de 2h → blocos de 2h e 1h30', () => {
    expect(tamanhosDoDia(210, 120)).toEqual([120, 90])
  })

  it('sobra abaixo de 30 min não vira bloco', () => {
    expect(tamanhosDoDia(140, 120)).toEqual([120])
    expect(tamanhosDoDia(20, 60)).toEqual([])
  })

  it('dia que fecha em blocos inteiros não tem bloco menor', () => {
    expect(tamanhosDoDia(300, 150)).toEqual([150, 150])
  })
})

describe('SPEC 6.20 — o que vai dentro do bloco', () => {
  const estudo = (t: string): SessaoPlanejada => ({ topicoId: t, activityType: 'teoria' })
  const questoes = (t: string | null): SessaoPlanejada => ({ topicoId: t, activityType: 'questoes' })

  it('EX-36: bloco de 2h do Mentor → Teoria 80 + Questões 40 do mesmo tópico', () => {
    const [bloco] = blocosDoFluxo([estudo('a'), questoes('a')], 1)
    expect(bloco).toEqual([
      { topicoId: 'a', activityType: 'teoria', frac: 2 / 3 },
      { topicoId: 'a', activityType: 'questoes', frac: 1 / 3 }
    ])
    expect(duracoesDoBloco(120, bloco!)).toEqual([80, 40])
    expect(duracoesDoBloco(90, bloco!)).toEqual([60, 30])
  })

  it('parte com menos de 15 min some e o tempo fica com a anterior', () => {
    const [bloco] = blocosDoFluxo([estudo('a'), questoes('a')], 1)
    expect(duracoesDoBloco(30, bloco!)).toEqual([30, 0])
  })

  it('três pendências dividem o bloco em terços', () => {
    const [bloco] = blocosDoFluxo([questoes('x'), questoes('y'), { topicoId: 'z', activityType: 'revisao' }, estudo('a'), questoes('a')], 2)
    expect(bloco!.map((p) => p.topicoId)).toEqual(['x', 'y', 'z'])
    expect(duracoesDoBloco(120, bloco!)).toEqual([40, 40, 40])
  })

  it('uma pendência divide o bloco com a teoria do próximo tópico, e as questões dele abrem o bloco seguinte', () => {
    const blocos = blocosDoFluxo([questoes('x'), estudo('a'), questoes('a'), estudo('b'), questoes('b')], 2)
    expect(blocos[0]!.map((p) => [p.topicoId, p.activityType])).toEqual([['x', 'questoes'], ['a', 'teoria']])
    expect(blocos[1]![0]).toMatchObject({ topicoId: 'a', activityType: 'questoes' })
  })

  it('acabou o fluxo: o resto dos blocos vira questões da matéria', () => {
    expect(blocosDoFluxo([], 2)).toEqual([[{ topicoId: null, activityType: 'questoes', frac: 1 }], [{ topicoId: null, activityType: 'questoes', frac: 1 }]])
  })

  it('estudo livre ocupa o bloco inteiro', () => {
    expect(blocosDoFluxo([{ topicoId: null, activityType: 'livre' }], 1)).toEqual([[{ topicoId: null, activityType: 'livre', frac: 1 }]])
  })
})

describe('SPEC 6.20 — Cronograma com blocos e limite', () => {
  it('EX-35: com limite de 3, nenhum dia tem 4 matérias', () => {
    const sem = gerarMeta(base({ blocoMin: 60 }))
    expect(Math.max(...materiasPorDia(sem.itens))).toBeGreaterThan(3)
    const com = gerarMeta(base({ blocoMin: 60, maxMateriasDia: 3 }))
    expect(Math.max(...materiasPorDia(com.itens))).toBeLessThanOrEqual(3)
  })

  it('reforços não contam no limite de matérias', () => {
    const r = { id: 'r', disciplinaId: 'portugues', topicoId: null, nivel: 'medio' as const, duracaoMin: 30, expiresAt: '2026-12-15T02:00:00.000Z' }
    const meta = gerarMeta(base({ blocoMin: 120, maxMateriasDia: 1, reforcos: [r] }))
    const seg = meta.itens.filter((i) => i.data === '2026-12-14')
    expect(seg.some((i) => i.kind === 'reinforcement')).toBe(true)
    expect(new Set(seg.filter((i) => i.kind === 'activity').map((i) => i.disciplinaId)).size).toBe(1)
  })

  it('limite de 2 matérias por dia vale também quando a meta é gerada no meio da semana (quinta-feira)', () => {
    const meta = gerarMeta(base({ aPartirDe: '2026-12-17', blocoMin: 120, maxMateriasDia: 2 }))
    expect(Math.max(...materiasPorDia(meta.itens))).toBeLessThanOrEqual(2)
  })

  it('cards que a regeração mantém (ex.: Mapeamento de falso domínio) contam como matéria do dia', () => {
    const fixos = [
      { data: '2026-12-17', disciplinaId: 'informatica' },
      { data: '2026-12-18', disciplinaId: 'rlm' },
      { data: '2026-12-19', disciplinaId: 'portugues' },
      { data: '2026-12-20', disciplinaId: 'administrativo' }
    ]
    const meta = gerarMeta(base({ aPartirDe: '2026-12-17', blocoMin: 120, maxMateriasDia: 2, fixos }))
    const porDia = new Map<string, Set<string>>()
    for (const f of fixos) porDia.set(f.data, new Set([f.disciplinaId]))
    for (const i of meta.itens) if (i.kind === 'activity' && i.data) (porDia.get(i.data) ?? porDia.set(i.data, new Set()).get(i.data)!).add(i.disciplinaId)
    expect(Math.max(...[...porDia.values()].map((s) => s.size))).toBeLessThanOrEqual(2)  })

  it('EX-36: no Cronograma, bloco de 2h tem teoria e questões do mesmo tópico, no mesmo bloco', () => {
    const ts = [topico('escrituracao', 1, { incidencia: 'alta' }), topico('balanco', 2)]
    const meta = gerarMeta(base({ disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 1 }], topicos: ts, conteudo: 'mentor', blocoMin: 120, disponibilidade: [135, 0, 0, 0, 0, 0, 0] }))
    const blocos = meta.itens.filter((i) => i.kind === 'activity')
    expect(blocos.map((i) => [i.topicoId, i.activityType, i.duracaoMin])).toEqual([
      ['escrituracao', 'teoria', 80],
      ['escrituracao', 'questoes', 40]
    ])
    expect(blocos[0]!.bloco).toBeDefined()
    expect(blocos[0]!.bloco).toBe(blocos[1]!.bloco)
  })

  it('EX-37: 5h num dia com blocos de 2h30 e uma matéria só → dois blocos dela', () => {
    const meta = gerarMeta(base({ disciplinas: [{ id: 'rlm', w: 0.1, nivel: 2 }], blocoMin: 150, disponibilidade: [315, 0, 0, 0, 0, 0, 0] }))
    const seg = meta.itens.filter((i) => i.kind === 'activity' && i.data === '2026-12-14')
    expect(new Set(seg.map((i) => i.bloco)).size).toBe(2)
    expect(seg.reduce((a, i) => a + i.duracaoMin, 0)).toBe(300)
  })

  it('a mesma matéria tem no máximo 2 blocos por dia', () => {
    const meta = gerarMeta(base({ disciplinas: [{ id: 'rlm', w: 0.1, nivel: 2 }], blocoMin: 60, disponibilidade: [315, 0, 0, 0, 0, 0, 0] }))
    const seg = meta.itens.filter((i) => i.kind === 'activity' && i.data === '2026-12-14')
    expect(new Set(seg.map((i) => i.bloco)).size).toBe(2)
    expect(meta.bandeja.filter((i) => i.kind === 'activity').length).toBeGreaterThan(0)
  })

  it('sem blocoMin a meta segue como antes: blocos de 60 sem número de bloco', () => {
    const meta = gerarMeta(base())
    expect(meta.itens.filter((i) => i.kind === 'activity').every((i) => i.duracaoMin === 60 && i.bloco === undefined)).toBe(true)
  })
})

describe('SPEC 6.20 — Ciclo com blocos e limite', () => {
  it('as sessões da volta têm até o tamanho do bloco', () => {
    const s = montarSequenciaVolta([{ id: 'a', minutos: 300 }, { id: 'b', minutos: 120 }], 120)
    expect(Math.max(...s.map((x) => x.previstoMin))).toBe(120)
    expect(s.reduce((a, x) => a + x.previstoMin, 0)).toBe(420)
  })

  it('a projeção fecha o dia antes de passar do limite de matérias', () => {
    const sessoes = ['a', 'b', 'c', 'a'].map((d) => ({ disciplinaId: d, previstoMin: 60, feitoMin: 0, concluida: false }))
    const dias = projetarCiclo(sessoes, [240, 240], [], 2)
    expect(dias[0]!.map((s) => s.disciplinaId)).toEqual(['a', 'b'])
    expect(dias[1]!.map((s) => s.disciplinaId)).toEqual(['c', 'a'])
  })
})
