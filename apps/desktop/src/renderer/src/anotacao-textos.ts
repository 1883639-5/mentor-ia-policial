// SPEC 6.39 — os campos e os textos da anotação (páginas lidas e observação). Sem tela: dá para testar sozinho.
import { normalizarAnotacao, type Anotacao, type AnotacaoGravada } from '@pf/core-engine'
import type { UltimaAnotacao } from '../../shared/canais'

export type CamposDaAnotacao = { modo: 'intervalo' | 'quantidade'; de: string; ate: string; quantas: string; observacao: string }

const texto = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n))
const numero = (s: string) => (s.trim() === '' ? null : Number(s))
const nPaginas = (n: number) => `${n} ${n === 1 ? 'página' : 'páginas'}`

/** O que está gravado volta na forma em que foi informado; sem nada, vale a forma pedida. */
export function camposDe(a: AnotacaoGravada | null, modo: CamposDaAnotacao['modo']): CamposDaAnotacao {
  return {
    modo: a?.paginaDe != null ? 'intervalo' : a?.paginas != null ? 'quantidade' : modo,
    de: texto(a?.paginaDe),
    ate: texto(a?.paginaAte),
    quantas: a?.paginaDe != null ? '' : texto(a?.paginas),
    observacao: a?.observacao ?? ''
  }
}

/** O que vai ao app; `undefined` se nada foi preenchido. */
export function anotacaoDe(c: CamposDaAnotacao, comPaginas: boolean): Anotacao | undefined {
  const a: Anotacao = {}
  if (comPaginas && c.modo === 'intervalo' && (c.de.trim() || c.ate.trim())) {
    a.paginaDe = numero(c.de)
    a.paginaAte = numero(c.ate)
  }
  if (comPaginas && c.modo === 'quantidade' && c.quantas.trim()) a.paginas = numero(c.quantas)
  if (c.observacao.trim()) a.observacao = c.observacao
  return Object.keys(a).length ? a : undefined
}

/** A mensagem da regra, ou null se dá para salvar. */
export function erroDaAnotacao(c: CamposDaAnotacao, comPaginas: boolean): string | null {
  try {
    normalizarAnotacao(anotacaoDe(c, comPaginas), comPaginas ? null : 'questoes')
    return null
  } catch (e) {
    return (e as Error).message
  }
}

/** A conta ao lado das duas caixas. */
export function contaDoIntervalo(c: CamposDaAnotacao): { texto: string; erro: boolean } {
  const de = numero(c.de)
  const ate = numero(c.ate)
  if (de === null && ate === null) return { texto: '', erro: false }
  if (ate === null) return { texto: 'Falta o fim.', erro: false }
  if (de === null) return { texto: 'Falta o começo.', erro: false }
  if (ate < de) return { texto: 'O fim vem antes do começo.', erro: true }
  return { texto: `= ${nPaginas(ate - de + 1)}`, erro: false }
}

export function textoPaginas(a: AnotacaoGravada): string | null {
  if (a.paginas === null) return null
  return a.paginaDe === null ? nPaginas(a.paginas) : `p. ${a.paginaDe}–${a.paginaAte} · ${nPaginas(a.paginas)}`
}

export function textoUltima(u: UltimaAnotacao): string {
  const onde = u.paginaAte !== null ? `parou na p. ${u.paginaAte}` : u.paginas !== null ? `leu ${nPaginas(u.paginas)}` : u.observacao
  return `Da última vez (${u.dia.slice(8)}/${u.dia.slice(5, 7)}): ${onde}`
}

/** Na planilha, um texto que começa por = + − ou @ seria lido como fórmula: o espaço o mantém como texto. */
export const textoDeCelula = (s: string | null): string => (s && /^[=+\-@]/.test(s) ? ` ${s}` : (s ?? ''))
