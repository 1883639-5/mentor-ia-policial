import { defineConfig } from 'vitest/config'

// Só para `pnpm --filter @pf/web leitura`: gasta cota do Gemini e precisa dos PDFs e da chave, que ficam fora do git.
export default defineConfig({
  test: { include: ['test-leitura/**/*.test.ts'], fileParallelism: false, testTimeout: 15 * 60_000 }
})
