// SPEC 6.31 — Horários fixos nas telas: as horas em texto e a edição das faixas. A hora de cada bloco vem pronta do banco.
import { juntarFaixas, validarFaixas, type Faixa } from '@pf/core-engine'
import type { Tempo } from '../../shared/canais'
import { DIAS_SEMANA } from './textos'

const doisDigitos = (n: number) => String(n).padStart(2, '0')

/** 1165 → "19:25"; o fim do dia é "24:00". */
export const horaTexto = (min: number): string => `${doisDigitos(Math.floor(min / 60))}:${doisDigitos(min % 60)}`

/** Minutos desde 00:00, ou null se o campo não tem uma hora. No fim de uma faixa, "00:00" é a meia-noite do mesmo dia. */
export function lerHora(texto: string, ehFim: boolean): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(texto)
  if (!m) return null
  const min = Number(m[1]) * 60 + Number(m[2])
  return ehFim && min === 0 ? 1440 : min
}

const preenchida = (f: Faixa) => f.every(Number.isFinite)

/** O motivo da recusa das faixas de um dia, ou null. O campo apagado fica na faixa como NaN. */
export const erroDoDia = (faixas: Faixa[]): string | null => (faixas.every(preenchida) ? validarFaixas(faixas) : 'Preencha a hora.')

/** O motivo que deixa Salvar e Continuar desligados. Com os horários desligados, as faixas só ficam guardadas. */
export function erroDoTempo(t: Tempo): string | null {
  if (!t.ativo) return null
  for (const [dia, faixas] of t.faixas.entries()) {
    const erro = erroDoDia(faixas)
    if (erro) return `${DIAS_SEMANA[dia]}: ${erro}`
  }
  return t.faixas.every((f) => f.length === 0) ? 'Ponha pelo menos uma faixa.' : null
}

/** As faixas do dia repetidas em segunda a sexta, ou em todos os dias. */
export const copiarFaixas = (faixas: Faixa[][], dia: number, para: 'uteis' | 'todos'): Faixa[][] =>
  faixas.map((f, i) => (para === 'todos' || i < 5 ? faixas[dia]! : f).map(([ini, fim]): Faixa => [ini, fim]))

/** A faixa que o "+ Faixa" põe: uma hora, depois da última com uma hora de folga ou, sem lugar, na primeira brecha. */
export function novaFaixa(faixas: Faixa[]): Faixa {
  const juntas = juntarFaixas(faixas.filter(preenchida))
  const ultima = juntas.at(-1)
  if (!ultima) return [1140, 1200]
  if (ultima[1] + 120 <= 1440) return [ultima[1] + 60, ultima[1] + 120]
  let livre = 0
  for (const [ini, fim] of [...juntas, [1440, 1440] as Faixa]) {
    if (ini - livre >= 30) return [livre, Math.min(ini, livre + 60)]
    livre = fim
  }
  return [1140, 1200]
}
