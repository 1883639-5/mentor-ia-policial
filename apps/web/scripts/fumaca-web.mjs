// Fumaça da web (tarefa 10): constrói o app, abre num Chrome (ou Edge, com CANAL=msedge) e percorre o uso de verdade.
// Relógio real. Capturas nos dois temas em docs/design/capturas/web/.
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = join(aqui, '..')
const capturas = join(raiz, '..', '..', 'docs', 'design', 'capturas', 'web')
const canal = process.env.CANAL ?? 'chrome'
const PORTA = 4175
const base = `http://localhost:${PORTA}/`
const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin', 'vite.js')
mkdirSync(capturas, { recursive: true })

const rodar = (args) =>
  new Promise((ok, falhou) => {
    const p = spawn(process.execPath, [vite, ...args], { cwd: raiz, stdio: 'inherit' })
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

await rodar(['build'])
const servidor = spawn(process.execPath, [vite, 'preview', '--port', String(PORTA), '--strictPort'], { cwd: raiz, stdio: 'ignore' })
try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(base).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 200))
  }
  const navegador = await chromium.launch({ channel: canal })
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
    if (!['data:', 'blob:'].includes(u.protocol) && u.origin !== new URL(base).origin) pedidosDeFora.push(r.url())
  })
  let page = await contexto.newPage()
  const vigiar = (p) => {
    p.on('console', (m) => m.type() === 'error' && consoleErros.push(m.text()))
    p.on('pageerror', (e) => consoleErros.push(String(e)))
    p.on('response', (r) => r.status() >= 400 && consoleErros.push(`${r.status()} ${r.url()}`))
  }
  vigiar(page)
  await page.goto(base)

  let disciplinas = []
  let topico = null
  const agora = () => new Date().toISOString()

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

  await parada('Bizu escrito e aba escondida antes da pausa de 1 s: o texto continua lá', async () => {
    const t = topico.topicos[0]
    await page.getByRole('navigation').getByRole('button', { name: /^Edital/ }).click()
    const botao = page.getByRole('button', { name: `Bizu do tópico ${t.titulo}`, exact: true })
    await botao.scrollIntoViewIfNeeded().catch(() => undefined)
    if (!(await botao.isVisible())) await page.getByText(topico.nome).first().click()
    await botao.click()
    const caixa = page.getByRole('textbox', { name: 'Texto da página' })
    if (!(await caixa.isVisible().catch(() => false))) await page.getByRole('button', { name: /nova página|adicionar página|criar/i }).first().click()
    await caixa.click()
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

  await parada('página Concurso sem dossiê: avisa, não oferece importar, e o pacote não leva incidência (6.26)', async () => {
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Concurso', exact: true }).click()
    await page.getByText('Nenhum dossiê neste concurso.').waitFor()
    afirmar((await page.getByRole('button', { name: /dossiê/i }).count()) === 0, 'a web não deveria ter botão de dossiê')
    await capturar(page, '5-concurso-pf')
    const js = readdirSync(join(raiz, 'dist'), { recursive: true }).filter((a) => a.endsWith('.js'))
    afirmar(js.length > 0, 'nenhum .js em dist')
    const comIncidencia = js.filter((a) => /incidenciaFonte["']?:\s*["'`]/.test(readFileSync(join(raiz, 'dist', a), 'utf8')))
    afirmar(comIncidencia.length === 0, `incidência embutida em ${comIncidencia.join(', ')}`)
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

  await parada('segunda aba mostra o aviso; "Usar aqui" passa o app para ela e a primeira mostra o aviso', async () => {
    const outra = await contexto.newPage()
    vigiar(outra)
    await outra.goto(base)
    await outra.getByText('O DelogoCon já está aberto em outra aba').waitFor({ timeout: 20_000 })
    await capturar(outra, '8-outra-aba').catch(() => undefined)
    await outra.getByRole('button', { name: 'Usar aqui' }).click()
    await esperarApp(outra)
    await page.getByText('O DelogoCon já está aberto em outra aba').waitFor({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Usar aqui' }).click()
    await esperarApp(page)
    await outra.getByText('O DelogoCon já está aberto em outra aba').waitFor({ timeout: 20_000 })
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

  await parada('bytes estragados no IndexedDB: a tela aparece e "Começar de novo" recupera', async () => {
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
              for (const k of e.target.result) if (!String(k).endsWith('/dono') && String(k).includes('pf-agente')) s.put(new Uint8Array([1, 2, 3, 4]), k)
            }
            tx.oncomplete = () => (db.close(), ok())
            tx.onerror = () => falhou(tx.error)
          }
        })
    )
    await page.reload()
    await page.getByText('Não consegui abrir os dados deste concurso').waitFor({ timeout: 20_000 })
    await capturar(page, '9-estragado').catch(() => undefined)
    await page.getByRole('button', { name: 'Começar de novo' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Começar de novo' }).click()
    await page.getByText(/Passo 1 de 3/).waitFor({ timeout: 20_000 })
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
