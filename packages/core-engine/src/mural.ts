// SPEC 6.43 — Mural: os mesmos blocos do cronograma em A fazer, Fazendo e Feito. Nada aqui é gravado.
import type { KindItem, TipoAtividade } from './parametros'
import type { NivelReforco } from './reforcos'
import { somarDias } from './tempo'
import { naData, type ContextoTrava } from './trava'

export type ColunaMural = 'a_fazer' | 'fazendo' | 'feito'
export type FiltroMural = 'hoje' | '7dias' | 'tudo'
export type CardMural = {
  id: string
  kind: KindItem
  activityType: TipoAtividade | null
  nivelReforco: NivelReforco | null
  disciplinaId: string | null
  disciplina: string | null
  topicoId: string | null
  topico: string | null
  previstoMin: number
  feitoMin: number
  /** dia previsto; null = bandeja ou sessão da volta */
  data: string | null
  ordem: number
  daVolta: boolean
  /** instante; null = aberto. `feitoEm`: o dia de estudo dele */
  concluidoEm: string | null
  feitoEm: string | null
  parcial: boolean
  expiresAt: string | null
  revisaoMarcada: boolean
  daPessoa: boolean
  /** tem estudo gravado; dele, alguma bateria */
  temRegistro: boolean
  temBateria: boolean
  /** o placar das baterias ligadas, para o card em Feito */
  placar: { certas: number; erradas: number } | null
  /** aviso ao começar (6.5) */
  trava: string | null
}
/** `chave`: 'atrasados', 'reforcos', 'volta', 'bandeja' ou a data */
export type GrupoMural = { chave: string; minutos: number; cards: CardMural[] }
export type Mural = { aFazer: GrupoMural[]; fazendo: CardMural[]; feito: GrupoMural[] }

type Entrada = { hoje: string; ciclo: boolean; filtro: FiltroMural; cards: CardMural[]; doCronometro: string | null }

const falta = (c: CardMural): number => Math.max(0, c.previstoMin - c.feitoMin)
const porDia = (a: CardMural, b: CardMural): number => (a.data ?? '9999').localeCompare(b.data ?? '9999') || a.ordem - b.ordem
const grupo = (chave: string, cards: CardMural[], minutos: (c: CardMural) => number): GrupoMural => ({ chave, minutos: cards.reduce((t, c) => t + minutos(c), 0), cards })
/** Grupo vazio não sai. */
const grupos = (lista: [string, CardMural[]][], minutos: (c: CardMural) => number): GrupoMural[] => lista.filter(([, cs]) => cs.length).map(([chave, cs]) => grupo(chave, cs, minutos))

function porData(cards: CardMural[]): [string, CardMural[]][] {
  const dias = new Map<string, CardMural[]>()
  for (const c of [...cards].sort(porDia)) dias.set(c.data!, [...(dias.get(c.data!) ?? []), c])
  return [...dias]
}

function aFazerDoCiclo(e: Entrada, abertos: CardMural[]): GrupoMural[] {
  const ate = somarDias(e.hoje, 6)
  const volta = abertos.filter((c) => c.daVolta).sort((a, b) => a.ordem - b.ordem)
  const fora = abertos.filter((c) => !c.daVolta)
  // reforços e revisões não fazem parte da volta, e venceriam sem ser vistos
  const reforcos = fora.filter((c) => (c.data === null ? c.kind === 'reinforcement' : c.data <= ate)).sort(porDia)
  const bandeja = fora.filter((c) => c.data === null && c.kind !== 'reinforcement').sort(porDia)
  return grupos([['reforcos', reforcos], ['volta', volta], ['bandeja', bandeja]], falta)
}

function aFazerDoCronograma(e: Entrada, abertos: CardMural[]): GrupoMural[] {
  const ate = e.filtro === 'hoje' ? e.hoje : e.filtro === '7dias' ? somarDias(e.hoje, 6) : '9999'
  const datados = abertos.filter((c) => c.data !== null && c.data <= ate)
  const atrasados = datados.filter((c) => c.data! < e.hoje).sort(porDia)
  const bandeja = e.filtro === 'hoje' ? [] : abertos.filter((c) => c.data === null).sort(porDia)
  return grupos([['atrasados', atrasados], ...porData(datados.filter((c) => c.data! >= e.hoje)), ['bandeja', bandeja]], falta)
}

