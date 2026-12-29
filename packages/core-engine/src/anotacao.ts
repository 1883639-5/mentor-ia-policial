/** 6.39: anotação opcional de um estudo (páginas lidas e observação). */
export const MAX_OBSERVACAO = 500
const MAX_PAGINA = 99999
const MAX_QUANTIDADE = 9999

export type Anotacao = { paginaDe?: number | null; paginaAte?: number | null; paginas?: number | null; observacao?: string | null }
export type AnotacaoGravada = { paginaDe: number | null; paginaAte: number | null; paginas: number | null; observacao: string | null }

/** Páginas valem em todo registro de tempo, menos no tipo Questões. */
export const temPaginas = (tipo: string | null): boolean => tipo !== 'questoes'

const inteiroEntre = (v: number, max: number) => Number.isInteger(v) && v >= 1 && v <= max

/** Valida e completa a anotação. Com intervalo, a quantidade é calculada. */
export function normalizarAnotacao(a: Anotacao | undefined, tipo: string | null): AnotacaoGravada {
  const observacao = a?.observacao?.trim() || null
  if (observacao && observacao.length > MAX_OBSERVACAO) throw new Error(`A observação passa de ${MAX_OBSERVACAO} caracteres.`)

  const vazia = { paginaDe: null, paginaAte: null, paginas: null, observacao }
  if (!temPaginas(tipo)) return vazia

  const paginaDe = a?.paginaDe ?? null
  const paginaAte = a?.paginaAte ?? null
  if (paginaDe !== null || paginaAte !== null) {
    if (paginaDe === null || paginaAte === null) throw new Error('Informe o começo e o fim das páginas.')
    if (!inteiroEntre(paginaDe, MAX_PAGINA) || !inteiroEntre(paginaAte, MAX_PAGINA)) throw new Error(`As páginas vão de 1 a ${MAX_PAGINA}.`)
    if (paginaAte < paginaDe) throw new Error('A última página vem antes da primeira.')
    return { paginaDe, paginaAte, paginas: paginaAte - paginaDe + 1, observacao }
  }

  const paginas = a?.paginas ?? null
  if (paginas !== null && !inteiroEntre(paginas, MAX_QUANTIDADE)) throw new Error(`A quantidade de páginas vai de 1 a ${MAX_QUANTIDADE}.`)
  return { ...vazia, paginas }
}

/** A página de onde seguir; sem intervalo anotado, não há de onde. */
export const continuarDe = (a: { paginaAte: number | null }): number | null => (a.paginaAte === null ? null : a.paginaAte + 1)
