// O estado da nuvem de cada concurso (SPEC 6.28), guardado ao lado do banco em `<conta>/<concurso>/nuvem`.
import type { EstadoLocal } from '@pf/core-engine'
import type { Armazem, Gravacao } from './armazem'

/** Banco que acabou de ser criado: nada da pessoa ainda. */
export const ESTADO_NOVO: EstadoLocal = { base: null, sujo: false, alteradoEm: null, mudancas: 0, guardarAnterior: false, enviando: null }
/** Banco que já existia antes da nuvem: não dá para saber se há algo da pessoa, então conta como se houvesse. */
const SEM_ESTADO: EstadoLocal = { ...ESTADO_NOVO, sujo: true }

export const chaveDoBanco = (conta: string, concurso: string): string => `${conta}/${concurso}`
export const chaveDoEstado = (conta: string, concurso: string): string => `${chaveDoBanco(conta, concurso)}/nuvem`

export const estadoEmBytes = (e: EstadoLocal): Uint8Array => new TextEncoder().encode(JSON.stringify(e))

/** O estado de um concurso que tem banco guardado. */
export async function lerEstado(armazem: Armazem, conta: string, concurso: string): Promise<EstadoLocal> {
  const dados = await armazem.ler(chaveDoEstado(conta, concurso))
  if (!dados) return SEM_ESTADO
  try {
    return { ...SEM_ESTADO, ...(JSON.parse(new TextDecoder().decode(dados)) as EstadoLocal) }
  } catch {
    return SEM_ESTADO
  }
}

export async function gravar(armazem: Armazem, chave: string, dados: Uint8Array, ...junto: Gravacao[]): Promise<void> {
  try {
    await armazem.gravar(chave, dados, ...junto)
  } catch (e) {
    const semEspaco = (e as Error | null)?.name === 'QuotaExceededError'
    throw new Error(`Não consegui salvar neste navegador${semEspaco ? ': o espaço acabou' : ''}.`, { cause: e })
  }
}

/** Banco e estado na mesma transação: um nunca fica guardado sem o outro. */
export const gravarBanco = (armazem: Armazem, conta: string, concurso: string, banco: Uint8Array, estado: EstadoLocal, ...junto: Gravacao[]): Promise<void> =>
  gravar(armazem, chaveDoBanco(conta, concurso), banco, { chave: chaveDoEstado(conta, concurso), dados: estadoEmBytes(estado) }, ...junto)
