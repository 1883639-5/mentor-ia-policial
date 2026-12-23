// Horários fixos: o gerador (SPEC 6.4 e 6.20) faz blocos que cabem nas faixas de cada data.
import { describe, expect, it } from 'vitest'
import { blocosDoPeriodo, diaDeEstudo, encaixar, gerarCronograma, minutoDoDia, separarArena, somarDias, type EntradaCronograma, type Faixa, type ItemMeta, type ReforcoMeta, type TopicoMeta, type Unidade } from '../src/index'

const SEGUNDA = '2026-12-28'
const DOMINGO = '2027-01-03'
const LIVRES_SEG = separarArena([[360, 450], [1140, 1260]], 15).livres
const materias = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, w: 0.3 - i * 0.02, nivel: 2 }))
const topicos = (n: number, porMateria = 12): TopicoMeta[] =>
  materias(n).flatMap((m) =>
    Array.from({ length: porMateria }, (_, i) => ({ id: `${m.id}-t${i}`, disciplinaId: m.id, ordem: i, leiSeca: false, prereqs: [], teoriaConcluidaEm: null, revisaoEm: null, temBateria: false, infracao: false }))
  )
const reforco = (id: string, duracaoMin: number, expiresAt: string, disciplinaId = 'm0'): ReforcoMeta => ({ id, disciplinaId, topicoId: null, nivel: 'leve', duracaoMin, expiresAt })
const entrada = (livres: Record<string, Faixa[]>, mais: Partial<EntradaCronograma> = {}): EntradaCronograma => ({
  inicio: SEGUNDA,
  fim: DOMINGO,
  aPartirDe: SEGUNDA,
  inicioUso: SEGUNDA,
  // de propósito não bate com as faixas: com `livres`, os minutos do dia não contam
  disponibilidade: [600, 600, 600, 600, 600, 600, 600],
  disciplinas: materias(5),
  reforcos: [],
  topicos: topicos(5),
  blocoMin: 60,
  extraSemanal: 0,
  extraUsado: [],
  livres,
  ...mais
})
/** Os cards do dia como o encaixe os recebe: os do mesmo bloco numa unidade só. */
const unidadesDoDia = (itens: ItemMeta[], reforcos: ReforcoMeta[] = []): Unidade[] => {
  const prazo = (i: ItemMeta) => {
    const r = reforcos.find((x) => x.id === i.reforcoId)
    return r && diaDeEstudo(r.expiresAt) === i.data ? { ate: minutoDoDia(r.expiresAt) } : {}
  }
  const r = new Map<string, Unidade>()
  for (const i of [...itens].sort((a, b) => a.ordem - b.ordem)) {
    const id = i.bloco ? `b${i.bloco}` : i.chave
    const ja = r.get(id)
    if (ja) ja.min += i.duracaoMin
    else r.set(id, { id, min: i.duracaoMin, ...(i.kind === 'reinforcement' ? { reforco: true, ...prazo(i) } : {}), ...(i.extra ? { extra: true } : {}) })
  }
  return [...r.values()]
}
/** As mesmas unidades, com a teoria do assunto e a dos pré-requisitos antes, quando estão no dia. */
const comDependencias = (itens: ItemMeta[], unidades: Unidade[], ts: TopicoMeta[]): Unidade[] => {
  const estudoEm = new Map(itens.filter((i) => i.topicoId && ['teoria', 'mapeamento', 'lei_seca'].includes(i.activityType ?? '')).map((i) => [i.topicoId!, `b${i.bloco}`]))
  return unidades.map((u) => {
    const assuntos = itens.filter((i) => i.topicoId && `b${i.bloco}` === u.id).flatMap((i) => [i.topicoId!, ...(ts.find((t) => t.id === i.topicoId)?.prereqs ?? [])])
    const depois = [...new Set(assuntos.flatMap((t) => estudoEm.get(t) ?? []))].filter((id) => id !== u.id)
    return depois.length ? { ...u, depois } : u
  })
}
const doDia = (itens: ItemMeta[], data: string) => itens.filter((i) => i.data === data)
const tamanhos = (itens: ItemMeta[], data = SEGUNDA) => unidadesDoDia(doDia(itens, data).filter((i) => i.kind === 'activity')).map((u) => u.min).sort((a, b) => b - a)
const horasDoDia = (itens: ItemMeta[], livres: Faixa[], data = SEGUNDA) => [...encaixar(unidadesDoDia(doDia(itens, data)), livres).values()].map((h) => h && [h.ini, h.fim]).sort((a, b) => (a?.[0] ?? 0) - (b?.[0] ?? 0))

