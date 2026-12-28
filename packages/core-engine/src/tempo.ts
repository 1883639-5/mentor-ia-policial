// Datas de calendário no fuso de São Paulo, sequência (6.13), nota projetada (6.12) e progresso da semana.

export const FUSO = 'America/Sao_Paulo'
export const MIN_DIA_ESTUDADO = 30

const formatador = new Map<string, Intl.DateTimeFormat>()

/** Instante (ISO ou Date) → 'AAAA-MM-DD' no fuso informado. */
export function diaDeEstudo(instante: string | Date, fuso = FUSO): string {
  let f = formatador.get(fuso)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' })
    formatador.set(fuso, f)
  }
  return f.format(typeof instante === 'string' ? new Date(instante) : instante)
}

const paraUTC = (data: string): number => Date.UTC(+data.slice(0, 4), +data.slice(5, 7) - 1, +data.slice(8, 10))

export function somarDias(data: string, n: number): string {
  return new Date(paraUTC(data) + n * 86_400_000).toISOString().slice(0, 10)
}

/** Deslocamento do fuso em minutos no instante (ex.: São Paulo = −180). */
function deslocamentoMin(ms: number, fuso: string): number {
  const nome = new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' }).formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')!.value
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(nome)
  if (!m) return 0
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0))
}

/** 'AAAA-MM-DD' → instante UTC (ISO) da meia-noite desse dia no fuso. */
export function inicioDoDiaUTC(data: string, fuso = FUSO): string {
  const meiaNoiteUTC = paraUTC(data)
  let ms = meiaNoiteUTC - deslocamentoMin(meiaNoiteUTC, fuso) * 60_000
  ms = meiaNoiteUTC - deslocamentoMin(ms, fuso) * 60_000
  return new Date(ms).toISOString()
}

/** 0 = segunda … 6 = domingo */
export function diaDaSemana(data: string): number {
  return (new Date(paraUTC(data)).getUTCDay() + 6) % 7
}

/** Dias da semana na ordem da tela (domingo a sábado), como índices da disponibilidade. */
export const ORDEM_SEMANA = [6, 0, 1, 2, 3, 4, 5]

/** Do vetor gravado (0 = segunda … 6 = domingo) para a ordem da tela (domingo primeiro). */
export const paraOrdemDaTela = <T>(porIndice: T[]): T[] => ORDEM_SEMANA.map((i) => porIndice[i]!)

/** Da ordem da tela (domingo primeiro) para o vetor gravado, por índice. */
export function paraIndice<T>(daTela: T[]): T[] {
  const out = new Array<T>(daTela.length)
  ORDEM_SEMANA.forEach((i, k) => (out[i] = daTela[k]!))
  return out
}

/** O domingo da semana (a própria data, se for domingo). */
export function inicioDaSemana(data: string): string {
  return somarDias(data, -((diaDaSemana(data) + 1) % 7))
}

/** O primeiro domingo depois de `hoje`: quando valem a troca de nível (6.23) e os reforços do simulado (6.8). */
export const domingoSeguinte = (hoje: string): string => somarDias(inicioDaSemana(hoje), 7)

/** Datas de `de` a `ate`, inclusive; vazio se `ate` vem antes. */
export function datasEntre(de: string, ate: string): string[] {
  const datas: string[] = []
  for (let d = de; d <= ate; d = somarDias(d, 1)) datas.push(d)
  return datas
}

/** Minutos de cada data, a partir da disponibilidade de segunda (0) a domingo (6). */
export const disponibilidadeDasDatas = (disp: number[], datas: string[]): number[] => datas.map((d) => disp[diaDaSemana(d)] ?? 0)

/** Dias consecutivos com ≥ 30 min até hoje. Hoje ainda abaixo do mínimo não quebra a sequência. */
export function sequenciaDeEstudo(minutosPorDia: Record<string, number>, hoje: string, minimo = MIN_DIA_ESTUDADO): number {
  let dia = (minutosPorDia[hoje] ?? 0) >= minimo ? hoje : somarDias(hoje, -1)
  let n = 0
  while ((minutosPorDia[dia] ?? 0) >= minimo) {
    n++
    dia = somarDias(dia, -1)
  }
  return n
}

/** Um quadradinho do Panorama. `sequencia` = estudado e dentro da sequência atual. */
export type DiaRecente = { dia: string; minutos: number; situacao: 'nao' | 'estudado' | 'sequencia' }

/** 6.13: os últimos `n` dias, até hoje. Dia com ≥ 30 min conta. */
export function diasRecentes(minutosPorDia: Record<string, number>, hoje: string, n = 28, minimo = MIN_DIA_ESTUDADO): DiaRecente[] {
  const comHoje = (minutosPorDia[hoje] ?? 0) >= minimo
  const inicioDaSequencia = somarDias(hoje, (comHoje ? 1 : 0) - sequenciaDeEstudo(minutosPorDia, hoje, minimo))
  return datasEntre(somarDias(hoje, 1 - n), hoje).map((dia) => {
    const minutos = minutosPorDia[dia] ?? 0
    return { dia, minutos, situacao: minutos < minimo ? 'nao' : dia >= inicioDaSequencia ? 'sequencia' : 'estudado' }
  })
}

export type EntradaProjecao = { id: string; itens: number; liquida: number; N: number }
export type Projecao = {
  porBloco: { id: string; itens: number; AL: number | null; projetada: number | null }[]
  total: number
  completa: boolean
}

/** Projetada = Σ AL(bloco) · itens(bloco), com AL = Σ(C − E) / Σ N da janela. */
export function notaProjetada(blocos: EntradaProjecao[]): Projecao {
  const porBloco = blocos.map((b) => {
    const AL = b.N > 0 ? b.liquida / b.N : null
    return { id: b.id, itens: b.itens, AL, projetada: AL === null ? null : AL * b.itens }
  })
  return {
    porBloco,
    total: porBloco.reduce((a, b) => a + (b.projetada ?? 0), 0),
    completa: porBloco.every((b) => b.projetada !== null)
  }
}

/** Fração da semana cumprida: minutos estudados / soma da disponibilidade. */
export function progressoSemana(minutosEstudados: number, disponibilidade: number[]): number | null {
  const total = disponibilidade.reduce((a, b) => a + b, 0)
  return total > 0 ? minutosEstudados / total : null
}
