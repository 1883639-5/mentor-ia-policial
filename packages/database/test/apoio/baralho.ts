// Baralhos inventados para os testes da Arena (SPEC 6.36).
import type { CardDoBaralho, PacoteTexto, Rico } from '@pf/core-engine'

export const p = (s: string): Rico => [{ t: 'p', x: [{ s }] }]

/** Certo ou Errado, com gabarito Certo, se não disser. */
export const card = (codigo: string, assunto = 0, mais: Partial<CardDoBaralho> = {}): CardDoBaralho => ({
  codigo,
  assunto,
  tipo: 'cebraspe',
  gabarito: 'C',
  letras: [],
  frente: p(`frente ${codigo}`),
  verso: p(`verso ${codigo}`),
  ...mais
})

/** `assuntos`: nome → quantos cards. Os códigos são as iniciais do nome mais o número: a1, a2… */
export function pacote(assuntos: Record<string, number>): PacoteTexto {
  const nomes = Object.keys(assuntos)
  return {
    v: 1,
    nome: 'Baralho inventado',
    assuntos: nomes.map((nome) => ({ caminho: `Curso > ${nome}`, nome, niveis: ['Curso', nome] })),
    midias: [],
    cards: nomes.flatMap((nome, a) => Array.from({ length: assuntos[nome]! }, (_, i) => card(`${nome.toLowerCase()}${i + 1}`, a)))
  }
}
