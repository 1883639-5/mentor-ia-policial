// SPEC 4.10 — Histórico de estudos: períodos e resumo. Funções puras; "hoje" chega por parâmetro.
import { inicioDaSemana, somarDias } from './tempo'
import { FORMATOS, pontos, type Formato } from './formato'

export type TipoPeriodo = 'semana' | 'mes' | 'ano' | 'intervalo'
export type Periodo = { tipo: TipoPeriodo; de: string; ate: string; rotulo: string }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const pad = (n: number) => String(n).padStart(2, '0')
const ultimoDiaDoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate()
const partes = (d: string) => ({ ano: +d.slice(0, 4), mes: +d.slice(5, 7), dia: +d.slice(8, 10) })
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000)

function rotuloDe(tipo: TipoPeriodo, de: string, ate: string): string {
  const a = partes(de)
  const b = partes(ate)
  if (tipo === 'mes') return `${MESES[a.mes - 1]} de ${a.ano}`
  if (tipo === 'ano') return String(a.ano)
  if (tipo === 'semana') {
    return a.mes === b.mes && a.ano === b.ano ? `${a.dia} a ${b.dia} de ${MES_CURTO[b.mes - 1]}` : `${a.dia} de ${MES_CURTO[a.mes - 1]} a ${b.dia} de ${MES_CURTO[b.mes - 1]}`
  }
  const dm = (p: ReturnType<typeof partes>, ano: boolean) => `${pad(p.dia)}/${pad(p.mes)}${ano ? '/' + p.ano : ''}`
  const comAno = a.ano !== b.ano
  return `${dm(a, comAno)} → ${dm(b, comAno)}`
}

/** Período que contém a data de referência; "intervalo" usa as datas dadas (em qualquer ordem), ou o mês da referência. */
export function periodoDoHistorico(tipo: TipoPeriodo, referencia: string, intervalo?: { de: string; ate: string }): Periodo {
  const r = partes(referencia)
  let de: string
  let ate: string
  if (tipo === 'semana') {
    de = inicioDaSemana(referencia)
    ate = somarDias(de, 6)
  } else if (tipo === 'mes') {
    de = `${r.ano}-${pad(r.mes)}-01`
    ate = `${r.ano}-${pad(r.mes)}-${pad(ultimoDiaDoMes(r.ano, r.mes))}`
  } else if (tipo === 'ano') {
    de = `${r.ano}-01-01`
    ate = `${r.ano}-12-31`
  } else if (intervalo) {
    ;[de, ate] = intervalo.de <= intervalo.ate ? [intervalo.de, intervalo.ate] : [intervalo.ate, intervalo.de]
  } else {
    return { ...periodoDoHistorico('mes', referencia), tipo: 'intervalo', rotulo: rotuloDe('intervalo', `${r.ano}-${pad(r.mes)}-01`, `${r.ano}-${pad(r.mes)}-${pad(ultimoDiaDoMes(r.ano, r.mes))}`) }
  }
  return { tipo, de, ate, rotulo: rotuloDe(tipo, de, ate) }
}

/** n = −1 (anterior) ou +1 (próximo). */
export function deslocarPeriodo(p: Periodo, n: number): Periodo {
  if (p.tipo === 'semana') return periodoDoHistorico('semana', somarDias(p.de, 7 * n))
  const a = partes(p.de)
  if (p.tipo === 'mes') {
    const total = a.ano * 12 + (a.mes - 1) + n
    return periodoDoHistorico('mes', `${Math.floor(total / 12)}-${pad((total % 12) + 1)}-01`)
  }
  if (p.tipo === 'ano') return periodoDoHistorico('ano', `${a.ano + n}-01-01`)
  const tam = diasEntre(p.de, p.ate) + 1
  return periodoDoHistorico('intervalo', p.de, { de: somarDias(p.de, tam * n), ate: somarDias(p.ate, tam * n) })
}

export type ItemResumo = { tipo: 'bateria' | 'tempo' | 'simulado'; dia: string; certas: number | null; erradas: number | null; brancos: number | null; duracaoMin: number; formato?: Formato; paginas?: number | null }
/** 6.21: desempenho de um formato: acerto líquido no Certo ou Errado, acerto na múltipla escolha. */
export type DesempenhoDoFormato = { formato: Formato; questoes: number; valor: number }
export type ResumoHistorico = {
  questoes: number
  certas: number
  erradas: number
  brancos: number
  /** acerto líquido (C − E) ÷ N das questões de Certo ou Errado, como fração; null sem elas */
  al: number | null
  /** 6.21: um por formato presente, Certo ou Errado primeiro; os dois nunca se somam */
  porFormato: DesempenhoDoFormato[]
  minutos: number
  dias: number
  registros: number
  baterias: number
  tempos: number
  simulados: number
  /** 6.39: páginas lidas anotadas no período */
  paginas: number
}

export function resumirHistorico(itens: ItemResumo[]): ResumoHistorico {
  let certas = 0
  let erradas = 0
  let brancos = 0
  let minutos = 0
  const dias = new Set<string>()
  const por: Record<Formato, { pontos: number; n: number }> = { ce: { pontos: 0, n: 0 }, me: { pontos: 0, n: 0 } }
  for (const i of itens) {
    certas += i.certas ?? 0
    erradas += i.erradas ?? 0
    brancos += i.brancos ?? 0
    minutos += i.duracaoMin
    dias.add(i.dia)
    if (i.certas === null) continue
    const f = por[i.formato ?? 'ce']
    f.pontos += pontos({ certas: i.certas, erradas: i.erradas ?? 0 }, i.formato)
    f.n += i.certas + (i.erradas ?? 0) + (i.brancos ?? 0)
  }
  const questoes = certas + erradas + brancos
  const porFormato = FORMATOS.filter((f) => por[f].n > 0).map((f) => ({ formato: f, questoes: por[f].n, valor: por[f].pontos / por[f].n }))
  return {
    questoes,
    certas,
    erradas,
    brancos,
    al: por.ce.n ? por.ce.pontos / por.ce.n : null,
    porFormato,
    minutos,
    dias: dias.size,
    registros: itens.length,
    baterias: itens.filter((i) => i.tipo === 'bateria').length,
    tempos: itens.filter((i) => i.tipo === 'tempo').length,
    simulados: itens.filter((i) => i.tipo === 'simulado').length,
    paginas: itens.reduce((soma, i) => soma + (i.paginas ?? 0), 0)
  }
}
