import { defineConfig } from 'vitest/config'

// Só para `pnpm regras:web`: estes testes precisam do emulador do Firebase, e o `pnpm test` não.
export default defineConfig({
  test: {
    include: ['test-regras/**/*.test.ts'],
    // o mesmo modo do `pnpm dev:web`, que deixa entrar o login de teste (o Vitest não lê o `mode` deste arquivo)
    env: { MODE: 'emulador' },
    // um arquivo por vez: todos usam o mesmo banco do emulador
    fileParallelism: false
  }
})
