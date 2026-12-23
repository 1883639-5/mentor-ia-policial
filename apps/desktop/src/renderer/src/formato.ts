import { inicioDoDiaUTC } from '@pf/core-engine'

export { formatarNumero, formatarPct } from '@pf/core-engine'

/** 60 → "1h", 80 → "1h20", 150 → "2h30" */
export const duracaoCurta = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`)

/** 95 → "1h35"; 40 → "40 min"; 0 → "0 min" */
export function horas(min: number): string {
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}

const DIAS = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Partes da data/hora em São Paulo. */
export function partesSP(d: Date): { ano: number; mes: number; dia: number; semana: number; hora: string } {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]))
  const semana = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday!)
  return { ano: +p.year!, mes: +p.month!, dia: +p.day!, semana, hora: `${p.hour}:${p.minute}` }
}

/** "SEGUNDA · 14 dez 2026 · 07:42" */
export function cabecalhoData(d: Date): string {
  const p = partesSP(d)
  return `${DIAS[p.semana]} · ${p.dia} ${MESES[p.mes - 1]} ${p.ano} · ${p.hora}`
}

/** "14 dez · 09:10" */
export function dataCurta(d: Date): string {
  const p = partesSP(d)
  return `${p.dia} ${MESES[p.mes - 1]} · ${p.hora}`
}

/** "2026-12-13" → "13/12/2026" */
export function dataBR(iso: string): string {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

export function horaSP(instante: string): string {
  return partesSP(new Date(instante)).hora
}

/** "hoje, 14:32", "ontem, 21:10" ou "15/12/2026", pelo dia de São Paulo. */
export function quandoEditado(instante: string, agora = new Date()): string {
  const dia = hojeISO(new Date(instante))
  if (dia === hojeISO(agora)) return `hoje, ${horaSP(instante)}`
  if (dia === hojeISO(new Date(agora.getTime() - 86_400_000))) return `ontem, ${horaSP(instante)}`
  return dataBR(dia)
}

/** "hoje, às 14h32", "ontem, às 21h04" ou "21/12, às 21h04", pelo dia de São Paulo (SPEC 6.28). */
export function quandoFoi(iso: string, agora: string): string {
  const dia = hojeISO(new Date(iso))
  const hora = horaSP(iso).replace(':', 'h')
  if (dia === hojeISO(new Date(agora))) return `hoje, às ${hora}`
  if (dia === hojeISO(new Date(Date.parse(agora) - 86_400_000))) return `ontem, às ${hora}`
  return `${dataBR(dia).slice(0, 5)}, às ${hora}`
}

/** mm:ss ou h:mm:ss */
export function relogio(seg: number): string {
  const s = Math.max(0, Math.floor(seg))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${String(m).padStart(2, '0')}:${r}`
}

/** Data de hoje (São Paulo) em AAAA-MM-DD. */
export function hojeISO(d = new Date()): string {
  const p = partesSP(d)
  return `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`
}

/** "quinta-feira, 17 de dezembro às 10:00" (São Paulo) */
export function prazoBR(instante: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(instante))
}

/** "qua, 23/12 às 00:00" (São Paulo) */
export function prazoCurtoBR(instante: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(instante))
      .map((x) => [x.type, x.value])
  )
  return `${p.weekday!.replace('.', '')}, ${p.day}/${p.month} às ${p.hour}:${p.minute}`
}

/** UTC (ISO) → "AAAA-MM-DDTHH:mm" no horário de São Paulo, para o campo datetime-local. */
export function paraCampo(instante: string): string {
  const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instante))
  return `${dia}T${horaSP(instante)}`
}

/** "AAAA-MM-DDTHH:mm" (São Paulo) → UTC (ISO). */
export function deCampo(v: string): string {
  const [d, h] = v.split('T')
  const [hh, mm] = (h ?? '00:00').split(':').map(Number)
  return new Date(Date.parse(inicioDoDiaUTC(d!)) + ((hh ?? 0) * 60 + (mm ?? 0)) * 60_000).toISOString()
}

/** "SEXTA · 18 dez 2026" vira "Sexta · 18 dez 2026". */
export const frase = (s: string): string => s.charAt(0) + s.slice(1).toLowerCase()
