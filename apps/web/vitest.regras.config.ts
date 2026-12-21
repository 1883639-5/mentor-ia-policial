import { defineConfig } from 'vitest/config'

// Só para `pnpm regras:web`: estes testes precisam do emulador do Firebase, e o `pnpm test` não.
export default defineConfig({
  test: { include: ['test-regras/**/*.test.ts'] }
})
