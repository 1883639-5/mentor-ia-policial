// Decisões do cronômetro ligadas ao tipo de estudo (desenho 2026-12-19, seção 6), sem React, para testar.
import { TIPOS_CRONOMETRO, type TipoSessao } from '@pf/core-engine'

export type EscolhaDoCrono = { tipo: TipoSessao; reforcoId: string | null; abrirBateria: boolean }
type Reforcos = { itemId: string; disciplinaId: string }[]

/** Cronômetro salvo antes de existir o tipo: vale o que a caixa de bateria dizia. */
export const tipoInicial = (salvo: { tipo?: TipoSessao; abrirBateria: boolean }): TipoSessao => salvo.tipo ?? (salvo.abrirBateria ? 'questoes' : 'teoria')

export const abreBateria = (tipo: TipoSessao): boolean => tipo === 'questoes' || tipo === 'teste'

/** Para onde vai o tempo ao concluir o bloco. */
export function destino(c: EscolhaDoCrono): 'bateria' | 'reforco' | 'tempo' | 'falta_reforco' {
  if (c.tipo === 'reforco' && !c.reforcoId) return 'falta_reforco'
  if (c.abrirBateria) return 'bateria'
  return c.tipo === 'reforco' ? 'reforco' : 'tempo'
}

export function escolherTipo(tipo: TipoSessao, disciplinaId: string, reforcos: Reforcos): EscolhaDoCrono {
  const reforcoId = tipo === 'reforco' ? (reforcos.find((r) => r.disciplinaId === disciplinaId)?.itemId ?? null) : null
  return { tipo, reforcoId, abrirBateria: abreBateria(tipo) }
}

const PADRAO: EscolhaDoCrono = { tipo: 'questoes', reforcoId: null, abrirBateria: true }

/** O reforço é de uma matéria: na troca, vale o primeiro da nova, ou o tipo volta ao padrão. */
export function trocarMateria(c: EscolhaDoCrono, disciplinaId: string, reforcos: Reforcos): EscolhaDoCrono & { disciplinaId: string } {
  if (c.tipo !== 'reforco') return { disciplinaId, tipo: c.tipo, reforcoId: null, abrirBateria: c.abrirBateria }
  const novo = escolherTipo('reforco', disciplinaId, reforcos)
  return { disciplinaId, ...(novo.reforcoId ? { ...novo, abrirBateria: c.abrirBateria } : PADRAO) }
}

/** Cronômetro aberto a partir de um card: o tipo é o do card. */
export function doCard(card: { id: string; kind: string; activityType: string | null }): EscolhaDoCrono {
  if (card.kind === 'reinforcement') return { tipo: 'reforco', reforcoId: card.id, abrirBateria: false }
  const tipo = TIPOS_CRONOMETRO.find((t) => t === card.activityType)
  return tipo ? { tipo, reforcoId: null, abrirBateria: abreBateria(tipo) } : PADRAO
}

type Pre = { disciplinaId: string; metaItemId?: string | null; tipo?: TipoSessao } | null

/** Na tela de bateria, o card só é ligado se a matéria continuar a mesma. */
export const reforcoDaTela = (pre: Pre, disciplinaId: string): string | null => (pre && pre.disciplinaId === disciplinaId ? (pre.metaItemId ?? null) : null)

/** O tipo vindo do cronômetro; "Reforço" não acompanha a troca de matéria. */
export const tipoDaTela = (pre: Pre, disciplinaId: string): TipoSessao | undefined => (pre?.tipo === 'reforco' && pre.disciplinaId !== disciplinaId ? undefined : pre?.tipo)

/** Espaço liga e pausa o relógio, menos quando a tecla é do próprio campo (o tipo já marcado não a usa) ou há uma janela por cima. */
export function espacoLigaRelogio(alvo: { tagName: string; type?: string; checked?: boolean }, janelaAberta = false): boolean {
  if (janelaAberta) return false
  if (alvo.tagName === 'INPUT') return alvo.type === 'radio' && alvo.checked === true
  return !['SELECT', 'TEXTAREA', 'BUTTON'].includes(alvo.tagName)
}
