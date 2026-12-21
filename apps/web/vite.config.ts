import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // o pacote acha o .wasm ao lado do próprio arquivo; pré-empacotado, ele perde esse caminho
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  worker: { format: 'es' },
  // as telas, os editais e as fontes ficam fora de apps/web
  server: { port: 5174, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } }
})
