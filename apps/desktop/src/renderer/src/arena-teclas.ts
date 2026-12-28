// SPEC 4.6 / 6.36 — o teclado da revisão e o gabarito de cada tipo de card. Sem React, para os testes.
import type { TipoCard } from '@pf/core-engine'

export type EstadoDoCard = {
  tipo: TipoCard
  /** as alternativas da múltipla escolha */
  letras: string[]
  marcada: boolean
  revelado: boolean
  podeNotar: boolean
  /** a resposta errada já foi gravada: o card espera o "Próximo" */
  gravado: boolean
  botaoFocado: boolean
}
export type Acao = { responder: string } | { revelar: true } | { nota: 1 | 2 | 3 | 4 } | { proximo: true } | null

export function acaoDaTecla(tecla: string, e: EstadoDoCard): Acao {
  const k = tecla.toLowerCase()
  const letra = k.toUpperCase()
  if (!e.marcada) {
    if (e.tipo === 'cebraspe' && (k === 'c' || k === 'e')) return { responder: letra }
    if (e.tipo === 'multipla_escolha' && e.letras.includes(letra)) return { responder: letra }
  }
  if (e.tipo === 'pergunta_resposta' && !e.revelado && k === ' ' && !e.botaoFocado) return { revelar: true }
  if (e.podeNotar && ['1', '2', '3', '4'].includes(k)) return { nota: Number(k) as 1 | 2 | 3 | 4 }
  if (e.gravado && k === 'enter' && !e.botaoFocado) return { proximo: true }
  return null
}

export function gabaritoDo(c: { tipo: TipoCard; gabarito: string | null; rico?: { letra: string | null } }): string | null {
  return c.tipo === 'multipla_escolha' ? (c.rico?.letra ?? null) : c.gabarito
}

/** "C" é "Certo" no Certo ou Errado, e a alternativa C na múltipla escolha. */
export function nomeDaResposta(tipo: TipoCard, r: string): string {
  if (tipo !== 'cebraspe') return r
  return r === 'C' ? 'Certo' : 'Errado'
}
