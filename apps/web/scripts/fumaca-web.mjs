// Fumaça da web: constrói o app, abre num Chrome (ou Edge, com CANAL=msedge) e percorre o uso de verdade, com login.
// Roda dentro de `firebase emulators:exec` (`pnpm --filter @pf/web fumaca`). Relógio real. Capturas em docs/design/capturas/web/.
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { contrastesBaixos } from '../../desktop/scripts/contraste.mjs'
import { problemasDoPacote } from './pacote.mjs'
import { semear } from './semear.mjs'

const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = join(aqui, '..')
const capturas = join(raiz, '..', '..', 'docs', 'design', 'capturas', 'web')
const canal = process.env.CANAL ?? 'chrome'
const PORTA = 4175
const base = `http://localhost:${PORTA}/`
const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin', 'vite.js')
mkdirSync(capturas, { recursive: true })

const rodar = (args, env = {}) =>
  new Promise((ok, falhou) => {
    const p = spawn(process.execPath, [vite, ...args], { cwd: raiz, stdio: 'inherit', env: { ...process.env, ...env } })
    p.on('exit', (c) => (c === 0 ? ok() : falhou(new Error(`vite ${args[0]} saiu com ${c}`))))
  })

const falhas = []
const consoleErros = []
const pedidosDeFora = []
let n = 0
async function parada(titulo, fn) {
  n++
  try {
    await fn()
    console.log(`ok    ${n}. ${titulo}`)
  } catch (e) {
    falhas.push(`${n}. ${titulo}: ${e.message}`)
    console.log(`FALHOU ${n}. ${titulo}\n      ${e.message.split('\n')[0]}`)
  }
}
const afirmar = (cond, msg) => {
  if (!cond) throw new Error(msg)
}

const pf = (page, metodo, ...args) =>
  page.evaluate(
    async ([m, a]) => {
      const r = await window.pf[m](...a)
      if (!r.ok) throw new Error(r.erro)
      return r.valor
    },
    [metodo, args]
  )

/** Captura no tema atual e no outro, e deixa como estava. */
async function capturar(page, nome) {
  const tema = (await pf(page, 'configLer')).tema
  const outro = tema === 'escuro' ? 'claro' : 'escuro'
  await page.screenshot({ path: join(capturas, `${nome}-${tema}.png`) })
  await page.keyboard.press('Control+Shift+L')
  await page.waitForTimeout(350)
  await page.screenshot({ path: join(capturas, `${nome}-${outro}.png`) })
  await page.keyboard.press('Control+Shift+L')
  await page.waitForTimeout(350)
}

const esperarApp = (page) => page.locator('nav[aria-label="Navegação principal"]').waitFor({ timeout: 20_000 })

// duas construções que não tocam em `dist`: a do emulador, para navegar, e a de produção com chaves inventadas, para conferir
await Promise.all([
  rodar(['build', '--mode', 'emulador', '--outDir', 'dist-emulador']),
  rodar(['build', '--outDir', 'dist-conferencia'], {
    VITE_FIREBASE_API_KEY: 'chave-inventada',
    VITE_FIREBASE_AUTH_DOMAIN: 'conferencia-exemplo.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'conferencia-exemplo',
    VITE_FIREBASE_APP_ID: '1:111:web:111'
  })
])
await semear()

