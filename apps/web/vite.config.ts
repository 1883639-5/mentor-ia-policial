import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { CONFIGURACAO_DO_EMULADOR, lerConfiguracao } from './configuracao.ts'
import { politica } from './politica.ts'

const pasta = fileURLToPath(new URL('.', import.meta.url))

const politicaDeConteudo = (p: Parameters<typeof politica>[0]): Plugin => ({
  name: 'politica-de-conteudo',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('%POLITICA%', politica(p)) }
})

export default defineConfig(({ mode, isPreview }) => {
  const emulador = mode === 'emulador'
  // os testes e o `vite preview` não montam página: não há chave para ler
  const semPagina = mode === 'test' || isPreview === true
  const configuracao = emulador || semPagina ? CONFIGURACAO_DO_EMULADOR : lerConfiguracao(loadEnv(mode, pasta, ['VITE_FIREBASE_', 'VITE_RECAPTCHA_']))
  return {
    // no emulador, nem o import.meta.env vê o .env.local
    envDir: emulador ? false : pasta,
    define: { CONFIGURACAO_DO_FIREBASE: JSON.stringify(configuracao) },
    plugins: [react(), tailwindcss(), politicaDeConteudo({ emulador, authDomain: configuracao.authDomain, leitura: configuracao.recaptcha !== undefined })],
    // o pacote acha o .wasm ao lado do próprio arquivo; pré-empacotado, ele perde esse caminho
    optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
    worker: { format: 'es' },
    // as telas, os editais e as fontes ficam fora de apps/web
    server: { port: 5174, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } }
  }
})
