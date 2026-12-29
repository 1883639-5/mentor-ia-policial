// SPEC 6.37 — Colegas: o que vai na ficha, o que vale como apelido e recado, e o que é recado novo.
import { BICHOS_AVATAR, TRILHAS, type BichoAvatar, type IdTrilha } from './conquistas'
import { IDS_LENDARIOS, TIPOS_DESAFIO, type Desafio, type IdLendario, type TipoDesafio } from './desafios'

export const APELIDO_MAX = 16
export const FRASE_MAX = 80
export const RECADO_MAX = 300
export const BREVES_NA_FICHA = 8
const NIVEL_MAX = 5

/** O brevê sem a matéria, o acerto pedido nem o porquê: é de um colega, não da mentoria. */
export type BreveDaFicha = Pick<Desafio, 'tipo' | 'nome' | 'dificuldade' | 'alvo' | 'unidade' | 'lendario'>
export type NumerosDaFicha = {
  divisas: number
  minutos: number
  questoes: number
  sequencia: number
  /** só as ganhas, com o nível */
  medalhas: Partial<Record<IdTrilha, number>>
  breves: BreveDaFicha[]
}

/** `cumpridos`: do mais novo para o mais antigo. */
export function montarNumeros(e: { divisas: number; minutos: number; questoes: number; sequencia: number; trilhas: readonly { id: IdTrilha; nivel: number }[]; cumpridos: readonly Desafio[] }): NumerosDaFicha {
  return {
    divisas: e.divisas,
    minutos: e.minutos,
    questoes: e.questoes,
    sequencia: e.sequencia,
    medalhas: Object.fromEntries(e.trilhas.filter((t) => t.nivel > 0).map((t) => [t.id, t.nivel])),
    // o cumprido antes de a dificuldade ser gravada conta como Médio, como no Perfil
    breves: e.cumpridos.slice(0, BREVES_NA_FICHA).map(({ tipo, nome, dificuldade, alvo, unidade, lendario }) => ({ tipo, nome, dificuldade: dificuldade ?? 2, alvo, unidade, ...(lendario && { lendario }) }))
  }
}

const objeto = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
const inteiro = (x: unknown): number => (Number.isSafeInteger(x) && (x as number) > 0 ? (x as number) : 0)
/** Só letras, números e espaço: o nome e a unidade entram no desenho do brevê, e quem os escreveu foi outra pessoa. */
const curto = (x: unknown): x is string => typeof x === 'string' && /^[\p{L}\p{N} ]{1,40}$/u.test(x)

function lerBreve(x: unknown): BreveDaFicha[] {
  const { tipo, nome, dificuldade, alvo, unidade, lendario } = objeto(x)
  if (!TIPOS_DESAFIO.includes(tipo as TipoDesafio) || !curto(nome) || !curto(unidade) || ![1, 2, 3].includes(dificuldade as number) || !inteiro(alvo)) return []
  // o lendário de um ano que esta versão não conhece não tem desenho
  if (tipo === 'lendario' && !IDS_LENDARIOS.includes(lendario as IdLendario)) return []
  return [{ tipo: tipo as TipoDesafio, nome, dificuldade: dificuldade as 1 | 2 | 3, alvo: alvo as number, unidade, ...(tipo === 'lendario' && { lendario: lendario as IdLendario }) }]
}

/** Quem gravou foi o app de outra pessoa, talvez de outra versão: o que não se conhece fica de fora, e nada aqui rejeita. */
export function lerNumeros(json: string): NumerosDaFicha {
  let lido: unknown
  try {
    lido = JSON.parse(json)
  } catch {
    lido = null
  }
  const x = objeto(lido)
  const medalhas = objeto(x.medalhas)
  return {
    divisas: inteiro(x.divisas),
    minutos: inteiro(x.minutos),
    questoes: inteiro(x.questoes),
    sequencia: inteiro(x.sequencia),
    medalhas: Object.fromEntries(TRILHAS.map((t) => [t.id, inteiro(medalhas[t.id])] as const).filter(([, n]) => n > 0 && n <= NIVEL_MAX)),
    breves: Array.isArray(x.breves) ? x.breves.flatMap(lerBreve).slice(0, BREVES_NA_FICHA) : []
  }
}

/** Bicho que esta versão não tem vira onça. */
export const bichoDaFicha = (x: string): BichoAvatar => (BICHOS_AVATAR.includes(x as BichoAvatar) ? (x as BichoAvatar) : 'onca')

/** Controles, espaços de largura zero e os que invertem a escrita: não se veem, e servem para imitar o nome de outro. */
const INVISIVEIS = /[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu
const numaLinha = (t: string): string => t.replace(/\s+/g, ' ').replace(INVISIVEIS, '').trim()

export function conferirApelido(texto: string): { apelido: string } | { erro: string } {
  const apelido = numaLinha(texto)
  return apelido.length < 2 || apelido.length > APELIDO_MAX ? { erro: `O apelido precisa ter de 2 a ${APELIDO_MAX} letras.` } : { apelido }
}

/** O apelido de quem aparece sozinho (EX-253): o nome do Perfil; sem ele, o primeiro nome da conta Google. */
export function apelidoSugerido(doPerfil: string, daConta: string): string {
  for (const nome of [doPerfil, daConta.trim().split(/\s+/)[0] ?? '']) {
    const r = conferirApelido(numaLinha(nome).slice(0, APELIDO_MAX).trim())
    if ('apelido' in r) return r.apelido
  }
  return 'Colega'
}

export function conferirFrase(texto: string): { frase: string } | { erro: string } {
  const frase = numaLinha(texto)
  return frase.length > FRASE_MAX ? { erro: `A frase pode ter até ${FRASE_MAX} letras.` } : { frase }
}

export function conferirRecado(bruto: string): { texto: string } | { erro: string } {
  const texto = bruto
    .replace(/\r\n?/g, '\n')
    .replace(INVISIVEIS, (c) => (c === '\n' ? c : ''))
    .trim()
  if (!texto) return { erro: 'Escreva o recado antes de enviar.' }
  return texto.length > RECADO_MAX ? { erro: `O recado pode ter até ${RECADO_MAX} letras.` } : { texto }
}

/** O nome da conversa: os dois identificadores em ordem, para a dupla nunca ter duas. */
export const parDe = (a: string, b: string): string => [a, b].sort().join('_')

/** `lido`: até quando cada um leu. Tudo na hora do servidor, em ISO. */
export type ConversaResumida = { ultimoEm: string | null; ultimoDe: string | null; lido: Record<string, string> }

export function temRecadoNovo(c: ConversaResumida, eu: string): boolean {
  return c.ultimoEm !== null && c.ultimoDe !== eu && c.ultimoEm > (c.lido[eu] ?? '')
}

export function ordenarColegas<T extends { apelido: string; novo: boolean; ultimoEm: string | null }>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => Number(b.novo) - Number(a.novo) || (b.ultimoEm ?? '').localeCompare(a.ultimoEm ?? '') || a.apelido.localeCompare(b.apelido, 'pt-BR'))
}

export const tituloDoAviso = (apelidos: readonly string[]): string => (apelidos.length === 1 ? `Recado de ${apelidos[0]}` : `${apelidos.length} colegas deixaram recados`)