const servidor = spawn(process.execPath, [vite, 'preview', '--mode', 'emulador', '--outDir', 'dist-emulador', '--port', String(PORTA), '--strictPort'], { cwd: raiz, stdio: 'ignore' })
/** Os únicos endereços, fora o próprio app, que a página pode chamar: o Auth e o Firestore do emulador. */
const EMULADOR = ['http://127.0.0.1:9099', 'http://127.0.0.1:8080']
const DO_EMULADOR = /^http:\/\/127\.0\.0\.1:(9099|8080)\//
try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(base).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 200))
  }
  const navegador = await chromium.launch({ channel: canal })
  const vigiar = (p) => {
    p.on('console', (m) => m.type() === 'error' && consoleErros.push(m.text()))
    p.on('pageerror', (e) => consoleErros.push(String(e)))
    p.on('response', (r) => r.status() >= 400 && consoleErros.push(`${r.status()} ${r.url()}`))
  }
  /** Um navegador à parte: login, bancos e preferências próprios. */
  async function novoNavegador() {
    const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    // a impressão do navegador vira um registro do HTML que ia para o papel
    await contexto.addInitScript(() => {
      window.__impressoes = []
      const d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow')
      Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
        configurable: true,
        get() {
          const w = d.get.call(this)
          if (w && !w.__p) {
            try {
              w.__p = 1
              w.print = () => window.__impressoes.push(w.document.documentElement.outerHTML)
            } catch {
              /* outra origem: não acontece aqui */
            }
          }
          return w
        }
      })
    })
    contexto.on('request', (r) => {
      const u = new URL(r.url())
      // edge: e chrome: são páginas do próprio navegador (a janela de downloads do Edge), não saem para a rede
      if (!['data:', 'blob:', 'edge:', 'chrome:'].includes(u.protocol) && ![new URL(base).origin, ...EMULADOR].includes(u.origin)) pedidosDeFora.push(r.url())
    })
    const page = await contexto.newPage()
    vigiar(page)
    await page.goto(base)
    return { contexto, page }
  }

  const titulo = (p, nome) => p.getByRole('heading', { name: nome }).waitFor({ timeout: 30_000 })
  const entrarComo = (p, nome) => p.getByRole('button', { name: `Entrar como ${nome}` }).click({ timeout: 20_000 })
  const conferirDeNovo = (p) => p.getByRole('button', { name: 'Conferir de novo' }).click()
  const menu = (p, nome) => p.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: nome, exact: true }).click()
  const sairDaConta = async (p) => {
    await menu(p, 'Configurações')
    await p.getByRole('button', { name: 'Sair', exact: true }).click()
    await p.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 20_000 })
  }

  /** O começo do uso, pelo atalho dos canais: o que importa aqui é chegar ao app. */
  async function concluirComeco(p) {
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

  const bruno = await novoNavegador()
  const { contexto, page } = bruno
  let ana = null

  /** Ana relê a lista de pessoas antes de mexer nela. */
  const atualizarPessoas = async () => {
    await ana.getByRole('button', { name: 'Atualizar' }).click()
  }
  const grupo = (nome, total) => ana.getByRole('heading', { name: `${nome} (${total})`, exact: true }).waitFor({ timeout: 20_000 })
  const acaoDaAna = (nome) => ana.getByRole('button', { name: nome, exact: true }).click({ timeout: 20_000 })
  const confirmarDaAna = (nome) => ana.getByRole('dialog').getByRole('button', { name: nome, exact: true }).click()

  // ---------- nuvem: a mesma pessoa em dois computadores (6.28) ----------

  /** Tira dos erros contados o que um corte feito de propósito provoca. */
  const perdoar = (desde, quais) => consoleErros.splice(desde, Infinity, ...consoleErros.slice(desde).filter((e) => !quais.test(e)))
  const SEM_REDE = /net::ERR_|Failed to load resource|@firebase\/firestore/
  /** Só o Firestore: o login continua. */
  const BANCO_NA_NUVEM = 'http://127.0.0.1:8080/**'
  const semRede = (p) => p.context().route(BANCO_NA_NUVEM, (r) => r.abort())
  const comRede = (p) => p.context().unroute(BANCO_NA_NUVEM)
  /** Esconder a aba envia na hora; voltar a ela confere a nuvem. */
  const aba = (p, estado) =>
    p.evaluate((v) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
      document.dispatchEvent(new Event('visibilitychange'))
    }, estado)
  const fase = (p, f) => p.waitForFunction((f) => window.pf.nuvemLer()?.fase === f, f, { timeout: 30_000 })
  const botao = (p, nome) => p.getByRole('button', { name: nome, exact: true }).click({ timeout: 20_000 })
  const salvar = async (p) => {
    await aba(p, 'hidden')
    await fase(p, 'salvo')
  }
  /** Bateria com um erro só: o número de acertos diz de que passo ela veio. */
  const bateria = async (p, certas) => {
    const { disciplinas: ds } = await pf(p, 'editalLer')
    await pf(p, 'bateriaRegistrar', { disciplinaId: ds[0].id, certas, erradas: 1, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 1 }, duracaoMin: 10, iniciadaEm: new Date(Date.now() - 20 * 60_000).toISOString() })
  }
  const registros = async (p) => (await pf(p, 'historicoListar', { de: '2020-01-01', ate: '2100-01-01' })).itens
  /** Os acertos das baterias deste computador, do menor para o maior. */
  const baterias = async (p) => (await registros(p)).filter((i) => i.certas !== null).map((i) => i.certas).sort((a, b) => a - b).join()
  const chaves = (p) =>
    p.evaluate(
      () =>
        new Promise((ok, falhou) => {
          const r = indexedDB.open('delogocon', 1)
          r.onerror = () => falhou(r.error)
          r.onsuccess = () => {
            const k = r.result.transaction('arquivos').objectStore('arquivos').getAllKeys()
            k.onsuccess = () => (r.result.close(), ok(k.result.map(String)))
          }
        })
    )

  let disciplinas = []
  let topico = null
  const agora = () => new Date().toISOString()

  await parada('Bruno entra e aguarda; Ana vê o pedido e libera; Bruno confere de novo e usa', async () => {
    await page.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 30_000 })
    await page.screenshot({ path: join(capturas, '0-entrar.png') })
    await entrarComo(page, 'Bruno Exemplo')
    await titulo(page, 'Aguardando liberação')
    await page.getByText('bruno@exemplo.com').waitFor()
    await page.screenshot({ path: join(capturas, '0-aguardando.png') })
    ana = (await novoNavegador()).page
    await entrarComo(ana, 'Ana Exemplo')
    await concluirComeco(ana)
    await menu(ana, 'Administração')
    await grupo('Aguardando', 1)
    await ana.getByText('bruno@exemplo.com').waitFor()
    await capturar(ana, '0-pessoas')
    await acaoDaAna('Liberar Bruno Exemplo')
    await grupo('Liberadas', 1)
    await conferirDeNovo(page)
    await page.getByText(/Passo 1 de 3/).waitFor({ timeout: 30_000 })
  })

  await parada('começo do uso com três etapas; planejamento criado', async () => {
    await page.getByText(/Passo 1 de 3/).waitFor({ timeout: 20_000 })
    await capturar(page, '1-concurso')
    await page.getByRole('button', { name: /continuar/i }).click()
    await page.locator('ol[aria-label="Etapas"] li').first().waitFor()
    afirmar((await page.locator('ol[aria-label="Etapas"] li').count()) === 3, 'o começo do uso deveria ter três etapas')
    const ed = await pf(page, 'editalLer')
    disciplinas = ed.disciplinas
    await pf(page, 'onboardingConcluir', {
      pastaMateriais: '',
      pastaBackup: '',
      regua: 0.6,
      niveis: Object.fromEntries(disciplinas.map((d) => [d.id, 2])),
      disponibilidade: [120, 120, 120, 120, 120, 120, 120]
    })
    await page.reload()
    await esperarApp(page)
    await pf(page, 'planejamentoCriar', { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.slice(0, 4).map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 14 })
    await page.reload()
    await esperarApp(page)
    await capturar(page, '1-briefing')
  })

  await parada('quem não administra não tem Administração no menu', async () => {
    const nav = page.getByRole('navigation', { name: 'Navegação principal' })
    await nav.getByRole('button', { name: 'Configurações', exact: true }).waitFor()
    afirmar((await nav.getByRole('button', { name: 'Administração' }).count()) === 0, 'Bruno não deveria ver Administração')
  })

  await parada('tempo e bateria com erro e causa; a nota líquida aparece', async () => {
    const d = disciplinas[0].id
    await pf(page, 'tempoRegistrar', { disciplinaId: d, duracaoMin: 30, iniciadaEm: new Date(Date.now() - 40 * 60_000).toISOString(), source: 'cronometro' })
    const r = await pf(page, 'bateriaRegistrar', { disciplinaId: d, certas: 14, erradas: 4, brancos: 2, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 4 }, duracaoMin: 30, iniciadaEm: new Date(Date.now() - 80 * 60_000).toISOString() })
    afirmar(r.resultado.L === 10, `nota líquida esperada 10, veio ${r.resultado.L}`)
    await page.keyboard.press('Control+7')
    await page.getByText(/Histórico/).first().waitFor()
    await capturar(page, '2-historico')
  })

  await parada('CSV importado, card respondido na Arena e erro no Caderno', async () => {
    await page.keyboard.press('Control+4')
    await page.getByRole('button', { name: 'Cards', exact: true }).click()
    await page.locator('select').filter({ hasText: 'Escolha' }).selectOption({ index: 1 })
    const seletor = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Escolher arquivos' }).click()
    await (await seletor).setFiles({ name: 'perguntas.csv', mimeType: 'text/csv', buffer: Buffer.from('Qual é a capital do Brasil?,Brasília\nQuanto é 2 + 2?,4\n', 'utf8') })
    await page.getByText(/2 novos/).waitFor({ timeout: 10_000 })
    await capturar(page, '3-cards')
    const fila = await pf(page, 'arenaFila')
    afirmar(fila.length >= 1, 'a Arena deveria ter card na fila')
    await pf(page, 'arenaResponder', { cardId: fila[0].id, confianca: 3, elapsedMs: 5000 })
    const prog = await pf(page, 'editalProgresso')
    topico = prog.find((x) => x.topicos.length)
    await pf(page, 'erroRegistrar', { disciplinaId: topico.id, topicoId: topico.topicos[0].id, motivo: 'confundi', enunciado: 'Enunciado do erro da fumaça', respostaCerta: 'E', anotacao: '' })
    await page.keyboard.press('Control+E')
    await page.getByText('Enunciado do erro da fumaça').first().waitFor()
    await capturar(page, '3-caderno')
  })

  /** Abre o Bizu do primeiro assunto pelo Edital, criando a página se ainda não houver, e põe o cursor no texto. */
  const abrirBizuNoEdital = async () => {
    const t = topico.topicos[0]
    await page.getByRole('navigation').getByRole('button', { name: /^Edital/ }).click()
    const botao = page.getByRole('button', { name: `Bizu do tópico ${t.titulo}`, exact: true })
    await botao.scrollIntoViewIfNeeded().catch(() => undefined)
    if (!(await botao.isVisible())) await page.getByText(topico.nome).first().click()
    await botao.click()
    const caixa = page.getByRole('textbox', { name: 'Texto da página' })
    if (!(await caixa.isVisible().catch(() => false))) await page.getByRole('button', { name: /nova página|adicionar página|criar/i }).first().click()
    await caixa.click()
  }

  await parada('Bizu escrito e aba escondida antes da pausa de 1 s: o texto continua lá', async () => {
    const t = topico.topicos[0]
    await abrirBizuNoEdital()
    await page.keyboard.type('Texto escondido antes da pausa')
    // a aba some agora, sem esperar o segundo da gravação automática
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForTimeout(300)
    const bizu = await pf(page, 'bizuAbrir', t.id)
    afirmar(JSON.stringify(bizu.paginas).includes('Texto escondido antes da pausa'), 'o texto não foi gravado ao esconder a aba')
    await page.evaluate(() => delete document.hidden)
    await page.getByRole('button', { name: 'Fechar', exact: true }).first().click()
  })

  /** Abre o Bizu do primeiro assunto pela lista de Bizus e escreve no fim da página. */
  const escreverNoBizu = async (texto) => {
    await page.keyboard.press('Control+6')
    await page.getByRole('button', { name: `Abrir o Bizu de ${topico.topicos[0].titulo}`, exact: true }).click()
    await page.getByRole('textbox', { name: 'Texto da página' }).click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(texto)
  }

  await parada('lista de Bizus no menu e no Ctrl 6, com busca no texto', async () => {
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Bizus/ }).waitFor()
    await page.keyboard.press('Control+6')
    await page.getByRole('heading', { name: 'Bizus' }).waitFor()
    const abrir = page.getByRole('button', { name: `Abrir o Bizu de ${topico.topicos[0].titulo}`, exact: true })
    await abrir.waitFor()
    const busca = page.getByRole('searchbox', { name: 'Buscar no texto dos Bizus' })
    await busca.fill('palavra que não existe')
    await page.getByText('Nenhum Bizu com esses filtros.').waitFor()
    await busca.fill('escondido antes')
    await abrir.waitFor()
    await capturar(page, '4-bizus')
    await page.keyboard.press('F1')
    await capturar(page, '4-ajuda')
  })

  await parada('recarregar com texto por gravar e desistir: grava e a aba continua aberta', async () => {
    await page.evaluate(() => (window.close = () => (window.__fechou = true)))
    await escreverNoBizu(' e depois')
    const aviso = page.waitForEvent('dialog', { timeout: 5000 })
    await page.evaluate(() => void setTimeout(() => location.reload(), 0))
    const d = await aviso
    afirmar(d.type() === 'beforeunload', `aviso inesperado: ${d.type()}`)
    await d.dismiss()
    await page.waitForTimeout(500)
    afirmar(!(await page.evaluate(() => window.__fechou)), 'a página tentou fechar a aba')
    afirmar(JSON.stringify((await pf(page, 'bizuAbrir', topico.topicos[0].id)).paginas).includes('e depois'), 'o texto não foi gravado')
    await page.getByRole('button', { name: 'Fechar', exact: true }).first().click()
  })

  await parada('PDF do Bizu e do caderno: print é chamado e o HTML tem o texto', async () => {
    const t = topico.topicos[0]
    const bizu = await pf(page, 'bizuAbrir', t.id)
    await pf(page, 'bizuExportarPdf', t.id, { paginas: bizu.paginas.map((p) => p.id), folhaNova: true })
    await pf(page, 'errosExportarPdf', topico.id, null)
    const impressos = await page.evaluate(() => window.__impressoes)
    afirmar(impressos.length === 2, `eram esperadas 2 impressões, houve ${impressos.length}`)
    afirmar(impressos[0].includes('Texto escondido antes da pausa'), 'o HTML do Bizu não tem o texto')
    afirmar(impressos[1].includes('Enunciado do erro da fumaça'), 'o HTML do caderno não tem o erro')
    afirmar(impressos[0].includes('@page{size:A4'), 'falta o @page')
  })

  await parada('pacote de produção sem marca do emulador e sem incidência (6.26, 6.27)', async () => {
    const problemas = problemasDoPacote(join(raiz, 'dist-conferencia'))
    afirmar(problemas.length === 0, problemas.join('; '))
  })

  await parada('página Concurso sem dossiê: avisa e não oferece importar (6.26)', async () => {
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Concurso', exact: true }).click()
    await page.getByText('Nenhum dossiê neste concurso.').waitFor()
    afirmar((await page.getByRole('button', { name: /dossiê/i }).count()) === 0, 'a web não deveria ter botão de dossiê')
    await capturar(page, '5-concurso-pf')
  })

  let tema
  await parada('troca para a PRF e volta: dados e tema preservados', async () => {
    tema = (await pf(page, 'configLer')).tema
    await page.evaluate(() => window.pf.perfilTrocar('prf'))
    await page.waitForLoadState('load')
    await page.getByText(/Passo 1 de|Polícia Rodoviária/).first().waitFor({ timeout: 20_000 })
    await capturar(page, '6-prf')
    afirmar((await pf(page, 'configLer')).tema === tema, 'o tema não foi preservado na PRF')
    await page.evaluate(() => window.pf.perfilTrocar('pf-agente'))
    await page.waitForLoadState('load')
    await esperarApp(page)
    const h = await pf(page, 'historicoListar', { de: '2020-01-01', ate: '2100-01-01' })
    afirmar(h.itens.length === 2, `o tempo e a bateria da PF deveriam continuar lá (${h.itens.length})`)
    afirmar((await pf(page, 'configLer')).tema === tema, 'o tema mudou na volta')
  })

  await parada('recarregar: tudo continua lá', async () => {
    await page.reload()
    await esperarApp(page)
    const h = await pf(page, 'historicoListar', { de: '2020-01-01', ate: '2100-01-01' })
    const cards = await pf(page, 'cardsListar', { status: 'ativo' })
    const erros = await pf(page, 'errosListar', {})
    afirmar(h.itens.length === 2 && cards.length === 2 && erros.itens.length === 1, `histórico ${h.itens.length}, cards ${cards.length}, erros ${erros.itens.length}`)
  })

  // ---------- instalar o app (4.17) ----------

  // as janelas do Playwright são anônimas, onde o navegador nunca oferece a instalação: o convite é de mentira
  const convidar = (p, resposta) =>
    p.evaluate((outcome) => {
      const e = new Event('beforeinstallprompt', { cancelable: true })
      e.prompt = async () => void (window.__convites = (window.__convites ?? 0) + 1)
      e.userChoice = Promise.resolve({ outcome })
      window.dispatchEvent(e)
    }, resposta)
  const navegadorDaFumaca = canal === 'msedge' ? 'Edge' : 'Chrome'
  const cartaoInstalar = () => page.locator('section[aria-labelledby="titulo-instalar"]')
  const itemInstalar = () => page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Instalar app' })
  const comFoco = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent?.trim() || '')
  const aparencia = () => page.evaluate(() => ({ tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor ?? 'amarelo' }))
  const vestir = (a) => page.evaluate((a) => Object.assign(document.documentElement.dataset, a), a)
  const QUATRO = ['escuro', 'claro'].flatMap((tema) => ['amarelo', 'azul'].map((cor) => ({ tema, cor })))
  /** O cartão e, quando houver, o item do menu, nas quatro combinações de tema e cor. */
  async function medirInstalacao() {
    const antes = await aparencia()
    const ruins = []
    if (await itemInstalar().count()) await itemInstalar().evaluate((e) => e.setAttribute('data-medir', ''))
    for (const a of QUATRO) {
      await vestir(a)
      const onde = 'section[aria-labelledby="titulo-instalar"] *, [data-medir], [data-medir] *'
      for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde })) ruins.push(`${a.tema} ${a.cor}: ${r}`)
    }
    await vestir(antes)
    await page.waitForTimeout(350) // os botões levam um instante para voltar à cor, e a captura vem em seguida
    afirmar(ruins.length === 0, `contraste abaixo de 4,5: ${ruins.join('; ')}`)
  }

  await parada('o navegador aceita instalar o site', async () => {
    const cdp = await contexto.newCDPSession(page)
    const { url, errors } = await cdp.send('Page.getAppManifest')
    afirmar(url.endsWith('/manifest.webmanifest') && errors.length === 0, `manifesto: ${url} ${JSON.stringify(errors)}`)
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
    const impedimentos = installabilityErrors.filter((e) => e.errorId !== 'in-incognito')
    afirmar(impedimentos.length === 0, JSON.stringify(impedimentos))
    await cdp.detach()
  })

  await parada('sem convite, o cartão ensina o caminho do navegador e o menu não mostra nada', async () => {
    await menu(page, 'Configurações')
    await cartaoInstalar().getByText(`O ${navegadorDaFumaca} ainda não ofereceu a instalação`).waitFor()
    await cartaoInstalar().getByText(navegadorDaFumaca === 'Edge' ? 'Instale este site como um aplicativo' : 'Instalar esta página como um app…').waitFor()
    afirmar((await itemInstalar().count()) === 0, 'o menu mostra Instalar app sem convite')
    await medirInstalacao()
    await cartaoInstalar().scrollIntoViewIfNeeded()
    await capturar(page, '10-instalar-sem-oferta')
  })

  await parada('convite: Instalar app no menu e em Configurações; cancelar some com os dois', async () => {
    await convidar(page, 'dismissed')
    await itemInstalar().waitFor()
    await cartaoInstalar().getByRole('button', { name: 'Instalar app' }).waitFor()
    await medirInstalacao()
    await cartaoInstalar().scrollIntoViewIfNeeded()
    await capturar(page, '10-instalar')
    await itemInstalar().press('Enter')
    await itemInstalar().waitFor({ state: 'detached' })
    await cartaoInstalar().getByRole('button', { name: 'Instalar app' }).waitFor({ state: 'detached' })
    afirmar((await page.evaluate(() => window.__convites)) === 1, 'o convite não foi usado uma vez')
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Atualizações', null, { timeout: 5_000 }).catch(async () => {
      throw new Error(`o foco deveria estar em Atualizações, está em "${await comFoco()}"`)
    })
  })

  await parada('aceitar: o cartão diz Instalado', async () => {
    await convidar(page, 'accepted')
    await cartaoInstalar().getByRole('button', { name: 'Instalar app' }).press('Enter')
    await cartaoInstalar().getByRole('status').filter({ hasText: 'Instalado.' }).waitFor()
    afirmar((await itemInstalar().count()) === 0, 'o item do menu continua depois de instalar')
    await page.waitForFunction(() => document.activeElement?.id === 'titulo-instalar', null, { timeout: 5_000 }).catch(async () => {
      throw new Error(`o foco deveria estar no título do cartão, está em "${await comFoco()}"`)
    })
  })

  await parada('a barra da janela acompanha tema e cor', async () => {
    const antes = await aparencia()
    for (const a of QUATRO) {
      await vestir(a)
      await page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === getComputedStyle(document.documentElement).getPropertyValue('--sf').trim(), null, { timeout: 5_000 })
    }
    await vestir(antes)
  })

  await parada('na janela instalada, o cartão diz como desinstalar', async () => {
    // o navegador da fumaça não abre janela de app: a página é que acredita estar numa
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('fumaca/na-janela')) return
      const real = window.matchMedia.bind(window)
      window.matchMedia = (q) => (q === '(display-mode: standalone)' ? { matches: true, addEventListener() {} } : real(q))
    })
    const recarregarComo = async (naJanela) => {
      await page.evaluate((sim) => (sim ? sessionStorage.setItem('fumaca/na-janela', '1') : sessionStorage.removeItem('fumaca/na-janela')), naJanela)
      await page.reload()
      await esperarApp(page)
    }
    await recarregarComo(true)
    await menu(page, 'Configurações')
    await cartaoInstalar().getByText('Você está no app instalado.').waitFor({ timeout: 10_000 })
    await cartaoInstalar().getByText('abra as Configurações do Windows').waitFor()
    await medirInstalacao()
    await cartaoInstalar().scrollIntoViewIfNeeded()
    await capturar(page, '10-instalar-janela')
    await recarregarComo(false)
  })

  await parada('segunda aba mostra o aviso; "Usar aqui" passa o app para ela e a primeira mostra o aviso', async () => {
    const outra = await contexto.newPage()
    vigiar(outra)
    await outra.goto(base)
    await outra.getByText('O DelogoCon já está aberto em outra aba ou janela').waitFor({ timeout: 20_000 })
    await capturar(outra, '8-outra-aba').catch(() => undefined)
    await outra.getByRole('button', { name: 'Usar aqui' }).click()
    await esperarApp(outra)
    await page.getByText('O DelogoCon já está aberto em outra aba ou janela').waitFor({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Usar aqui' }).click()
    await esperarApp(page)
    await outra.getByText('O DelogoCon já está aberto em outra aba ou janela').waitFor({ timeout: 20_000 })
    await outra.close()
  })

  await parada('ceder a vez sem conseguir gravar: o texto do Bizu aparece no aviso', async () => {
    await page.evaluate(() => (window.pf.bizuPaginaSalvar = async () => ({ ok: false, erro: 'Não consegui salvar neste navegador: o espaço acabou.' })))
    await escreverNoBizu(' TEXTO SEM ESPAÇO')
    const outra = await contexto.newPage()
    vigiar(outra)
    await outra.goto(base)
    await outra.getByRole('button', { name: 'Usar aqui' }).click({ timeout: 20_000 })
    await esperarApp(outra)
    await page.getByText('Não consegui salvar o que você estava escrevendo').waitFor({ timeout: 20_000 })
    const guardado = await page.getByRole('textbox').inputValue()
    afirmar(guardado.includes('TEXTO SEM ESPAÇO'), 'o texto não gravado não está no aviso')
    await page.screenshot({ path: join(capturas, '8-texto-nao-salvo.png') })
    await page.getByRole('button', { name: 'Usar aqui' }).click()
    await esperarApp(page)
    await outra.close()
  })

  /** Estraga o banco do concurso, sem tocar no estado da nuvem guardado ao lado, e recarrega. */
  const estragar = async () => {
    await page.evaluate(
      () =>
        new Promise((ok, falhou) => {
          const p = indexedDB.open('delogocon', 1)
          p.onerror = () => falhou(p.error)
          p.onsuccess = () => {
            const db = p.result
            const tx = db.transaction('arquivos', 'readwrite')
            const s = tx.objectStore('arquivos')
            s.getAllKeys().onsuccess = (e) => {
              for (const k of e.target.result) if (String(k).endsWith('/pf-agente')) s.put(new Uint8Array([1, 2, 3, 4]), k)
            }
            tx.oncomplete = () => (db.close(), ok())
            tx.onerror = () => falhou(tx.error)
          }
        })
    )
    await page.reload()
    await page.getByText('Não consegui abrir os dados deste concurso').waitFor({ timeout: 20_000 })
  }

  await parada('bytes estragados no IndexedDB: "Trazer da nuvem" recupera, e "Começar de novo" também', async () => {
    const antes = (await registros(page)).length
    await salvar(page)
    await estragar()
    await capturar(page, '9-estragado').catch(() => undefined)
    await page.getByRole('button', { name: 'Trazer da nuvem' }).click()
    await esperarApp(page)
    afirmar((await registros(page)).length === antes, `trazidos ${(await registros(page)).length} de ${antes} registros`)
    await estragar()
    await page.getByRole('button', { name: 'Começar de novo' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Começar de novo' }).click()
    await page.getByText(/Passo 1 de 3/).waitFor({ timeout: 20_000 })
  })

  await parada('Ana publica um dossiê inventado, Bruno o recebe, Ana retira e ele some', async () => {
    await concluirComeco(page)
    await acaoDaAna('Dossiês')
    await ana.getByText('Nenhum dossiê publicado para este concurso.').waitFor({ timeout: 20_000 })
    const baixado = ana.waitForEvent('download')
    await acaoDaAna('Baixar lista de tópicos')
    const lista = JSON.parse(readFileSync(await (await baixado).path(), 'utf8'))
    afirmar(lista.concurso === 'pf-agente', `lista de outro concurso: ${lista.concurso}`)
    const { formato, concurso, editalVersao } = lista
    const topicos = lista.topicos.slice(0, 3).map(({ id }) => ({ id, incidencia: 'alta', documento: 'Dossiê Exemplo', pagina: '1', tema: 'Tema inventado da fumaça' }))
    const seletor = ana.waitForEvent('filechooser')
    await acaoDaAna('Escolher arquivo')
    await (await seletor).setFiles({ name: 'dossie-exemplo.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ formato, concurso, editalVersao, topicos }), 'utf8') })
    await ana.getByRole('dialog').waitFor()
    await capturar(ana, '7-publicar')
    await confirmarDaAna('Publicar')
    await ana.getByText('3 tópicos com incidência', { exact: true }).waitFor({ timeout: 30_000 })
    await capturar(ana, '7-dossies')

    await page.reload()
    await esperarApp(page)
    await menu(page, 'Concurso')
    await page.getByText(/Tema inventado da fumaça/).first().waitFor({ timeout: 20_000 })
    await capturar(page, '7-concurso-com-dossie')

    await acaoDaAna('Retirar do ar')
    await confirmarDaAna('Retirar do ar')
    await ana.getByText('Nenhum dossiê publicado para este concurso.').waitFor({ timeout: 30_000 })
    await page.reload()
    await esperarApp(page)
    await menu(page, 'Concurso')
    await page.getByText('Nenhum dossiê neste concurso.').waitFor({ timeout: 20_000 })
  })

  await parada('duas contas no mesmo navegador não misturam os registros', async () => {
    const { disciplinas: ds } = await pf(page, 'editalLer')
    await pf(page, 'bateriaRegistrar', { disciplinaId: ds[0].id, certas: 9, erradas: 3, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 3 }, duracaoMin: 20, iniciadaEm: new Date(Date.now() - 30 * 60_000).toISOString() })
    const historico = async () => (await pf(page, 'historicoListar', { de: '2020-01-01', ate: '2100-01-01' })).itens.length
    afirmar((await historico()) === 1, 'o Bruno deveria ter 1 registro')
    await sairDaConta(page)

    await entrarComo(page, 'Carla Exemplo')
    await titulo(page, 'Aguardando liberação')
    await menu(ana, 'Administração')
    await acaoDaAna('Pessoas')
    await grupo('Aguardando', 1)
    await acaoDaAna('Liberar Carla Exemplo')
    await grupo('Liberadas', 2)
    await conferirDeNovo(page)
    await concluirComeco(page)
    afirmar((await historico()) === 0, 'o Histórico da Carla deveria estar vazio')
    await sairDaConta(page)

    await entrarComo(page, 'Bruno Exemplo')
    await esperarApp(page)
    afirmar((await historico()) === 1, 'o registro do Bruno não voltou')
  })

  /** O segundo computador do Bruno. */
  let note = null

  await parada('nuvem: o que um computador registra aparece no outro, com "Usar aqui"', async () => {
    await bateria(page, 11)
    await salvar(page)
    note = (await novoNavegador()).page
    await entrarComo(note, 'Bruno Exemplo')
    await titulo(note, 'O DelogoCon está aberto em outro computador')
    await capturar(note, '11-outro-computador').catch(() => undefined)
    await botao(note, 'Usar aqui')
    await esperarApp(note)
    afirmar((await baterias(note)) === '9,11', `baterias no segundo computador: ${await baterias(note)}`)
  })

  await parada('nuvem: o primeiro computador, de volta à aba, mostra que o app passou para outro', async () => {
    await aba(page, 'visible')
    await titulo(page, 'O DelogoCon passou para outro computador')
    await page.screenshot({ path: join(capturas, '11-passou.png') })
  })

  await parada('nuvem: sem rede nos dois, "Qual dos dois vale?" lista só o de cada lado, e a cópia guardada volta', async () => {
    const antes = consoleErros.length
    await semRede(note)
    await bateria(note, 12)
    await aba(note, 'hidden')
    await fase(note, 'offline')
    await botao(page, 'Usar aqui')
    await esperarApp(page)
    await semRede(page)
    await bateria(page, 13)
    await aba(page, 'hidden')
    await fase(page, 'offline')
    await comRede(page)
    await aba(page, 'visible')
    await salvar(page)
    await comRede(note)
    await aba(note, 'visible')
    await titulo(note, 'O DelogoCon passou para outro computador')
    await botao(note, 'Usar aqui')
    await titulo(note, 'Qual dos dois vale?')
    await capturar(note, '11-qual-vale').catch(() => undefined)
    // o total de questões (acertos e um erro) que só existe em cada lado
    for (const [valor, so] of [['aqui', 13], ['nuvem', 14]]) {
      const texto = await note.locator('label', { has: note.locator(`input[value="${valor}"]`) }).innerText()
      const lidas = [...texto.matchAll(/Bateria de (\d+) questões/g)].map((m) => Number(m[1]))
      afirmar(lidas.join() === String(so), `o lado "${valor}" mostra as baterias ${lidas.join() || 'nenhuma'}`)
    }
    await note.locator('input[value="aqui"]').check()
    await botao(note, 'Continuar com este computador')
    await esperarApp(note)
    afirmar((await baterias(note)) === '9,11,12', `depois de escolher este computador: ${await baterias(note)}`)
    await menu(note, 'Configurações')
    const copia = note.getByRole('heading', { name: 'Cópia guardada' })
    await copia.waitFor({ timeout: 20_000 })
    await copia.scrollIntoViewIfNeeded()
    await capturar(note, '11-copia-guardada')
    await botao(note, 'Voltar a esta cópia')
    await note.getByRole('dialog').getByRole('button', { name: 'Voltar a esta cópia' }).click()
    await note.getByText(/voltou à cópia guardada/).waitFor({ timeout: 30_000 })
    await esperarApp(note)
    afirmar((await baterias(note)) === '9,11,13', `a cópia guardada não voltou: ${await baterias(note)}`)
    await salvar(note)
    perdoar(antes, SEM_REDE)
  })

  await parada('nuvem: sair apaga deste computador, e entrar de novo traz tudo', async () => {
    await sairDaConta(note)
    const sobrou = (await chaves(note)).filter((c) => !c.endsWith('/dono'))
    afirmar(sobrou.length === 0, `ficaram ${sobrou.length} chaves da conta no IndexedDB`)
    await entrarComo(note, 'Bruno Exemplo')
    await esperarApp(note)
    afirmar((await baterias(note)) === '9,11,13', `entrando de novo: ${await baterias(note)}`)
  })

  await parada('nuvem: sair sem rede avisa que falta enviar; "Sair mesmo assim" guarda, e sobe depois', async () => {
    const antes = consoleErros.length
    await semRede(note)
    await bateria(note, 15)
    await menu(note, 'Configurações')
    await botao(note, 'Sair')
    await note.getByRole('dialog', { name: 'Ainda falta enviar' }).waitFor({ timeout: 40_000 })
    await capturar(note, '11-falta-enviar').catch(() => undefined)
    await botao(note, 'Sair mesmo assim')
    await note.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 40_000 })
    afirmar((await chaves(note)).some((c) => c.endsWith('/pf-agente')), 'os registros foram apagados sem estar na nuvem')
    await comRede(note)
    await entrarComo(note, 'Bruno Exemplo')
    await esperarApp(note)
    afirmar((await baterias(note)) === '9,11,13,15', `o que faltava sumiu: ${await baterias(note)}`)
    await salvar(note)
    perdoar(antes, SEM_REDE)
    await note.context().close()
    // o primeiro computador volta a ser o que grava
    await aba(page, 'visible')
    await titulo(page, 'O DelogoCon passou para outro computador')
    await botao(page, 'Usar aqui')
    await esperarApp(page)
    afirmar((await baterias(page)) === '9,11,13,15', `o primeiro computador ficou com ${await baterias(page)}`)
  })

  await parada('sem servidor o app abre; depois de 8 dias pede internet; com o servidor de volta, abre', async () => {
    const antes = consoleErros.length
    await contexto.route(DO_EMULADOR, (r) => r.abort())
    await page.reload()
    await esperarApp(page)
    await page.evaluate(() => {
      const chave = Object.keys(localStorage).find((k) => k.endsWith('/acesso'))
      localStorage.setItem(chave, JSON.stringify({ em: new Date(Date.now() - 8 * 86_400_000).toISOString(), administrador: false }))
    })
    await page.reload()
    await titulo(page, 'Precisa de internet')
    await page.getByText(/mais de 7 dias/).waitFor()
    await page.screenshot({ path: join(capturas, '10-precisa-de-internet.png') })
    await contexto.unroute(DO_EMULADOR)
    await conferirDeNovo(page)
    await esperarApp(page)
    // só aqui a rede é cortada de propósito: o resto continua contando como erro
    consoleErros.splice(antes, Infinity, ...consoleErros.slice(antes).filter((e) => !/net::ERR_|Failed to load resource/.test(e)))
  })

  await parada('versão nova no ar com a aba aberta: a parte que falta avisa, e o resto do app continua', async () => {
    const antes = consoleErros.length
    const PARTES = /\/assets\/(administracao|pdf-fontes)[^/]*\.js$/
    // o contexto inteiro: o pedido das fontes do PDF sai do Worker
    await ana.context().route(PARTES, (r) => r.fulfill({ status: 404, body: '' }))
    await ana.reload()
    await esperarApp(ana)
    await menu(ana, 'Administração')
    await ana.getByRole('alert').filter({ hasText: 'Esta parte do app não carregou.' }).waitFor({ timeout: 20_000 })
    await ana.screenshot({ path: join(capturas, '10-parte-nao-carregou.png') })
    const erro = await pf(ana, 'errosExportarPdf', topico.id, null).then(() => '', (e) => e.message)
    afirmar(erro.includes('Esta parte do app não carregou.'), `exportar o PDF disse: ${erro || 'nada'}`)
    await menu(ana, 'Concurso')
    await ana.getByText('Nenhum dossiê neste concurso.').waitFor({ timeout: 20_000 })
    await ana.context().unroute(PARTES)
    await ana.reload()
    await esperarApp(ana)
    await menu(ana, 'Administração')
    await acaoDaAna('Pessoas')
    consoleErros.splice(antes, Infinity, ...consoleErros.slice(antes).filter((e) => !/404/.test(e)))
  })

  /** Com o acesso tirado, o Firestore recusa o que ainda estava a caminho. */
  const RECUSADO = /403|PERMISSION_DENIED|permission-denied|Missing or insufficient permissions/

  await parada('bloqueio com o app aberto e texto novo no Bizu: fecha, e o texto está lá ao voltar', async () => {
    const antes = consoleErros.length
    await abrirBizuNoEdital()
    await atualizarPessoas()
    await grupo('Liberadas', 2)
    await acaoDaAna('Bloquear Bruno Exemplo')
    await confirmarDaAna('Bloquear')
    await grupo('Bloqueadas', 1)
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' TEXTO DE ANTES DO BLOQUEIO')
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await titulo(page, 'Acesso bloqueado')
    await page.screenshot({ path: join(capturas, '10-bloqueado.png') })
    await acaoDaAna('Liberar Bruno Exemplo')
    await grupo('Bloqueadas', 0)
    await conferirDeNovo(page)
    await esperarApp(page)
    const bizu = await pf(page, 'bizuAbrir', topico.topicos[0].id)
    afirmar(JSON.stringify(bizu.paginas).includes('TEXTO DE ANTES DO BLOQUEIO'), 'o texto não foi gravado antes de fechar')
    perdoar(antes, RECUSADO)
  })

  await parada('remover leva a Entrar; recarregar não pede de novo; entrar pede', async () => {
    const antes = consoleErros.length
    await acaoDaAna('Remover Bruno Exemplo')
    await confirmarDaAna('Remover')
    await grupo('Liberadas', 1)
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await page.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 30_000 })
    await page.reload()
    await page.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 30_000 })
    await page.waitForTimeout(1500)
    await atualizarPessoas()
    await grupo('Aguardando', 0)
    await entrarComo(page, 'Bruno Exemplo')
    await titulo(page, 'Aguardando liberação')
    await atualizarPessoas()
    await grupo('Aguardando', 1)
    perdoar(antes, RECUSADO)
  })

  await parada('liberada de novo, num navegador limpo os registros voltam', async () => {
    const antes = consoleErros.length
    await acaoDaAna('Liberar Bruno Exemplo')
    await grupo('Liberadas', 2)
    const limpo = (await novoNavegador()).page
    await entrarComo(limpo, 'Bruno Exemplo')
    const outro = limpo.getByRole('heading', { name: 'O DelogoCon está aberto em outro computador' })
    await outro.or(limpo.locator('nav[aria-label="Navegação principal"]')).first().waitFor({ timeout: 30_000 })
    if (await outro.isVisible()) await botao(limpo, 'Usar aqui')
    await esperarApp(limpo)
    afirmar((await baterias(limpo)) === '9,11,13,15', `num navegador limpo: ${await baterias(limpo)}`)
    perdoar(antes, RECUSADO)
  })

  await parada('nenhum erro no console e nenhuma chamada a outro endereço', async () => {
    afirmar(consoleErros.length === 0, `erros no console: ${consoleErros.slice(0, 3).join(' | ')}`)
    afirmar(pedidosDeFora.length === 0, `chamadas para fora: ${pedidosDeFora.slice(0, 3).join(', ')}`)
  })

  await navegador.close()
} finally {
  servidor.kill()
}

if (falhas.length) {
  console.log(`\n${falhas.length} falha(s) no ${canal}:\n${falhas.join('\n')}`)
  process.exit(1)
}
console.log(`\nTudo certo no ${canal}. Capturas em ${capturas}`)
