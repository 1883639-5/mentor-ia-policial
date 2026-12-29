// SPEC 6.4, 6.16 e 6.20 — cronograma de 7 a 30 dias: matéria em sequência no dia e trechos de 7 dias.
import { tamanhosPorFaixa, type Faixa } from './horarios'
import { BLOCO_MIN, blocosPorMateria, gerarMeta, minutosOcupados, type DiaMeta, type DisciplinaMeta, type EntradaMeta, type ItemMeta, type TopicoMeta } from './meta'
import { tamanhosDoDia } from './planejamento'
import { PARAMETROS_PADRAO, type KindItem, type Parametros } from './parametros'
import { datasEntre, disponibilidadeDasDatas, somarDias } from './tempo'

export type ItemDeMateria = { disciplinaId: string | null; kind: KindItem }

/**
 * Cards de uma matéria em sequência: primeiro as matérias com reforço, na ordem em que os reforços chegam; depois as
 * outras, pela primeira aparição. Dentro da matéria, os reforços na frente. Sem matéria (aprofundamento) fica no fim.
 */
export function agruparPorMateria<T extends ItemDeMateria>(itens: T[]): T[] {
  const reforcos = itens.filter((i) => i.kind === 'reinforcement')
  const materias = new Set([...reforcos, ...itens].flatMap((i) => (i.disciplinaId ? [i.disciplinaId] : [])))
  return [
    ...[...materias].flatMap((m) => [...reforcos.filter((i) => i.disciplinaId === m), ...itens.filter((i) => i.disciplinaId === m && i.kind !== 'reinforcement')]),
    ...itens.filter((i) => !i.disciplinaId)
  ]
}

/**
 * O dia com o item na posição pedida (contada sem ele), já agrupado por matéria. Fora do grupo da própria matéria, o
 * card que chega de outro dia vai para o fim do grupo, e o que já era do dia leva a matéria inteira.
 */
export function reordenarDia<T extends ItemDeMateria & { id: string }>(dia: T[], item: T, ordem: number): T[] {
  const resto = dia.filter((x) => x.id !== item.id)
  const pos = Math.max(0, Math.min(ordem, resto.length))
  const daMateria = item.disciplinaId ? resto.flatMap((x, i) => (x.disciplinaId === item.disciplinaId ? [i] : [])) : []
  const inserir = (lista: T[], em: number, novos: T[]) => [...lista.slice(0, em), ...novos, ...lista.slice(em)]
  const noGrupo = daMateria.length === 0 || (pos >= daMateria[0]! && pos <= daMateria.at(-1)! + 1)
  if (noGrupo) return agruparPorMateria(inserir(resto, pos, [item]))
  if (!dia.some((x) => x.id === item.id)) return agruparPorMateria(inserir(resto, daMateria.at(-1)! + 1, [item]))
  const outras = resto.filter((x) => x.disciplinaId !== item.disciplinaId)
  const em = resto.slice(0, pos).filter((x) => x.disciplinaId !== item.disciplinaId).length
  return agruparPorMateria(inserir(outras, em, dia.filter((x) => x.disciplinaId === item.disciplinaId)))
}

/** SPEC 6.16: quantos dias um cronograma pode ter. */
export const DIAS_CRONOGRAMA = { min: 7, max: 30, padrao: 7 } as const

export type Trecho = { inicio: string; fim: string }

/** Trechos de 7 dias contados do início do cronograma; o último fica com o que sobra. */
export function trechosDoCronograma(inicio: string, fim: string): Trecho[] {
  const r: Trecho[] = []
  for (let de = inicio; de <= fim; de = somarDias(de, 7)) {
    const ate = somarDias(de, 6)
    r.push({ inicio: de, fim: ate < fim ? ate : fim })
  }
  return r
}

export const trechoDe = (inicio: string, fim: string, data: string): Trecho | null =>
  trechosDoCronograma(inicio, fim).find((t) => t.inicio <= data && data <= t.fim) ?? null

