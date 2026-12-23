// Horários fixos — faixas de estudo de cada dia e a hora de cada bloco, sempre calculada e nunca gravada.
import { tamanhosDoDia } from './planejamento'
import { FUSO } from './tempo'

/** Minutos desde 00:00; o fim vai até 1440. */
export type Faixa = [ini: number, fim: number]
export type Horario = { ini: number; fim: number }
/** 7 dias, 0 = segunda, como em `availability`. */
export type Horarios = { ativo: boolean; faixas: Faixa[][] }

export const FAIXAS_POR_DIA = 4
export const FAIXA_MIN = 30
const DIA_MIN = 1440
const PASSO_MIN = 5

const doisDigitos = (n: number) => String(n).padStart(2, '0')
const hora = (min: number) => `${doisDigitos(Math.floor(min / 60))}:${doisDigitos(min % 60)}`
const texto = ([ini, fim]: Faixa) => `${hora(ini)}–${hora(fim)}`
const emOrdem = (faixas: Faixa[]) => [...faixas].sort((a, b) => a[0] - b[0] || a[1] - b[1])

/** O motivo da recusa das faixas de um dia, ou null. */
export function validarFaixas(faixas: Faixa[]): string | null {
  if (faixas.some(([ini, fim]) => !(ini >= 0 && fim > ini && fim <= DIA_MIN))) return 'A faixa termina até 24:00. Para passar da meia-noite, ponha o resto no dia seguinte.'
  if (faixas.some(([ini, fim]) => fim - ini < FAIXA_MIN)) return `Cada faixa precisa de pelo menos ${FAIXA_MIN} min.`
  const ordem = emOrdem(faixas)
  const k = ordem.findIndex((f, i) => i > 0 && f[0] < ordem[i - 1]![1])
  if (k > 0) return `${texto(ordem[k]!)} cruza com ${texto(ordem[k - 1]!)}.`
  if (faixas.length > FAIXAS_POR_DIA) return `Cada dia tem no máximo ${FAIXAS_POR_DIA} faixas.`
  if (faixas.some((f) => f.some((m) => m % PASSO_MIN !== 0))) return `Use horários de ${PASSO_MIN} em ${PASSO_MIN} minutos.`
  return null
}

/** Em ordem, com as encostadas unidas e sem as vazias. */
export function juntarFaixas(faixas: Faixa[]): Faixa[] {
  const r: Faixa[] = []
  for (const [ini, fim] of emOrdem(faixas)) {
    if (fim <= ini) continue
    const ultima = r.at(-1)
    if (ultima && ini <= ultima[1]) ultima[1] = Math.max(ultima[1], fim)
    else r.push([ini, fim])
  }
  return r
}

export const somaDasFaixas = (faixas: Faixa[]): number => faixas.reduce((a, [ini, fim]) => a + fim - ini, 0)

/** A Arena ocupa o fim da última faixa em que couber. */
export function separarArena(faixas: Faixa[], arenaMin: number): { livres: Faixa[]; arena: Horario | null } {
  const livres = juntarFaixas(faixas)
  const onde = arenaMin > 0 ? livres.findLast(([ini, fim]) => fim - ini >= arenaMin) : undefined
  if (!onde) return { livres, arena: null }
  const fim = onde[1]
  onde[1] = fim - arenaMin
  return { livres: juntarFaixas(livres), arena: { ini: fim - arenaMin, fim } }
}

/** O que resta das faixas sem as horas ocupadas e sem o que vem antes de `desde`. */
export function descontar(livres: Faixa[], ocupados: Horario[], desde = 0): Faixa[] {
  let r = juntarFaixas(livres)
  for (const o of [{ ini: 0, fim: desde }, ...ocupados]) {
    if (o.fim <= o.ini) continue
    r = r.flatMap(([ini, fim]): Faixa[] => (o.fim <= ini || o.ini >= fim ? [[ini, fim]] : [[ini, o.ini], [o.fim, fim]]))
  }
  return juntarFaixas(r)
}

/** 6.20 por faixa: blocos inteiros e, se sobrar 30 min ou mais na faixa, um menor. */
export const tamanhosPorFaixa = (livres: Faixa[], blocoMin: number): number[] => juntarFaixas(livres).flatMap(([ini, fim]) => tamanhosDoDia(fim - ini, blocoMin))

/** O que ocupa um intervalo só: um card, ou os cards do mesmo bloco. */
export type Unidade = {
  id: string
  min: number
  reforco?: boolean
  /** somado pelo mentor, fora do limite da pessoa: entra por último */
  extra?: boolean
  /** não começa antes deste minuto */
  desde?: number
  /** termina até este minuto (o prazo do reforço) */
  ate?: number
  /** ids que vêm antes desta (a teoria das questões); os que não estão no dia são ignorados */
  depois?: string[]
}

