// SPEC 6.36 — o que as telas do baralho do Anki dizem e como separam os assuntos. Sem React, para os testes.
import { diaDeEstudo } from '@pf/core-engine'
import type { AssuntoNaConferencia, AssuntoVisao, BaralhoVisao, Conferencia, FaseDoBaralho } from '../../shared/canais'

export const inteiro = (n: number): string => n.toLocaleString('pt-BR')

/** Para cima: um baralho de 40 KB não é "0 MB". */
export const megas = (bytes: number): number => Math.ceil(bytes / 1_000_000)
export const espacoUsado = (usado: number, limite: number): string => `${megas(usado)} de ${megas(limite)} MB usados`

export function situacaoDoBaralho({ fase, feitas, total }: { fase: FaseDoBaralho; feitas: number; total: number }): string {
  switch (fase) {
    case 'guardado':
      return feitas < total ? 'Na sua conta. As imagens chegam quando aparecerem.' : 'Na sua conta'
    case 'enviando':
      return `Enviando ${feitas} de ${total}`
    case 'chegando':
      return 'Chegando de outro aparelho'
    case 'parado':
      return 'Esperando a internet'
    case 'sem-espaco':
      return 'Não coube na sua conta: está só neste aparelho'
    case 'sem-lugar':
      return 'Falta espaço neste navegador. Libere espaço e abra o app de novo.'
    case 'estragado':
      return 'Uma parte não abre. Importe o arquivo de novo.'
  }
}

export type GrupoSemMateria = { grupo: string; caminhos: string[]; cards: number }

/** Os assuntos sem matéria, pelo nível de cima do caminho: é o que a pessoa reconhece no baralho dela. */
export function agruparSemMateria(assuntos: AssuntoNaConferencia[]): GrupoSemMateria[] {
  const grupos = new Map<string, GrupoSemMateria>()
  for (const a of assuntos) {
    if (a.disciplinaId) continue
    const nome = a.caminho.split(' > ')[0]!
    const g = grupos.get(nome) ?? { grupo: nome, caminhos: [], cards: 0 }
    g.caminhos.push(a.caminho)
    g.cards += a.cards
    grupos.set(nome, g)
  }
  return [...grupos.values()]
}

export function separarAssuntos(assuntos: AssuntoNaConferencia[]): { paraConferir: AssuntoNaConferencia[]; sugeridos: AssuntoNaConferencia[] } {
  return { paraConferir: assuntos.filter((a) => a.certeza !== 'boa'), sugeridos: assuntos.filter((a) => a.certeza === 'boa') }
}

export function naFila(a: AssuntoVisao, hoje: string): { sim: boolean; texto: string } {
  if (!a.disciplinaId) return { sim: false, texto: 'Sem matéria: não entra na fila' }
  if (a.estudadoEm) {
    const dia = diaDeEstudo(a.estudadoEm)
    return { sim: true, texto: dia === hoje ? 'Sim, estudado hoje' : `Sim, estudado em ${dia.slice(8, 10)}/${dia.slice(5, 7)}` }
  }
  return a.liberadoEm ? { sim: true, texto: 'Sim, liberado por você' } : { sim: false, texto: 'Ainda não estudado' }
}

/** Há baralho, e nada dele pode dar card novo. */
export function semAssuntoNaFila(baralhos: BaralhoVisao[], hoje: string): boolean {
  return baralhos.length > 0 && !baralhos.some((b) => b.assuntos.some((a) => naFila(a, hoje).sim))
}

export type NovosDoAssunto = { assunto: string; quantos: number; hoje: boolean }

/** Os novos de baralho que estão na fila, por assunto. */
export function novosPorAssunto(fila: { novo: boolean; assunto?: string; disciplinaId: string; rico?: { baralhoId: string } }[], baralhos: BaralhoVisao[], hoje: string): NovosDoAssunto[] {
  const r = new Map<string, NovosDoAssunto>()
  for (const c of fila) {
    if (!c.novo || !c.rico || !c.assunto) continue
    const chave = `${c.rico.baralhoId}/${c.disciplinaId}/${c.assunto}`
    const x = r.get(chave)
    if (x) x.quantos++
    else {
      const doBaralho = baralhos.find((b) => b.id === c.rico!.baralhoId)?.assuntos.filter((a) => a.nome === c.assunto && a.disciplinaId === c.disciplinaId) ?? []
      r.set(chave, { assunto: c.assunto, quantos: 1, hoje: doBaralho.some((a) => !!a.estudadoEm && diaDeEstudo(a.estudadoEm) === hoje) })
    }
  }
  return [...r.values()]
}

export function resumoDoBaralho(b: BaralhoVisao): { cards: number; vistos: number } {
  return { cards: b.assuntos.reduce((t, a) => t + a.total, 0), vistos: b.assuntos.reduce((t, a) => t + a.vistos, 0) }
}

const FORA: Record<Conferencia['fora'][number]['motivo'], { rotulo: string; valor: (n: number) => string }> = {
  repetido: { rotulo: 'Cards repetidos, iguais em tudo', valor: (n) => `${inteiro(n)} pulados` },
  'imagem-tapada': { rotulo: 'Cards com imagem tapada, que a Arena não mostra', valor: (n) => `${inteiro(n)} fora` },
  'sem-frente-ou-verso': { rotulo: 'Cards sem frente ou sem verso', valor: (n) => `${inteiro(n)} fora` }
}

export function linhasDaLeitura(c: Conferencia): [string, string][] {
  const linhas: [string, string][] = c.fora.filter((f) => f.quantos > 0).map((f) => [FORA[f.motivo].rotulo, FORA[f.motivo].valor(f.quantos)])
  if (c.semGabarito) linhas.push(['Gabarito não reconhecido, viram pergunta e resposta', inteiro(c.semGabarito)])
  if (c.imagensQueFaltam) linhas.push(['Imagens que não vieram no arquivo', inteiro(c.imagensQueFaltam)])
  return linhas
}