/** Os tópicos como ficarão depois dos itens datados: o trecho seguinte continua de onde este parou. */
export function avancarTopicos(topicos: TopicoMeta[], itens: ItemMeta[]): TopicoMeta[] {
  const novos = new Map(topicos.map((t) => [t.id, { ...t }]))
  for (const i of itens) {
    const t = i.kind === 'activity' && i.topicoId ? novos.get(i.topicoId) : undefined
    if (!t || !i.data) continue
    if (i.activityType === 'questoes') Object.assign(t, { temBateria: true, infracao: false })
    else if (i.activityType === 'revisao') t.revisaoEm = i.data
    else if (i.activityType && ['teoria', 'mapeamento', 'lei_seca'].includes(i.activityType)) t.teoriaConcluidaEm ??= i.data
  }
  return [...novos.values()]
}

export type EntradaCronograma = Omit<EntradaMeta, 'semanaInicio' | 'disponibilidade' | 'semanasDeUso' | 'extraMin'> & {
  inicio: string
  fim: string
  /** minutos por dia da semana, segunda (0) a domingo (6) */
  disponibilidade: number[]
  /** dia em que a pessoa começou a usar o plano: conta as semanas de uso */
  inicioUso: string
  /** 6.23: minutos que o mentor pode somar a cada 7 dias */
  extraSemanal: number
  extraUsado: { data: string; minutos: number }[]
}

/** Blocos de cada matéria no período, antes dos reforços: o que o Resumo mostra. `maximo`: Σ min(2, blocos do dia). */
export function blocosDoPeriodo(
  e: { disponibilidade: number[]; inicio: string; fim: string; disciplinas: DisciplinaMeta[]; blocoMin?: number; pesosBlocos?: Record<string, number>; fatiaExtras?: number; ocupados?: { data: string; minutos: number }[]; livres?: Record<string, Faixa[]> },
  p: Parametros = PARAMETROS_PADRAO
): { total: number; maximo: number; porDisciplina: Record<string, number> } {
  const datas = datasEntre(e.inicio, e.fim)
  const porDia = disponibilidadeDasDatas(e.disponibilidade, datas).map((disp, i) => {
    if (e.livres) return tamanhosPorFaixa(e.livres[datas[i]!] ?? [], e.blocoMin ?? BLOCO_MIN).length
    const cap = Math.max(0, disp - p.arenaMinDia - minutosOcupados(e.ocupados, datas[i]!))
    return e.blocoMin === undefined ? Math.floor(cap / BLOCO_MIN) : tamanhosDoDia(cap, e.blocoMin).length
  })
  const total = porDia.reduce((a, x) => a + x, 0)
  const maximo = porDia.reduce((a, x) => a + Math.min(2, x), 0)
  return { total, maximo, porDisciplina: blocosPorMateria(total, e.disciplinas, e.pesosBlocos, p, maximo, e.fatiaExtras) }
}

/** 6.16: do que o Resumo mostra, os blocos que o cronograma não consegue pôr em nenhum dia (limites do dia). */
export function blocosSemDia(e: EntradaCronograma, p: Parametros = PARAMETROS_PADRAO): Record<string, number> {
  const { porDisciplina } = blocosDoPeriodo({ ...e, inicio: e.inicio > e.aPartirDe ? e.inicio : e.aPartirDe }, p)
  const postos = blocosPostos(gerarCronograma(e, p).itens)
  return Object.fromEntries(Object.entries(porDisciplina).flatMap(([d, n]) => (n > (postos.get(d) ?? 0) ? [[d, n - (postos.get(d) ?? 0)]] : [])))
}

/** Blocos de cada matéria que ganharam um dia. */
function blocosPostos(itens: ItemMeta[]): Map<string, number> {
  const vistos = new Map<string, Set<number | string>>()
  for (const i of itens) {
    if (i.kind !== 'activity' || !i.data) continue
    const dela = vistos.get(i.disciplinaId) ?? new Set()
    vistos.set(i.disciplinaId, dela.add(i.bloco ?? i.chave))
  }
  return new Map([...vistos].map(([d, b]) => [d, b.size]))
}

