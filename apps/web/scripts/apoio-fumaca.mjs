// O que as fumaças da web têm em comum: construir, servir, vigiar o console e a rede, e as paradas.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
export const canal = process.env.CANAL ?? 'chrome'
const PORTA = 4175
export const base = `http://localhost:${PORTA}/`
const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin', 'vite.js')

export const rodar = (args, env = {}) =>
  new Promise((ok, falhou) => {
    const p = spawn(process.execPath, [vite, ...args], { cwd: raiz, stdio: 'inherit', env: { ...process.env, ...env } })
    p.on('exit', (c) => (c === 0 ? ok() : falhou(new Error(`vite ${args[0]} saiu com ${c}`))))
  })

export const construirEmulador = () => rodar(['build', '--mode', 'emulador', '--outDir', 'dist-emulador'])

/** Serve a construção do emulador e só devolve quando ela responde. */
export async function servir() {
  const servidor = spawn(process.execPath, [vite, 'preview', '--mode', 'emulador', '--outDir', 'dist-emulador', '--port', String(PORTA), '--strictPort'], { cwd: raiz, stdio: 'ignore' })
  for (let i = 0; i < 50; i++) {
    if (await fetch(base).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 200))
  }
  return servidor
}

export const falhas = []
export const consoleErros = []
export const pedidosDeFora = []
let n = 0
export async function parada(titulo, fn) {
  n++
  try {
    await fn()
    console.log(`ok    ${n}. ${titulo}`)
  } catch (e) {
    falhas.push(`${n}. ${titulo}: ${e.message}`)
    console.log(`FALHOU ${n}. ${titulo}\n      ${e.message.split('\n')[0]}`)
  }
}
export const afirmar = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

export const pf = (page, metodo, ...args) =>
  page.evaluate(
    async ([m, a]) => {
      const r = await window.pf[m](...a)
      if (!r.ok) throw new Error(r.erro)
      return r.valor
    },
    [metodo, args]
  )

export const vigiar = (p) => {
  p.on('console', (m) => m.type() === 'error' && consoleErros.push(m.text()))
  p.on('pageerror', (e) => consoleErros.push(String(e)))
  p.on('response', (r) => r.status() >= 400 && consoleErros.push(`${r.status()} ${r.url()}`))
}

/** Os únicos endereços, fora o próprio app, que a página pode chamar: o Auth e o Firestore do emulador. */
const EMULADOR = ['http://127.0.0.1:9099', 'http://127.0.0.1:8080']
export const DO_EMULADOR = /^http:\/\/127\.0\.0\.1:(9099|8080)\//

export const vigiarRede = (contexto) =>
  contexto.on('request', (r) => {
    const u = new URL(r.url())
    // edge: e chrome: são páginas do próprio navegador (a janela de downloads do Edge), não saem para a rede
    if (!['data:', 'blob:', 'edge:', 'chrome:'].includes(u.protocol) && ![new URL(base).origin, ...EMULADOR].includes(u.origin)) pedidosDeFora.push(r.url())
  })

export const esperarApp = (page) => page.locator('nav[aria-label="Navegação principal"]').waitFor({ timeout: 20_000 })

/** O começo do uso, pelo atalho dos canais: o que importa aqui é chegar ao app. */
export async function concluirComeco(p) {
  await p.getByText(/Passo 1 de 3/).waitFor({ timeout: 30_000 })
  const { disciplinas } = await pf(p, 'editalLer')
  await pf(p, 'onboardingConcluir', {
    pastaMateriais: '',
    pastaBackup: '',
    regua: 0.6,
    niveis: Object.fromEntries(disciplinas.map((d) => [d.id, 2])),
    disponibilidade: [120, 120, 120, 120, 120, 120, 120]
  })
  await p.reload()
  await esperarApp(p)
  return disciplinas
}

/** Fecha a fumaça: lista as falhas e sai com erro, ou diz onde estão as capturas. */
export function encerrar(capturas) {
  if (falhas.length) {
    console.log(`\n${falhas.length} falha(s) no ${canal}:\n${falhas.join('\n')}`)
    process.exit(1)
  }
  console.log(`\nTudo certo no ${canal}. Capturas em ${capturas}`)
}
