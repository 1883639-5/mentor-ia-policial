// SPEC 6.31 — Horários fixos nas telas: as horas em texto, a edição das faixas, o agora e a linha do tempo. A hora de cada
// bloco vem pronta do banco.
import { diaDeEstudo, juntarFaixas, minutoDoDia, validarFaixas, type agoraOuProximo, type DiaCal, type EntradaCal, type Faixa, type Horario } from '@pf/core-engine'
import type { ItemSemana, Tempo } from '../../shared/canais'
import { duracaoCurta } from './formato'
import { rotuloItem } from './itens'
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

/** O que se manda ao banco. Desligado, a faixa pela metade ou inválida, que ninguém vê nem corrige, fica para trás. */
export function tempoParaEnviar(t: Tempo): Tempo {
  if (t.ativo) return t
  return { ...t, faixas: t.faixas.map((fs) => fs.reduce<Faixa[]>((r, f) => (preenchida(f) && !validarFaixas([...r, f]) ? [...r, f] : r), [])) }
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

export const faixaTexto = (h: Horario): string => `${horaTexto(h.ini)}–${horaTexto(h.fim)}`

/** O quadro acima da lista de Hoje; null quando não há nada por fazer. `nome`: a matéria do bloco. */
export function fraseDoAgora(r: ReturnType<typeof agoraOuProximo<{ nome: string; horario: Horario | null; feito: boolean }>>): { titulo: string; botao: string } | null {
  if (!r) return null
  if (r.tipo === 'acabou') return { titulo: 'Os horários de hoje acabaram', botao: 'Fazer agora' }
  const { nome, horario } = r.bloco
  if (r.tipo === 'agora') return { titulo: `Agora: ${nome}, até ${horaTexto(horario!.fim)}`, botao: 'Iniciar' }
  return { titulo: `Próximo: ${nome} às ${horaTexto(horario!.ini)}, em ${duracaoCurta(r.faltaMin)}`, botao: 'Adiantar' }
}

/** O que aparece à direita de um bloco de hoje, no lugar da duração. */
export function situacaoDaHora(b: { horario: Horario | null; feito: boolean; estudado?: Horario | undefined; min: number }, minuto: number): string {
  if (b.feito) return b.estudado ? `feito ${faixaTexto(b.estudado)}` : 'feito'
  if (!b.horario) return 'sem horário'
  return b.horario.fim <= minuto ? `era às ${horaTexto(b.horario.ini)}` : duracaoCurta(b.min)
}

export type LinhaTempo =
  | { tipo: 'bloco'; entrada: EntradaCal; hora: Horario }
  | { tipo: 'livre'; ini: number; min: number }
  | { tipo: 'agora'; minuto: number }
  | { tipo: 'arena'; hora: Horario }
  | { tipo: 'sem-hora'; entrada: EntradaCal }

/**
 * O dia em ordem de hora, com os intervalos livres de 30 min ou mais, a marca de agora (`minuto`; null fora de hoje) e
 * a Arena. O que não tem hora vai para o fim. No dia passado não há intervalo livre: só o que foi estudado tem hora.
 */
export function linhaDoTempo(dia: DiaCal, minuto: number | null): LinhaTempo[] {
  const r: LinhaTempo[] = []
  const semHora: LinhaTempo[] = []
  let marcado = minuto === null
  const marcar = (ate: number) => {
    if (marcado || minuto! >= ate) return
    marcado = true
    r.push({ tipo: 'agora', minuto: minuto! })
  }
  let fim: number | null = null
  for (const entrada of dia.entradas) {
    const hora = entrada.horario ?? entrada.estudado
    if (!hora) {
      semHora.push({ tipo: 'sem-hora', entrada })
      continue
    }
    if (dia.estado !== 'passado' && fim !== null && hora.ini - fim >= 30) {
      // a marca cai antes do intervalo em que se está
      if (minuto !== null && minuto >= fim) marcar(hora.ini)
      r.push({ tipo: 'livre', ini: fim, min: hora.ini - fim })
    }
    marcar(hora.ini)
    r.push({ tipo: 'bloco', entrada, hora })
    fim = Math.max(fim ?? 0, hora.fim)
  }
  if (dia.arena && dia.noCronograma && !dia.entradas.some((e) => e.origem === 'arena')) {
    marcar(dia.arena.ini)
    r.push({ tipo: 'arena', hora: dia.arena })
  }
  marcar(1440)
  return [...r, ...semHora]
}

export type OpcaoDeTroca = { id: string; hora: Horario; nome: string; tipos: string; min: number }

/**
 * As opções de troca na tela, dos cards que o motor liberou (`itensTrocaveis`). Teoria e questões do mesmo bloco trocam
 * juntas, então são uma opção só.
 */
export function opcoesDeTroca(itens: ItemSemana[], cabem: string[]): OpcaoDeTroca[] {
  const blocos = new Map<string, ItemSemana[]>()
  for (const x of itens) {
    if (!cabem.includes(x.id) || !x.horario) continue
    const chave = x.grupo === null ? x.id : `g${x.grupo}`
    blocos.set(chave, [...(blocos.get(chave) ?? []), x])
  }
  return [...blocos.values()]
    .map((partes) => {
      const emOrdem = [...partes].sort((a, b) => a.horario!.ini - b.horario!.ini)
      const [um] = emOrdem as [ItemSemana, ...ItemSemana[]]
      return {
        id: um.id,
        hora: { ini: um.horario!.ini, fim: Math.max(...emOrdem.map((x) => x.horario!.fim)) },
        nome: um.disciplina ?? rotuloItem(um),
        tipos: [...new Set(emOrdem.map((x) => rotuloItem(x)))].join(' e '),
        min: emOrdem.reduce((a, x) => a + x.duracaoMin, 0)
      }
    })
    .sort((a, b) => a.hora.ini - b.hora.ini)
}

/** Do começo da primeira sessão do dia ao fim da última (como o calendário); null sem sessão nesse dia. */
export function estudadoNoDia(sessoes: { quando: string; minutos: number }[], dia: string): Horario | null {
  const doDia = sessoes.filter((s) => diaDeEstudo(s.quando) === dia).map((s) => ({ ini: minutoDoDia(s.quando), fim: Math.min(1440, minutoDoDia(s.quando) + s.minutos) }))
  return doDia.length ? { ini: Math.min(...doDia.map((h) => h.ini)), fim: Math.max(...doDia.map((h) => h.fim)) } : null
}
