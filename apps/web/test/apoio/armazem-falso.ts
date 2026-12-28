import { vi } from 'vitest'
import type { Armazem } from '../../src/worker/armazem'

/** O armazém na memória. `gravar` é espião: dá para fazer uma gravação falhar ou demorar. */
export function armazemFalso(guardado: Map<string, Uint8Array>) {
  const gravar = vi.fn<Armazem['gravar']>(async (chave, dados, ...junto) => {
    guardado.set(chave, dados.slice())
    for (const j of junto) guardado.set(j.chave, j.dados.slice())
  })
  const armazem = {
    ler: async (chave) => guardado.get(chave)?.slice(),
    gravar,
    apagar: async (...chaves) => chaves.forEach((c) => guardado.delete(c)),
    apagarConta: async (conta) => {
      for (const c of [...guardado.keys()]) if (c.startsWith(`${conta}/`) && !['dono', 'marca'].some((x) => c === `${conta}/${x}`)) guardado.delete(c)
    }
  } satisfies Armazem
  return { ...armazem, gravar }
}
