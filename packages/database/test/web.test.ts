// A entrada @pf/database/web roda no navegador: nada de node:* no código final.
import { fileURLToPath } from 'node:url'
import { build, type Rolldown } from 'vite'
import { expect, it } from 'vitest'

async function empacotar(entrada: string): Promise<string> {
  const r = (await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      minify: false,
      lib: { entry: fileURLToPath(new URL(entrada, import.meta.url)), formats: ['es'] },
      // sem isto o Vite troca node:* por um módulo vazio, e o teste não veria nada
      rolldownOptions: { external: [/^node:/] }
    }
  })) as Rolldown.RolldownOutput[]
  return r.flatMap((s) => s.output.map((o) => (o.type === 'chunk' ? o.code : ''))).join('\n')
}

it('a entrada web não puxa nada do Node', async () => {
  expect((await empacotar('../src/web.ts')).match(/["']node:[\w/]+/g)).toBeNull()
})

it('a mesma conferência acusa a entrada do Windows', async () => {
  expect(await empacotar('../src/index.ts')).toContain('node:sqlite')
})
