// SPEC 6.41 — a conta da janela Detalhes do cronograma: proporção, tempo estudado e dias. Sem I/O.
import { porcentagens } from './divisao'
import { datasEntre } from './tempo'

export type EntradaDetalhes = {
  /** na ordem em que desempatam */
  materias: { id: string; nome: string; ativa: boolean; extra: boolean }[]
  /** blocos do período, com os da bandeja; sem aprofundamento */
  blocos: { disciplinaId: string; minutos: number; /** reforço ou revisão marcada */ aParte: boolean; naBandeja: boolean }[]
  /** só no Ciclo: minutos por matéria na volta em curso; manda na proporção no lugar dos blocos */
  volta: { disciplinaId: string; minutos: number }[] | null
  /** registros com dia >= inicio */
  registros: { disciplinaId: string; dia: string; minutos: number; source: string }[]
  inicio: string
  fim: string
  hoje: string
}

export type LinhaDetalhe = { id: string; nome: string; extra: boolean; pct: number; previstoMin: number; estudadoMin: number }

export type ContaDetalhes = {
  linhas: LinhaDetalhe[]
  previstoMin: number
  /** tudo o que foi registrado desde o começo */
  estudadoMin: number
  /** matéria sem linha, Arena e simulado */
  outrosMin: number
  mediaMin: number | null
  diasComEstudo: number
  diasPassados: number
  diasRestantes: number
  aParteMin: number
  bandejaMin: number
  emEspera: string[]
}

/** Não são estudo de uma matéria do cronograma. */
const FORA_DA_MATERIA = ['arena', 'simulado']

const somar = <T>(xs: T[], f: (x: T) => number): number => xs.reduce((a, x) => a + f(x), 0)

export function detalharCronograma(e: EntradaDetalhes): ContaDetalhes {
  const previsto = new Map<string, number>()
  for (const b of e.volta ?? e.blocos.filter((b) => !b.aParte)) previsto.set(b.disciplinaId, (previsto.get(b.disciplinaId) ?? 0) + b.minutos)

  const comLinha = e.materias.filter((m) => m.ativa || (previsto.get(m.id) ?? 0) > 0)
  const ids = new Set(comLinha.map((m) => m.id))
  const estudado = new Map<string, number>()
  let outrosMin = 0
  for (const r of e.registros) {
    if (!ids.has(r.disciplinaId) || FORA_DA_MATERIA.includes(r.source)) outrosMin += r.minutos
    else estudado.set(r.disciplinaId, (estudado.get(r.disciplinaId) ?? 0) + r.minutos)
  }

  const ordenadas = comLinha.map((m) => ({ ...m, previstoMin: previsto.get(m.id) ?? 0 })).sort((a, b) => b.previstoMin - a.previstoMin)
  const pcts = porcentagens(ordenadas.map((m) => m.previstoMin))

  const estudadoMin = somar(e.registros, (r) => r.minutos)
  const diasComEstudo = new Set(e.registros.filter((r) => r.minutos > 0).map((r) => r.dia)).size
  const fora = e.volta ? [] : e.blocos

  return {
    linhas: ordenadas.map((m, i) => ({ id: m.id, nome: m.nome, extra: m.extra, pct: pcts[i]!, previstoMin: m.previstoMin, estudadoMin: estudado.get(m.id) ?? 0 })),
    previstoMin: somar(ordenadas, (m) => m.previstoMin),
    estudadoMin,
    outrosMin,
    mediaMin: diasComEstudo ? Math.round(estudadoMin / diasComEstudo) : null,
    diasComEstudo,
    diasPassados: datasEntre(e.inicio, e.hoje > e.fim ? e.fim : e.hoje).length,
    diasRestantes: e.hoje >= e.fim ? 0 : datasEntre(e.hoje, e.fim).length - 1,
    aParteMin: somar(fora.filter((b) => b.aParte), (b) => b.minutos),
    bandejaMin: somar(fora.filter((b) => b.naBandeja && !b.aParte), (b) => b.minutos),
    emEspera: e.materias.filter((m) => !ids.has(m.id)).map((m) => m.nome)
  }
}

/** O "4h30 de 26h15" do alto do Cronograma: sem o aprofundamento, e feito é o que está concluído. */
export function programadoDoCronograma(itens: { kind: string; status: string; duracaoMin: number }[]): { feitoMin: number; totalMin: number } {
  const contaveis = itens.filter((i) => i.kind !== 'deepening')
  return { totalMin: somar(contaveis, (i) => i.duracaoMin), feitoMin: somar(contaveis.filter((i) => i.status === 'concluido'), (i) => i.duracaoMin) }
}

/** No Ciclo, o alto do Cronograma e a janela mostram a volta: as sessões que faltam não têm data e não estão nos itens. */
export function andamentoDaVolta(resumo: { feitoMin: number; previstoMin: number }[]): { feitoMin: number; totalMin: number } {
  return { feitoMin: somar(resumo, (r) => r.feitoMin), totalMin: somar(resumo, (r) => r.previstoMin) }
}