export function montarMural(e: Entrada): Mural {
  const abertos = e.cards.filter((c) => c.concluidoEm === null)
  // "Fazendo" sai do cronômetro e do tempo já registrado
  const fazendo = abertos
    .filter((c) => c.id === e.doCronometro || c.feitoMin > 0)
    .sort((a, b) => Number(b.id === e.doCronometro) - Number(a.id === e.doCronometro) || porDia(a, b))
  const resto = abertos.filter((c) => !fazendo.includes(c))
  const feitos = e.cards.filter((c) => c.concluidoEm !== null).sort((a, b) => b.concluidoEm!.localeCompare(a.concluidoEm!))
  const porDiaFeito = new Map<string, CardMural[]>()
  for (const c of feitos) porDiaFeito.set(c.feitoEm!, [...(porDiaFeito.get(c.feitoEm!) ?? []), c])
  return {
    aFazer: e.ciclo ? aFazerDoCiclo(e, resto) : aFazerDoCronograma(e, resto),
    fazendo,
    feito: grupos([...porDiaFeito].sort(([a], [b]) => b.localeCompare(a)), (c) => c.feitoMin)
  }
}

export type AcaoMural = 'comecar' | 'escolher' | 'concluir' | 'bateria' | 'registrar' | 'largar' | 'desfazer' | 'reabrir' | 'tem_bateria' | 'ja_feito'

/** Termina em bateria: o bloco comum de Questões ou Teste. */
const emBateria = (c: CardMural): boolean => c.kind === 'activity' && !c.revisaoMarcada && (c.activityType === 'questoes' || c.activityType === 'teste')

/** `noCronometro`: o card é o do relógio. Devolve null quando soltar não muda nada. */
export function acaoAoSoltar(card: CardMural, de: ColunaMural, para: ColunaMural, noCronometro: boolean): AcaoMural | null {
  if (de === para) return null
  if (de === 'feito') {
    if (para === 'fazendo') return 'ja_feito'
    return card.temBateria ? 'tem_bateria' : card.temRegistro ? 'desfazer' : 'reabrir'
  }
  if (para === 'fazendo') return card.disciplinaId ? 'comecar' : 'escolher'
  if (para === 'feito') return noCronometro ? 'concluir' : emBateria(card) ? 'bateria' : 'registrar'
  // de Fazendo para A fazer: primeiro o que está no relógio, depois o que já foi registrado
  return noCronometro ? 'largar' : card.temBateria ? 'tem_bateria' : 'desfazer'
}

type Agendado = { id: string; topicoId: string | null; activityType: TipoAtividade | null; data: string | null }
const ESTUDO = new Set<TipoAtividade>(['teoria', 'mapeamento', 'lei_seca'])

/** 6.5 ao começar: só avisa. Primeiro a teoria do mesmo assunto, depois os pré-requisitos. */
export function travaParaComecar(card: Agendado, abertos: Agendado[], ctx: ContextoTrava): string | null {
  const t = card.topicoId
  if (!t) return null
  const nome = (id: string): string => ctx.nomes[id] ?? id
  const concluidos = new Set(ctx.concluidos)
  if ((card.activityType === 'questoes' || card.activityType === 'teste') && !concluidos.has(t)) {
    const [teoria] = abertos
      .filter((x) => x.id !== card.id && x.topicoId === t && x.activityType && ESTUDO.has(x.activityType))
      .sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'))
    if (teoria) return `Trava didática: a teoria de ${nome(t)} ainda não foi feita.${teoria.data ? ` Ela está ${naData(teoria.data)}.` : ''}`
  }
  const falta = (ctx.prereqs[t] ?? []).find((r) => !concluidos.has(r))
  return falta ? `Trava didática: ${nome(t)} exige ${nome(falta)} antes.` : null
}
