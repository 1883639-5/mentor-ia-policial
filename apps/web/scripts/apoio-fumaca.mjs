// O que as fumaças da web têm em comum: construir, servir, vigiar o console e a rede, e as paradas.
import { spawn } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { medirAlinhamento } from './medir-alinhamento.mjs'

export const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
export const canal = process.env.CANAL ?? 'chrome'
const { deslocarRelogio } = createRequire(import.meta.url)('../../desktop/scripts/relogio-fumaca.cjs')
const PORTA = 4175
export const base = `http://localhost:${PORTA}/`
const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin', 'vite.js')

export const rodar = (args, env = {}) =>
  new Promise((ok, falhou) => {
    const p = spawn(process.execPath, [vite, ...args], { cwd: raiz, stdio: 'inherit', env: { ...process.env, ...env } })
    p.on('exit', (c) => (c === 0 ? ok() : falhou(new Error(`vite ${args[0]} saiu com ${c}`))))
  })

export const construirEmulador = () => rodar(['build', '--mode', 'emulador', '--outDir', 'dist-emulador'])

// FUMACA_HORA=00:05 roda a fumaça como se fosse essa hora em São Paulo (a última que passou): serve para conferir,
// de dia, o que só acontece perto da meia-noite. Vale no roteiro, na página e no worker; o emulador segue a hora real.
function desvioAte(hora) {
  if (!hora) return 0
  const [h, m] = hora.split(':').map(Number)
  if (!(h >= 0 && h < 24 && m >= 0 && m < 60)) throw new Error(`FUMACA_HORA pede HH:MM, veio "${hora}"`)
  const agora = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', timeStyle: 'medium' }).format(new Date())
  const [ha, ma, sa] = agora.split(':').map(Number)
  return -((ha * 3600 + ma * 60 + sa - (h * 3600 + m * 60) + 86_400) % 86_400) * 1000
}
export const DESVIO = desvioAte(process.env.FUMACA_HORA)
if (DESVIO) deslocarRelogio(DESVIO)

/** O endereço do worker dos canais no pacote do emulador, já construído: é ele que grava as datas. O do PDF não conta. */
export function enderecoDoWorker() {
  const assets = join(raiz, 'dist-emulador', 'assets')
  const worker = readdirSync(assets)
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(join(assets, f), 'utf8').match(/new Worker\(new URL\([`'"]\/assets\/((?!pdf\.worker)[^`'"]+)/)?.[1])
    .find(Boolean)
  if (!worker) throw new Error('não achei o arquivo do worker no pacote')
  return `**/assets/${worker}`
}

/** Para `contexto.route` no worker: entrega o arquivo com o relógio deslocado (a mesma função da fumaça do Windows). */
export const comRelogio = (desvio) => async (rota) => {
  const resposta = await rota.fetch()
  await rota.fulfill({ response: resposta, body: `;(${deslocarRelogio})(${desvio});\n${await resposta.text()}` })
}

/** O relógio de um navegador novo deslocado em `desvio` ms, na página e no worker. */
export async function deslocarNavegador(contexto, desvio) {
  await contexto.addInitScript(deslocarRelogio, desvio)
  await contexto.route(enderecoDoWorker(), comRelogio(desvio))
}

/** A hora de FUMACA_HORA num navegador novo. Sem ela, não faz nada. */
export async function acertarRelogio(contexto) {
  if (DESVIO) await deslocarNavegador(contexto, DESVIO)
}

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

// Rodar só um pedaço: PARTES=instalar,abas roda essas partes e as de que elas dependem; no toque, APARELHO=celular
// roda só esse aparelho. Sem nenhum dos dois, roda tudo.
let partes = null
let atual = null
let foraDaVez = []

/** `dependencias`: o nome de cada parte e as partes que precisam rodar antes dela. */
export function definirPartes(dependencias, aparelhos = []) {
  const escolher = (variavel, nomes) => {
    const pedidos = (process.env[variavel] ?? '').split(',').map((p) => p.trim()).filter(Boolean)
    const errados = pedidos.filter((p) => !nomes.includes(p))
    if (errados.length) throw new Error(`${variavel} desconhecido: ${errados.join(', ')}. Existem: ${nomes.join(', ')}`)
    return pedidos.length ? pedidos : null
  }
  const pedidas = escolher('PARTES', Object.keys(dependencias))
  if (pedidas) {
    partes = new Set()
    const incluir = (p) => partes.has(p) || (partes.add(p), dependencias[p].forEach(incluir))
    pedidas.forEach(incluir)
  }
  const escolhidos = escolher('APARELHO', aparelhos)
  if (escolhidos) foraDaVez = aparelhos.filter((x) => !escolhidos.includes(x))
}
/** As paradas daqui até a próxima chamada são desta parte. `null`: rodam sempre. */
export const parte = (nome) => void (atual = nome)
export const roda = (nome) => !partes || nome === null || partes.has(nome)

export async function parada(titulo, fn) {
  n++ // conta também a que não roda: o número é o mesmo da fumaça completa
  if (!roda(atual) || foraDaVez.some((x) => titulo.startsWith(`${x}: `))) return
  const inicio = Date.now()
  try {
    await fn()
    console.log(`ok    ${n}. ${titulo} (${((Date.now() - inicio) / 1000).toFixed(1).replace('.', ',')} s)`)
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

/** O que está fora do alinhamento (SPEC 8), por tela capturada. A última parada cobra. */
export const desalinhos = new Map()
export async function conferirAlinhamento(page, nome) {
  const ruins = await page.evaluate(medirAlinhamento)
  for (const r of ruins) if (!desalinhos.has(r)) desalinhos.set(r, nome)
  return ruins
}
export async function cobrarAlinhamento() {
  await parada('controles da mesma linha com a mesma altura, e nenhum texto maior que o botão', async () => {
    const lista = [...desalinhos].map(([r, onde]) => `${onde}: ${r}`)
    afirmar(lista.length === 0, `${lista.length} fora do alinhamento\n      ${lista.join('\n      ')}`)
  })
}

export const vigiar = (p) => {
  // toda captura de tela inteira passa pela conferência do alinhamento
  const capturar = p.screenshot.bind(p)
  p.screenshot = async (o = {}) => {
    await conferirAlinhamento(p, basename(o.path ?? 'sem nome', '.png'))
    return capturar(o)
  }
  p.on('console', (m) => m.type() === 'error' && consoleErros.push(m.text()))
  p.on('pageerror', (e) => consoleErros.push(String(e)))
  p.on('response', (r) => r.status() >= 400 && consoleErros.push(`${r.status()} ${r.url()}`))
}

/** Os únicos endereços, fora o próprio app, que a página pode chamar: o Auth e o Firestore do emulador, e a agenda de mentira. */
const EMULADOR = ['http://127.0.0.1:9099', 'http://127.0.0.1:8080', 'http://127.0.0.1:9198']
export const DO_EMULADOR = /^http:\/\/127\.0\.0\.1:(9099|8080|9198)\//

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
  if (partes || foraDaVez.length) console.log(`\nFumaça parcial${partes ? `, partes: ${[...partes].join(', ')}` : ''}${foraDaVez.length ? `, sem: ${foraDaVez.join(', ')}` : ''}. Não vale como a completa.`)
  if (falhas.length) {
    console.log(`\n${falhas.length} falha(s) no ${canal}:\n${falhas.join('\n')}`)
    process.exit(1)
  }
  console.log(`\nTudo certo no ${canal}. Capturas em ${capturas}`)
}
