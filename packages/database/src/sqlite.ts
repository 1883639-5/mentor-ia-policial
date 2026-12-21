// O pouco de SQLite que o app usa. Serve ao node:sqlite (Windows) e ao SQLite WASM (navegador).
export type Comando = {
  /** undefined quando não há linha */
  get(...p: unknown[]): unknown
  all(...p: unknown[]): unknown[]
  run(...p: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint }
  /** linhas como listas, na ordem das colunas (o Drizzle precisa: junções repetem nomes de coluna) */
  setReturnArrays(sim: boolean): void
}

export type SqliteBruto = {
  prepare(sql: string): Comando
  exec(sql: string): void
  close(): void
  readonly isOpen: boolean
}
