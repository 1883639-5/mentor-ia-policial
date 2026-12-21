// No projeto `wasm` do vitest, entra no lugar de src/conexao: os mesmos testes, no SQLite do navegador.
import type { Banco } from '../../src/banco'
import { abrirBancoWasm, carregarSqlite } from '../../src/sqlite-wasm'

export * from '../../src/banco'

const motor = await carregarSqlite()

export function abrirBanco(caminho: string): Banco {
  if (caminho !== ':memory:') throw new Error(`O SQLite do navegador só abre banco na memória: ${caminho}`)
  return abrirBancoWasm(motor)
}
