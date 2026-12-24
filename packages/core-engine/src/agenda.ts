// Google Agenda — quais eventos o cronograma pede e o que mudar na agenda para ela ficar igual (SPEC 6.32).
import type { Horario } from './horarios'
import { somarDias } from './tempo'

/** `cor`: 1 a 11, as cores de evento do Google; null = a da agenda. */
export type OpcoesAgenda = { cor: number | null; lembrete: 0 | 5 | 10 | 15 | 30; arena: boolean; revisoes: boolean }
/** `horario` null = dia inteiro. `chave` liga o evento ao bloco, mas muda a cada Refazer: não serve sozinha para comparar. */
export type Evento = { chave: string; dia: string; horario: Horario | null; titulo: string; descricao: string; cor: number | null; lembrete: number }
/** `dia` e `horario` são de onde o evento está agora; `diaDaMarca`, de onde o app o pôs. */
export type EventoNoGoogle = Evento & { id: string; diaDaMarca: string }
export type BlocoAgenda = {
  chave: string; dia: string; horario: Horario | null; feito: boolean; reforco: boolean
  disciplina: string; topico: string | null
  partes: { nome: string; min: number }[]
}
export type EntradaAgenda = {
  hoje: string
  /** Fim do cronograma. */
  fim: string
  blocos: BlocoAgenda[]
  arenas: { dia: string; horario: Horario }[]
  revisoes: { chave: string; dia: string; disciplina: string; topico: string | null; feita: boolean }[]
  opcoes: OpcoesAgenda
  endereco: string
}
export type SituacaoAgenda = 'sem-hora' | 'desligada' | 'perdeu-a-hora' | 'em-dia' | 'mudou' | 'acabando'

export const DIAS_ENVIADOS = 28
/** Com menos dias que isto pela frente, o app pede para atualizar. */
const DIAS_DE_AVISO = 7

export function periodoDaAgenda(hoje: string, fim: string): { de: string; ate: string } {
  const ate = somarDias(hoje, DIAS_ENVIADOS - 1)
  return { de: hoje, ate: fim < ate ? fim : ate }
}

/** Os eventos do período, em ordem de dia e hora. O que já foi feito só fica no dia de hoje. */
export function montarEventos(e: EntradaAgenda): { eventos: Evento[]; semHorario: number; ate: string } {
  const { de, ate } = periodoDaAgenda(e.hoje, e.fim)
  const vale = (x: { dia: string }, feito: boolean) => x.dia >= de && x.dia <= ate && (!feito || x.dia === e.hoje)
  const { cor, lembrete } = e.opcoes
  const blocos = e.blocos.filter((b) => vale(b, b.feito))
  const eventos: Evento[] = blocos.filter((b) => b.horario).map((b) => ({
    chave: b.chave, dia: b.dia, horario: b.horario,
    titulo: b.reforco ? `Reforço · ${b.topico ?? b.disciplina}` : [b.disciplina, b.topico].filter(Boolean).join(' · '),
    descricao: `${b.partes.map((p) => `${p.nome} ${p.min} min`).join(' · ')}\n\n${e.endereco}`, cor, lembrete
  }))
  if (e.opcoes.arena) {
    for (const a of e.arenas) if (vale(a, false)) eventos.push({ chave: `arena-${a.dia}`, dia: a.dia, horario: a.horario, titulo: 'Arena', descricao: e.endereco, cor, lembrete })
  }
  if (e.opcoes.revisoes) {
    for (const r of e.revisoes) if (vale(r, r.feita)) eventos.push({ chave: r.chave, dia: r.dia, horario: null, titulo: `Revisão · ${r.topico ?? r.disciplina}`, descricao: e.endereco, cor, lembrete: 0 })
  }
  eventos.sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : (a.horario?.ini ?? -1) - (b.horario?.ini ?? -1)))
  return { eventos, semHorario: blocos.filter((b) => !b.horario && !b.feito).length, ate }
}

/** Tudo o que a pessoa vê no evento, sem a chave. */
const conteudo = (e: Evento): string => JSON.stringify([e.dia, e.horario && [e.horario.ini, e.horario.fim], e.titulo, e.descricao, e.cor, e.lembrete])

/** FNV-1a de 32 bits: curto, estável entre aparelhos e suficiente para dizer "este dia mudou". */
function resumir(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

export function resumoPorDia(eventos: Evento[]): Record<string, string> {
  const porDia: Record<string, string[]> = {}
  for (const e of eventos) (porDia[e.dia] ??= []).push(conteudo(e))
  return Object.fromEntries(Object.entries(porDia).map(([dia, lista]) => [dia, resumir(lista.sort().join('\n'))]))
}

/**
 * O que fazer na agenda, de hoje em diante. Os iguais casam pelo conteúdo, porque Refazer troca todas as chaves;
 * só o que sobra casa pela chave, para um bloco que mudou de hora ser corrigido em vez de apagado e recriado.
 */
export function compararAgenda(desejados: Evento[], noGoogle: EventoNoGoogle[], hoje: string): { criar: Evento[]; corrigir: { id: string; evento: Evento }[]; retirar: string[] } {
  const sobrando = new Set(noGoogle.filter((g) => g.diaDaMarca >= hoje))
  const casar = (lista: Evento[], serve: (g: EventoNoGoogle, e: Evento) => boolean, casou: (g: EventoNoGoogle, e: Evento) => void) =>
    lista.filter((e) => {
      const g = [...sobrando].find((x) => serve(x, e))
      if (!g) return true
      sobrando.delete(g)
      casou(g, e)
      return false
    })
  const corrigir: { id: string; evento: Evento }[] = []
  const diferentes = casar(desejados, (g, e) => g.diaDaMarca === e.dia && conteudo(g) === conteudo(e), () => {})
  const criar = casar(diferentes, (g, e) => g.chave === e.chave, (g, evento) => corrigir.push({ id: g.id, evento }))
  return { criar, corrigir, retirar: [...sobrando].map((g) => g.id) }
}

export function situacaoDaAgenda(e: {
  ligada: boolean; temHora: boolean; enviado: { ate: string; dias: Record<string, string> } | null
  desejados: Evento[]; hoje: string; fim: string
}): SituacaoAgenda {
  if (!e.ligada) return e.temHora ? 'desligada' : 'sem-hora'
  if (!e.temHora) return 'perdeu-a-hora'
  if (!e.enviado) return 'mudou'
  const { ate, dias } = e.enviado
  const agora = resumoPorDia(e.desejados)
  // Até onde foi enviado, e não até o fim de agora: num cronograma encurtado, o que sobrou no Google também é diferença.
  if ([...Object.keys(agora), ...Object.keys(dias)].some((d) => d >= e.hoje && d <= ate && agora[d] !== dias[d])) return 'mudou'
  return ate < e.fim && ate < somarDias(e.hoje, DIAS_DE_AVISO) ? 'acabando' : 'em-dia'
}
