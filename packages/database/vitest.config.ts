import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

const src = fileURLToPath(new URL('./src/', import.meta.url)).replaceAll('\\', '/')
const conexaoWasm = fileURLToPath(new URL('./test/apoio/conexao-wasm.ts', import.meta.url)).replaceAll('\\', '/')

// Os testes rodam nos dois SQLite. No `wasm` ficam de fora só os que dependem de arquivos e pastas.
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'node' } },
      {
        plugins: [
          {
            name: 'conexao-wasm',
            enforce: 'pre',
            resolveId: (origem, quem) => (origem === './conexao' && quem?.replaceAll('\\', '/').startsWith(src) ? conexaoWasm : undefined)
          }
        ],
        test: { name: 'wasm', exclude: [...configDefaults.exclude, 'test/{perfis,materiais,escritorio,backup,web}.test.ts'] }
      }
    ]
  }
})
