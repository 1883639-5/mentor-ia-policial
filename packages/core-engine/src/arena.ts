// SPEC 6.9 — Arena de flashcards (FSRS via ts-fsrs). O "agora" sempre chega por parâmetro.
import { DefaultScheduler, type Grade } from 'ts-fsrs'
import { diaDeEstudo, inicioDoDiaUTC, somarDias } from './tempo'

export const ARENA = { retencao: 0.9, intervaloMaxDias: 180, novosPorDia: 20 } as const

export type TipoCard = 'cebraspe' | 'pergunta_resposta'
export type Nota = 1 | 2 | 3 | 4
export const NOMES_NOTA: Record<Nota, string> = { 1: 'Errei', 2: 'Com dúvida', 3: 'Certeza', 4: 'Fácil' }

type Agendador = Awaited<ReturnType<typeof DefaultScheduler>>
let agendador: Promise<Agendador> | null = null
const obter = () =>
  (agendador ??= DefaultScheduler({ desiredRetention: ARENA.retencao, maximumInterval: ARENA.intervaloMaxDias, enableFuzz: true }))

export type EstadoCard = { fsrsJson: string; dueAt: string }

const serializar = (c: Record<string, unknown>): EstadoCard => {
  const due = c.dueAt as Date
  return { fsrsJson: JSON.stringify(c), dueAt: due.toISOString() }
}
const desserializar = (json: string) => {
  const c = JSON.parse(json)
  return { ...c, dueAt: new Date(c.dueAt), lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt) : null }
}

export async function novoCartao(cardId: string, agora: string): Promise<EstadoCard> {
  const s = await obter()
  return serializar(s.newCard({ now: new Date(agora), cardId }) as unknown as Record<string, unknown>)
}

export async function revisarCartao(fsrsJson: string, nota: Nota, agora: string): Promise<EstadoCard> {
  const s = await obter()
  const r = s.review({ card: desserializar(fsrsJson), grade: nota as Grade, now: new Date(agora) })
  return serializar(r.card as unknown as Record<string, unknown>)
}

export type Resposta =
  | { tipo: 'cebraspe'; gabarito: 'C' | 'E'; resposta: 'C' | 'E'; confianca?: 2 | 3 | 4 }
  | { tipo: 'pergunta_resposta'; confianca: Nota }

/** Cebraspe: errou → Again (1) automático; acertou → a confiança escolhida. */
export function notaDaResposta(r: Resposta): Nota {
  if (r.tipo === 'pergunta_resposta') return r.confianca
  if (r.resposta !== r.gabarito) return 1
  if (!r.confianca) throw new Error('Acertou: escolha a confiança (Com dúvida, Certeza ou Fácil).')
  return r.confianca
}

export type CardNaFila = { id: string; dueAt: string; novo: boolean; criadoEm: string }

/** Cards que vencem até o fim do dia de estudo (SP): revisões por vencimento, depois novos até o limite diário. */
export function filaDoDia(cards: CardNaFila[], o: { agora: string; novosHoje: number; limiteNovos?: number }): string[] {
  const fim = Date.parse(inicioDoDiaUTC(somarDias(diaDeEstudo(o.agora), 1)))
  const vencidos = cards.filter((c) => Date.parse(c.dueAt) < fim)
  const revisoes = vencidos.filter((c) => !c.novo).sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.id.localeCompare(b.id))
  const vagas = Math.max(0, (o.limiteNovos ?? ARENA.novosPorDia) - o.novosHoje)
  const novos = vencidos
    .filter((c) => c.novo)
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id))
    .slice(0, vagas)
  return [...revisoes, ...novos].map((c) => c.id)
}

/** CSV de duas colunas `pergunta,resposta` (RFC 4180: aspas, "" e quebras de linha dentro do campo). */
export function lerCsvFlashcards(texto: string): { cards: { frente: string; verso: string }[]; ignoradas: number[] } {
  const linhas: { n: number; campos: string[] }[] = []
  let campos: string[] = []
  let campo = ''
  let aspas = false
  let linha = 1
  let inicio = 1
  const s = texto.replace(/^﻿/, '')
  const fecharLinha = () => {
    campos.push(campo)
    if (campos.length > 1 || campos[0]!.trim() !== '') linhas.push({ n: inicio, campos })
    campos = []
    campo = ''
  }
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!
    if (aspas) {
      if (ch === '"' && s[i + 1] === '"') (campo += '"'), i++
      else if (ch === '"') aspas = false
      else {
        if (ch === '\n') linha++
        if (!(ch === '\r' && s[i + 1] === '\n')) campo += ch
      }
    } else if (ch === '"') aspas = true
    else if (ch === ',') campos.push(campo), (campo = '')
    else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      fecharLinha()
      linha++
      inicio = linha
    } else campo += ch
  }
  if (campo !== '' || campos.length) fecharLinha()

  const cards: { frente: string; verso: string }[] = []
  const ignoradas: number[] = []
  for (const [i, l] of linhas.entries()) {
    const [a, b] = l.campos.map((x) => x.trim())
    if (i === 0 && l.campos.length === 2 && a!.toLowerCase() === 'pergunta' && b!.toLowerCase() === 'resposta') continue
    if (l.campos.length !== 2 || !a || !b) ignoradas.push(l.n)
    else cards.push({ frente: a, verso: b })
  }
  return { cards, ignoradas }
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()

/** Disciplina pelo nome da pasta (sem depender de acento ou caixa). */
export function disciplinaDaPasta(pasta: string, disciplinas: { id: string; nome: string; pasta?: string | null }[]): string | null {
  const alvo = normalizar(pasta)
  const d = disciplinas.find((x) => [x.pasta, x.nome, x.id].some((v) => v && normalizar(v) === alvo))
  return d?.id ?? null
}

/** Chave para detectar card repetido na importação. */
export const chaveDoCard = (frente: string) => normalizar(frente)

export type NovoCard = {
  tipo: TipoCard
  frente: string
  verso?: string | null
  gabarito?: 'C' | 'E' | null
  criadoPor: 'ia' | 'manual' | 'importado'
  fonteChunkId?: string | null
  fonteTexto?: string | null
}

export function validarCard(c: NovoCard): { ok: true } | { ok: false; erro: string } {
  if (!c.frente?.trim()) return { ok: false, erro: c.tipo === 'cebraspe' ? 'Escreva a afirmativa.' : 'Escreva a pergunta.' }
  if (c.tipo === 'cebraspe' && c.gabarito !== 'C' && c.gabarito !== 'E') return { ok: false, erro: 'Escolha o gabarito: Certo ou Errado.' }
  if (c.tipo === 'pergunta_resposta' && !c.verso?.trim()) return { ok: false, erro: 'Escreva a resposta.' }
  if (c.criadoPor === 'ia' && !c.fonteChunkId && !c.fonteTexto?.trim())
    return { ok: false, erro: 'Card da IA precisa de fonte (documento e página, ou trecho).' }
  return { ok: true }
}

/** Quando o card voltaria em cada nota, para mostrar nos botões. */
export async function previsaoCartao(fsrsJson: string, agora: string): Promise<Record<Nota, string>> {
  const [a, b, c, d] = await Promise.all(([1, 2, 3, 4] as const).map((n) => revisarCartao(fsrsJson, n, agora)))
  return { 1: a!.dueAt, 2: b!.dueAt, 3: c!.dueAt, 4: d!.dueAt }
}