/** Uma passada: cada unidade vai para a primeira faixa com espaço, na ordem recebida. */
function passada(ordem: Unidade[], livres: Faixa[], respeitaDepois: boolean): Map<string, Horario | null> {
  const cursores = livres.map(([ini]) => ini)
  const noDia = new Set(ordem.map((u) => u.id))
  const r = new Map<string, Horario | null>()
  for (const u of ordem) {
    const antes = respeitaDepois ? (u.depois ?? []).filter((id) => noDia.has(id)).map((id) => r.get(id) ?? null) : []
    if (antes.includes(null)) {
      r.set(u.id, null)
      continue
    }
    const de = Math.max(u.desde ?? 0, ...antes.map((h) => h!.fim))
    const f = livres.findIndex(([, fim], i) => Math.max(cursores[i]!, de) + u.min <= Math.min(fim, u.ate ?? DIA_MIN))
    if (f < 0) {
      r.set(u.id, null)
      continue
    }
    const ini = Math.max(cursores[f]!, de)
    cursores[f] = ini + u.min
    r.set(u.id, { ini, fim: ini + u.min })
  }
  return r
}

/** A mesma ordem, com o que cada unidade espera puxado para antes dela. */
function puxarAntes(ordem: Unidade[]): Unidade[] {
  const porId = new Map(ordem.map((u) => [u.id, u]))
  const vistos = new Set<string>()
  const r: Unidade[] = []
  const por = (u: Unidade) => {
    if (vistos.has(u.id)) return
    vistos.add(u.id)
    for (const id of u.depois ?? []) if (porId.has(id)) por(porId.get(id)!)
    r.push(u)
  }
  ordem.forEach(por)
  return r
}

/**
 * A hora de cada unidade do dia (null = não coube). Vale a ordem do dia; só se alguma ficar de fora, os reforços e os
 * maiores entram primeiro, e só em último caso a teoria deixa de vir antes das questões. O tempo do mentor (`extra`)
 * entra no fim de cada tentativa e não conta para escolher entre elas.
 */
export function encaixar(unidades: Unidade[], livres: Faixa[]): Map<string, Horario | null> {
  const faixas = juntarFaixas(livres)
  const extras = unidades.filter((u) => u.extra)
  const idsExtras = new Set(extras.map((u) => u.id))
  // o tempo do mentor entra no fim: uma unidade da pessoa não espera por ele
  const normais = unidades.filter((u) => !u.extra).map((u) => (u.depois ? { ...u, depois: u.depois.filter((id) => !idsExtras.has(id)) } : u))
  const maiores = [...normais.filter((u) => u.reforco), ...normais.filter((u) => !u.reforco).sort((a, b) => b.min - a.min)]
  const tentativas: [ordem: Unidade[], respeitaDepois: boolean][] = [[normais, true], [puxarAntes(maiores), true], [maiores, false]]

  let melhor = new Map<string, Horario | null>()
  let menosFora = Infinity
  for (const [ordem, respeitaDepois] of tentativas) {
    const horas = passada([...ordem, ...extras], faixas, respeitaDepois)
    const fora = normais.reduce((a, u) => a + (horas.get(u.id) ? 0 : u.min), 0)
    if (fora >= menosFora) continue
    melhor = horas
    menosFora = fora
    if (fora === 0) break
  }
  return melhor
}

/** O bloco por fazer desta hora, ou o próximo. `faltaMin`: até o fim do de agora, ou até o começo do próximo. */
export function agoraOuProximo<T extends { horario: Horario | null; feito: boolean }>(blocos: T[], minuto: number): { tipo: 'agora' | 'proximo'; bloco: T; faltaMin: number } | { tipo: 'acabou'; restam: number } | null {
  const porFazer = blocos.filter((b) => !b.feito)
  if (porFazer.length === 0) return null
  const comHora = porFazer.flatMap((b) => (b.horario ? [{ bloco: b, ...b.horario }] : [])).sort((a, b) => a.ini - b.ini)
  const agora = comHora.find((x) => x.ini <= minuto && minuto < x.fim)
  if (agora) return { tipo: 'agora', bloco: agora.bloco, faltaMin: agora.fim - minuto }
  const proximo = comHora.find((x) => x.ini > minuto)
  if (proximo) return { tipo: 'proximo', bloco: proximo.bloco, faltaMin: proximo.ini - minuto }
  return { tipo: 'acabou', restam: porFazer.length }
}

const formatador = new Map<string, Intl.DateTimeFormat>()

/** Instante (ISO) → minutos desde a meia-noite no fuso. */
export function minutoDoDia(instante: string, fuso = FUSO): number {
  let f = formatador.get(fuso)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: fuso, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    formatador.set(fuso, f)
  }
  const partes = f.formatToParts(new Date(instante))
  const n = (tipo: string) => Number(partes.find((p) => p.type === tipo)!.value)
  return n('hour') * 60 + n('minute')
}