/**
 * SPEC 6.16: um `gerarMeta` por trecho de 7 dias, cada um partindo do que o anterior deixou agendado. Os blocos de cada
 * trecho são divididos pelo que ainda falta a cada matéria, para a soma dar o que o Resumo mostrou.
 */
export function gerarCronograma(e: EntradaCronograma, p: Parametros = PARAMETROS_PADRAO): { itens: ItemMeta[]; bandeja: ItemMeta[]; dias: DiaMeta[] } {
  const { inicio, fim, inicioUso, extraSemanal, extraUsado, ...comum } = e
  const itens: ItemMeta[] = []
  const dias: DiaMeta[] = []
  let bandeja: ItemMeta[] = []
  let { topicos, reforcos } = e
  let blocos = 0
  /** blocos de cada matéria nos trechos já montados */
  const antes = new Map<string, number>()
  const de = inicio > e.aPartirDe ? inicio : e.aPartirDe
  const falta = e.modo === 'ciclo' ? undefined : blocosDoPeriodo({ ...e, inicio: de }, p).porDisciplina
  trechosDoCronograma(inicio, fim).forEach((t, k) => {
    if (t.fim < e.aPartirDe) return
    const datas = datasEntre(t.inicio, t.fim)
    const usado = extraUsado.filter((x) => x.data >= t.inicio && x.data <= t.fim).reduce((a, x) => a + x.minutos, 0)
    const m = gerarMeta(
      {
        ...comum,
        // só a extra e a que veio com o ponto de partida (todos os assuntos excluídos, 6.40): a do edital sem tópicos recomeça pelo estudo em cada trecho
        disciplinas: e.disciplinas.map((d) => (d.extra || d.blocosAntes !== undefined ? { ...d, blocosAntes: (d.blocosAntes ?? 0) + (antes.get(d.id) ?? 0) } : d)),
        ...(falta ? { pesosBlocos: { ...falta } } : {}),
        topicos,
        reforcos,
        semanaInicio: t.inicio,
        disponibilidade: disponibilidadeDasDatas(e.disponibilidade, datas),
        semanasDeUso: Math.floor((datasEntre(inicioUso, t.inicio).length - 1) / 7) + 1,
        extraMin: Math.max(0, Math.round((extraSemanal * datas.length) / 7) - usado)
      },
      p
    )
    const numerar = (i: ItemMeta): ItemMeta => ({ ...i, chave: k === 0 ? i.chave : `${k}:${i.chave}`, ...(i.bloco ? { bloco: i.bloco + blocos } : {}) })
    const doTrecho = m.itens.map(numerar)
    bandeja = m.bandeja.map(numerar)
    blocos = Math.max(blocos, ...[...doTrecho, ...bandeja].map((i) => i.bloco ?? 0))
    itens.push(...doTrecho)
    for (const [d, postos] of blocosPostos(doTrecho)) {
      antes.set(d, (antes.get(d) ?? 0) + postos)
      if (falta) falta[d] = Math.max(0, (falta[d] ?? 0) - postos)
    }
    dias.push(...m.dias)
    const alocados = new Set(doTrecho.map((i) => i.reforcoId))
    reforcos = reforcos.filter((r) => !alocados.has(r.id))
    topicos = avancarTopicos(topicos, doTrecho)
  })
  return { itens, bandeja, dias }
}

/** 6.8: o primeiro dia de `de` a `ate` em que o reforço cabe; senão o de maior folga em que há estudo (empate: o mais cedo). */
export function diaDoReforco(dias: { data: string; disponivel: number; agendado: number }[], e: { de: string; ate: string; duracaoMin: number }): string | null {
  const candidatos = dias.filter((d) => d.data >= e.de && d.data <= e.ate && d.disponivel > 0)
  const folga = (d: { disponivel: number; agendado: number }) => d.disponivel - d.agendado
  const cabe = candidatos.find((d) => folga(d) >= e.duracaoMin)
  return (cabe ?? [...candidatos].sort((a, b) => folga(b) - folga(a))[0])?.data ?? null
}
