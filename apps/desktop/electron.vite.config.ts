import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// @pf/core-engine, @pf/database e @pf/servicos são TypeScript do workspace: ficam em devDependencies para entrarem no bundle do main.
export default defineConfig({
  // O indexador roda num utility process: é uma segunda entrada do main (out/main/indexador-worker.js).
  main: {
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/index.ts'), 'indexador-worker': resolve(__dirname, 'src/main/indexador-worker.ts') }
      }
    }
  },
  preload: {},
  renderer: {
    plugins: [react(), tailwindcss()]
  }
})