describe('cronograma com horários fixos', () => {
  it('EX-131: a segunda recebe blocos de 60, 30, 60 e 45', () => {
    const { itens, dias } = gerarCronograma(entrada({ [SEGUNDA]: LIVRES_SEG }))
    expect(dias[0]!.tamanhos).toEqual([60, 30, 60, 45])
    expect(tamanhos(itens)).toEqual([60, 60, 45, 30])
    expect(horasDoDia(itens, LIVRES_SEG)).toEqual([[360, 420], [420, 450], [1140, 1200], [1200, 1245]])
  })
  it('EX-132: com blocos de 2h, um de 1h30 e um de 1h45', () => {
    const { itens } = gerarCronograma(entrada({ [SEGUNDA]: LIVRES_SEG }, { blocoMin: 120 }))
    expect(tamanhos(itens)).toEqual([105, 90])
    expect(horasDoDia(itens, LIVRES_SEG)).toEqual([[360, 450], [1140, 1245]])
  })
  it('EX-133: o reforço de 30 ocupa o começo da manhã, e a noite não muda', () => {
    const { itens } = gerarCronograma(entrada({ [SEGUNDA]: LIVRES_SEG }, { reforcos: [reforco('r', 30, '2026-12-30T03:00:00Z')] }))
    const daSegunda = doDia(itens, SEGUNDA)
    expect(daSegunda.filter((i) => i.kind === 'reinforcement').map((i) => i.reforcoId)).toEqual(['r'])
    expect(tamanhos(itens)).toEqual([60, 60, 45])
    expect(horasDoDia(itens, LIVRES_SEG)).toEqual([[360, 390], [390, 450], [1140, 1200], [1200, 1245]])
  })
  it('data ausente é dia sem tempo, e sem `blocoMin` os blocos são de 60', () => {
    const { itens } = gerarCronograma(entrada({ [SEGUNDA]: LIVRES_SEG }, { blocoMin: undefined }))
    expect(tamanhos(itens)).toEqual([60, 60, 45, 30])
    expect(itens.every((i) => i.data === SEGUNDA)).toBe(true)
  })
  it('o reforço só entra num intervalo contínuo do tamanho dele', () => {
    const terca = somarDias(SEGUNDA, 1)
    const { itens } = gerarCronograma(entrada({ [SEGUNDA]: [[360, 380], [600, 620]], [terca]: [[360, 420]] }, { reforcos: [reforco('r', 30, '2027-01-02T03:00:00Z')] }))
    expect(itens.find((i) => i.reforcoId === 'r')!.data).toBe(terca)
  })
  it('o reforço que vence às 08:00 de um dia só com noite vai para o dia anterior', () => {
    const quarta = somarDias(SEGUNDA, 2)
    const terca = somarDias(SEGUNDA, 1)
    const livres: Record<string, Faixa[]> = { [terca]: [[1140, 1200]], [quarta]: [[1140, 1260]] }
    const r = [reforco('r', 30, `${quarta}T11:00:00Z`)]
    expect(gerarCronograma(entrada(livres, { reforcos: r })).itens.find((i) => i.reforcoId === 'r')!.data).toBe(terca)
    // sem dia anterior, não há hora antes do prazo: bandeja
    expect(gerarCronograma(entrada({ [quarta]: [[1140, 1260]] }, { reforcos: r })).itens.some((i) => i.reforcoId === 'r')).toBe(false)
  })
  it('o reforço do tempo do mentor não gasta faixa e só vai para dia com faixa', () => {
    const terca = somarDias(SEGUNDA, 1)
    const { itens } = gerarCronograma(entrada({ [terca]: LIVRES_SEG }, { extraSemanal: 60, reforcos: [reforco('r', 30, '2027-01-02T03:00:00Z')] }))
    expect(itens.find((i) => i.reforcoId === 'r')).toMatchObject({ data: terca, extra: true })
    expect(tamanhos(itens, terca)).toEqual([60, 60, 45, 30])
  })
  it('blocosDoPeriodo conta os mesmos blocos que o cronograma cria', () => {
    const livres = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [somarDias(SEGUNDA, i), i % 3 === 2 ? [] : LIVRES_SEG]))
    const e = entrada(livres, { fim: somarDias(SEGUNDA, 9) })
    const { total, maximo } = blocosDoPeriodo(e)
    expect(total).toBe(28)
    expect(maximo).toBe(14)
    expect(new Set(gerarCronograma(e).itens.filter((i) => i.kind === 'activity').map((i) => i.bloco)).size).toBe(total)
  })
  it('aprofundamento só sai de bloco vago: sobras de 20 min em três faixas não viram um de 60', () => {
    const { itens } = gerarCronograma(entrada({ [SEGUNDA]: [[360, 440], [600, 680], [1140, 1220]] }))
    expect(itens.filter((i) => i.kind === 'deepening')).toEqual([])
    expect(tamanhos(itens)).toEqual([60, 60, 60])
  })
  it('cada bloco vago vira um aprofundamento do tamanho dele, e todos ganham hora', () => {
    const livres: Faixa[] = [[360, 420], [600, 660], [780, 870], [1140, 1200]]
    const { itens } = gerarCronograma(entrada({ [SEGUNDA]: livres }, { disciplinas: materias(1), topicos: topicos(1) }))
    expect(tamanhos(itens)).toEqual([60, 60])
    expect(itens.filter((i) => i.kind === 'deepening').map((i) => i.duracaoMin)).toEqual([60, 30, 60])
    expect(horasDoDia(itens, livres)).toEqual([[360, 420], [600, 660], [780, 840], [840, 870], [1140, 1200]])
  })

  it('faixas sorteadas: todo item com data ganha hora', () => {
    // mulberry32: semente fixa, para o mesmo sorteio em toda execução
    let s = 20261223
    const acaso = () => {
      s = (s + 0x6d2b79f5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const entre = (a: number, b: number) => a + 5 * Math.floor(acaso() * ((b - a) / 5 + 1))
    const um = <T,>(xs: T[]): T => xs[Math.floor(acaso() * xs.length)]!
    const casos = Number(process.env.SORTEIOS ?? 2000)
    const falhas: string[] = []
    let comOrdem = 0
    for (let k = 0; k < casos; k++) {
      const faixas: Faixa[] = []
      let de = 0
      for (let i = um([1, 2, 3, 4]); i > 0; i--) {
        const ini = de + entre(5, 90)
        const fim = ini + entre(30, 255)
        faixas.push([ini, fim])
        de = fim
      }
      const { livres } = separarArena(faixas, 15)
      const n = um([1, 2, 3, 5])
      const prazo = () => (acaso() < 0.3 ? new Date(Date.parse(`${SEGUNDA}T03:00:00Z`) + entre(60, 1380) * 60_000).toISOString() : '2027-01-02T03:00:00Z')
      const reforcos = Array.from({ length: um([0, 1, 2]) }, (_, i) => reforco(`r${i}`, entre(15, 45), prazo(), um(['m0', 'm1', 'm2'])))
      const blocoMin = um([60, 80, 90, 120, 150, 180])
      const emCadeia = acaso() < 0.5
      const ts = topicos(n).map((t, i, todos) => (emCadeia && t.ordem > 0 ? { ...t, prereqs: [todos[i - 1]!.id] } : t))
      const { itens } = gerarCronograma(entrada({ [SEGUNDA]: livres }, { blocoMin, reforcos, disciplinas: materias(n), topicos: ts, maxMateriasDia: um([null, 2, 3]) }))
      const unidades = comDependencias(itens, unidadesDoDia(itens.filter((i) => i.data), reforcos), ts)
      if (unidades.some((x) => x.depois)) comOrdem++
      if ([...encaixar(unidades, livres).values()].includes(null)) falhas.push(JSON.stringify({ livres, blocoMin, unidades }))
    }
    expect(comOrdem).toBeGreaterThan(casos / 10)
    expect({ falhas: falhas.length, exemplos: falhas.slice(0, 3) }).toEqual({ falhas: 0, exemplos: [] })
  })
})
