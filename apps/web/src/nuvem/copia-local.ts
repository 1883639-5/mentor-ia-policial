// O que há neste navegador de cada conta, visto pela página com o app fechado (SPEC 6.29): serve para apagar os próprios dados aqui
// e para perceber que foram apagados em outro aparelho.
import type { CopiaDaqui } from '@pf/core-engine'
import { chaveDaMarca, chaveDoDono, type ArmazemDaAba } from '../worker/armazem'

export type CopiaLocal = {
  /** Contas com algo guardado aqui além do dono da aba e da data da marca. */
  contas(): Promise<string[]>
  ler(uid: string): Promise<CopiaDaqui>
  /**
   * Apaga tudo da conta (bancos, preferências, conferência e o tempo por registrar) e guarda `em` como a data conhecida; com null, fica a que havia.
   * Assume a conta: outra aba, mesmo congelada, não grava mais por cima. Se parar no meio, a data não muda e a próxima vez apaga de novo.
   */
  apagar(uid: string, em: string | null): Promise<void>
}

type Opcoes = {
  armazem: ArmazemDaAba
  memoria: Pick<Storage, 'length' | 'key' | 'removeItem'>
}

/** Não são contas: os registros da etapa 1 e o que é da página. */
const FORA = ['local', 'delogocon']

export function criarCopiaLocal({ armazem, memoria }: Opcoes): CopiaLocal {
  const naMemoria = (): string[] => Array.from({ length: memoria.length }, (_, i) => memoria.key(i) ?? '')
  const deRegistros = (chave: string, uid: string): boolean => chave.startsWith(`${uid}/`) && chave !== chaveDoDono(uid) && chave !== chaveDaMarca(uid)

  return {
    async contas() {
      const chaves = [...(await armazem.chaves()), ...naMemoria()].filter((c) => c.includes('/'))
      const contas = new Set(chaves.map((c) => c.slice(0, c.indexOf('/'))).filter((uid) => !FORA.includes(uid)))
      return [...contas].filter((uid) => chaves.some((c) => deRegistros(c, uid)))
    },

    async ler(uid) {
      const marca = await armazem.ler(chaveDaMarca(uid))
      return {
        conhecida: marca ? new TextDecoder().decode(marca) : null,
        temRegistros: (await armazem.chaves()).some((c) => deRegistros(c, uid))
      }
    },

    async apagar(uid, em) {
      await armazem.assumir(uid)
      await armazem.apagarConta(uid)
      for (const chave of naMemoria()) if (chave.startsWith(`${uid}/`)) memoria.removeItem(chave)
      if (em !== null) await armazem.gravar(chaveDaMarca(uid), new TextEncoder().encode(em))
    }
  }
}
