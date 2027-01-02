// Fumaça da web: constrói o app, abre num Chrome (ou Edge, com CANAL=msedge) e percorre o uso de verdade, com login.
// Roda dentro de `firebase emulators:exec` (`pnpm --filter @pf/web fumaca`). Relógio real. Capturas em docs/design/capturas/web/.
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contrastesBaixos } from '../../desktop/scripts/contraste.mjs'
import { conquistasDeTeste } from './conquistas-de-teste.mjs'
import { acertarRelogio, afirmar, canal, concluirComeco, consoleErros, construirEmulador, DESVIO, deslocarNavegador, DO_EMULADOR, encerrar, esperarApp, parada, pedidosDeFora, pf, raiz, rodar, servir, base, vigiar, vigiarRede } from './apoio-fumaca.mjs'
import { abrirAgendaDeMentira, CHAVE_DE_TESTE } from './agenda-de-mentira.mjs'
import { problemasDoPacote } from './pacote.mjs'
import { CARGO, CARGO_CORRIGIDO, cartoes, passosDoEdital, PDFS, registrosDe, retrato } from './edital-da-fumaca.mjs'
import { semear } from './semear.mjs'
import { cobrarAlinhamento, definirPartes, parte, roda } from './apoio-fumaca.mjs'
import { assuntoDoEdital, baralhoNaNuvem, cardAtual, imagemDoCard, importarBaralho, modoDaArena, responderOsTres, tirarDaFila } from './baralho-da-fumaca.mjs'

// PARTES=instalar,abas roda só essas, com as de que elas dependem
definirPartes({
  comeco: [],
  estudo: ['comeco'],
  pacote: [],
  concurso: ['comeco'],
  planejamento: ['comeco'],
  conquistas: ['comeco'],
  backup: ['comeco'],
  colegas: ['comeco'],
  extras: ['planejamento'],
  horarios: ['planejamento'],
  agenda: ['horarios'],
  revisoes: ['comeco'],
  cronometro: ['comeco'],
  livre: ['comeco'],
  anotacao: ['comeco'],
  detalhes: ['comeco'],
  alinhamento: ['comeco'],
  edital: ['comeco'],
  assuntos: ['comeco'],
  instalar: ['comeco'],
  abas: ['estudo'],
  contas: ['comeco'],
  nuvem: ['contas'],
  rede: ['comeco'],
  pessoas: ['nuvem'],
  privacidade: ['contas'],
  baralho: ['comeco'],
  mural: ['comeco']
})

const capturas = join(raiz, '..', '..', 'docs', 'design', 'capturas', 'web')
mkdirSync(capturas, { recursive: true })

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

// duas construções que não tocam em `dist`: a do emulador, para navegar, e a de produção com chaves inventadas, para conferir
await Promise.all([
  construirEmulador(),
  roda('pacote') && rodar(['build', '--outDir', 'dist-conferencia'], {
    VITE_FIREBASE_API_KEY: 'chave-inventada',
    VITE_FIREBASE_AUTH_DOMAIN: 'conferencia-exemplo.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'conferencia-exemplo',
    VITE_FIREBASE_APP_ID: '1:111:web:111'
  })
])
await semear()

const google = await abrirAgendaDeMentira()
const servidor = await servir()
try {
  const navegador = await chromium.launch({ channel: canal })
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
    vigiarRede(contexto)
    await acertarRelogio(contexto)
    const page = await contexto.newPage()
    vigiar(page)
    await page.goto(base)
    return { contexto, page }
  }

  /** Quem tem acesso aparece sozinho em Colegas (6.37). Fecha o aviso, que ficaria por cima do resto. */
  const jaAparece = async (p) => {
    await p.waitForFunction(() => window.pf.colegas.ler().fase === 'dentro', null, { timeout: 20_000 })
    await p.evaluate(() => window.pf.colegas.fecharAviso())
  }
  const titulo = (p, nome) => p.getByRole('heading', { name: nome }).waitFor({ timeout: 30_000 })
  const entrarComo = (p, nome) => p.getByRole('button', { name: `Entrar como ${nome}` }).click({ timeout: 20_000 })
  const conferirDeNovo = (p) => p.getByRole('button', { name: 'Conferir de novo' }).click()
  const menu = (p, nome) => p.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: nome, exact: true }).click()
  // o nome acessível da Arena leva o atalho junto (Ctrl 4)
  const abrirArena = (p) => p.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Arena/ }).click()
  const sairDaConta = async (p) => {
    await menu(p, 'Configurações')
    await p.getByRole('button', { name: 'Sair', exact: true }).click()
    await p.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 20_000 })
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

  /** Os cartões da página inicial antes de existir concurso da pessoa: a parte `edital` confere que não mudaram. */
  let osQuatro = []

  parte('comeco')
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
    await jaAparece(ana)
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
    osQuatro = await cartoes(page)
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
    // sem clicar em nada, ele já aparece para os colegas, e é avisado (EX-253). O aviso sai uma vez só: esperar antes de recarregar
    await page.locator('[data-aviso-de-recado]').getByText('Você aparece para os colegas').waitFor({ timeout: 20_000 })
    await pf(page, 'planejamentoCriar', { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.slice(0, 4).map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 14 })
    await page.reload()
    await esperarApp(page)
    topico = (await pf(page, 'editalProgresso')).find((x) => x.topicos.length)
    await jaAparece(page)
    await capturar(page, '1-briefing')
  })

  await parada('quem não administra não tem Administração no menu', async () => {
    const nav = page.getByRole('navigation', { name: 'Navegação principal' })
    await nav.getByRole('button', { name: 'Configurações', exact: true }).waitFor()
    afirmar((await nav.getByRole('button', { name: 'Administração' }).count()) === 0, 'Bruno não deveria ver Administração')
  })

  parte('estudo')
  await parada('tempo e bateria com erro e causa; a nota líquida aparece', async () => {
    const d = disciplinas[0].id
    await pf(page, 'tempoRegistrar', { disciplinaId: d, duracaoMin: 30, iniciadaEm: new Date(Date.now() - 40 * 60_000).toISOString(), source: 'cronometro' })
    const r = await pf(page, 'bateriaRegistrar', { disciplinaId: d, certas: 14, erradas: 4, brancos: 2, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 4 }, duracaoMin: 30, iniciadaEm: new Date(Date.now() - 80 * 60_000).toISOString() })
    afirmar(r.resultado.L === 10, `nota líquida esperada 10, veio ${r.resultado.L}`)
    await page.keyboard.press('Control+7')
    await page.getByText(/Histórico/).first().waitFor()
    await capturar(page, '2-historico')
  })

  await parada('bateria na régua salva pela tela: o Coruja comenta', async () => {
    const antes = new Set((await registros(page)).map((i) => i.id))
    await page.keyboard.press('Control+B')
    await titulo(page, 'Registrar bateria')
    for (let i = 0; i < 10; i++) await page.getByRole('button', { name: 'Aumentar certas' }).click()
    await page.getByRole('button', { name: 'Salvar bateria' }).click()
    const recado = page.getByRole('region', { name: 'Recado do Inspetor Coruja' })
    await recado.getByText(/^100% em .*Na régua/).waitFor()
    // quem salvou está rolado até o formulário: o recado precisa aparecer na tela, abaixo da barra do topo
    await page.waitForTimeout(500)
    const caixa = await recado.boundingBox()
    afirmar(caixa.y >= 60 && caixa.y + caixa.height <= page.viewportSize().height, `o recado do Coruja ficou fora da tela (y = ${Math.round(caixa.y)})`)
    await capturar(page, '2-bateria-coruja')
    // as contagens dos passos seguintes não incluem esta bateria. Procura no histórico inteiro, e não em "hoje": salva
    // pela tela, ela começa 30 min antes, e logo depois da meia-noite isso é ontem
    const novas = (await registros(page)).filter((i) => !antes.has(i.id))
    afirmar(novas.length === 1, `a bateria salva pela tela deveria ser o único registro novo (${novas.length})`)
    await pf(page, 'sessaoExcluir', novas[0].id)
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
    // a janela sempre abre com uma página: só esperar. Clicar em "Nova página" enquanto carrega trava a digitação
    await caixa.waitFor()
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

  await parada('Bizu em tela cheia: mesma folha, um passo por vez no Esc, pausar sem sair do texto e a escolha lembrada (4.8)', async () => {
    const janela = page.getByRole('dialog', { name: 'Bizu' })
    const folha = page.getByRole('textbox', { name: 'Texto da página' })
    const cobrindo = () => page.evaluate(() => {
      const r = document.querySelector('[role="dialog"][aria-label="Bizu"]').getBoundingClientRect()
      return Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight
    })
    const mesmaFolha = () => page.evaluate(() => window.__folha === document.querySelector('.bizu-doc[role="textbox"]'))
    // um bloco iniciado, para o tempo aparecer no Bizu
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Cronômetro/ }).click()
    await page.getByRole('region', { name: 'Bloco em andamento' }).getByRole('button', { name: /^Iniciar/ }).click()
    await abrirBizuNoEdital()
    await janela.getByRole('timer').waitFor()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' Antes de cobrir.')
    await page.evaluate(() => (window.__folha = document.querySelector('.bizu-doc[role="textbox"]')))
    await page.screenshot({ path: join(capturas, '4-bizu-janela.png') })

    await janela.getByRole('button', { name: 'Tela cheia', exact: true }).click()
    await janela.getByRole('button', { name: 'Sair da tela cheia' }).waitFor()
    afirmar(await cobrindo(), 'a folha não cobre o app')
    afirmar(await mesmaFolha(), 'o editor foi recriado ao entrar em tela cheia')
    await page.getByRole('region', { name: 'Cronômetro ativo' }).waitFor({ state: 'detached' }) // o cartão some: o tempo está no alto
    await page.waitForTimeout(700) // o que se digita agora é outro passo do desfazer
    await folha.click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' Depois de cobrir.')
    await page.keyboard.press('Control+z')
    afirmar(!(await folha.innerText()).includes('Depois de cobrir') && (await folha.innerText()).includes('Antes de cobrir'), 'o desfazer não desfez só o último trecho')
    // o Bizu desliga o atalho do tema: a captura no outro tema troca direto na página, como em `medir` do toque
    for (const tema of ['escuro', 'claro']) {
      const antes = await page.evaluate((t) => {
        const eram = document.documentElement.dataset.tema
        document.documentElement.dataset.tema = t
        return eram
      }, tema)
      await page.waitForTimeout(250)
      await page.screenshot({ path: join(capturas, `4-bizu-tela-cheia-${tema}.png`) })
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), antes)
    }

    await janela.getByRole('button', { name: /^Página 1 de/ }).click()
    await janela.getByRole('navigation', { name: 'Páginas do Bizu' }).waitFor()
    await page.keyboard.press('Escape')
    await janela.getByRole('navigation', { name: 'Páginas do Bizu' }).waitFor({ state: 'hidden' })
    afirmar(await cobrindo(), 'o Esc com a lista aberta saiu da tela cheia')

    await folha.click()
    await janela.getByRole('button', { name: 'Pausar', exact: true }).click()
    await janela.getByText('pausado').waitFor()
    afirmar(await page.evaluate(() => document.activeElement === window.__folha), 'pausar tirou o foco do texto')
    afirmar(await cobrindo(), 'pausar saiu da tela cheia')
    await janela.getByRole('button', { name: 'Continuar', exact: true }).click()
    await janela.getByRole('button', { name: 'Pausar', exact: true }).waitFor()

    await page.keyboard.press('Escape')
    await janela.getByRole('button', { name: 'Tela cheia', exact: true }).waitFor()
    afirmar(!(await cobrindo()), 'o Esc não voltou à janela')
    afirmar(await mesmaFolha(), 'o editor foi recriado ao sair da tela cheia')

    // a escolha é lembrada neste aparelho: fecha em tela cheia, reabre em tela cheia
    await janela.getByRole('button', { name: 'Tela cheia', exact: true }).click()
    await janela.getByRole('button', { name: 'Fechar', exact: true }).click()
    await janela.waitFor({ state: 'detached' })
    await abrirBizuNoEdital()
    await janela.getByRole('button', { name: 'Sair da tela cheia' }).click()
    afirmar(!(await cobrindo()), 'o botão não voltou à janela')
    await janela.getByRole('button', { name: 'Fechar', exact: true }).click()
    await janela.waitFor({ state: 'detached' })

    // o relógio desta parada não passa para as próximas
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Cronômetro/ }).click()
    page.once('dialog', (d) => d.accept())
    await page.getByRole('region', { name: 'Bloco em andamento' }).getByRole('button', { name: 'Zerar' }).click()
  })

  parte('pacote')
  await parada('pacote de produção sem marca do emulador e sem incidência (6.26, 6.27)', async () => {
    const problemas = problemasDoPacote(join(raiz, 'dist-conferencia'))
    afirmar(problemas.length === 0, problemas.join('; '))
  })

  parte('concurso')
  await parada('página Concurso sem dossiê: avisa e não oferece importar (6.26)', async () => {
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Concurso', exact: true }).click()
    await page.getByText('Nenhum dossiê neste concurso.').waitFor()
    afirmar((await page.getByRole('button', { name: /dossiê/i }).count()) === 0, 'a web não deveria ter botão de dossiê')
    await capturar(page, '5-concurso-pf')
  })

  let tema
  parte('estudo')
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
  /** Contraste e captura de `onde` nos dois temas e nas duas cores. */
  const quatroVisuaisDa = async (page, nome, onde) => {
    const antes = await aparencia()
    const fracos = []
    for (const a of QUATRO) {
      await vestir(a)
      await page.waitForTimeout(350)
      for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await page.screenshot({ path: join(capturas, `${nome}-${a.tema}-${a.cor}.png`) })
    }
    await vestir(antes)
    await page.waitForTimeout(350)
    afirmar(fracos.length === 0, `${nome}: contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)
  }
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

  parte('planejamento')
  await parada('Resumo do cronograma em %: ajusta uma matéria, e o que é criado bate com a tabela (6.16)', async () => {
    await page.keyboard.press('Control+3')
    await page.getByRole('button', { name: 'Novo planejamento' }).click()
    const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
    await janela.getByRole('radio', { name: /Por dia/ }).click()
    for (let i = 0; i < 6; i++) await janela.getByRole('button', { name: 'Continuar' }).click()
    const tabela = janela.getByRole('table', { name: 'Tempo de cada matéria' })
    const materia = (await tabela.locator('tbody th').first().innerText()).trim()
    const campo = janela.getByRole('textbox', { name: `Porcentagem de ${materia}` })
    await campo.fill('40')
    await campo.press('Enter')
    await tabela.getByText('ajustada por você').waitFor()
    const total = await tabela.locator('tfoot td').first().innerText()
    afirmar(total.trim() === '100%', `total: ${total}`)

    const antes = await aparencia()
    const fracos = []
    for (const a of QUATRO) {
      await vestir(a)
      await page.waitForTimeout(350)
      for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde: '[role=dialog] *' })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await page.screenshot({ path: join(capturas, `resumo-planejamento-${a.tema}-${a.cor}.png`) })
    }
    await vestir(antes)
    await page.waitForTimeout(350)
    afirmar(fracos.length === 0, `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)

    const mostrados = {}
    for (const linha of await tabela.locator('tbody tr').all()) {
      const nome = (await linha.locator('th').innerText()).split('\n')[0].trim()
      mostrados[nome] = parseInt(await linha.locator('td').nth(1).innerText(), 10)
    }
    await janela.getByRole('button', { name: 'Criar planejamento' }).click()
    await janela.waitFor({ state: 'detached', timeout: 30_000 })
    const semana = await pf(page, 'semanaLer')
    const blocos = {}
    for (const i of semana.itens)
      if (i.kind === 'activity' && i.status === 'pendente' && i.data && !i.continuacao) (blocos[i.disciplina] ??= new Set()).add(i.grupo ?? i.id)
    const criados = Object.fromEntries(Object.entries(blocos).map(([d, b]) => [d, b.size]))
    // um reforço com prazo entra antes e pode tirar um bloco do que foi mostrado (6.16)
    const reforcos = semana.itens.filter((i) => i.kind === 'reinforcement' && i.status === 'pendente').length
    const soma = (o) => Object.values(o).reduce((a, x) => a + x, 0)
    afirmar(Object.entries(criados).every(([d, n]) => n <= (mostrados[d] ?? 0)) && soma(mostrados) - soma(criados) <= reforcos, `criado ${JSON.stringify(criados)}, mostrado ${JSON.stringify(mostrados)}, reforços ${reforcos}`)
  })

  await parada('Tempo e Arena no ciclo novo, sem gravar ao cancelar; e a volta em pizza (6.31 e 6.46)', async () => {
    const antes = { tempo: await pf(page, 'tempoLer'), plano: await pf(page, 'planejamentoLer') }
    const abrir = async () => {
      await page.keyboard.press('Control+3')
      await page.getByRole('button', { name: 'Novo planejamento' }).click()
      const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
      await janela.getByRole('radio', { name: /^Ciclo/ }).click()
      for (let i = 0; i < 4; i++) await janela.getByRole('button', { name: 'Continuar' }).click()
      await janela.getByRole('radio', { name: /^Quantidade por dia/ }).click()
      for (const campo of await janela.getByRole('spinbutton', { name: / \(min\)$/ }).all()) await campo.fill('240')
      return janela
    }
    let janela = await abrir()
    const conta = janela.locator('[data-conta-da-arena]')
    await janela.getByRole('radio', { name: /^Reservar por dia/ }).click()
    await janela.getByRole('spinbutton', { name: 'Minutos por dia' }).fill('3')
    await janela.getByText('O tempo da Arena vai de 5 a 120 min.').waitFor()
    afirmar(await janela.getByRole('button', { name: 'Continuar' }).isDisabled(), 'com 3 min de Arena o Continuar devia travar')
    await janela.getByRole('spinbutton', { name: 'Minutos por dia' }).fill('15')
    afirmar((await conta.innerText()).includes('26h15'), `com reserva a conta diz: ${await conta.innerText()}`)
    await janela.getByRole('radio', { name: /^Não reservar/ }).click()
    afirmar((await conta.innerText()).includes('28h'), `sem reserva a conta diz: ${await conta.innerText()}`)
    await quatroVisuaisDa(page, 'planejamento-tempo', '[role=dialog] *')
    await janela.getByRole('button', { name: 'Fechar' }).click()
    await janela.waitFor({ state: 'detached' })
    afirmar(JSON.stringify(await pf(page, 'tempoLer')) === JSON.stringify(antes.tempo), 'fechar o assistente gravou o tempo')
    afirmar((await pf(page, 'configLer')).arenaReserva === true, 'fechar o assistente gravou a reserva')

    janela = await abrir()
    await janela.getByRole('radio', { name: /^Não reservar/ }).click()
    for (let i = 0; i < 2; i++) await janela.getByRole('button', { name: 'Continuar' }).click()
    await janela.getByText(/Uma volta ≈ uma semana da sua disponibilidade \(28h/).waitFor()
    await janela.getByRole('button', { name: 'Criar planejamento' }).click()
    await janela.waitFor({ state: 'detached', timeout: 30_000 })
    afirmar((await pf(page, 'configLer')).arenaReserva === false, 'criar o ciclo não gravou a escolha da Arena')

    const volta = page.getByRole('region', { name: 'Volta do ciclo' })
    await volta.getByRole('button', { name: 'Pizza' }).click()
    const { ciclo } = await pf(page, 'semanaLer')
    const fatias = volta.locator('[data-pizza] svg g')
    afirmar((await fatias.count()) === ciclo.sequencia.length, `${await fatias.count()} fatias para ${ciclo.sequencia.length} sessões`)
    await volta.getByText('de 28h').first().waitFor()
    await fatias.nth(1).focus()
    await volta.getByText('Sessão 2 · a fazer').waitFor()
    await page.mouse.move(5, 5)
    await fatias.nth(1).blur()
    await quatroVisuaisDa(page, 'ciclo-pizza', '[data-pizza] *')
    await page.reload()
    await esperarApp(page)
    await page.keyboard.press('Control+3')
    await volta.locator('[data-pizza]').waitFor() // a escolha fica no aparelho
    await volta.getByRole('button', { name: 'Cartões' }).click()

    // volta ao que era: as partes seguintes contam com isso
    const { modo, conteudo, disciplinas, blocoMin, maxMateriasDia } = antes.plano.ativo
    await pf(page, 'planejamentoCriar', { modo, conteudo, disciplinas, blocoMin, maxMateriasDia, tempo: antes.tempo, arena: { reserva: true, minutos: antes.plano.arenaMinDia } })
    await page.reload()
    await esperarApp(page)
  })

  await parada('trocar de mentor: no fim fica marcada e desfaz; agora mostra o que muda e faz o que mostrou (6.23)', async () => {
    const mentor = async () => (await pf(page, 'configLer')).nivelMentor
    await pf(page, 'mentorEscolher', 'facil', 'agora')
    const { disciplinas } = (await pf(page, 'planejamentoLer')).ativo
    // 55% líquidos: abaixo da régua, e o Fácil deixa passar
    const { id: sessao } = await pf(page, 'bateriaRegistrar', { disciplinaId: disciplinas.at(-1), certas: 31, erradas: 9, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 9 }, duracaoMin: 30, iniciadaEm: new Date(Date.now() - 40 * 60_000).toISOString() })
    const reforcos = async () => (await pf(page, 'semanaLer')).itens.filter((i) => i.kind === 'reinforcement' && i.status === 'pendente').length
    const antes = await reforcos()
    await page.reload()
    await esperarApp(page)
    await page.getByRole('button', { name: 'Configurações', exact: true }).first().click()
    const cartao = page.getByRole('region', { name: 'Nível de mentoria' })
    await cartao.getByRole('radio', { name: /Médio/ }).click()
    const janela = page.getByRole('dialog', { name: 'Trocar o mentor: Fácil para Médio' })
    await janela.getByRole('radio', { name: /^Quando o planejamento atual terminar/ }).click()
    await janela.getByRole('button', { name: 'Trocar no fim' }).click()
    await cartao.getByText(/Médio começa quando o planejamento atual terminar, em /).waitFor()
    afirmar((await mentor()) === 'facil', 'a troca no fim mudou o mentor na hora')
    await cartao.getByRole('button', { name: 'Desfazer' }).click()
    await cartao.getByText('Ao escolher outro, você diz quando ele começa.').waitFor()

    await cartao.getByRole('radio', { name: /Médio/ }).click()
    await janela.locator('[data-previa-da-troca]').getByText('1 reforço novo').waitFor()
    await quatroVisuaisDa(page, 'trocar-mentor', '[role=dialog] *')
    afirmar((await mentor()) === 'facil' && (await reforcos()) === antes, 'a prévia da troca gravou alguma coisa')
    await janela.getByRole('button', { name: 'Trocar agora' }).click()
    await janela.waitFor({ state: 'detached' })
    afirmar((await mentor()) === 'medio', 'trocar agora não trocou')
    afirmar((await reforcos()) === antes + 1, `a janela mostrou 1 reforço novo, e há ${(await reforcos()) - antes}`)
    await pf(page, 'sessaoExcluir', sessao)
    afirmar((await reforcos()) === antes, 'o reforço da troca não saiu com a bateria')
    await page.reload()
    await esperarApp(page)
  })

  await parada('Blocos: a duração é livre, e fora de 30 min a 24h não avança (6.20)', async () => {
    await page.keyboard.press('Control+3')
    await page.getByRole('button', { name: 'Novo planejamento' }).click()
    const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
    await janela.getByRole('radio', { name: /Por dia/ }).click()
    for (let i = 0; i < 5; i++) await janela.getByRole('button', { name: 'Continuar' }).click()
    const h = janela.getByRole('spinbutton', { name: 'Horas do bloco' })
    const min = janela.getByRole('spinbutton', { name: 'Minutos do bloco' })
    await h.fill('0')
    await min.fill('20')
    await janela.getByText('O bloco vai de 30 min a 24h').waitFor()
    afirmar(await janela.getByRole('button', { name: 'Continuar' }).isDisabled(), 'com 20 min o Continuar devia travar')
    await janela.getByRole('group', { name: 'Duração do bloco' }).getByRole('button', { name: '2h30', exact: true }).click()
    afirmar((await h.inputValue()) === '2' && (await min.inputValue()) === '30', 'o atalho devia preencher o campo')
    await h.fill('4')
    await min.fill('0')
    await janela.getByText('com blocos de 4h, chega a 8h').waitFor()
    const antes = await aparencia()
    const fracos = []
    for (const a of QUATRO) {
      await vestir(a)
      await page.waitForTimeout(350)
      for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde: '[role=dialog] *' })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await page.screenshot({ path: join(capturas, `blocos-livres-${a.tema}-${a.cor}.png`) })
    }
    await vestir(antes)
    await page.waitForTimeout(350)
    afirmar(fracos.length === 0, `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)
    await janela.getByRole('button', { name: 'Continuar' }).click()
    await janela.getByRole('table', { name: 'Tempo de cada matéria' }).waitFor()
    await janela.getByRole('button', { name: 'Fechar' }).click()
    await janela.waitFor({ state: 'detached', timeout: 5_000 })
  })

  await parada('Panorama: verde com check no dia de 30 min ou mais, vermelho com X no que falhou (6.13)', async () => {
    const { disciplinas } = await pf(page, 'editalLer')
    const feitas = []
    for (const [dias, duracaoMin] of [[1, 60], [2, 45], [3, 20], [5, 90], [6, 30], [12, 40]])
      feitas.push(await pf(page, 'tempoRegistrar', { disciplinaId: disciplinas[0].id, duracaoMin, iniciadaEm: new Date(Date.now() - dias * 86_400_000).toISOString() }))
    // os três dias seguidos rendem uma medalha: gravada aqui, a janela dela não abre por cima das paradas seguintes
    await pf(page, 'conquistasConferir')
    await page.reload()
    await page.keyboard.press('Control+1')
    const faixa = page.getByRole('img', { name: /dos últimos 28 dias/ })
    await faixa.waitFor({ timeout: 30_000 })
    const r = await pf(page, 'briefing')
    const contam = r.diasRecentes.filter((d) => d.situacao !== 'nao').length
    afirmar((await faixa.locator('> span').count()) === 28, 'deviam ser 28 quadradinhos')
    afirmar((await faixa.getAttribute('aria-label')).startsWith(`Estudou em ${contam} dos`), await faixa.getAttribute('aria-label'))
    afirmar(r.diasRecentes[24].situacao === 'nao', '20 min não devia contar')
    const hojeConta = r.diasRecentes[27].situacao !== 'nao'
    afirmar((await faixa.locator('.lucide-check').count()) === contam, `checks: ${await faixa.locator('.lucide-check').count()}, dias: ${contam}`)
    afirmar((await faixa.locator('.lucide-x').count()) === 28 - contam - (hojeConta ? 0 : 1), 'cada dia que falhou devia ter um X, e hoje em aberto não')
    await faixa.scrollIntoViewIfNeeded()
    const antes = await aparencia()
    for (const a of QUATRO) {
      await vestir(a)
      await page.waitForTimeout(350)
      await page.screenshot({ path: join(capturas, `panorama-dias-${a.tema}-${a.cor}.png`) })
    }
    await vestir(antes)
    for (const f of feitas) await pf(page, 'sessaoExcluir', f.id ?? f)
  })

  // ---------- medalhas, brevês, graduações e bichos (4.15) ----------
  parte('conquistas')
  await parada('Conquistas e Perfil: toda a arte aparece, e o bicho novo fica guardado (4.15)', async () => {
    await page.keyboard.press('Control+1')
    await page.evaluate(conquistasDeTeste, { novas: ['questoes:3'], celebrado: false })
    const nav = page.getByRole('navigation').first()
    await nav.getByRole('button', { name: 'Conquistas', exact: true }).click()
    // as três janelas: a medalha nova e os dois brevês cumpridos de uma vez
    const nomes = []
    for (let i = 0; i < 3; i++) {
      const premio = page.getByRole('dialog').first()
      await premio.waitFor({ timeout: 15_000 })
      await page.waitForTimeout(1200)
      nomes.push(await premio.locator('svg[role=img]').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')).join(', ')))
      await page.screenshot({ path: join(capturas, `premio-${i + 1}.png`) })
      await premio.getByRole('button').last().click()
      await page.waitForTimeout(500)
    }
    afirmar(['Questões, nível 3 de 5', 'Brevê Acerto de contas, Médio', 'Brevê Zerar a mira, Médio'].every((t) => nomes.join(' ').includes(t)), `janelas: ${nomes.join(' / ')}`)

    const main = page.locator('main')
    const antes = await aparencia()
    const fracos = []
    const ver = async (nome) => {
      for (const a of QUATRO) {
        await vestir(a)
        await page.waitForTimeout(350)
        for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde: 'main *' })) fracos.push(`${nome} ${a.tema} ${a.cor}: ${r}`)
        await page.screenshot({ path: join(capturas, `${nome}-${a.tema}-${a.cor}.png`), fullPage: true })
      }
    }
    await main.getByRole('list', { name: 'Escada de graduações' }).waitFor()
    afirmar((await main.locator('.escada svg.graduacao').count()) === 7, 'a escada devia ter 7 símbolos')
    afirmar((await main.locator('.grade svg.medalha').count()) === 8, 'deviam ser 8 medalhas')
    afirmar(await page.locator('[data-barra-topo] svg.graduacao').isVisible(), 'a barra do topo devia ter o símbolo da graduação')
    await ver('conquistas-medalhas')
    await main.getByRole('tab', { name: 'Desafios' }).click()
    await main.getByText('Desafios cumpridos').waitFor()
    afirmar((await main.locator('li svg.breve').count()) === 8, 'deviam ser 8 brevês')
    afirmar((await main.locator('.breve-do-desafio svg.breve.apagada').count()) === 2, 'os brevês dos dois desafios aceitos deviam estar apagados')
    await main.getByRole('heading', { name: 'Lendários de 2027' }).waitFor()
    const lendarios = main.getByRole('list', { name: 'Lendários de 2027' })
    afirmar((await lendarios.locator('svg.lendario').count()) === 6, 'deviam ser 6 artes de lendário')
    afirmar((await lendarios.locator('svg.lendario.apagada').count()) === 4, 'só o ganho e o aberto aparecem com cor')
    await ver('conquistas-breves')
    // a fileira fica abaixo da dobra, e a tela rola por dentro
    await lendarios.screenshot({ path: join(capturas, 'conquistas-lendarios.png') })
    await page.keyboard.press('Control+1')
    await main.getByRole('region', { name: 'Desafio lendário Plantão da folia' }).waitFor()
    await main.getByText('Segundo desafio da semana · o Coruja viu uma queda').waitFor()
    afirmar((await main.getByText('8h30 de 14h').count()) === 1, 'a meta em minutos devia aparecer em horas')
    await ver('inicio-desafios')
    await nav.getByRole('button', { name: 'Conquistas', exact: true }).click()

    await page.getByRole('button', { name: 'Seu perfil' }).click()
    await main.getByText('Brevês').waitFor()
    await ver('perfil-conquistas')
    await main.getByRole('button', { name: 'Editar perfil' }).click()
    const bichos = main.getByRole('group', { name: 'Avatar' })
    afirmar((await bichos.locator('svg.avatar').count()) === 10, 'deviam ser 10 bichos')
    const era = (await pf(page, 'configLer')).avatar
    for (const nome of ['Mico-leão-dourado', 'Tucano-toco', 'Jacaré-do-pantanal', 'Bicho-preguiça', 'Vira-lata caramelo']) {
      const b = bichos.getByRole('button', { name: nome })
      await b.click()
      await main.locator(`[aria-label=Avatar] button[aria-pressed=true]:has-text("${nome}")`).waitFor({ timeout: 5_000 })
    }
    await ver('perfil-bichos')
    await vestir(antes)
    await page.reload()
    await page.locator('[data-barra-topo]').getByRole('img', { name: 'Vira-lata caramelo' }).waitFor({ timeout: 30_000 })
    await pf(page, 'configSalvar', { avatar: era })
    await page.reload()
    await page.locator('[data-barra-topo] svg.avatar').waitFor({ timeout: 30_000 })
    afirmar(fracos.length === 0, `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)
  })

  // ---------- backup em arquivo (6.35) ----------
  parte('backup')
  await parada('Backup em arquivo: baixar, mudar, carregar e desfazer (6.35)', async () => {
    const abrirConfig = async () => {
      await page.keyboard.press('Control+1')
      await page.getByRole('button', { name: 'Configurações', exact: true }).first().click()
      await cartao.waitFor({ timeout: 30_000 })
    }
    const cartao = page.getByRole('region', { name: 'Backup em arquivo' })
    const carregar = async (buffer) => {
      const seletor = page.waitForEvent('filechooser')
      await page.locator('main').getByRole('button', { name: 'Carregar backup' }).click()
      await (await seletor).setFiles({ name: 'DelogoCon-backup.delogocon', mimeType: 'application/octet-stream', buffer })
    }
    const minutos = async () => (await pf(page, 'briefing')).diasRecentes.reduce((n, d) => n + d.minutos, 0)
    const janela = (titulo) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: titulo }) })

    await abrirConfig()
    const { disciplinas } = await pf(page, 'editalLer')
    const antes = await minutos()
    const baixado = page.waitForEvent('download')
    await cartao.getByRole('button', { name: 'Baixar backup' }).click()
    const download = await baixado
    afirmar(/^DelogoCon-backup-\d{4}-\d{2}-\d{2}\.delogocon$/.test(download.suggestedFilename()), download.suggestedFilename())
    const arquivo = readFileSync(await download.path())
    await cartao.getByText('Último backup neste aparelho:').waitFor()

    // o que não serve não muda nada
    await carregar(arquivo.subarray(0, arquivo.length - 9))
    await janela('Este arquivo está incompleto').getByRole('button', { name: 'Fechar' }).last().click()
    await carregar(Buffer.from('uma lista de compras'))
    await janela('Este arquivo não é um backup do DelogoCon').getByRole('button', { name: 'Fechar' }).last().click()

    await pf(page, 'tempoRegistrar', { disciplinaId: disciplinas[0].id, duracaoMin: 17, iniciadaEm: new Date(Date.now() - 3 * 3_600_000).toISOString() })
    afirmar((await minutos()) === antes + 17, 'os 17 min deviam contar')
    await carregar(arquivo)
    const conferir = janela('Carregar este backup?')
    await conferir.getByRole('button', { name: /^Carregar \d concurso/ }).waitFor()
    const veste = await aparencia()
    const fracos = []
    for (const a of QUATRO) {
      await vestir(a)
      await page.waitForTimeout(350)
      for (const onde of ['main *', '[role=dialog] *']) for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await page.screenshot({ path: join(capturas, `backup-conferir-${a.tema}-${a.cor}.png`) })
    }
    await vestir(veste)
    afirmar(fracos.length === 0, `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)

    // sem internet, nada é trocado
    const erros = consoleErros.length
    await page.context().setOffline(true)
    await conferir.getByRole('button', { name: /^Carregar \d concurso/ }).click()
    const semRede = janela('Preciso de internet para carregar')
    await semRede.waitFor({ timeout: 45_000 })
    await page.screenshot({ path: join(capturas, 'backup-sem-internet.png') })
    afirmar((await minutos()) === antes + 17, 'sem internet, nada devia mudar')
    await page.context().setOffline(false)
    await semRede.getByRole('button', { name: 'Tentar de novo' }).click()
    perdoar(erros, /net::ERR_|@firebase\/firestore/)
    await page.getByText(/Backup de \d\d\/\d\d carregado em \d concursos?\. Para desfazer/).waitFor({ timeout: 60_000 })
    await page.screenshot({ path: join(capturas, 'backup-carregado.png') })
    afirmar((await minutos()) === antes, 'devia ter voltado ao que o arquivo tinha')

    await abrirConfig()
    await page.locator('main').getByRole('heading', { name: 'Cópia guardada' }).waitFor({ timeout: 15_000 })
    await cartao.scrollIntoViewIfNeeded()
    await capturar(page, 'backup-cartao')
    await page.locator('main').getByRole('button', { name: 'Voltar a esta cópia' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Voltar a esta cópia' }).click()
    await page.getByText(/voltou à cópia guardada/).waitFor({ timeout: 60_000 })
    afirmar((await minutos()) === antes + 17, 'desfazer devia trazer de volta os 17 min')
  })

  // ---------- colegas (6.37) ----------

  // Ana e Bruno aparecem, conversam e deixam de aparecer no fim: as outras partes não veem nada disso.
  parte('colegas')
  const QUATRO_TEMAS = ['claro', 'escuro'].flatMap((tema) => ['amarelo', 'azul'].map((cor) => ({ tema, cor })))
  const semFraco = async (p, nome, onde) => {
    const antes = await p.evaluate(() => ({ ...document.documentElement.dataset }))
    const fracos = []
    await p.waitForTimeout(450)
    for (const a of QUATRO_TEMAS) {
      await p.evaluate((a) => Object.assign(document.documentElement.dataset, a), a)
      for (const r of await p.evaluate(contrastesBaixos, { cor: a.cor, onde })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await p.screenshot({ path: join(capturas, `${nome}-${a.tema}-${a.cor}.png`) })
    }
    await p.evaluate((v) => Object.assign(document.documentElement.dataset, v), antes)
    afirmar(fracos.length === 0, `${nome}: ${fracos.slice(0, 6).join('; ')}`)
  }
  // com recado novo, o nome do item traz a conta
  const irAColegas = (p) => p.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Colegas/ }).click()
  const mudarCartao = async (p, apelido, frase) => {
    await irAColegas(p)
    await p.getByRole('button', { name: 'Seu cartão' }).click()
    await p.getByRole('button', { name: 'Editar' }).click()
    await p.getByRole('textbox', { name: 'Apelido' }).fill(apelido)
    await p.getByRole('textbox', { name: 'Frase (opcional)' }).fill(frase)
    await p.getByRole('button', { name: 'Salvar', exact: true }).click()
    await p.getByText(apelido, { exact: true }).waitFor({ timeout: 20_000 })
    await p.keyboard.press('Escape')
    await p.getByRole('dialog').waitFor({ state: 'detached' })
  }
  const confereJa = (p) => p.evaluate(() => dispatchEvent(new Event('online')))
  const avisoDeRecado = page.locator('[data-aviso-de-recado]')
  const fio = (p, nome) => p.getByRole('log', { name: `Recados com ${nome}` })
  const escrever = async (p, para, texto) => {
    await p.getByRole('textbox', { name: `Recado para ${para}` }).fill(texto)
    await p.getByRole('button', { name: 'Enviar', exact: true }).click()
    await fio(p, para).getByText(texto).waitFor({ timeout: 20_000 })
  }

  await parada('Colegas: quem tem acesso já está na lista, e muda o próprio cartão (6.37)', async () => {
    await irAColegas(page)
    await page.getByRole('button', { name: /^Ana/ }).waitFor({ timeout: 20_000 })
    await mudarCartao(page, 'Bruno B.', 'Um tópico por dia, todo dia.')
    await irAColegas(ana)
    await ana.getByRole('button', { name: /Bruno B\./ }).click({ timeout: 20_000 })
    await ana.getByRole('heading', { name: 'Bruno B.', exact: true }).waitFor()
    await ana.getByText('Um tópico por dia, todo dia.').waitFor()
    await ana.getByText(/Estuda para PF/).waitFor()
    await ana.getByText('Nenhum outro colega lê o que for escrito aqui.').waitFor({ timeout: 20_000 })
    afirmar(!(await ana.locator('main').innerText()).includes('@exemplo.com'), 'o e-mail não pode aparecer')
  })

  await parada('Colegas: o recado chega com o aviso no canto, e a resposta volta (EX-248)', async () => {
    await page.keyboard.press('Control+1')
    await escrever(ana, 'Bruno B.', 'Bora fechar a semana?')
    await confereJa(page)
    await avisoDeRecado.waitFor({ timeout: 20_000 })
    await avisoDeRecado.getByText('Bora fechar a semana?').waitFor()
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Colegas, 1 conversa com recado novo' }).waitFor()
    await avisoDeRecado.hover() // com o mouse em cima ele espera
    await semFraco(page, 'colegas-aviso', '[data-aviso-de-recado] *, nav[aria-label="Navegação principal"] *')
    await page.waitForTimeout(12_500)
    afirmar(await avisoDeRecado.isVisible(), 'com o mouse em cima o aviso devia esperar')
    await avisoDeRecado.getByRole('button', { name: 'Abrir' }).click()
    await fio(page, 'Ana').getByText('Bora fechar a semana?').waitFor({ timeout: 20_000 })
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Colegas', exact: true }).waitFor({ timeout: 20_000 })
    await escrever(page, 'Ana', 'Bora!')
    // a conversa aberta da Ana confere sozinha, a cada 10 s
    await fio(ana, 'Bruno B.').getByText('Bora!').waitFor({ timeout: 25_000 })
    await semFraco(page, 'colegas-conversa', 'main *')
    // só o apelido, para saber quem é quem; nenhuma conversa
    await menu(ana, 'Administração')
    await ana.getByText('Em Colegas: Bruno B.').waitFor({ timeout: 20_000 })
    await irAColegas(ana)
    await ana.getByRole('button', { name: /^Bruno B\./ }).click({ timeout: 20_000 })
  })

  await parada('Colegas: em tela cheia o aviso espera (EX-251)', async () => {
    await page.keyboard.press('Control+2')
    await page.getByRole('region', { name: 'Bloco em andamento' }).getByRole('button', { name: /Tela cheia/ }).click()
    const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
    await cheia.waitFor()
    await escrever(ana, 'Bruno B.', 'Este espera a tela cheia fechar.')
    await confereJa(page)
    await page.waitForFunction(() => window.pf.colegas.ler().novos === 1, null, { timeout: 20_000 })
    await page.waitForTimeout(600)
    afirmar((await avisoDeRecado.count()) === 0, 'o aviso apareceu com a tela cheia aberta')
    await page.keyboard.press('Escape')
    await cheia.waitFor({ state: 'detached' })
    await avisoDeRecado.waitFor()
    await avisoDeRecado.getByRole('button', { name: 'Fechar' }).click()
    await avisoDeRecado.waitFor({ state: 'detached' })
  })

  await parada('Colegas: tirar um recado, não receber, apagar a conversa e deixar de aparecer', async () => {
    const antes = consoleErros.length
    await fio(ana, 'Bruno B.').locator('[data-recado=meu]').last().getByRole('button', { name: 'Apagar' }).click()
    await ana.getByText('Este espera a tela cheia fechar.').waitFor({ state: 'detached', timeout: 20_000 })

    await irAColegas(page)
    await page.getByRole('button', { name: /^Ana/ }).click({ timeout: 20_000 })
    await page.getByText('Opções').click()
    await page.getByRole('button', { name: 'Não receber de Ana' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Não receber', exact: true }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 20_000 })
    await ana.getByRole('textbox', { name: 'Recado para Bruno B.' }).fill('Este não chega')
    await ana.getByRole('button', { name: 'Enviar', exact: true }).click()
    await ana.getByText('Esta pessoa não está recebendo os seus recados.').waitFor({ timeout: 20_000 })
    afirmar((await ana.getByRole('textbox', { name: 'Recado para Bruno B.' }).inputValue()) === 'Este não chega', 'o texto devia continuar no campo')
    await page.getByText('Opções').click()
    await page.getByRole('button', { name: 'Voltar a receber' }).click()
    await page.getByText('Você voltou a receber recados de Ana.').waitFor({ timeout: 20_000 })

    await page.getByText('Opções').click()
    await page.getByRole('button', { name: 'Apagar conversa' }).click()
    await semFraco(page, 'colegas-apagar', '[role=dialog] *')
    await page.getByRole('dialog').getByRole('button', { name: 'Apagar para os dois' }).click()
    await fio(page, 'Ana').getByText('Nenhum recado ainda.').waitFor({ timeout: 20_000 })
    await fio(ana, 'Bruno B.').getByText('Nenhum recado ainda.').waitFor({ timeout: 25_000 })

    await page.getByRole('button', { name: 'Voltar aos colegas' }).click()
    await semFraco(page, 'colegas-lista', 'main *')
    for (const p of [page, ana]) {
      await irAColegas(p)
      if (p === ana) await p.getByRole('button', { name: 'Voltar aos colegas' }).click()
      await p.getByRole('button', { name: 'Seu cartão' }).click()
      if (p === page) await semFraco(p, 'colegas-cartao', '[role=dialog] *')
      await p.getByRole('button', { name: 'Deixar de aparecer' }).click()
      await p.getByRole('dialog', { name: 'Deixar de aparecer?' }).getByRole('button', { name: 'Deixar de aparecer' }).click()
      await p.getByRole('heading', { name: 'Aparecer para os colegas' }).waitFor({ timeout: 20_000 })
    }
    // quem saiu não volta sozinho, nem recarregando (EX-254)
    await page.reload()
    await esperarApp(page)
    await irAColegas(page)
    await page.getByRole('heading', { name: 'Aparecer para os colegas' }).waitFor({ timeout: 20_000 })
    await page.getByText('É assim que os colegas vão ver você:').waitFor()
    await semFraco(page, 'colegas-entrada', 'main *')
    await menu(ana, 'Administração')
    perdoar(antes, /403|PERMISSION_DENIED|permission-denied|Missing or insufficient permissions/)
  })

  // ---------- matérias extras (6.33) ----------

  // Três extras da própria Bruno: uma do catálogo com assuntos (Direito Processual Penal, de outro edital), uma do
  // catálogo sem assuntos (Administração Pública) e uma digitada (Meteorologia). Ficam no banco da PF, como as do edital.
  parte('extras')
  const DPP = 'Direito Processual Penal'
  const ADM = 'Administração Pública'
  const DIG = 'Meteorologia'
  const BUSCA = 'Buscar ou digitar o nome'
  const achar = async (nome) => (await pf(page, 'editalLer')).disciplinas.find((d) => d.nome === nome)
  const abrirPlano = async (modo) => {
    await page.keyboard.press('Control+3')
    await page.getByRole('button', { name: 'Novo planejamento' }).click()
    const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
    await janela.getByRole('radio', { name: modo === 'ciclo' ? /^Ciclo/ : /^Por dia/ }).click()
    await janela.getByRole('button', { name: 'Continuar' }).click()
    return janela
  }
  const adicionarNaJanela = async (janela) => {
    await janela.getByRole('region', { name: 'Matérias extras' }).getByRole('button', { name: 'Adicionar matérias' }).click()
    return page.getByRole('dialog', { name: 'Adicionar matérias' })
  }
  const abrirMateria = async (nome) => {
    await page.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
  }

  await parada('extras: acrescenta uma com assuntos, uma sem e uma digitada; a janela recusa o que o edital tem', async () => {
    const janela = await abrirPlano('cronograma')
    const adicionar = await adicionarNaJanela(janela)
    const busca = adicionar.getByRole('textbox', { name: BUSCA })
    await busca.fill(DPP)
    // "Direito Processual Penal Militar" começa igual: a linha de DPP é a que traz "com assuntos prontos"
    await adicionar.getByRole('checkbox', { name: new RegExp(`^${DPP} com assuntos prontos`) }).check()
    await adicionar.getByRole('combobox', { name: `Assuntos de ${DPP}` }).selectOption({ index: 1 })
    await busca.fill(ADM)
    await adicionar.getByRole('checkbox', { name: new RegExp(`^${ADM}`) }).check()
    await busca.fill(DIG)
    await adicionar.getByRole('button', { name: `Adicionar “${DIG}”` }).click()
    afirmar(await adicionar.getByRole('checkbox', { name: new RegExp(`^${DIG}`) }).isChecked(), 'a digitada não ficou marcada')
    await busca.fill('Direito Penal')
    // "Direito Penal Militar" também começa assim: a linha da PF é a que diz "já está no seu edital"
    afirmar(await adicionar.getByRole('checkbox', { name: /^Direito Penal já está no seu edital/ }).isDisabled(), 'Direito Penal devia estar desligada na PF')
    afirmar((await adicionar.getByText(/já está no seu edital/).count()) >= 1, 'falta o aviso "já está no seu edital"')
    await busca.fill('')
    const status = (await adicionar.getByRole('status').innerText()).trim()
    afirmar(status === '3 matérias escolhidas', `contagem da janela: "${status}"`)
    await adicionar.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await adicionar.waitFor({ state: 'detached', timeout: 30_000 })
    const quadro = janela.getByRole('region', { name: 'Matérias extras' })
    // o quadro vem da leitura do planejamento, que chega depois de a janela fechar: espera a última acrescentada
    await quadro.getByRole('checkbox', { name: new RegExp(`^${DIG}`) }).waitFor({ timeout: 20_000 })
    afirmar((await quadro.getByRole('checkbox').count()) === 3, 'o quadro devia mostrar 3 extras')
    afirmar(await quadro.getByRole('checkbox', { name: new RegExp(`^${DPP}`) }).isChecked(), 'Direito Processual Penal veio desmarcada')
    // o texto renderizado da barra, sem colapsar espaços: "Extras20%" (espaço perdido na barra flex) tem de falhar
    const pedaco = await quadro.locator('div[aria-hidden]').filter({ hasText: 'Edital' }).evaluate((el) => el.lastElementChild.innerText.trim())
    afirmar(pedaco === 'Extras 20%', `a barra mostra "${pedaco}", e deveria mostrar "Extras 20%"`)
    // a barra vista, no computador, nos dois temas
    const tema = await page.evaluate(() => document.documentElement.dataset.tema)
    for (const t of ['claro', 'escuro']) {
      await page.evaluate((v) => { document.documentElement.dataset.tema = v }, t)
      await quadro.locator('div[aria-hidden]').filter({ hasText: 'Edital' }).screenshot({ path: join(capturas, `barra-fatia-computador-20-${t}.png`) })
    }
    await page.evaluate((v) => { document.documentElement.dataset.tema = v }, tema)
  })

  await parada('extras: Esc fecha só a janela Adicionar matérias, e o assistente mantém as escolhas', async () => {
    const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
    const primeira = janela.getByRole('checkbox').first()
    const antes = await primeira.isChecked()
    await primeira.click()
    const adicionar = await adicionarNaJanela(janela)
    await adicionar.getByRole('textbox', { name: BUSCA }).fill('Criminologia')
    await adicionar.getByRole('checkbox', { name: /^Criminologia/ }).check()
    await page.keyboard.press('Escape')
    await adicionar.waitFor({ state: 'detached', timeout: 10_000 })
    afirmar(await janela.isVisible(), 'o Esc fechou o assistente junto')
    afirmar((await primeira.isChecked()) !== antes, 'a escolha feita no assistente se perdeu')
    await primeira.click()
    afirmar((await primeira.isChecked()) === antes, 'não voltou ao estado anterior')
  })

  await parada('extras: o Resumo marca as extras e fecha em 100%; Criar planejamento', async () => {
    const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
    for (let i = 0; i < 5; i++) await janela.getByRole('button', { name: 'Continuar' }).click()
    const tabela = janela.getByRole('table', { name: 'Tempo de cada matéria' })
    // a etiqueta é um <span> dentro da célula do nome
    const contarEtiquetas = (trs) => trs.reduce((n, tr) => n + [...tr.querySelectorAll('span')].filter((s) => s.textContent.trim() === 'extra').length, 0)
    // a etiqueta chega junto com a linha: espera por ela, e só então conta
    await tabela.locator('tbody tr', { hasText: DPP }).locator('span', { hasText: /^extra$/ }).first().waitFor({ timeout: 20_000 })
    for (const nome of [DPP, ADM, DIG]) {
      const achadas = await tabela.locator('tbody tr', { hasText: nome }).evaluateAll(contarEtiquetas)
      afirmar(achadas === 1, `${nome} com ${achadas} etiquetas extra`)
    }
    afirmar((await tabela.locator('tbody tr').evaluateAll(contarEtiquetas)) === 3, 'devia haver 3 linhas com a etiqueta extra')
    afirmar((await tabela.locator('tfoot td').first().innerText()).trim() === '100%', 'o total não fecha em 100%')
    // os grupos saem dos totais: 6 de 28 blocos vão para as extras (21%), e o edital fica com 22 (79%)
    const linhas = await tabela.locator('tr').evaluateAll((trs) => trs.map((t) => t.innerText.replace(/\s+/g, ' ').trim()))
    for (const esperada of ['Total 100% 28 blocos', 'Edital 79% 22 blocos', 'Extras 21% 6 blocos']) {
      afirmar(linhas.includes(esperada), `o Resumo devia ter a linha "${esperada}"; tem ${JSON.stringify(linhas)}`)
    }
    await janela.getByRole('button', { name: 'Criar planejamento' }).click()
    await janela.waitFor({ state: 'detached', timeout: 30_000 })
  })

  await parada('extras: colar cinco linhas num assunto, recarregar e conferir que ficaram', async () => {
    await menu(page, 'Edital')
    await abrirMateria(DIG)
    await page.getByRole('button', { name: 'Adicionar assuntos', exact: true }).first().click()
    await page.locator('textarea').fill('Clima\nChuva\n\nClima\nVento')
    await page.getByRole('button', { name: 'Adicionar assuntos', exact: true }).last().click()
    await page.getByText('Vento', { exact: true }).waitFor({ timeout: 20_000 })
    // 5 linhas: uma vazia (ignorada) e uma repetida (fica de fora); entram 3
    await page.getByText('3 assuntos entraram em Meteorologia; 1 repetido ficou de fora.', { exact: true }).waitFor({ timeout: 10_000 })
    afirmar((await page.getByText('Clima', { exact: true }).count()) === 1, 'o assunto repetido apareceu duas vezes')
    afirmar((await page.getByText('Chuva', { exact: true }).count()) === 1, 'falta o assunto Chuva')
    await page.reload()
    await esperarApp(page)
    await menu(page, 'Edital')
    await abrirMateria(DIG)
    await page.getByText('Vento', { exact: true }).waitFor({ timeout: 20_000 })
    for (const t of ['Clima', 'Chuva', 'Vento']) afirmar((await page.getByText(t, { exact: true }).count()) === 1, `"${t}" sumiu ao recarregar`)
  })

  await parada('extras: excluir sem registro apaga a matéria e os assuntos', async () => {
    await menu(page, 'Edital')
    await abrirMateria(ADM)
    await page.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: `Excluir ${ADM}?` })
    await dialogo.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    await dialogo.waitFor({ state: 'detached', timeout: 20_000 })
    afirmar(!(await achar(ADM)), 'a matéria sem registro continuou no banco')
  })

  await parada('extras: Meteorologia sai com os 3 assuntos; o mesmo nome de novo vem outra, sem assuntos', async () => {
    await menu(page, 'Edital')
    const antes = await achar(DIG)
    afirmar(antes, 'Meteorologia não está no banco antes de excluir')
    await abrirMateria(DIG)
    await page.getByText('Vento', { exact: true }).waitFor({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: `Excluir ${DIG}?` })
    await dialogo.getByText('3 assuntos, apagados de vez.', { exact: true }).waitFor({ timeout: 20_000 })
    await dialogo.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    await dialogo.waitFor({ state: 'detached', timeout: 20_000 })
    afirmar(!(await achar(DIG)), 'a matéria sem registro continuou no banco')
    // o mesmo nome de novo: outra matéria, com outro id e sem os assuntos de antes
    await page.getByRole('button', { name: 'Adicionar matérias', exact: true }).first().click()
    const adicionar = page.getByRole('dialog', { name: 'Adicionar matérias' })
    await adicionar.getByRole('textbox', { name: BUSCA }).fill(DIG)
    await adicionar.getByRole('button', { name: `Adicionar “${DIG}”` }).click()
    await adicionar.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await adicionar.waitFor({ state: 'detached', timeout: 30_000 })
    const nova = await achar(DIG)
    afirmar(nova && nova.id !== antes.id, 'o mesmo nome voltou com o mesmo id')
    await abrirMateria(DIG)
    await page.getByRole('button', { name: 'Adicionar assuntos', exact: true }).first().waitFor({ timeout: 20_000 })
    afirmar((await page.getByText('Clima', { exact: true }).count()) === 0, 'o nome de novo trouxe os assuntos de antes')
  })

  await parada('extras: com o cronômetro contando na matéria, a janela não exclui; depois zera', async () => {
    await page.keyboard.press('Control+2')
    const regiao = page.getByRole('region', { name: 'Bloco em andamento' })
    await regiao.waitFor()
    await regiao.getByRole('button', { name: 'Livre' }).click()
    // a escolha de matéria é o único select da tela de ajuste do Livre
    const disciplina = regiao.locator('select').first()
    await disciplina.waitFor({ timeout: 20_000 })
    await disciplina.selectOption({ label: DIG })
    afirmar((await disciplina.inputValue()) === (await achar(DIG)).id, 'o cronômetro não ficou com a Meteorologia')
    await regiao.getByRole('button', { name: /^Iniciar/ }).click()
    await regiao.getByRole('button', { name: 'Pausar' }).waitFor()
    await menu(page, 'Edital')
    await abrirMateria(DIG)
    await page.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: `Excluir ${DIG}?` })
    await dialogo.getByRole('alert').waitFor({ timeout: 20_000 })
    afirmar((await dialogo.getByRole('alert').innerText()).trim() === 'Pare o cronômetro desta matéria antes de excluir.', 'o aviso do cronômetro saiu com outro texto')
    afirmar((await dialogo.getByRole('button', { name: 'Excluir matéria', exact: true }).count()) === 0, 'a janela deixou excluir com o cronômetro contando')
    await dialogo.getByRole('button', { name: 'Cancelar' }).click()
    await dialogo.waitFor({ state: 'detached', timeout: 10_000 })
    await page.keyboard.press('Control+2')
    await regiao.getByRole('button', { name: 'Pausar' }).click()
    page.once('dialog', (d) => d.accept())
    await regiao.getByRole('button', { name: 'Zerar' }).click()
    await regiao.getByRole('button', { name: /^Iniciar/ }).waitFor({ timeout: 20_000 })
  })

  await parada('extras: excluir com registro tira a matéria das listas, e o Histórico e o caderno mostram o nome', async () => {
    const dpp = await achar(DPP)
    afirmar(dpp, 'Direito Processual Penal não está no banco')
    const lancada = await pf(page, 'bateriaRegistrar', { disciplinaId: dpp.id, certas: 2, erradas: 1, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 1 }, duracaoMin: 10, iniciadaEm: new Date(Date.now() - 20 * 60_000).toISOString() })
    const anotacao = await pf(page, 'erroRegistrar', { disciplinaId: dpp.id, motivo: 'chute', enunciado: 'Questão de teste da fumaça', respostaCerta: 'C', anotacao: null })
    await menu(page, 'Edital')
    await abrirMateria(DPP)
    await page.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: `Excluir ${DPP}?` })
    // a janela carrega o que sai e o que fica antes de aparecer: espera o título, não a contagem
    await dialogo.getByRole('heading', { name: 'Fica', exact: true }).waitFor({ timeout: 20_000 })
    afirmar((await dialogo.getByText(/no Histórico, nos Painéis e no caderno de erros\./).count()) === 1, 'a janela não diz que o estudo e o erro ficam no Histórico, nos Painéis e no caderno de erros')
    await dialogo.getByRole('button', { name: 'Excluir matéria', exact: true }).click()
    await dialogo.waitFor({ state: 'detached', timeout: 20_000 })
    // a lista do Edital chega depois de a janela fechar: espera o botão sumir, e confere na lista que o app lê (sem as excluídas)
    await page.getByRole('button', { name: new RegExp(`^${DPP}`) }).first().waitFor({ state: 'detached', timeout: 20_000 })
    afirmar(!(await achar(DPP)), 'a matéria excluída com registro ainda está na lista de matérias do app')
    await page.keyboard.press('Control+7')
    await page.getByRole('button', { name: new RegExp(`^Editar bateria de ${DPP} às`) }).first().click()
    const bateria = page.getByRole('dialog', { name: 'Editar bateria' })
    // o id gravado tem de ser o escolhido: um id fora da lista mostraria a primeira opção
    const escolhida = await bateria.locator('select').first().inputValue()
    afirmar(escolhida === dpp.id, `ao editar no Histórico, a matéria virou o id "${escolhida}"`)
    // salva uma vez, e confere que a linha continua com o nome da matéria e que o registro ficou com o id dela
    await bateria.getByRole('button', { name: 'Salvar alterações' }).click()
    await bateria.waitFor({ state: 'detached', timeout: 20_000 })
    await page.getByRole('button', { name: new RegExp(`^Editar bateria de ${DPP} às`) }).first().waitFor({ timeout: 20_000 })
    const gravada = (await registros(page)).find((i) => i.id === lancada.id)
    afirmar(gravada?.disciplinaId === dpp.id, `salva no Histórico, a bateria ficou com a matéria "${gravada?.disciplinaId}"`)
    await page.keyboard.press('Control+E')
    await page.locator(`[aria-label="Erro de ${DPP}"]`).getByRole('button', { name: 'Editar erro' }).click()
    const erro = page.getByRole('dialog', { name: 'Editar erro' })
    const noErro = await erro.locator('select').first().inputValue()
    afirmar(noErro === dpp.id, `ao editar no caderno, a matéria virou o id "${noErro}"`)
    await erro.getByRole('button', { name: 'Salvar alterações' }).click()
    await erro.waitFor({ state: 'detached', timeout: 20_000 })
    await page.locator(`[aria-label="Erro de ${DPP}"]`).waitFor({ timeout: 20_000 })
    const anotado = (await pf(page, 'errosListar', {})).itens.find((e) => e.id === anotacao.id)
    afirmar(anotado?.disciplinaId === dpp.id, `salvo no caderno, o erro ficou com a matéria "${anotado?.disciplinaId}"`)
  })

  await parada('extras: o assistente abre com as extras marcadas no Ciclo, e o Ciclo cria', async () => {
    const janela = await abrirPlano('ciclo')
    afirmar(await janela.getByRole('region', { name: 'Matérias extras' }).getByRole('checkbox', { name: new RegExp(`^${DIG}`) }).isChecked(), 'no Ciclo, a extra veio desmarcada')
    for (let i = 0; i < 5; i++) await janela.getByRole('button', { name: 'Continuar' }).click()
    const tabela = janela.getByRole('table', { name: 'Tempo de cada matéria' })
    await tabela.locator('tbody tr').first().waitFor({ timeout: 20_000 })
    afirmar((await tabela.locator('tbody tr').evaluateAll((trs) => trs.reduce((n, tr) => n + [...tr.querySelectorAll('span')].filter((s) => s.textContent.trim() === 'extra').length, 0))) === 1, 'no Ciclo, devia haver 1 linha extra')
    afirmar((await tabela.locator('tfoot td').first().innerText()).trim() === '100%', 'Ciclo: o total não fecha em 100%')
    await janela.getByRole('button', { name: 'Criar planejamento' }).click()
    await janela.waitFor({ state: 'detached', timeout: 30_000 })
    // volta ao cronograma por dia, como o planejamento anterior: as partes seguintes contam com ele
    const de = await abrirPlano('cronograma')
    for (let i = 0; i < 5; i++) await de.getByRole('button', { name: 'Continuar' }).click()
    await de.getByRole('button', { name: 'Criar planejamento' }).click()
    await de.waitFor({ state: 'detached', timeout: 30_000 })
  })

  // ---------- horários fixos (6.31) ----------

  // Numa sessão à parte, da Ana, às 05:00 de hoje: todos os blocos do dia ainda estão por vir, a qualquer hora que a
  // fumaça rode. A Ana não tem cronograma, e nenhuma outra parte lê o estudo dela.
  parte('horarios')
  const hoje = new Date(Date.now() - DESVIO).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const diaDeHoje = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][new Date(`${hoje}T12:00:00Z`).getUTCDay()]
  const hora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const faixa = (h) => `${hora(h.ini)}–${hora(h.fim)}`
  let h = null // a página da sessão das 05:00
  let errosAntes = 0

  const blocosDeHoje = async () => (await pf(h, 'semanaLer')).itens.filter((i) => i.data === hoje && i.horario).sort((a, b) => a.horario.ini - b.horario.ini)
  const visaoDoCronograma = async (nome) => {
    await h.keyboard.press('Control+3')
    await h.getByRole('button', { name: nome, exact: true }).click()
  }
  /** Contraste e captura do trecho nos dois temas e nas duas cores. */
  async function quatroVisuais(nome, onde) {
    const antes = await h.evaluate(() => ({ tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor ?? 'amarelo' }))
    const fracos = []
    for (const a of QUATRO) {
      await h.evaluate((a) => Object.assign(document.documentElement.dataset, a), a)
      await h.waitForTimeout(350)
      for (const r of await h.evaluate(contrastesBaixos, { cor: a.cor, onde })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await h.screenshot({ path: join(capturas, `${nome}-${a.tema}-${a.cor}.png`) })
    }
    await h.evaluate((a) => Object.assign(document.documentElement.dataset, a), antes)
    await h.waitForTimeout(350)
    afirmar(fracos.length === 0, `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)
  }

  await parada('horários fixos: as faixas entram pelo assistente, e a hora aparece em Hoje, na Semana e no Dia (6.31)', async () => {
    errosAntes = consoleErros.length
    const contextoDasCinco = await navegador.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    vigiarRede(contextoDasCinco)
    await deslocarNavegador(contextoDasCinco, Date.parse(`${hoje}T05:00:00-03:00`) - (Date.now() - DESVIO))
    h = await contextoDasCinco.newPage()
    vigiar(h)
    await h.goto(base)
    await entrarComo(h, 'Ana Exemplo')
    const nav = h.getByRole('navigation', { name: 'Navegação principal' })
    const usarAqui = h.getByRole('button', { name: 'Usar aqui' })
    const comeco = h.getByText(/Passo 1 de 3/)
    await usarAqui.or(nav).or(comeco).first().waitFor({ timeout: 30_000 })
    if (await usarAqui.count()) await usarAqui.click()
    await nav.or(comeco).first().waitFor({ timeout: 30_000 })
    if (await comeco.count()) await concluirComeco(h)

    await h.keyboard.press('Control+3')
    await h.getByRole('button', { name: 'Novo planejamento' }).click()
    const janela = h.getByRole('dialog', { name: 'Novo planejamento' })
    const continuar = () => janela.getByRole('button', { name: 'Continuar' }).click()
    await janela.getByRole('radio', { name: /Por dia/ }).click()
    for (let i = 0; i < 4; i++) await continuar()
    await janela.getByRole('radio', { name: /^Horários fixos/ }).click()
    for (const [n, ini, fim] of [[1, '06:00', '07:30'], [2, '19:00', '21:00']]) {
      await janela.getByRole('button', { name: '+ Faixa em Sábado' }).click()
      await janela.getByLabel(`Sábado, faixa ${n}, começo`).fill(ini)
      await janela.getByLabel(`Sábado, faixa ${n}, fim`).fill(fim)
    }
    await janela.getByRole('button', { name: 'Copiar a todos: faixas de Sábado' }).click()
    await janela.getByText('24h30 por semana').waitFor()
    await quatroVisuais('horarios-assistente', '[role=dialog] *')
    await continuar()
    await continuar()
    await janela.getByRole('button', { name: 'Criar planejamento' }).click()
    await janela.waitFor({ state: 'detached', timeout: 30_000 })

    const blocos = await blocosDeHoje()
    const horas = blocos.map((i) => faixa(i.horario))
    // EX-131; qual matéria fica com o bloco de 45 é escolha do Mentor
    afirmar(/^06:00–07:00,07:00–07:30,19:00–(20:00,20:00|19:45,19:45)–20:45$/.test(horas.join()), `horas de hoje: ${horas.join()}`)

    await h.keyboard.press('Control+1')
    await h.locator('main p b').filter({ hasText: /^Próximo: .* às 06:00/ }).waitFor()
    for (const texto of horas) await h.locator('main li').getByText(texto, { exact: true }).waitFor()
    await quatroVisuais('horarios-hoje', 'main *')

    await visaoDoCronograma('Semana')
    await h.locator('.cal-cel.hoje .cal-ent .h').first().waitFor()
    const naSemana = (await h.locator('.cal-cel.hoje .cal-ent .h').allInnerTexts()).join()
    afirmar(naSemana === horas.join(), `na Semana: ${naSemana}`)
    await quatroVisuais('horarios-semana', '.cal-sem *')

    await visaoDoCronograma('Dia')
    await h.locator('.cal-hora .hh').first().waitFor()
    const noDia = (await h.locator('.cal-hora .hh').allInnerTexts()).map((t) => t.replace(/\s+/g, '–')).join()
    afirmar(noDia === [...horas, '20:45–21:00'].join(), `no Dia: ${noDia}`) // a última é a Arena
    await quatroVisuais('horarios-dia', 'main *')
  })

  await parada('horários fixos: dois blocos trocam de horário pelo painel', async () => {
    await visaoDoCronograma('Dia')
    const antes = await blocosDeHoje()
    await h.locator('button.cal-linha').first().click()
    await h.getByRole('button', { name: 'Trocar de horário' }).click()
    const opcoes = h.getByRole('group', { name: 'Trocar de lugar com' })
    await quatroVisuais('horarios-trocar', '[aria-label^="Card"] *')
    const opcao = opcoes.getByRole('button').first()
    const inicio = (await opcao.innerText()).slice(0, 5)
    const outro = antes.findIndex((i) => hora(i.horario.ini) === inicio)
    afirmar(outro > 0, `a primeira opção começa às ${inicio}, que não é de outro bloco`)
    await opcao.click()
    await opcoes.waitFor({ state: 'detached', timeout: 10_000 })
    const esperado = antes.map((i) => i.id)
    ;[esperado[0], esperado[outro]] = [esperado[outro], esperado[0]]
    const depois = await blocosDeHoje()
    afirmar(depois.map((i) => i.id).join() === esperado.join(), `ordem pelas horas: ${depois.map((i) => `${faixa(i.horario)} ${i.id}`).join('; ')}`)
    await h.keyboard.press('Escape')
  })

  await parada('horários fixos: mudar uma faixa em Configurações muda as horas, e desligar tira as horas das telas', async () => {
    await menu(h, 'Configurações')
    await h.getByLabel(`${diaDeHoje}, faixa 1, começo`).fill('08:00')
    await h.getByLabel(`${diaDeHoje}, faixa 1, fim`).fill('09:00')
    await quatroVisuais('horarios-configuracoes', 'main *')
    await h.getByRole('button', { name: 'Salvar tempo' }).click()
    await h.getByText(/Horários atualizados/).waitFor()
    const manha = (await blocosDeHoje()).map((i) => faixa(i.horario))[0]
    afirmar(manha.startsWith('08:00'), `o primeiro bloco deveria começar às 08:00: ${manha}`)

    await h.getByRole('radio', { name: /^Quantidade por dia/ }).click()
    await h.getByRole('button', { name: 'Salvar tempo' }).click()
    await h.waitForFunction(async () => (await window.pf.semanaLer()).valor.itens.every((i) => i.horario === undefined), null, { timeout: 10_000 })
    // EX-141: ficam os minutos que as faixas somavam (1h de manhã e 2h à noite), e não os de antes de salvar
    const minutos = (await pf(h, 'tempoLer')).minutos[(new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7]
    afirmar(minutos === 180, `ficaram ${minutos} min hoje, e as faixas somavam 180`)
    // ligar os horários e voltar, sem sair da tela: num dia em que nada foi mexido valem as faixas, e não os minutos de antes
    const outroDia = diaDeHoje === 'Terça' ? 'Quarta' : 'Terça'
    const campo = h.getByLabel(`${outroDia} (min)`)
    const salvarTempo = async (depois) => {
      await h.getByRole('button', { name: 'Salvar tempo' }).click()
      await depois.waitFor()
    }
    await campo.fill('120')
    await salvarTempo(h.getByText('Tempo disponível atualizado.').last())
    await h.getByRole('radio', { name: /^Horários fixos/ }).click()
    await salvarTempo(h.getByText(/Horários atualizados/))
    await h.getByRole('radio', { name: /^Quantidade por dia/ }).click()
    const naTela = await campo.inputValue()
    afirmar(naTela === '210', `${outroDia}: a tela mostra ${naTela} min, e as faixas somam 210`)
    await h.getByRole('button', { name: 'Salvar tempo' }).click()
    await h.waitForFunction(async () => !(await window.pf.tempoLer()).valor.ativo, null, { timeout: 10_000 })
    await h.keyboard.press('Control+1')
    await h.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
    const texto = await h.locator('main').innerText()
    afirmar(!/\d\d:\d\d–\d\d:\d\d|Próximo:|Agora:/.test(texto), 'Hoje ainda mostra horas')
    await visaoDoCronograma('Dia')
    await h.locator('button.cal-linha').first().waitFor()
    afirmar((await h.locator('.cal-hora').count()) === 0, 'o Dia ainda é uma linha do tempo')
    await h.locator('button.cal-linha').first().click()
    await h.getByRole('button', { name: /^Mover|Trocar de horário/ }).first().waitFor()
    afirmar((await h.getByRole('button', { name: 'Trocar de horário' }).count()) === 0, 'o painel ainda oferece a troca')
    afirmar((await h.locator('dt', { hasText: 'Horário' }).count()) === 0, 'o painel ainda mostra o horário')
  })

  // ---------- Google Agenda (6.32): o Google é o de mentira, em agenda-de-mentira.mjs ----------
  parte('agenda')
  const quadro = () => h.getByRole('region', { name: 'Google Agenda' })
  const noQuadro = (nome) => quadro().getByRole('button', { name: nome, exact: true })
  const aviso = (texto) => quadro().locator('p').filter({ hasText: texto }).first().waitFor({ timeout: 30_000 })
  const eventos = () => google.estado().agendas.flatMap((a) => a.eventos)
  const marca = (e) => e.extendedProperties.private
  /** "06:00–07:00", como nas telas */
  const horaDoEvento = (e) => `${e.start.dateTime.slice(11, 16)}–${e.end.dateTime.slice(11, 16)}`
  /** Os blocos de hoje no Google, sem a Arena, pela hora. */
  const deHojeNoGoogle = () => eventos().filter((e) => e.start.dateTime?.startsWith(hoje) && !/^Arena/.test(e.summary)).sort((a, b) => (a.start.dateTime < b.start.dateTime ? -1 : 1))
  const semRepetidos = () => {
    const vistos = eventos().map((e) => `${e.start.dateTime ?? e.start.date} ${e.summary}`)
    afirmar(new Set(vistos).size === vistos.length, `eventos repetidos: ${vistos.filter((v, i) => vistos.indexOf(v) !== i).slice(0, 3).join('; ')}`)
  }
  const ate = async (condicao, msg) => {
    for (let i = 0; i < 100; i++) {
      if (condicao()) return
      await h.waitForTimeout(200)
    }
    throw new Error(msg)
  }
  async function trocarOsPrimeiros() {
    await visaoDoCronograma('Dia')
    await h.locator('button.cal-linha').first().click()
    await h.getByRole('button', { name: 'Trocar de horário' }).click()
    const opcoes = h.getByRole('group', { name: 'Trocar de lugar com' })
    await opcoes.getByRole('button').first().click()
    await opcoes.waitFor({ state: 'detached', timeout: 10_000 })
    await h.keyboard.press('Escape')
  }
  const horariosFixos = async (ligar) => {
    await menu(h, 'Configurações')
    await h.getByRole('radio', { name: ligar ? /^Horários fixos/ : /^Quantidade por dia/ }).click()
    await h.getByRole('button', { name: 'Salvar tempo' }).click()
  }
  let errosDaAgenda = 0

  await parada('agenda: sem horários fixos o quadro leva até eles; ligar pede a permissão, e a janela fechada não muda nada (6.32)', async () => {
    errosDaAgenda = consoleErros.length
    await menu(h, 'Configurações')
    await noQuadro('Escolher horários').click()
    await h.waitForFunction(() => document.activeElement?.id === 'tempo-disponivel', null, { timeout: 5000 })
    await horariosFixos(true)
    await noQuadro('Ligar ao Google Agenda').click()
    const janela = h.getByRole('dialog', { name: 'Ligar ao Google Agenda' })
    await janela.getByText('Uva').click()
    await janela.getByRole('combobox', { name: 'Lembrete' }).selectOption('15')
    google.mandar({ janela: 'auth/popup-closed-by-user' })
    await janela.getByRole('button', { name: 'Continuar com o Google' }).click()
    await janela.getByRole('alert').filter({ hasText: 'A janela do Google foi fechada.' }).waitFor()
    await quatroVisuais('agenda-ligar', '[role=dialog] *')
    afirmar(google.estado().agendas.length === 0, 'criou a agenda sem a permissão')
    google.mandar({ janela: null })
  })

  await parada('agenda: a internet cai no meio, e Continuar completa sem repetir; o horário é o das telas', async () => {
    google.mandar({ atraso: 150, falha: { status: 0, depoisDe: 12 } })
    await h.getByRole('dialog').getByRole('button', { name: 'Continuar com o Google' }).click()
    await quadro().getByRole('progressbar').waitFor({ timeout: 15_000 })
    await quadro().scrollIntoViewIfNeeded()
    await h.screenshot({ path: join(capturas, 'agenda-enviando.png') })
    afirmar(await quadro().getByRole('combobox', { name: 'Lembrete' }).isVisible(), 'as escolhas somem durante o envio')
    afirmar((await h.evaluate(() => document.activeElement?.id)) === 'titulo-agenda', 'ligada a agenda, o foco se perdeu')
    await aviso(/Faltaram \d+ de \d+.*A internet caiu\. O que já foi está certo\./s)
    await quadro().scrollIntoViewIfNeeded()
    await quatroVisuais('agenda-caiu', '[aria-labelledby=titulo-agenda] *')
    google.mandar({ atraso: 0, falha: null })
    await noQuadro('Continuar').click()
    await aviso(/Agenda em dia.*Atualizada hoje às \d\d:\d\d, com os blocos até/s)
    await quatroVisuais('agenda-em-dia', '[aria-labelledby=titulo-agenda] *')
    semRepetidos()
    const { agendas } = google.estado()
    afirmar(agendas.length === 1 && agendas[0].nome.startsWith('DelogoCon · '), `agendas: ${agendas.map((a) => a.nome).join()}`)
    const [noGoogle, noApp] = [deHojeNoGoogle().map(horaDoEvento), [...new Set((await blocosDeHoje()).map((i) => faixa(i.horario)))]]
    afirmar(noGoogle.join() === noApp.join(), `no Google: ${noGoogle.join()}; no app: ${noApp.join()}`)
    const e = deHojeNoGoogle()[0]
    afirmar(e.colorId === '3' && e.reminders.overrides[0].minutes === 15 && marca(e).delogocon === '1', `cor, lembrete ou marca: ${JSON.stringify(e)}`)
  })

  await parada('agenda: com o acesso válido, trocar dois blocos segue sozinho para o Google', async () => {
    const antes = deHojeNoGoogle().map((e) => e.summary).join()
    await trocarOsPrimeiros()
    await ate(() => deHojeNoGoogle().map((e) => e.summary).join() !== antes, 'a troca não chegou ao Google')
    semRepetidos()
  })

  await parada('agenda: a chave não fica guardada em lugar nenhum do navegador', async () => {
    const achados = await h.evaluate(async (chave) => {
      const achados = []
      for (const [nome, g] of [['localStorage', localStorage], ['sessionStorage', sessionStorage]]) if (JSON.stringify({ ...g }).includes(chave)) achados.push(nome)
      const texto = async (v) => (v instanceof Blob ? texto(await v.arrayBuffer()) : v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? new TextDecoder('latin1').decode(v) : typeof v === 'object' && v ? (await Promise.all(Object.values(v).map(texto))).join('\n') : String(v))
      const pedir = (r) => new Promise((ok, falhou) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => falhou(r.error))))
      let lidos = 0
      for (const { name } of await indexedDB.databases()) {
        const b = await pedir(indexedDB.open(name))
        for (const loja of b.objectStoreNames) {
          for (const v of await pedir(b.transaction(loja).objectStore(loja).getAll())) {
            const t = await texto(v)
            lidos += t.length
            if (t.includes(chave)) achados.push(`${name}/${loja}`)
          }
        }
        b.close()
      }
      if (lidos < 10_000) achados.push(`a busca só leu ${lidos} caracteres`)
      return achados
    }, CHAVE_DE_TESTE)
    afirmar(achados.length === 0, achados.join('; '))
  })

  await parada('agenda: sem a chave, o Cronograma avisa que ela está atrasada, e o botão atualiza', async () => {
    await h.reload()
    await esperarApp(h)
    const antes = deHojeNoGoogle().map((e) => e.summary).join()
    await trocarOsPrimeiros()
    await h.locator('main').getByText('O cronograma mudou', { exact: true }).waitFor({ timeout: 10_000 })
    await h.getByText('O cronograma mudou', { exact: true }).scrollIntoViewIfNeeded()
    await quatroVisuais('agenda-cronograma', 'main *')
    afirmar(deHojeNoGoogle().map((e) => e.summary).join() === antes, 'enviou sem a chave')
    await h.getByRole('button', { name: 'Atualizar agenda' }).click()
    await h.getByText('O cronograma mudou', { exact: true }).waitFor({ state: 'detached', timeout: 20_000 })
    await ate(() => deHojeNoGoogle().map((e) => e.summary).join() !== antes, 'a troca não chegou ao Google')
    semRepetidos()
  })

  await parada('agenda: cada falha diz o que houve, e o botão resolve', async () => {
    await menu(h, 'Configurações')
    const casos = [
      [{ falha: { status: 403, motivo: 'insufficientPermissions' } }, 'Falta a permissão da agenda', 'agenda-permissao'],
      [{ janela: 'auth/popup-blocked' }, 'O navegador bloqueou a janela do Google', null],
      [{ janela: 'auth/user-mismatch' }, 'Use a mesma conta com que você entrou no DelogoCon.', null],
      [{ janela: 'auth/popup-closed-by-user' }, 'A janela do Google foi fechada.', null]
    ]
    let nome = 'Atualizar agenda'
    for (const [m, texto, captura] of casos) {
      google.mandar({ janela: null, falha: null, ...m })
      await noQuadro(nome).click()
      await aviso(texto)
      if (captura) await quatroVisuais(captura, '[aria-labelledby=titulo-agenda] *')
      nome = 'Tentar de novo'
    }
    google.mandar({ janela: null, falha: null, excluir: true })
    await noQuadro(nome).click()
    await aviso('A agenda DelogoCon não está mais no seu Google')
    await quatroVisuais('agenda-excluida', '[aria-labelledby=titulo-agenda] *')
    await noQuadro('Criar de novo').click()
    await aviso('Agenda em dia')
    afirmar(google.estado().agendas.length === 1 && deHojeNoGoogle().length > 0, 'não criou a agenda de novo')
    semRepetidos()
  })

  await parada('agenda: sem horários fixos oferece retirar; Apagar meus dados avisa, e Desligar exclui do Google', async () => {
    await horariosFixos(false)
    await aviso('Os blocos não têm mais hora')
    await noQuadro('Retirar da agenda').click()
    await aviso('Não há mais o que atualizar no Google.')
    afirmar(eventos().length === 0, `sobraram ${eventos().length} eventos`)

    await h.getByRole('button', { name: 'Apagar meus dados' }).click()
    await h.getByRole('dialog').getByText('A agenda DelogoCon continua no seu Google').waitFor()
    await quatroVisuais('agenda-apagar-dados', '[role=dialog] *')
    await h.getByRole('dialog').getByRole('button', { name: 'Ir para Desligar' }).click()
    await h.waitForFunction(() => document.activeElement?.id === 'agenda-desligar', null, { timeout: 5000 })
    await h.keyboard.press('Enter')
    const janela = h.getByRole('dialog', { name: 'Desligar o Google Agenda?' })
    await janela.getByRole('radio', { name: /^Deixar como está/ }).click()
    await janela.getByRole('button', { name: 'Desligar', exact: true }).waitFor()
    await janela.getByRole('radio', { name: /^Excluir a agenda/ }).click()
    await quatroVisuais('agenda-desligar', '[role=dialog] *')
    await janela.getByRole('button', { name: 'Excluir e desligar' }).click()
    await noQuadro('Escolher horários').waitFor({ timeout: 20_000 })
    afirmar(google.estado().agendas.length === 0, 'a agenda continua no Google')
    // as falhas foram ligadas de propósito
    perdoar(errosDaAgenda, /127\.0\.0\.1:9198|status of (401|403|404|410)|net::ERR_/)
  })

  parte('horarios')
  await parada('horários fixos: a sessão à parte fecha, e a primeira da Ana volta a valer', async () => {
    await h?.context().close()
    await ana.reload()
    const usarAqui = ana.getByRole('button', { name: 'Usar aqui' })
    await usarAqui.or(ana.getByRole('navigation', { name: 'Navegação principal' })).first().waitFor({ timeout: 30_000 })
    if (await usarAqui.count()) await usarAqui.click()
    await esperarApp(ana)
    await menu(ana, 'Administração') // é nela que as partes seguintes a esperam
    // quem perde a vez é recusado pelo banco da nuvem: faz parte
    perdoar(errosAntes, /^403 http:\/\/127\.0\.0\.1:8080|status of 403|@firebase\/firestore/)
  })

  parte('revisoes')
  await parada('revisões marcadas no estudo manual: aparecem em Hoje e no calendário, sobrevivem a um cronograma novo e a exclusão avisa (6.4)', async () => {
    const dia = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const [hoje, amanha, longe] = [dia(0), dia(1), dia(60)]
    const antes = await aparencia()
    const fracos = []
    /** Mede o contraste e fotografa o trecho nos dois temas e nas duas cores. */
    async function medir(nome, onde) {
      for (const a of QUATRO) {
        await vestir(a)
        await page.waitForTimeout(350)
        for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde })) fracos.push(`${nome} ${a.tema} ${a.cor}: ${r}`)
        await page.screenshot({ path: join(capturas, `${nome}-${a.tema}-${a.cor}.png`) })
      }
      await vestir(antes)
      await page.waitForTimeout(350)
    }

    await page.keyboard.press('Control+7')
    await page.getByRole('button', { name: 'Registrar estudo manual' }).click()
    const janela = page.getByRole('dialog', { name: 'Registrar estudo manual' })
    const peca = janela.getByRole('group', { name: /^Revisar est/ })
    await peca.getByRole('button', { name: /^24h/ }).click()
    await peca.getByRole('button', { name: /^60 dias/ }).click()
    await peca.getByRole('button', { name: /^Outro dia/ }).click()
    await peca.getByLabel('Dia da revisão').fill(hoje)
    await medir('revisoes-marcar', '[role=dialog] *')
    await janela.getByRole('button', { name: /Lançar estudo/ }).click()
    await janela.waitFor({ state: 'detached' })

    // a exclusão do registro diz o que vai junto, e Cancelar não apaga
    await page.getByRole('button', { name: /^Excluir estudo de / }).first().click()
    const confirmar = page.getByRole('alertdialog', { name: 'Confirmar exclusão' })
    await confirmar.getByText('Saem também 3 revisões marcadas que você ainda não fez.').waitFor()
    await confirmar.getByRole('button', { name: 'Cancelar' }).click()

    await page.keyboard.press('Control+1')
    const quadro = page.locator('[aria-label="Revisões de hoje"]')
    await quadro.waitFor()
    await page.getByText(/\+ 20 min de revisões|· 20 min de revisões/).first().waitFor()
    await medir('revisoes-hoje', '[aria-label="Revisões de hoje"] *')

    /** Anda pela Semana até o dia e devolve a revisão que está nele. */
    async function noCalendario(data) {
      await page.keyboard.press('Control+3')
      await page.getByRole('button', { name: 'Semana', exact: true }).click()
      await page.getByRole('button', { name: 'Hoje', exact: true }).click()
      const celula = page.getByRole('region', { name: new RegExp(`, ${data.slice(8)}/${data.slice(5, 7)}$`) })
      // quantas semanas à frente, de domingo a sábado: contar a célula logo após o clique passaria direto
      const domingo = (d) => { const t = new Date(`${d}T12:00:00Z`); return t.getTime() - t.getUTCDay() * 864e5 }
      for (let i = Math.round((domingo(data) - domingo(hoje)) / (7 * 864e5)); i > 0; i--) await page.getByRole('button', { name: 'Próximo' }).click()
      const revisao = celula.getByRole('button', { name: /^Revisão · .*20 min/ })
      await revisao.first().waitFor({ timeout: 10_000 })
      return revisao.first()
    }
    await noCalendario(longe)
    await medir('revisoes-semana', '.cal-sem *')
    const deAmanha = await noCalendario(amanha)
    await deAmanha.click()
    await page.getByRole('button', { name: 'Concluir revisão' }).waitFor()
    await page.getByRole('group', { name: /^Revisar de novo/ }).waitFor()
    await medir('revisoes-painel', '[aria-label^="Card"] *')
    await page.keyboard.press('Escape')

    // cronograma novo não leva as revisões, e elas estão lá depois de recarregar
    await pf(page, 'planejamentoCriar', { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.slice(0, 4).map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 14 })
    await page.reload()
    await esperarApp(page)
    await noCalendario(amanha)
    await noCalendario(longe)
    afirmar(fracos.length === 0, `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)
  })

  // SPEC 4.3 e 6.30: os modos, os mostradores e a tela cheia. O relógio da página é adiantado, sem esperar de verdade
  parte('cronometro')
  const regiao = () => page.getByRole('region', { name: 'Bloco em andamento' })
  const relogio = () => regiao().getByRole('timer')
  const noBloco = (nome) => regiao().getByRole('button', { name: nome })
  const adiantar = (ms) => page.evaluate((v) => sessionStorage.setItem('fumaca.adiante', String(v)), ms)
  const notas = () => page.evaluate(() => window.__notas)
  const irAoCronometro = async () => {
    await page.keyboard.press('Control+2')
    await regiao().waitFor()
  }
  const comecarDoZero = async (modo) => {
    await irAoCronometro()
    await noBloco(modo).click()
    await regiao().getByRole('checkbox', { name: /abrir o registro de bateria/ }).uncheck()
  }
  /** Conclui, confere o único registro novo e o apaga, para as contagens das outras partes não mudarem. */
  const concluirERegistrar = async (minutos, antes) => {
    await noBloco(/Concluir bloco/).click()
    const perguntar = page.getByRole('dialog', { name: 'Estudo gravado' })
    await perguntar.getByRole('button', { name: 'Agora não' }).click()
    await perguntar.waitFor({ state: 'detached' })
    await adiantar(0)
    const novos = (await registros(page)).filter((i) => !antes.has(i.id))
    afirmar(novos.length === 1, `esperado um registro, vieram ${novos.length}`)
    afirmar(novos[0].duracaoMin === minutos, `registro de ${novos[0].duracaoMin} min, e não ${minutos}`)
    await pf(page, 'sessaoExcluir', novos[0].id)
  }
  const idsDeAgora = async () => new Set((await registros(page)).map((i) => i.id))

  await parada('a palavra do Coruja é a mesma ao reabrir a tela e ao recarregar', async () => {
    const palavra = () => page.locator('blockquote').innerText()
    await irAoCronometro()
    const antes = await palavra()
    await capturar(page, 'palavra-do-dia')
    for (const tecla of ['Control+1', 'Control+2', 'Control+1', 'Control+2']) await page.keyboard.press(tecla)
    await regiao().waitFor()
    afirmar((await palavra()) === antes, 'a palavra mudou ao reabrir o cronômetro')
    await page.reload()
    await esperarApp(page)
    await irAoCronometro()
    afirmar((await palavra()) === antes, 'a palavra mudou ao recarregar a página')
  })

  await parada('regressivo de 60 para no zero, soma 10 min e grava 70', async () => {
    // o adiantamento fica na aba, para valer também depois de recarregar; o som é contado, não tocado
    await page.addInitScript(() => {
      const agora = Date.now.bind(Date)
      Date.now = () => agora() + Number(sessionStorage.getItem('fumaca.adiante') ?? 0)
      window.__notas = 0
      const nada = () => undefined
      const volume = () => ({ gain: { setValueAtTime: nada, linearRampToValueAtTime: nada }, connect: (x) => x })
      window.AudioContext = class {
        state = 'running'
        currentTime = 0
        destination = {}
        resume = async () => undefined
        createGain = volume
        createOscillator = () => ({ frequency: {}, connect: (x) => x, start: () => window.__notas++, stop: nada })
      }
    })
    await page.reload()
    await esperarApp(page)
    const antes = await idsDeAgora()
    await comecarDoZero('Regressivo')
    afirmar((await regiao().getByRole('spinbutton', { name: 'Tempo (min)' }).inputValue()) === '60', 'o regressivo não começa em 60')
    await noBloco(/^Iniciar/).click()
    await adiantar(3 * 3600_000)
    await regiao().getByText('Tempo encerrado').waitFor()
    afirmar((await relogio().getAttribute('aria-label')) === 'Tempo encerrado', 'o mostrador não diz que acabou')
    await noBloco('+10 min').click()
    await adiantar(3 * 3600_000 + 10 * 60_000 + 1000)
    await regiao().getByText('Tempo encerrado').waitFor()
    await concluirERegistrar(70, antes)
  })

  await parada('dois toques seguidos em "Concluir bloco" gravam um registro só', async () => {
    await comecarDoZero('Regressivo')
    const antes = await idsDeAgora()
    await noBloco(/^Iniciar/).click()
    await adiantar(5 * 60_000 + 1000)
    await noBloco(/Concluir bloco/).evaluate((b) => (b.click(), b.click()))
    const gravado = page.getByRole('dialog', { name: 'Estudo gravado' })
    await gravado.getByRole('button', { name: 'Agora não' }).click()
    await gravado.waitFor({ state: 'detached' })
    await adiantar(0)
    const novos = (await registros(page)).filter((i) => !antes.has(i.id))
    afirmar(novos.length === 1, `esperado um registro, vieram ${novos.length}`)
    await pf(page, 'sessaoExcluir', novos[0].id)
  })

  await parada('Pomodoro: descanso que sobrevive a recarregar, e um registro só', async () => {
    const antes = await idsDeAgora()
    await comecarDoZero('Pomodoro')
    const estudo = regiao().getByRole('spinbutton', { name: 'Estudo (min)' })
    // digitar não pode pular para o mínimo no primeiro algarismo
    await estudo.fill('')
    await estudo.pressSequentially('25')
    await estudo.blur()
    afirmar((await estudo.inputValue()) === '25', `o campo Estudo virou ${await estudo.inputValue()}`)
    await noBloco(/^Iniciar/).click()
    await adiantar(27 * 60_000)
    await regiao().getByText('Descanso', { exact: true }).waitFor()
    await capturar(page, '7-pomodoro-descanso')
    await page.reload()
    await esperarApp(page)
    await irAoCronometro()
    await regiao().getByText('Descanso', { exact: true }).waitFor()
    await noBloco(/Voltar ao estudo/).click()
    await adiantar(37 * 60_000)
    await regiao().getByText(/35 min estudados/).waitFor()
    await concluirERegistrar(35, antes)
  })

  await parada('fim de etapa em outra tela: som, aviso e cartão; sem a caixa, só o aviso', async () => {
    for (const [comSom, rodada] of [[true, 1], [false, 2]]) {
      await comecarDoZero('Pomodoro')
      await regiao().getByRole('checkbox', { name: 'Som ao terminar' }).setChecked(comSom)
      await noBloco(/^Iniciar/).click()
      await page.keyboard.press('Control+1')
      const antes = await notas()
      await adiantar(25 * 60_000 + 5000)
      await page.getByRole('status').or(page.locator('[aria-live="polite"]')).getByText('Hora do descanso: 5 min.').first().waitFor()
      const cartao = page.getByRole('region', { name: 'Cronômetro ativo' })
      await cartao.getByText('Pomodoro · descanso').waitFor()
      afirmar((await notas()) - antes === (comSom ? 2 : 0), `rodada ${rodada}: ${(await notas()) - antes} notas`)
      if (comSom) await capturar(page, '7-cartao-descanso')
      await irAoCronometro()
      page.once('dialog', (d) => d.accept())
      await noBloco('Zerar').click()
      await adiantar(0)
    }
    await regiao().getByRole('checkbox', { name: 'Som ao terminar' }).check()
  })

  await parada('os quatro mostradores no meio do bloco e a tela cheia pelo teclado', async () => {
    await comecarDoZero('Livre')
    await noBloco(/^Iniciar/).click()
    await adiantar(75 * 60_000)
    await regiao().getByText('alvo cumprido').waitFor()
    for (const m of ['Círculo', 'Ponteiros', 'Digital', 'Placas']) {
      await noBloco(m).click()
      const nome = await relogio().getAttribute('aria-label')
      // o relógio segue andando: os segundos mudam entre um mostrador e outro
      afirmar(/^1 hora(,| e) 15 minutos/.test(nome), `${m}: o relógio mostra ${nome}`)
      await capturar(page, `7-mostrador-${m.toLowerCase()}`)
    }
    const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
    await page.keyboard.press('f')
    await cheia.waitFor()
    afirmar((await cheia.getByRole('button').count()) === 3, 'em Questões, a tela cheia tem o botão principal, + Bateria e o ×')
    await capturar(page, '7-tela-cheia')
    // com a paleta por cima, as teclas são dela: nem o Espaço pausa, nem o F e o Esc fecham a tela cheia
    await page.keyboard.press('Control+K')
    const paleta = page.getByRole('dialog', { name: 'Paleta de comandos' })
    await paleta.waitFor()
    await page.keyboard.type('f f')
    afirmar((await paleta.locator('input').inputValue()) === 'f f', 'a paleta não recebeu o que foi digitado')
    await page.keyboard.press('Escape')
    await paleta.waitFor({ state: 'detached' })
    await cheia.getByRole('button', { name: 'Pausar' }).waitFor()
    await page.keyboard.press('Space')
    await cheia.getByRole('button', { name: 'Continuar' }).waitFor()
    await page.keyboard.press('Escape')
    await cheia.waitFor({ state: 'detached' })
    await page.waitForFunction(() => document.activeElement?.textContent?.includes('Tela cheia'))
    page.once('dialog', (d) => d.accept())
    await noBloco('Zerar').click()
    await adiantar(0)
  })

  await parada('animação da força do concurso: escolha lembrada, dia e noite, e a bateria por cima da tela cheia (6.44)', async () => {
    await comecarDoZero('Livre')
    await noBloco('Animação').click()
    const cenas = regiao().getByRole('group', { name: 'Animação', exact: true })
    const nomes = (await cenas.getByRole('button').allInnerTexts()).map((n) => n.trim())
    afirmar(nomes.join() === 'COT no estande,Dupla da PF,COT em CQB,PF no aeroporto,NEPOM no Rio Paraná,PF no Rio Amazonas', `animações da PF: ${nomes}`)
    const pontos = (onde) => onde.locator('canvas').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      let soma = 0
      for (let i = 0; i < d.length; i += 4000) soma += d[i] + d[i + 1] + d[i + 2]
      return soma
    })
    const desenhada = (onde) => page.waitForFunction((c) => c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 255, onde)
    await cenas.getByRole('button', { name: 'COT em CQB' }).click()
    await desenhada(await regiao().locator('canvas').elementHandle())
    await page.waitForTimeout(400)
    await capturar(page, '7-mostrador-animacao')
    await regiao().getByRole('button', { name: 'Noite' }).click()
    await page.waitForTimeout(500)
    const noite = await pontos(regiao())
    await regiao().getByRole('button', { name: 'Dia', exact: true }).click()
    await page.waitForTimeout(500)
    afirmar((await pontos(regiao())) > noite * 1.2, 'o Sol não clareou a cena')
    await page.reload()
    await esperarApp(page)
    await irAoCronometro()
    afirmar((await cenas.getByRole('button', { name: 'COT em CQB' }).getAttribute('aria-pressed')) === 'true', 'a animação escolhida não foi lembrada')
    afirmar((await regiao().getByRole('button', { name: 'Dia', exact: true }).getAttribute('aria-pressed')) === 'true', 'a luz escolhida não foi lembrada')

    await regiao().getByText('Teoria + questões', { exact: true }).click()
    await noBloco(/^Iniciar/).click()
    await page.keyboard.press('f')
    const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
    await cheia.waitFor()
    await desenhada(await cheia.locator('canvas').elementHandle())
    // parado por 3 s, os botões somem; o mouse os traz de volta
    const some = (o) => page.waitForFunction(([b, v]) => getComputedStyle(b.parentElement.parentElement).opacity === v, [o.b, o.v])
    const maisBateria = await cheia.getByRole('button', { name: '+ Bateria' }).elementHandle()
    await some({ b: maisBateria, v: '0' })
    await page.screenshot({ path: join(capturas, '7-animacao-tela-cheia.png') })
    await page.mouse.move(300, 300)
    await some({ b: maisBateria, v: '1' })
    await maisBateria.click()
    const janela = page.getByRole('dialog', { name: 'Anotar bateria' })
    await janela.waitFor()
    afirmar(await cheia.isVisible(), 'a bateria fechou a tela cheia')
    await page.waitForTimeout(400)
    await page.screenshot({ path: join(capturas, '7-animacao-bateria.png') })
    // o Esc fecha só a janela
    await page.keyboard.press('Escape')
    await janela.waitFor({ state: 'detached' })
    await page.waitForTimeout(300)
    afirmar(await cheia.isVisible(), 'o Esc da bateria fechou também a tela cheia')
    await maisBateria.click()
    await janela.waitFor()
    const [antes, tempo] = [await pontos(cheia), await cheia.getByRole('timer').getAttribute('aria-label')]
    await janela.getByRole('spinbutton', { name: 'Certas' }).fill('8')
    await janela.getByRole('spinbutton', { name: 'Erradas' }).fill('2')
    await page.waitForTimeout(1200)
    afirmar((await pontos(cheia)) !== antes, 'a cena parou atrás da janela')
    afirmar((await cheia.getByRole('timer').getAttribute('aria-label')) !== tempo, 'o relógio parou atrás da janela')
    await janela.getByRole('button', { name: 'Salvar bateria' }).click()
    await janela.waitFor({ state: 'detached' })
    afirmar(await cheia.isVisible(), 'salvar a bateria fechou a tela cheia')
    // EX-372: na pausa, o café; o relógio para e a cena segue se mexendo
    await page.mouse.move(320, 320)
    await cheia.getByRole('button', { name: 'Pausar' }).click()
    await cheia.getByRole('button', { name: 'Continuar' }).waitFor()
    await page.waitForTimeout(1500)
    await page.screenshot({ path: join(capturas, '7-animacao-pausa.png') })
    const [naPausa, parado] = [await pontos(cheia), await cheia.getByRole('timer').getAttribute('aria-label')]
    await page.waitForTimeout(1300)
    afirmar((await pontos(cheia)) !== naPausa, 'o descanso da cena não se mexe')
    afirmar((await cheia.getByRole('timer').getAttribute('aria-label')) === parado, 'o relógio andou na pausa')
    await cheia.getByRole('button', { name: 'Continuar' }).click()
    await cheia.getByRole('button', { name: 'Pausar' }).waitFor({ state: 'attached' })
    await some({ b: maisBateria, v: '0' })
    await page.keyboard.press('Escape')
    await cheia.waitFor({ state: 'detached' })
    await regiao().getByText('1 bateria · 8 certas · 2 erradas · 0 em branco').waitFor()
    page.once('dialog', (d) => d.accept())
    await noBloco('Zerar').click()
    await regiao().getByText('Teoria', { exact: true }).click()
    await noBloco('Círculo').click()
  })

  await parada('bits: o brasão, o relógio e as baterias em pontos; escolha lembrada, dia e noite, bateria por cima e pausa (6.47)', async () => {
    await comecarDoZero('Livre')
    await noBloco('Bits').click()
    const soma = (onde) => onde.locator('canvas').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      let total = 0
      for (let i = 0; i < d.length; i += 404) total += d[i] + d[i + 1] + d[i + 2]
      return total
    })
    const desenhado = async (onde) => page.waitForFunction((c) => c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 255, await onde.locator('canvas').elementHandle())
    await desenhado(regiao())
    await regiao().getByRole('button', { name: 'Noite' }).click()
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(capturas, '7-bits-cartao-noite.png') })
    const noite = await soma(regiao())
    await regiao().getByRole('button', { name: 'Dia', exact: true }).click()
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(capturas, '7-bits-cartao-dia.png') })
    afirmar((await soma(regiao())) > noite * 1.5, 'o Sol não clareou os bits')
    await page.reload()
    await esperarApp(page)
    await irAoCronometro()
    afirmar((await noBloco('Bits').getAttribute('aria-pressed')) === 'true', 'o mostrador Bits não foi lembrado')

    await regiao().getByText('Questões', { exact: true }).click()
    await noBloco(/^Iniciar/).click()
    await page.keyboard.press('f')
    const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
    await cheia.waitFor()
    await desenhado(cheia)
    const tela = page.viewportSize()
    const canvas = await cheia.locator('canvas').evaluate((c) => [c.clientWidth, c.clientHeight])
    afirmar(canvas[0] === tela.width && canvas[1] === tela.height, `os bits não enchem a tela: ${canvas}`)
    for (const [certas, erradas, brancos] of [[16, 3, 1], [8, 2, 0], [24, 5, 1], [12, 3, 0]]) {
      await page.mouse.move(300 + certas, 300)
      await cheia.getByRole('button', { name: '+ Bateria' }).click()
      const janela = page.getByRole('dialog', { name: 'Anotar bateria' })
      await janela.getByRole('spinbutton', { name: 'Certas' }).fill(String(certas))
      await janela.getByRole('spinbutton', { name: 'Erradas' }).fill(String(erradas))
      if (brancos) await janela.getByRole('spinbutton', { name: /branco/i }).fill(String(brancos))
      await janela.getByRole('button', { name: 'Salvar bateria' }).click()
      await janela.waitFor({ state: 'detached' })
    }
    afirmar(await cheia.isVisible(), 'a bateria fechou a tela cheia')
    await page.screenshot({ path: join(capturas, '7-bits-cheia-botoes.png') })
    const mais = await cheia.getByRole('button', { name: '+ Bateria' }).elementHandle()
    const some = (v) => page.waitForFunction(([b, o]) => getComputedStyle(b.parentElement.parentElement).opacity === o, [mais, v])
    await some('0')
    await page.screenshot({ path: join(capturas, '7-bits-cheia-dia.png') })
    await page.mouse.move(310, 320)
    await cheia.getByRole('button', { name: 'Noite' }).click()
    await some('0')
    await page.screenshot({ path: join(capturas, '7-bits-cheia-noite.png') })
    const correndo = await soma(cheia)
    await page.waitForTimeout(1200)
    afirmar((await soma(cheia)) !== correndo, 'os bits não se mexem')
    await page.mouse.move(330, 330)
    await cheia.getByRole('button', { name: 'Pausar' }).click()
    await cheia.getByRole('button', { name: 'Continuar' }).waitFor()
    await some('0')
    await page.screenshot({ path: join(capturas, '7-bits-pausa.png') })
    await page.keyboard.press('Escape')
    await cheia.waitFor({ state: 'detached' })
    page.once('dialog', (d) => d.accept())
    await noBloco('Zerar').click()
    await regiao().getByText('Teoria', { exact: true }).click()
    await noBloco('Círculo').click()
  })

  await parada('com o regressivo no zero, o Espaço não conclui o bloco', async () => {
    const antes = await idsDeAgora()
    const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
    await comecarDoZero('Regressivo')
    await noBloco(/^Iniciar/).click()
    await page.keyboard.press('f')
    await cheia.getByRole('button', { name: 'Pausar' }).click()
    await cheia.getByRole('button', { name: 'Continuar' }).click()
    await adiantar(61 * 60_000)
    await cheia.getByRole('button', { name: 'Concluir bloco' }).waitFor()
    await page.keyboard.press('Space')
    await page.waitForTimeout(800)
    afirmar(await cheia.isVisible(), 'o Espaço fechou a tela cheia')
    await page.keyboard.press('Escape')
    await cheia.waitFor({ state: 'detached' })
    page.once('dialog', (d) => d.accept())
    await noBloco('Zerar').click()
    await adiantar(0)
    // o mesmo na tela do cronômetro, com o foco vindo do Pausar
    await noBloco(/^Iniciar/).click()
    await noBloco(/Pausar/).click()
    await noBloco(/Continuar/).click()
    await adiantar(61 * 60_000)
    await noBloco('+5 min').waitFor()
    await page.keyboard.press('Space')
    await page.waitForTimeout(800)
    afirmar((await idsDeAgora()).size === antes.size, 'o Espaço concluiu o bloco')
    page.once('dialog', (d) => d.accept())
    await noBloco('Zerar').click()
    await adiantar(0)
    await noBloco('Livre').click()
    await noBloco('Círculo').click()
  })

  await parada('questões com meta de 30 em 30 min: baterias, ritmo, aviso e um registro só (6.45)', async () => {
    await irAoCronometro()
    await regiao().getByText('Questões', { exact: true }).click()
    await noBloco('Livre').click()
    const campo = (nome) => regiao().getByRole('spinbutton', { name: nome })
    const alvo = await campo('Alvo (min)').inputValue()
    await campo('Alvo (min)').fill('30')
    await campo('Meta (questões)').fill('30')
    await campo('Meta (questões)').blur()
    await noBloco(/^Iniciar/).click()
    const janela = page.getByRole('dialog', { name: 'Anotar bateria' })
    const anotar = async (botao, certas) => {
      await botao.click()
      await janela.getByRole('spinbutton', { name: 'Certas' }).fill(String(certas))
      await janela.getByRole('button', { name: 'Salvar bateria' }).click()
      await janela.waitFor({ state: 'detached' })
    }
    await regiao().getByText('A meta pede 1 min por questão.').waitFor()
    await anotar(noBloco('+ Bateria'), 18)
    await adiantar(18 * 60_000)
    await regiao().getByText('18 de 30 questões').waitFor()
    await regiao().getByText('Faltam 12').waitFor()
    await regiao().getByText(/^Ritmo: 1 min.* por questão\. A meta pede 1 min\.$/).waitFor()
    await capturar(page, '10-questoes-meta')
    // a segunda, na tela cheia
    await noBloco(/Tela cheia/).click()
    const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
    await cheia.getByText('18 de 30 questões').waitFor()
    await anotar(cheia.getByRole('button', { name: '+ Bateria' }), 17)
    await page.getByText('Meta de 30 questões cumprida. O relógio continua.').first().waitFor()
    await page.keyboard.press('Escape')
    await cheia.waitFor({ state: 'detached' })
    await regiao().getByText('Meta cumprida · +5').waitFor()
    await adiantar(30 * 60_000)
    await noBloco(/Concluir bloco/).click()
    await page.locator('#campo-C').waitFor()
    afirmar((await page.locator('#campo-C').inputValue()) === '35', 'as duas baterias não chegaram somadas ao registro')
    await irAoCronometro()
    let pergunta = ''
    page.once('dialog', (d) => ((pergunta = d.message()), d.accept()))
    await noBloco('Zerar').click()
    await adiantar(0)
    afirmar(pergunta.includes('As 2 baterias anotadas também saem.'), `Zerar perguntou: "${pergunta}"`)
    // a última escolha fica no aparelho; vazia, volta a ser sem meta
    afirmar((await campo('Meta (questões)').inputValue()) === '30', 'a meta escolhida não ficou guardada')
    await campo('Meta (questões)').fill('')
    await campo('Alvo (min)').fill(alvo)
    await campo('Alvo (min)').blur()
  })

  await parada('teoria + questões: baterias anotadas, recarregar e lançar uma vez só (6.42)', async () => {
    await irAoCronometro()
    await regiao().getByText('Teoria + questões', { exact: true }).click()
    const antes = await idsDeAgora()
    await noBloco(/^Iniciar/).click()
    const janela = page.getByRole('dialog', { name: 'Anotar bateria' })
    const anotar = async (certas, erradas) => {
      await noBloco('+ Bateria').click()
      await janela.getByRole('spinbutton', { name: 'Certas' }).fill(String(certas))
      await janela.getByRole('spinbutton', { name: 'Erradas' }).fill(String(erradas))
      await janela.getByRole('button', { name: 'Salvar bateria' }).click()
      await janela.waitFor({ state: 'detached' })
    }
    await anotar(8, 2)
    await anotar(9, 1)
    await adiantar(30 * 60_000)
    await page.reload()
    await esperarApp(page)
    await irAoCronometro()
    await regiao().getByText('2 baterias · 17 certas · 3 erradas · 0 em branco').waitFor()
    await regiao().getByText('Remova as baterias anotadas para trocar o tipo.').waitFor()
    await capturar(page, '10-misto-cronometro')
    await noBloco('+ Bateria').click()
    await janela.waitFor()
    await capturar(page, '10-misto-anotar')
    await janela.getByRole('button', { name: 'Cancelar' }).click()

    // remover pergunta antes: recusado, a bateria fica
    await noBloco('Ver').click()
    const lista = page.getByRole('dialog', { name: 'Baterias deste estudo' })
    let pergunta = ''
    page.once('dialog', (d) => ((pergunta = d.message()), d.dismiss()))
    await lista.getByRole('button', { name: 'Remover a 2ª bateria' }).click()
    if (pergunta !== 'Remover a 2ª bateria (9 certas · 1 errada)?') throw new Error(`pergunta ao remover: "${pergunta}"`)
    await lista.getByRole('button', { name: 'Remover a 2ª bateria' }).waitFor()
    await page.keyboard.press('Escape')
    await lista.waitFor({ state: 'detached' })

    await noBloco(/Concluir bloco/).click()
    await page.getByRole('heading', { name: 'Registrar teoria + questões' }).waitFor()
    await adiantar(0)
    const questoes = page.getByRole('spinbutton', { name: 'Em questões (min)' })
    afirmar((await page.getByRole('spinbutton', { name: 'Tempo total (min)' }).inputValue()) === '30', 'o tempo total não veio do relógio')
    afirmar((await questoes.inputValue()) === '10', 'a sugestão de um terço não veio')
    afirmar((await page.getByLabel('Vai para Teoria').innerText()).includes('20'), 'o tempo de teoria está errado')
    // recusar a confirmação não grava nada
    page.once('dialog', (d) => d.dismiss())
    await page.getByRole('button', { name: 'Lançar só a teoria' }).click()
    await page.waitForTimeout(800)
    afirmar((await idsDeAgora()).size === antes.size, '"Lançar só a teoria" gravou sem confirmar')
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Aumentar Desconhecimento' }).click()
    await capturar(page, '10-misto-registro')
    await page.getByRole('button', { name: /^Salvar/ }).click()
    await page.getByText(/Teoria e questões de .+ salvas/).first().waitFor()
    const novos = (await registros(page)).filter((i) => !antes.has(i.id))
    const teoria = novos.find((i) => i.tipo === 'tempo')
    const bateria = novos.find((i) => i.tipo === 'bateria')
    afirmar(novos.length === 2 && !!teoria && !!bateria, `esperadas teoria e bateria, vieram ${novos.map((i) => i.tipo)}`)
    afirmar(teoria.duracaoMin === 20 && bateria.duracaoMin === 10, `divisão ${teoria.duracaoMin} + ${bateria.duracaoMin}, e não 20 + 10`)
    afirmar(bateria.certas === 17 && bateria.erradas === 3, 'as duas baterias não viraram uma só')
    afirmar(teoria.iniciadaEm === bateria.iniciadaEm && teoria.disciplinaId === bateria.disciplinaId, 'início ou matéria diferentes')
    await page.keyboard.press('Control+7')
    await page.getByRole('heading', { name: 'Histórico' }).waitFor()
    await capturar(page, '10-misto-historico')
    // apaga, para as contagens das outras partes não mudarem
    for (const n of novos) await pf(page, 'sessaoExcluir', n.id)
    await page.reload()
    await esperarApp(page)
  })

  // ---------- cronograma livre e baixa automática (6.16, 6.17 e 6.38) ----------

  parte('livre')
  const LV = {
    cont: 'Contabilidade',
    planejar: async (modo, conteudo = 'livre') => {
      const { disciplinas } = await pf(page, 'editalLer')
      const quatro = disciplinas.slice(0, 4)
      LV.disciplinas = disciplinas
      LV.quatro = quatro
      await pf(page, 'planejamentoCriar', { modo, conteudo, disciplinas: quatro.map((d) => d.id), blocoMin: 60, ...(modo === 'ciclo' ? { voltaMin: Object.fromEntries(quatro.map((d) => [d.id, 60])) } : {}) })
      await page.keyboard.press('Control+1')
      await page.keyboard.press('Control+3')
      await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
    },
    volta: async () => (await pf(page, 'semanaLer')).ciclo.sessoes.map((s) => [s.disciplinaId, s.minutos, s.feita]),
    painel: () => page.locator('aside[aria-label^="Card:"]')
  }

  await parada('livre: Editar volta muda a ordem, a matéria e o tempo, tira, põe e guarda a ordem', async () => {
    await LV.planejar('ciclo')
    const antes = await LV.volta()
    await page.getByRole('button', { name: 'Editar volta' }).click()
    const j = page.getByRole('dialog', { name: /^Editar volta/ })
    await page.waitForTimeout(450)
    await capturar(page, 'livre-editar-volta')
    afirmar(await j.getByRole('checkbox', { name: /Usar esta ordem/ }).isChecked(), 'a caixa não veio marcada')
    await j.getByRole('button', { name: /^Subir .*, sessão 2$/ }).click()
    await j.getByLabel('Minutos da sessão 1').fill('45')
    await j.getByRole('button', { name: /^Excluir .*, sessão 4$/ }).click()
    await j.getByRole('button', { name: 'Adicionar estudo' }).click()
    const outra = LV.disciplinas[6].id
    await j.getByLabel('Matéria da sessão 4').selectOption(outra)
    // arrastar pela alça: a última vai para o começo
    const alca = j.locator('li').nth(3).locator('.cursor-grab')
    await alca.dragTo(j.locator('li').first())
    await j.getByLabel('Matéria da sessão 1').waitFor()
    afirmar((await j.getByLabel('Matéria da sessão 1').inputValue()) === outra, 'arrastar não levou a sessão para o começo')
    await j.getByRole('button', { name: 'Salvar' }).click()
    await j.waitFor({ state: 'detached' })
    const depois = await LV.volta()
    afirmar(JSON.stringify(depois.map((x) => x[0])) === JSON.stringify([outra, antes[1][0], antes[0][0], antes[2][0]]), `ordem errada: ${JSON.stringify(depois)}`)
    afirmar(depois[1][1] === 45, `o tempo não mudou: ${depois[1][1]}`)
    afirmar((await pf(page, 'semanaLer')).ciclo.ordemGuardada === 'ligada', 'a ordem não foi guardada')
  })

  await parada('livre: o card da volta muda de posição, e Ajustar ciclo avisa que refaz a ordem', async () => {
    const antes = await LV.volta()
    const { itemId } = (await pf(page, 'semanaLer')).ciclo.sequencia[0]
    const nome = LV.disciplinas.find((d) => d.id === antes[0][0]).nome
    await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana' }).click()
    // no sábado com o dia já cheio, a primeira da fila cai no domingo, que é da semana seguinte
    const doCiclo = page.locator('.cal-sem .cal-ent').filter({ hasText: nome }).first()
    await page.locator('.cal-sem .hoje').waitFor()
    if (!(await doCiclo.count())) await page.getByRole('button', { name: 'Próximo' }).click()
    await doCiclo.click()
    const p = LV.painel()
    await p.getByText('Primeira das que faltam').waitFor()
    await capturar(page, 'livre-painel-ciclo')
    await p.getByRole('button', { name: 'Depois' }).click()
    await p.getByText(/^Depois de /).waitFor()
    afirmar((await pf(page, 'semanaLer')).ciclo.sequencia[1].itemId === itemId, 'o card não foi para a segunda posição')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Ajustar ciclo' }).click()
    await page.getByText('A ordem que você guardou será refeita.').waitFor()
    await page.keyboard.press('Escape')
  })

  await parada('livre: adicionar um estudo no dia, com o selo Seu, que Refazer cronograma não tira', async () => {
    await LV.planejar('cronograma')
    await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Dia' }).click()
    await page.getByRole('button', { name: 'Hoje', exact: true }).click()
    await page.getByRole('button', { name: 'Adicionar estudo' }).click()
    const j = page.getByRole('dialog', { name: 'Adicionar estudo' })
    await j.getByLabel('Matéria').selectOption(LV.disciplinas[6].id)
    await j.getByLabel('Duração (min)').fill('50')
    await capturar(page, 'livre-adicionar')
    await j.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await j.waitFor({ state: 'detached' })
    const linha = page.locator('.cal-linha').filter({ hasText: LV.disciplinas[6].nome })
    await linha.getByText('Seu', { exact: true }).waitFor()
    await capturar(page, 'livre-dia-seu')
    await page.getByRole('button', { name: 'Refazer cronograma' }).click()
    await page.getByText(/Os blocos com o selo/).waitFor()
    await page.getByRole('button', { name: 'Confirmar: refazer pendentes' }).click()
    await page.getByText(/Cronograma refeito/).waitFor()
    await linha.getByText('Seu', { exact: true }).waitFor()
  })

  await parada('livre: trocar a matéria em Editar limpa o tópico e marca o card', async () => {
    const hoje = (await pf(page, 'semanaLer')).itens.find((i) => i.status === 'pendente' && i.kind === 'activity' && !i.daPessoa && i.data === i.data && LV.quatro.some((d) => d.id === i.disciplinaId))
    await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana' }).click()
    await page.locator('.cal-sem .cal-ent').filter({ hasText: hoje.disciplina }).filter({ hasNotText: 'Seu' }).first().click()
    const p = LV.painel()
    await p.getByRole('button', { name: 'Editar' }).click()
    const j = page.getByRole('dialog', { name: 'Editar card' })
    await j.getByLabel('Matéria').selectOption(LV.disciplinas[7].id)
    await capturar(page, 'livre-editar-card')
    await j.getByRole('button', { name: 'Salvar' }).click()
    await p.getByText('Seu', { exact: true }).waitFor()
    await p.getByRole('heading', { name: new RegExp(`^${LV.disciplinas[7].nome}`) }).waitFor()
    await capturar(page, 'livre-painel')
    await page.keyboard.press('Escape')
  })

  await parada('livre: a trava avisa ao mover, e a pessoa coloca mesmo assim', async () => {
    // nenhum edital publicado traz pré-requisito: a regra está nos testes do banco (EX-261), e aqui se confere a tela
    await page.evaluate(() => {
      const de = window.pf.estudoAdicionar
      window.__voltarTrava = () => void (window.pf.estudoAdicionar = de)
      window.pf.estudoAdicionar = async (e) => {
        window.__confirmado = e.confirmado ?? false
        return e.confirmado ? de(e) : { ok: true, valor: { ok: false, trava: true, mensagem: 'Trava didática: Crase exige Regência antes. Regência não está agendado neste cronograma.' } }
      }
    })
    await page.getByRole('button', { name: 'Adicionar estudo' }).click()
    const j = page.getByRole('dialog', { name: 'Adicionar estudo' })
    await j.getByRole('checkbox', { name: /Deixar na bandeja/ }).check()
    await j.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await j.getByText('Trava didática:').waitFor()
    await capturar(page, 'livre-trava')
    await j.getByRole('button', { name: 'Colocar mesmo assim' }).click()
    await j.waitFor({ state: 'detached' })
    afirmar(await page.evaluate(() => (window.__voltarTrava(), window.__confirmado)), 'a confirmação não foi junto')
  })

  await parada('livre: o estudo lançado conclui o bloco do dia, e "Não era esse" solta', async () => {
    const s = await pf(page, 'semanaLer')
    const alvo = LV.disciplinas[8]
    const criado = await pf(page, 'estudoAdicionar', { disciplinaId: alvo.id, topicoId: null, tipo: 'teoria', duracaoMin: 40, lugar: { em: 'dia', data: s.hoje } })
    const inicio = new Date(Math.max(Date.now() - 3_600_000, new Date(`${s.hoje}T00:05:00-03:00`).getTime())).toISOString()
    const item = async () => (await pf(page, 'blocoDetalhe', criado.id))
    // metade: o bloco continua aberto e mostra quanto falta
    const metade = await pf(page, 'tempoRegistrar', { disciplinaId: alvo.id, duracaoMin: 20, iniciadaEm: inicio, tipo: 'teoria' })
    afirmar(metade.baixa?.blocos[0].itemId === criado.id && !metade.baixa.blocos[0].concluido, `baixa errada: ${JSON.stringify(metade.baixa)}`)
    await page.keyboard.press('Control+1')
    await page.keyboard.press('Control+3')
    await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Dia' }).click()
    await page.getByRole('button', { name: 'Hoje', exact: true }).click()
    const linha = page.locator('.cal-linha').filter({ hasText: alvo.nome })
    await linha.getByText('20 de 40 min').waitFor()
    await capturar(page, 'livre-pela-metade')
    // o resto, pela janela
    await page.keyboard.press('Control+7')
    await page.getByRole('button', { name: /Registrar estudo manual/ }).click()
    const j = page.getByRole('dialog', { name: 'Registrar estudo manual' })
    await j.getByLabel('Disciplina').selectOption(alvo.id)
    await j.getByLabel(/Duração/).fill('20')
    await j.getByRole('button', { name: 'Lançar estudo' }).click()
    await page.getByText(/Bloco de hoje concluído/).waitFor()
    await capturar(page, 'livre-aviso-da-baixa')
    afirmar((await item()).item.status === 'concluido', 'o bloco não foi concluído')
    await page.getByRole('button', { name: 'Não era esse' }).click()
    await page.getByText('O estudo ficou avulso, e o bloco voltou a aberto.').waitFor()
    const d = await item()
    afirmar(d.item.status === 'pendente' && d.registradoMin === 20, `o bloco não voltou ao que era: ${d.item.status}, ${d.registradoMin} min`)
    await pf(page, 'baixaDesfazer', d.sessoes.map((x) => x.id))
    await pf(page, 'itemExcluir', criado.id)
  })

  // ---------- anotação (SPEC 6.39): páginas lidas e observação ----------

  parte('anotacao')
  const AN = { sessoes: [] }
  const anotados = async () => (await registros(page)).filter((i) => !AN.antes.has(i.id))
  const linhaDoHistorico = (texto) => page.locator('div.an-lista').filter({ hasText: texto })
  const SUMULAS = 'Faltam as súmulas do fim do capítulo.'

  await parada('anotacao: a janela Estudo gravado leva as páginas e a observação, e o Histórico mostra', async () => {
    AN.antes = new Set((await registros(page)).map((i) => i.id))
    AN.disciplina = (await pf(page, 'editalLer')).disciplinas[0]
    // um relógio adiantado só para o cronômetro: cinco minutos sem esperar cinco minutos
    await page.addInitScript(() => {
      const agora = Date.now.bind(Date)
      Date.now = () => agora() + Number(sessionStorage.getItem('fumaca.anotacao') ?? 0)
    })
    await page.reload()
    await esperarApp(page)
    await page.keyboard.press('Control+2')
    const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
    await bloco.getByRole('button', { name: 'Regressivo' }).click()
    await bloco.getByRole('combobox', { name: 'Disciplina' }).selectOption(AN.disciplina.id)
    await page.getByRole('radio', { name: 'Teoria', exact: true }).check({ force: true })
    await bloco.getByRole('checkbox', { name: /abrir o registro de bateria/ }).uncheck()
    await bloco.getByRole('button', { name: /^Iniciar/ }).click()
    await page.evaluate(() => sessionStorage.setItem('fumaca.anotacao', String(5 * 60_000 + 1000)))
    await bloco.getByRole('button', { name: /Concluir bloco/ }).click()
    const j = page.getByRole('dialog', { name: 'Estudo gravado' })
    await j.waitFor()
    await page.evaluate(() => sessionStorage.removeItem('fumaca.anotacao'))
    afirmar((await page.getByText(/Da última vez/).count()) === 0, 'o cronômetro mostrou "Da última vez"')
    await j.getByLabel('Da página').fill('42')
    await j.getByText('Falta o fim.').waitFor()
    await j.getByLabel('Até a página').fill('57')
    await j.getByText('= 16 páginas').waitFor()
    await j.getByLabel('Observação (opcional)').fill(SUMULAS)
    // se o estudo deu baixa num bloco com assunto, a janela já o tem e não pergunta
    const assunto = (await pf(page, 'editalProgresso')).find((d) => d.id === AN.disciplina.id).topicos[1]
    const escolha = j.getByLabel('Tópico (opcional)')
    const perguntou = (await escolha.count()) === 1
    if (perguntou) await escolha.selectOption(assunto.id)
    await page.waitForTimeout(450)
    await capturar(page, 'anotacao-estudo-gravado')
    // um Esc por engano não leva o que foi digitado
    page.once('dialog', (d) => d.dismiss())
    await page.keyboard.press('Escape')
    afirmar((await j.getByLabel('Da página').inputValue()) === '42', 'o Esc levou a anotação')
    await j.getByRole('button', { name: 'Salvar', exact: true }).click()
    await j.waitFor({ state: 'detached' })
    await page.keyboard.press('Control+7')
    await linhaDoHistorico('p. 42–57 · 16 páginas').getByText(SUMULAS).waitFor()
    // o assunto da janela (o do bloco ou o escolhido) vale para o "Da última vez" dele
    const gravado = (await anotados()).find((i) => i.paginaDe === 42)
    afirmar(!!gravado.topicoId && (!perguntou || gravado.topicoId === assunto.id), 'o assunto da janela não foi para o estudo')
    afirmar((await pf(page, 'anotacaoUltima', AN.disciplina.id, gravado.topicoId))?.paginaAte === 57, 'o assunto não traz a anotação do cronômetro')
    await page.getByText(/com registro · 16 páginas/).waitFor()
    await capturar(page, 'anotacao-historico')
  })

  await parada('anotacao: no registro manual, Da última vez aparece e Continuar preenche', async () => {
    await page.keyboard.press('Control+2')
    await page.getByRole('region', { name: 'Bloco em andamento' }).waitFor()
    afirmar((await page.getByText(/Da última vez/).count()) === 0, 'o cronômetro mostrou "Da última vez"')
    await page.keyboard.press('Control+7')
    await page.getByRole('button', { name: /Registrar estudo manual/ }).click()
    const j = page.getByRole('dialog', { name: 'Registrar estudo manual' })
    await j.getByLabel('Disciplina').selectOption(AN.disciplina.id)
    await j.getByText(/Da última vez \(\d\d\/\d\d\)/).waitFor()
    await j.getByText('parou na p. 57').waitFor()
    await j.getByRole('button', { name: 'Continuar da 58' }).click()
    afirmar((await j.getByLabel('Da página').inputValue()) === '58', 'Continuar não preencheu o começo')
    await j.getByLabel('Até a página').fill('72')
    await j.getByLabel(/Duração/).fill('20')
    await page.waitForTimeout(450)
    await capturar(page, 'anotacao-manual')
    await j.getByRole('button', { name: 'Lançar estudo' }).click()
    await j.waitFor({ state: 'detached' })
    await linhaDoHistorico('p. 58–72 · 15 páginas').waitFor()
    await page.getByText(/com registro · 31 páginas/).waitFor()
  })

  await parada('anotacao: editar a observação no Histórico vale depois de recarregar', async () => {
    await linhaDoHistorico('p. 58–72').getByRole('button', { name: /^Editar/ }).click()
    const j = page.getByRole('dialog', { name: 'Editar tempo de estudo' })
    afirmar((await j.getByLabel('Até a página').inputValue()) === '72', 'a edição não trouxe as páginas')
    await j.getByLabel('Observação (opcional)').fill('Refazer o quadro na revisão.\n- atributos do ato')
    await page.waitForTimeout(450)
    await capturar(page, 'anotacao-editar')
    await j.getByRole('button', { name: 'Salvar alterações' }).click()
    await j.waitFor({ state: 'detached' })
    await page.reload()
    await esperarApp(page)
    await page.keyboard.press('Control+7')
    await linhaDoHistorico('p. 58–72 · 15 páginas').getByText('Refazer o quadro na revisão.').waitFor()
    const csv = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Exportar CSV' }).click()
    const texto = readFileSync(await (await csv).path(), 'utf8')
    afirmar(texto.includes('"Página inicial";"Página final";"Páginas";"Observação"') && texto.includes('"58";"72";"15";"Refazer o quadro na revisão.'), 'o CSV não levou a anotação')
  })

  await parada('anotacao: o painel do bloco mostra Da última vez e o que já foi registrado nele', async () => {
    // o do cronômetro começou segundos depois da hora (sem segundos) do manual, e valeria como o mais recente
    for (const i of (await anotados()).filter((i) => i.paginaDe === 42)) await pf(page, 'sessaoExcluir', i.id)
    // o painel grava como começado há 15 min; o manual acabou de entrar com "agora": volta uma hora para ficar atrás
    for (const i of (await anotados()).filter((i) => i.paginaDe === 58)) await pf(page, 'sessaoEditar', i.id, { iniciadaEm: new Date(Date.parse(i.iniciadaEm) - 3_600_000).toISOString() })
    const hoje = (await pf(page, 'semanaLer')).hoje
    AN.bloco = (await pf(page, 'estudoAdicionar', { disciplinaId: AN.disciplina.id, topicoId: null, tipo: 'teoria', duracaoMin: 40, lugar: { em: 'dia', data: hoje } })).id
    await page.keyboard.press('Control+3')
    await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Dia' }).click()
    await page.getByRole('button', { name: 'Hoje', exact: true }).click()
    await page.locator('.cal-linha').filter({ hasText: AN.disciplina.nome }).filter({ hasText: 'Seu' }).first().click()
    const p = page.locator('aside[aria-label^="Card:"]')
    await p.getByText(/Da última vez/).waitFor()
    await p.getByRole('button', { name: 'Continuar da 73' }).waitFor()
    await p.getByRole('button', { name: 'Só a quantidade' }).click()
    await p.getByLabel('Quantidade de páginas').fill('4')
    await p.getByLabel('Observação (opcional)').fill('Só o resumo.')
    await p.getByLabel('Minutos estudados').fill('15')
    await capturar(page, 'anotacao-painel')
    // terminar o conteúdo não deixa um card com o resto na bandeja
    await p.getByRole('radio', { name: /^Terminei o conteúdo/ }).click()
    await p.getByRole('button', { name: /^Registrar 15 min/ }).click()
    await p.getByText('4 páginas', { exact: true }).waitFor()
    await p.getByText('Só o resumo.').last().waitFor()
    await capturar(page, 'anotacao-painel-registrado')
    await page.keyboard.press('Escape')
  })

  await parada('anotacao: no reforço, que continua aberto, o Da última vez é o do registro que acabou de entrar', async () => {
    const materia = AN.disciplina
    // o último assunto: nenhuma outra parte registra nele, e o reforço é só desta parada
    const topico = (await pf(page, 'editalProgresso')).find((d) => d.id === materia.id).topicos.at(-1)
    await pf(page, 'bateriaRegistrar', { disciplinaId: materia.id, topicoId: topico.id, certas: 2, erradas: 8, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 8 }, duracaoMin: 10, iniciadaEm: new Date(Date.now() - 3 * 3_600_000).toISOString() })
    const semana = await pf(page, 'semanaLer')
    const reforco = semana.itens.find((i) => i.kind === 'reinforcement' && i.status === 'pendente' && i.topicoId === topico.id)
    await page.keyboard.press('Control+3')
    await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Dia' }).click()
    await page.getByRole('button', { name: 'Hoje', exact: true }).click()
    for (let d = semana.hoje; d < reforco.data; d = new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10)) await page.getByRole('button', { name: 'Próximo' }).click()
    await page.locator('.cal-linha').filter({ hasText: reforco.topico }).filter({ hasText: 'Reforço' }).first().click()
    const p = page.locator('aside[aria-label^="Card:"]')
    await p.getByRole('button', { name: 'Só a quantidade' }).click()
    await p.getByLabel('Quantidade de páginas').fill('6')
    await p.getByLabel('Minutos estudados').fill('15')
    await p.getByRole('button', { name: /^Registrar 15 min/ }).click()
    await p.getByText('leu 6 páginas').waitFor()
    await page.keyboard.press('Escape')
  })

  await parada('anotacao: a bateria leva só a observação', async () => {
    await page.keyboard.press('Control+B')
    await titulo(page, 'Registrar bateria')
    const obs = page.getByLabel('Observação (opcional)')
    await obs.waitFor()
    afirmar((await page.getByText('Páginas lidas (opcional)').count()) === 0, 'a bateria de Questões mostrou páginas')
    await obs.fill('Errei as de crase facultativa.')
    for (let i = 0; i < 10; i++) await page.getByRole('button', { name: 'Aumentar certas' }).click()
    await obs.scrollIntoViewIfNeeded()
    await capturar(page, 'anotacao-bateria')
    await page.getByRole('button', { name: 'Salvar bateria' }).click()
    await page.getByRole('region', { name: 'Recado do Inspetor Coruja' }).waitFor()
    afirmar((await obs.inputValue()) === '', 'a observação ficou no formulário depois de salvar')
    await page.keyboard.press('Control+7')
    await linhaDoHistorico('Errei as de crase facultativa.').waitFor()
    // apaga o que esta parte criou, para as contagens das outras não mudarem
    for (const i of await anotados()) await pf(page, 'sessaoExcluir', i.id)
    await pf(page, 'itemExcluir', AN.bloco)
    await page.evaluate(() => localStorage.removeItem('anotacao.modo'))
  })

  // ---------- alinhamento (seção 8): todas as telas do menu, com as abas de dentro ----------

  // ---------- detalhes do cronograma (6.41) ----------

  parte('detalhes')
  await parada('detalhes: a janela diz o modelo, a proporção soma 100 e o tempo é o de Painéis, nos dois modos (6.41)', async () => {
    const { disciplinas } = await pf(page, 'editalLer')
    const duas = disciplinas.slice(0, 2)
    const botao = page.getByRole('button', { name: 'Detalhes do cronograma' })
    const janela = page.getByRole('dialog', { name: 'Detalhes do cronograma atual' })
    const emHoras = (min) => (min < 60 ? min + ' min' : Math.floor(min / 60) + 'h' + String(min % 60).padStart(2, '0'))
    const criar = async (modo, conteudo) => {
      await pf(page, 'planejamentoCriar', { modo, conteudo, disciplinas: duas.map((d) => d.id), blocoMin: 60, maxMateriasDia: 2, dias: 10 })
      await page.keyboard.press('Control+1')
      await page.keyboard.press('Control+3')
      await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
    }
    const estudado = () => janela.getByText('Tempo estudado', { exact: true }).locator('xpath=following-sibling::span[1]').innerText()
    const conferir = async (titulo) => {
      await botao.click()
      await janela.getByRole('table').waitFor()
      await janela.getByText(titulo, { exact: true }).waitFor()
      const pcts = (await janela.locator('tbody tr td:nth-of-type(1)').allInnerTexts()).map((t) => parseInt(t, 10)).filter((n) => !Number.isNaN(n))
      afirmar(pcts.reduce((a, n) => a + n, 0) === 100, 'as porcentagens somam outra coisa: ' + pcts.join(', '))
      const painel = await pf(page, 'painelTipos', 'cronograma')
      const texto = await estudado()
      afirmar(texto === emHoras(painel.totalMin), 'Tempo estudado ' + texto + ', Painéis ' + emHoras(painel.totalMin))
      return painel.totalMin
    }
    const fechar = async () => {
      await page.keyboard.press('Escape')
      await janela.waitFor({ state: 'detached' })
      const foco = await comFoco()
      afirmar(foco === 'Detalhes do cronograma', 'o foco não voltou ao botão: ' + foco)
    }
    const vestidos = async (nome) => {
      const antes = await aparencia()
      const fracos = []
      for (const a of QUATRO) {
        await vestir(a)
        await page.waitForTimeout(350)
        for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor, onde: '[role=dialog] *' })) fracos.push(a.tema + ' ' + a.cor + ': ' + r)
        await page.screenshot({ path: join(capturas, 'detalhes-' + nome + '-' + a.tema + '-' + a.cor + '.png') })
      }
      await vestir(antes)
      await page.waitForTimeout(350)
      afirmar(fracos.length === 0, 'contraste abaixo de 4,5: ' + fracos.slice(0, 6).join('; '))
    }

    for (const [modo, conteudo, titulo] of [['cronograma', 'livre', 'Por dia · Livre'], ['ciclo', 'mentor', 'Ciclo · O Mentor escolhe']]) {
      await criar(modo, conteudo)
      if (modo === 'cronograma') await page.locator('main header').getByText('· por dia ·').waitFor()
      await page.screenshot({ path: join(capturas, 'detalhes-botao-' + modo + '.png') })
      const total = await conferir(titulo)
      await page.waitForTimeout(450) // a janela entra animada
      await vestidos(modo)
      await fechar()
      await pf(page, 'tempoRegistrar', { disciplinaId: duas[0].id, duracaoMin: 30, iniciadaEm: agora(), tipo: 'teoria' })
      const depois = await conferir(titulo)
      afirmar(depois === total + 30, 'o tempo não subiu 30 min: de ' + total + ' para ' + depois)
      await fechar()
      if (modo === 'ciclo') {
        // EX-322: o alto conta a volta inteira, e não só o que já tem data
        const { resumo } = (await pf(page, 'semanaLer')).ciclo
        const feito = resumo.reduce((x, r) => x + r.feitoMin, 0)
        const volta = resumo.reduce((x, r) => x + r.previstoMin, 0)
        const linha = 'Volta 1: ' + emHoras(feito) + ' de ' + emHoras(volta) + ' feitas · ' + Math.round((feito / volta) * 100) + '%'
        await page.locator('main header').getByText(linha).waitFor()
        await page.screenshot({ path: join(capturas, 'detalhes-alto-ciclo.png') })
      }
    }
  })

  parte('alinhamento')
  await parada('alinhamento: todas as telas abrem e passam pela conferência', async () => {
    const menu = page.locator('nav[aria-label="Navegação principal"]')
    const telas = (await menu.getByRole('button').allInnerTexts()).map((t) => t.split('\n')[0].trim()).filter(Boolean)
    afirmar(telas.length > 10, `só ${telas.length} telas no menu`)
    const foto = async (nome) => {
      await page.waitForTimeout(500)
      await page.screenshot({ path: join(capturas, `tela-${nome.replaceAll(/[ /·]+/g, '-')}.png`), fullPage: true })
    }
    for (const tela of telas) {
      await menu.getByRole('button', { name: new RegExp(`^${tela}`) }).first().click()
      if (await page.getByRole('dialog').count()) {
        await foto(tela)
        await page.keyboard.press('Escape')
        continue
      }
      await page.locator('main').getByRole('heading').first().waitFor()
      await foto(tela)
      // as abas de dentro: as escolhas segmentadas do alto da tela
      const abas = page.locator('main [role=group] button[aria-pressed=false], main [role=tab][aria-selected=false]')
      const nomes = [...new Set((await abas.allInnerTexts()).map((t) => t.trim()).filter(Boolean))].slice(0, 8)
      for (const aba of nomes) {
        const b = page.locator('main [role=group] button, main [role=tab]').filter({ hasText: aba }).first()
        if (!(await b.isVisible().catch(() => false)) || !(await b.isEnabled())) continue
        if (tela === 'Configurações') break // as escolhas de lá mudam o app, não a tela
        await b.click()
        await foto(`${tela}-${aba}`)
      }
      if (tela === 'Cronograma') {
        await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana' }).click()
        await page.locator('.cal-sem .cal-ent').filter({ hasNotText: '✓' }).first().click()
        await page.locator('aside[aria-label^="Card:"]').waitFor()
        await foto('Cronograma-painel')
        await page.keyboard.press('Escape')
      }
    }
  })

  // ---------- subir edital (6.34) ----------

  parte('edital')
  const subir = passosDoEdital(page, 'click')
  const nomesDosPerfis = async () => (await pf(page, 'perfisLer')).disponiveis.map((p) => p.cargo)
  let pfAntes = ''

  await parada('edital: o digitalizado avisa; sem cota ou com a resposta cortada, nenhum concurso nasce', async () => {
    afirmar(osQuatro.length === 4, `a página inicial devia ter quatro cartões: ${osQuatro.join(' | ')}`)
    pfAntes = await retrato(page)
    await subir.abrir()
    await capturar(page, '15-subir')
    await subir.escolherPdf(PDFS.digitalizado)
    await page.getByText('Este PDF é uma imagem, sem texto.').waitFor({ timeout: 20_000 })
    await capturar(page, '15-digitalizado')
    await subir.descartar()
    for (const [arquivo, aviso] of [[PDFS.semCota, 'A leitura de editais esgotou por hoje'], [PDFS.cortado, 'A leitura veio incompleta']]) {
      await subir.escolherPdf(arquivo)
      await page.getByText(aviso).waitFor({ timeout: 20_000 })
      await capturar(page, `15-${arquivo.name.replace('.pdf', '')}`)
      // o PDF continua guardado: dá para tentar de novo ou descartar
      await page.reload()
      await esperarApp(page)
      await subir.abrir()
      await subir.descartar()
    }
    afirmar((await nomesDosPerfis()).length === 4, 'uma leitura que falhou criou concurso')
  })

  await parada('edital: lê, confere, corrige e cria; os quatro cartões da página inicial são os mesmos', async () => {
    await subir.lerAteConferir(PDFS.comDuvida)
    await page.getByText('não encontrei na página 4').first().waitFor()
    await page.getByText('Coleta de vestígios').first().waitFor()
    await capturar(page, '15-conferir')
    await subir.confirmarTudo()
    await subir.abrirMateria('Criminalística')
    await subir.apertar(/^Corrigir Balística forense/)
    await page.keyboard.type(' e munições')
    await page.keyboard.press('Enter')
    await page.getByText('Balística forense e munições').waitFor()
    const niveis = await subir.criar()
    afirmar(niveis === 3, `os níveis deviam ser de 3 matérias, e são de ${niveis}`)
    await page.reload()
    const agora = await cartoes(page)
    afirmar(JSON.stringify(agora.slice(0, 4)) === JSON.stringify(osQuatro), `os quatro cartões mudaram: ${agora.join(' | ')}`)
    afirmar(agora.length === 5 && agora[4].includes(CARGO), `o quinto cartão devia ser o criado: ${agora[4]}`)
    await capturar(page, '15-pagina-inicial')
    await subir.apertar('Continuar')
    await subir.concluirNiveis()
  })

  await parada('edital: planeja, registra estudo e recarrega; corrigir o edital mantém as horas (EX-196)', async () => {
    const { materia, topico } = await subir.planejarEEstudar()
    await page.reload()
    await esperarApp(page)
    afirmar((await registrosDe(page)).length === 1, 'o estudo não ficou depois de recarregar')
    await menu(page, 'Edital')
    await capturar(page, '15-edital')
    await subir.apertar('Corrigir edital')
    await subir.apertar('Corrigir os dados')
    await page.getByLabel('Cargo').fill(CARGO_CORRIGIDO)
    await subir.apertar('Guardar')
    await subir.abrirMateria(materia.nome)
    await subir.apertar(new RegExp(`^Corrigir ${topico.titulo}`))
    const campo = page.getByRole('textbox', { name: 'Assunto' })
    afirmar((await subir.botao(`Tirar ${topico.titulo}`).count()) === 0, 'o assunto com estudo podia ser tirado')
    await campo.fill('Interpretação de textos')
    await page.keyboard.press('Enter')
    await subir.apertar('Salvar edital')
    await page.getByText('Edital corrigido.').waitFor({ timeout: 20_000 })
    await page.getByRole('heading', { name: CARGO_CORRIGIDO }).waitFor()
    const depois = (await pf(page, 'editalProgresso')).flatMap((d) => d.topicos).find((t) => t.id === topico.id)
    afirmar(depois?.titulo === 'Interpretação de textos', `o assunto renomeado: ${JSON.stringify(depois)}`)
    const [registro] = await registrosDe(page)
    afirmar(registro.topico === 'Interpretação de textos', `a hora estudada saiu do assunto: ${JSON.stringify(registro)}`)
    // EX-369: o concurso criado pela pessoa tem a cena neutra, sem cartões para escolher
    await page.keyboard.press('Control+2')
    const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
    await bloco.getByRole('button', { name: 'Animação', exact: true }).click()
    await page.waitForFunction((c) => c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 255, await bloco.locator('canvas').elementHandle())
    afirmar((await bloco.getByRole('group', { name: 'Animação', exact: true }).count()) === 0, 'cartões de cena com uma cena só')
    await capturar(page, '15-cronometro-quarto')
    // EX-397: nos bits, o emblema do app
    await bloco.getByRole('button', { name: 'Bits', exact: true }).click()
    await page.waitForFunction((c) => c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 255, await bloco.locator('canvas').elementHandle())
    await page.waitForTimeout(400)
    await capturar(page, '15-cronometro-bits')
    await bloco.getByRole('button', { name: 'Círculo' }).click()
    await page.keyboard.press('Control+5')
    await page.getByRole('heading', { name: 'Benchmark' }).first().waitFor()
    await capturar(page, '15-paineis')
  })

  await parada('edital: excluir lista o que some, volta à PF, e ela continua igual (EX-200)', async () => {
    await menu(page, 'Edital')
    await subir.apertar('Excluir concurso')
    const janela = page.getByRole('dialog', { name: /^Excluir / })
    await janela.getByText(/de estudo$/).waitFor()
    await capturar(page, '15-excluir')
    await subir.apertar('Excluir concurso', janela)
    await page.getByRole('button', { name: /Concurso: .*PF.*Trocar de perfil/ }).waitFor({ timeout: 40_000 })
    await esperarApp(page)
    afirmar((await nomesDosPerfis()).length === 4, 'o concurso excluído continua na lista')
    afirmar((await retrato(page)) === pfAntes, 'a PF mudou depois de criar e excluir outro concurso')
  })

  // ---------- situação do assunto e edição dos assuntos (6.40) ----------

  parte('assuntos')
  await parada('assuntos: Finalizado vale 40% e o filtro o mostra; excluir, restaurar e acrescentar ficam depois de recarregar', async () => {
    const doEdital = async () => (await pf(page, 'editalProgresso')).filter((d) => !d.extra)
    const materia = (await doEdital()).find((d) => d.topicos.filter((t) => t.situacao === 'nao_iniciado').length >= 2)
    afirmar(materia, 'nenhuma matéria do edital tem dois assuntos não iniciados')
    const [um, dois] = materia.topicos.filter((t) => t.situacao === 'nao_iniciado')
    const feitos = materia.topicos.filter((t) => t.situacao === 'finalizado').length
    const total = materia.topicos.length
    const NOVO = 'Assunto da fumaça'
    const linha = (titulo) => page.locator('[data-linha]').filter({ has: page.getByRole('group', { name: `Situação de ${titulo}`, exact: true }) })
    const marcar = (titulo, valor) => linha(titulo).getByRole('button', { name: valor, exact: true }).click()
    const excluir = (titulo) => page.getByRole('button', { name: `Excluir ${titulo}`, exact: true }).click()
    const abrir = async () => {
      await page.reload()
      await esperarApp(page)
      await menu(page, 'Edital')
      await abrirMateria(materia.nome)
      await linha(um.titulo).waitFor({ timeout: 20_000 })
    }
    await abrir()

    await marcar(um.titulo, 'Finalizado')
    await linha(um.titulo).getByText('40%', { exact: true }).locator('visible=true').waitFor()
    await page.getByText(`${feitos + 1} de ${total} finalizados`, { exact: true }).waitFor()
    await capturar(page, '17-assuntos-finalizado')
    const filtro = page.getByRole('group', { name: 'Filtro de assuntos' })
    await filtro.getByRole('button', { name: /^Finalizados/ }).click()
    await linha(um.titulo).waitFor()
    afirmar((await linha(dois.titulo).count()) === 0, 'o filtro Finalizados mostrou um assunto não iniciado')
    await filtro.getByRole('button', { name: /^Todos/ }).click()

    await excluir(dois.titulo)
    await linha(dois.titulo).waitFor({ state: 'detached' })
    await page.getByRole('button', { name: '1 excluído', exact: true }).click()
    await capturar(page, '17-assuntos-excluido')
    await page.getByRole('button', { name: `Restaurar ${dois.titulo}`, exact: true }).click()
    await linha(dois.titulo).waitFor()

    await page.getByRole('button', { name: 'Adicionar assuntos', exact: true }).click()
    await page.locator('textarea').fill(NOVO)
    await page.getByRole('button', { name: 'Adicionar assuntos', exact: true }).click()
    await linha(NOVO).getByText('Acrescentado por você').waitFor({ timeout: 20_000 })

    await abrir()
    const depois = (await doEdital()).find((d) => d.id === materia.id)
    afirmar(depois.topicos.length === total + 1, `a matéria devia ter ${total + 1} assuntos: ${depois.topicos.length}`)
    afirmar(depois.topicos.find((t) => t.id === um.id).situacao === 'finalizado', 'a marca sumiu ao recarregar')

    // deixa a matéria como estava: o acrescentado sem registro é apagado, e a marca sai
    await excluir(NOVO)
    await linha(NOVO).waitFor({ state: 'detached' })
    await marcar(um.titulo, 'Não iniciado')
    await page.getByText(`${feitos} de ${total} finalizados`, { exact: true }).waitFor()
    const fim = (await doEdital()).find((d) => d.id === materia.id)
    afirmar(fim.topicos.length === total && fim.excluidos.length === 0, `sobrou assunto: ${fim.topicos.length} e ${fim.excluidos.length} excluídos`)
  })

  parte('instalar')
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

  parte('abas')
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

  parte('mural')
  {
    const M = {}
    const coluna = (nome) => page.locator(`[data-coluna="${nome}"]`)
    const cartao = (nome, id) => coluna(nome).locator(`article[data-card="${id}"]`)
    const adiantarMural = (ms) => page.evaluate((v) => sessionStorage.setItem('fumaca.mural', String(v)), ms)
    const lerMural = () => pf(page, 'muralLer')
    const abrirMural = async () => {
      await page.keyboard.press('Control+3')
      await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Mural' }).click()
      await coluna('a_fazer').waitFor()
      const filtro = page.getByRole('combobox', { name: 'Mostrar em A fazer' })
      if (await filtro.count()) await filtro.selectOption('tudo')
    }
    const agoraNao = async () => {
      const j = page.getByRole('dialog', { name: 'Estudo gravado' })
      await j.getByRole('button', { name: 'Agora não' }).click()
      await j.waitFor({ state: 'detached' })
    }
    const comecar = async (id) => {
      await cartao('a_fazer', id).getByRole('button', { name: 'Começar', exact: true }).click()
      const trava = page.getByRole('button', { name: 'Começar mesmo assim' })
      const relogio = cartao('fazendo', id).getByRole('button', { name: 'Concluir' })
      await trava.or(relogio).first().waitFor()
      if (await trava.count()) await trava.click()
    }
    const voltarParaAFazer = async (nome, id) => {
      await cartao(nome, id).getByRole('button', { name: /^Mais ações de/ }).click()
      await cartao(nome, id).getByRole('menuitem', { name: 'Voltar para A fazer' }).click()
    }

    await parada('Mural: a visão abre no Cronograma e é lembrada', async () => {
      M.antes = new Set((await registros(page)).map((i) => i.id))
      await page.addInitScript(() => {
        const agora = Date.now.bind(Date)
        Date.now = () => agora() + Number(sessionStorage.getItem('fumaca.mural') ?? 0)
      })
      await page.reload()
      await esperarApp(page)
      await abrirMural()
      await page.reload()
      await esperarApp(page)
      await page.keyboard.press('Control+3')
      await coluna('a_fazer').waitFor()
      await abrirMural()
      const abertos = (await lerMural()).cards.filter((c) => !c.concluidoEm && c.feitoMin === 0 && c.kind === 'activity' && !c.revisaoMarcada && c.disciplinaId)
      M.q = abertos.find((c) => c.activityType === 'questoes')
      M.t = abertos.find((c) => c.activityType === 'teoria') ?? abertos.find((c) => !['questoes', 'teste'].includes(c.activityType))
      afirmar(M.q && M.t, `o cronograma de teste precisa de um bloco de questões e um de teoria: ${abertos.map((c) => c.activityType)}`)
      await capturar(page, '6-mural')
    })

    await parada('Mural: começar mostra o relógio no card, e o placar sobrevive a recarregar', async () => {
      await comecar(M.q.id)
      const c = cartao('fazendo', M.q.id)
      afirmar((await page.getByRole('complementary', { name: 'Cronômetro ativo' }).count()) === 0, 'o cartão flutuante apareceu por cima do Mural')
      await c.getByLabel('Certas', { exact: true }).fill('14')
      await c.getByLabel('Erradas', { exact: true }).fill('5')
      await c.getByRole('button', { name: 'Aumentar branco' }).click()
      await c.getByText('20 questões').waitFor()
      await c.getByRole('button', { name: 'Por que errei' }).click()
      await capturar(page, '6-mural-placar')
      await page.reload()
      await esperarApp(page)
      await page.keyboard.press('Control+3')
      await c.getByText('20 questões').waitFor()
    })

    await parada('EX-363: Concluir leva a bateria preenchida; sair sem salvar deixa o bloco em Fazendo', async () => {
      await adiantarMural(21 * 60_000 + 1000)
      await cartao('fazendo', M.q.id).getByRole('button', { name: 'Concluir' }).click()
      await titulo(page, 'Registrar bateria')
      afirmar((await page.locator('#campo-C').inputValue()) === '14' && (await page.locator('#campo-E').inputValue()) === '5' && (await page.locator('#campo-B').inputValue()) === '1', 'a bateria não veio com o placar do card')
      await page.keyboard.press('Control+3')
      await cartao('fazendo', M.q.id).getByText('20 questões').waitFor()
      await cartao('fazendo', M.q.id).getByRole('button', { name: 'Continuar' }).waitFor()
    })

    await parada('EX-365: começar outro bloco pergunta, e descartar não leva o placar', async () => {
      await cartao('a_fazer', M.t.id).getByRole('button', { name: 'Começar', exact: true }).click()
      const trava = page.getByRole('button', { name: 'Começar mesmo assim' })
      const pergunta = page.getByRole('dialog', { name: 'Já há um estudo em andamento' })
      await trava.or(pergunta).first().waitFor()
      if (await trava.count()) await trava.click()
      await pergunta.getByText(/está com 21 min e 20 questões/).waitFor()
      await capturar(page, '6-mural-pergunta')
      // o relógio volta à hora certa antes de começar o outro, que senão começaria no futuro
      await adiantarMural(0)
      await pergunta.getByRole('button', { name: /^Descartar/ }).click()
      await cartao('fazendo', M.t.id).getByRole('button', { name: 'Concluir' }).waitFor()
      await page.keyboard.press('Control+b')
      await titulo(page, 'Registrar bateria')
      afirmar((await page.locator('#campo-C').inputValue()) === '0', 'o placar descartado voltou na tela de bateria')
      await page.keyboard.press('Control+3')
    })

    await parada('faltou tempo: Continuar depois fica em Fazendo; Terminei o conteúdo vai para Feito', async () => {
      const c = cartao('fazendo', M.t.id)
      await adiantarMural(5 * 60_000 + 1000)
      await c.getByRole('button', { name: 'Concluir' }).click()
      const falta = page.getByRole('dialog', { name: 'Faltou tempo' })
      await falta.getByText(`Você estudou 5 de ${M.t.previstoMin} min.`).waitFor()
      await capturar(page, '6-mural-faltou-tempo')
      await falta.getByRole('button', { name: 'Continuar depois' }).click()
      await agoraNao()
      await adiantarMural(0)
      await c.getByText(`5 de ${M.t.previstoMin} min`).waitFor()
      await c.getByRole('button', { name: 'Continuar' }).click()
      await c.getByRole('button', { name: 'Concluir' }).waitFor()
      await adiantarMural(3 * 60_000 + 1000)
      await c.getByRole('button', { name: 'Concluir' }).click()
      await falta.getByText(/contando o que já estava registrado/).waitFor()
      await falta.getByRole('button', { name: 'Terminei o conteúdo' }).click()
      await agoraNao()
      await adiantarMural(0)
      await cartao('feito', M.t.id).waitFor()
    })

    await parada('salvar a bateria volta ao Mural, com o bloco em Feito', async () => {
      await comecar(M.q.id)
      const c = cartao('fazendo', M.q.id)
      await c.getByLabel('Certas', { exact: true }).fill('18')
      await c.getByLabel('Branco', { exact: true }).fill('2')
      await adiantarMural(10 * 60_000 + 1000)
      await c.getByRole('button', { name: 'Concluir' }).click()
      await titulo(page, 'Registrar bateria')
      await page.getByRole('button', { name: 'Salvar bateria' }).click()
      await cartao('feito', M.q.id).getByText('18 C · 0 E').waitFor()
      await adiantarMural(0)
      await capturar(page, '6-mural-feito')
    })

    await parada('arrastar com o mouse: para Fazendo começa; para Feito abre a bateria, e cancelar não muda (EX-364)', async () => {
      const abertos = (await lerMural()).cards.filter((c) => !c.concluidoEm && c.feitoMin === 0 && c.kind === 'activity' && !c.revisaoMarcada && c.disciplinaId)
      const q = abertos.find((c) => c.activityType === 'questoes')
      const t = abertos.find((c) => c.activityType !== 'questoes' && c.activityType !== 'teste')
      /** Pega o card pelo corpo e leva o mouse até o ponto, sem soltar. */
      const pegar = async (origem, id, x, y) => {
        const corpo = cartao(origem, id).locator('[data-corpo]')
        await corpo.scrollIntoViewIfNeeded()
        const a = await corpo.boundingBox()
        await page.mouse.move(a.x + 20, a.y + 8)
        await page.mouse.down()
        await page.mouse.move(x, y, { steps: 8 })
      }
      const meio = async (nome) => {
        await coluna('fazendo').scrollIntoViewIfNeeded()
        const b = await coluna(nome).boundingBox()
        return [b.x + b.width / 2, Math.max(b.y + 70, 90)]
      }
      await pegar('a_fazer', t.id, 640, 20)
      await page.mouse.up()
      await cartao('a_fazer', t.id).waitFor()
      afirmar((await page.getByRole('dialog').count()) === 0, 'soltar fora das colunas abriu uma janela')

      await pegar('a_fazer', t.id, ...(await meio('fazendo')))
      await coluna('fazendo').getByText('Solte para começar').waitFor()
      await capturar(page, '6-mural-arrastando')
      await page.mouse.up()
      const trava = page.getByRole('button', { name: 'Começar mesmo assim' })
      const relogio = cartao('fazendo', t.id).getByRole('button', { name: 'Concluir' })
      await trava.or(relogio).first().waitFor()
      if (await trava.count()) await trava.click()
      await relogio.waitFor()

      await adiantarMural(4 * 60_000 + 1000)
      await pegar('fazendo', t.id, ...(await meio('a_fazer')))
      await page.mouse.up()
      await page.getByRole('dialog', { name: 'Há tempo no cronômetro' }).getByRole('button', { name: 'Descartar' }).click()
      await adiantarMural(0)
      await cartao('a_fazer', t.id).waitFor()

      await pegar('a_fazer', q.id, ...(await meio('feito')))
      await coluna('feito').getByText('Solte para concluir').waitFor()
      await page.mouse.up()
      await titulo(page, 'Registrar bateria')
      await page.keyboard.press('Control+3')
      await cartao('a_fazer', q.id).waitFor()
    })

    await parada('Mural: bateria abandonada vale enquanto o relógio não muda; depois de Continuar, sai', async () => {
      const abertos = (await lerMural()).cards.filter((c) => !c.concluidoEm && c.feitoMin === 0 && c.kind === 'activity' && !c.revisaoMarcada && c.disciplinaId && c.activityType === 'questoes')
      M.q2 = abertos[0]
      await abrirMural()
      await comecar(M.q2.id)
      const c = cartao('fazendo', M.q2.id)
      await c.getByLabel('Certas', { exact: true }).fill('3')
      await adiantarMural(3 * 60_000 + 1000)
      await c.getByRole('button', { name: 'Concluir' }).click()
      await titulo(page, 'Registrar bateria')
      await adiantarMural(0)
      await page.keyboard.press('Control+3')
      await c.waitFor()
      await page.keyboard.press('Control+b')
      await titulo(page, 'Registrar bateria')
      afirmar((await page.locator('#campo-C').inputValue()) === '3', 'sair sem mexer em nada perdeu o pedido')
      await page.keyboard.press('Control+3')
      await c.getByRole('button', { name: 'Continuar' }).click()
      await c.getByRole('button', { name: 'Pausar' }).click()
      await page.keyboard.press('Control+b')
      await titulo(page, 'Registrar bateria')
      afirmar((await page.locator('#campo-C').inputValue()) === '0', 'o placar antigo voltou depois de continuar o relógio')
    })

    await parada('Mural: com placar, a caixa da bateria não desliga; a matéria do card no relógio não troca', async () => {
      await page.keyboard.press('Control+2')
      const caixa = page.getByRole('checkbox', { name: /abrir o registro de bateria/ })
      await caixa.waitFor()
      afirmar(await caixa.isDisabled(), 'a caixa da bateria desliga com placar anotado')
      await page.getByText('Remova as baterias para desligar.').waitFor()
      await page.keyboard.press('Control+3')
      await cartao('fazendo', M.q2.id).locator('[data-corpo]').click()
      const painel = page.getByRole('dialog', { name: /^Card:/ })
      await painel.getByRole('button', { name: 'Editar', exact: true }).click()
      const materia = page.getByRole('combobox', { name: 'Matéria' })
      await materia.waitFor()
      afirmar(await materia.isDisabled(), 'a matéria do card no relógio pode ser trocada')
      await page.getByText('Este card está no cronômetro').waitFor()
      await page.reload()
      await esperarApp(page)
      await abrirMural()
    })

    await parada('Mural: os motivos só são cortados no número final de erradas', async () => {
      await abrirMural()
      const c = cartao('fazendo', M.q2.id)
      const erradas = c.getByLabel('Erradas', { exact: true })
      await erradas.fill('5')
      await erradas.blur()
      await c.getByRole('button', { name: 'Por que errei' }).click()
      const mais = c.locator('[data-placar]').getByRole('button', { name: /^Aumentar (?!certas|erradas|branco)/ }).first()
      for (let i = 0; i < 4; i++) await mais.click()
      const nome = (await mais.getAttribute('aria-label')).replace('Aumentar ', '')
      const motivo = () => c.locator(`[data-placar] span[aria-label^="${nome}: "]`).innerText()
      const antes = await motivo()
      await erradas.focus()
      await erradas.press('Control+a')
      await erradas.pressSequentially('12')
      await erradas.blur()
      afirmar((await motivo()) === antes && antes === '4', `os motivos mudaram ao redigitar as erradas: de ${antes} para ${await motivo()}`)
      await erradas.fill('1')
      await erradas.blur()
      afirmar((await motivo()) === '1', `menos erradas que motivos não cortou: ${await motivo()}`)
      await voltarParaAFazer('fazendo', M.q2.id)
      const descartar = page.getByRole('dialog', { name: 'Há tempo no cronômetro' })
      await descartar.getByRole('button', { name: 'Descartar' }).click()
      await cartao('a_fazer', M.q2.id).waitFor()
    })

    await parada('Mural: revisão marcada em Teoria + questões grava o estudo e fica feita', async () => {
      // a revisão pendente que já houver; sem nenhuma, uma bateria marca para amanhã
      const pendente = async () => (await lerMural()).cards.find((c) => !c.concluidoEm && c.revisaoMarcada && c.disciplinaId)
      if (!(await pendente())) {
        const { hoje } = await lerMural()
        const amanha = new Date(Date.parse(`${hoje}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
        await pf(page, 'bateriaRegistrar', { disciplinaId: M.q.disciplinaId, certas: 8, erradas: 0, brancos: 0, revisouAntes: true, gabarito: 'ao_final', causas: {}, duracaoMin: 5, revisoes: { datas: [amanha], minutos: 20 } })
        await page.reload()
        await esperarApp(page)
        await abrirMural()
      }
      const revisao = await pendente()
      afirmar(revisao, 'o cronograma de teste precisa de uma revisão marcada em aberto')
      await comecar(revisao.id)
      await page.keyboard.press('Control+2')
      const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
      await bloco.getByText('Teoria + questões', { exact: true }).click()
      await adiantarMural(10 * 60_000 + 1000)
      await bloco.getByRole('button', { name: 'Concluir bloco' }).click()
      await titulo(page, 'Registrar teoria + questões')
      await adiantarMural(0)
      await page.locator('#campo-C').fill('5')
      await page.getByRole('button', { name: /^Salvar/ }).click()
      await page.getByText(/salvas/).first().waitFor()
      await abrirMural()
      await cartao('feito', revisao.id).waitFor({ timeout: 10_000 }).catch(() => afirmar(false, 'a revisão continuou pendente'))
    })

    await parada('voltar para A fazer desfaz o registro; com bateria, manda ao Histórico', async () => {
      await voltarParaAFazer('feito', M.q.id)
      await page.getByText('Este bloco tem bateria').waitFor()
      await page.getByRole('button', { name: 'Abrir Histórico' }).waitFor()
      page.once('dialog', (d) => d.accept())
      await voltarParaAFazer('feito', M.t.id)
      await cartao('a_fazer', M.t.id).waitFor()
      // as outras partes contam os registros: os daqui saem
      for (const i of await registros(page)) if (!M.antes.has(i.id)) await pf(page, 'sessaoExcluir', i.id)
    })
  }

  parte('contas')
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

  parte('nuvem')
  await parada('nuvem: o que um computador registra aparece no outro, com "Usar aqui"', async () => {
    await bateria(page, 11)
    await salvar(page)
    note = (await novoNavegador()).page
    await entrarComo(note, 'Bruno Exemplo')
    await titulo(note, 'O DelogoCon está aberto em outro aparelho')
    await capturar(note, '11-outro-computador').catch(() => undefined)
    await botao(note, 'Usar aqui')
    await esperarApp(note)
    afirmar((await baterias(note)) === '9,11', `baterias no segundo computador: ${await baterias(note)}`)
  })

  await parada('nuvem: o primeiro computador, de volta à aba, mostra que o app passou para outro', async () => {
    await aba(page, 'visible')
    await titulo(page, 'O DelogoCon passou para outro aparelho')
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
    await titulo(note, 'O DelogoCon passou para outro aparelho')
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
    await botao(note, 'Continuar com este aparelho')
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
    await titulo(page, 'O DelogoCon passou para outro aparelho')
    await botao(page, 'Usar aqui')
    await esperarApp(page)
    afirmar((await baterias(page)) === '9,11,13,15', `o primeiro computador ficou com ${await baterias(page)}`)
  })

  parte('rede')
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

  parte('pessoas')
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
    const outro = limpo.getByRole('heading', { name: 'O DelogoCon está aberto em outro aparelho' })
    await outro.or(limpo.locator('nav[aria-label="Navegação principal"]')).first().waitFor({ timeout: 30_000 })
    if (await outro.isVisible()) await botao(limpo, 'Usar aqui')
    await esperarApp(limpo)
    afirmar((await baterias(limpo)) === '9,11,13,15', `num navegador limpo: ${await baterias(limpo)}`)
    perdoar(antes, RECUSADO)
  })

  // ---------- privacidade: cada um apaga o que é seu (6.29) ----------

  /** Das páginas sem o app aberto, que não têm o atalho de tema. */
  const capturarAviso = async (p, nome) => {
    const antes = await p.evaluate(() => document.documentElement.dataset.tema)
    for (const tema of ['escuro', 'claro']) {
      await p.evaluate((t) => (document.documentElement.dataset.tema = t), tema)
      await p.waitForTimeout(200)
      await p.screenshot({ path: join(capturas, `${nome}-${tema}.png`) })
    }
    await p.evaluate((t) => (document.documentElement.dataset.tema = t), antes)
  }
  /** Entra e, se o app estiver em outro aparelho, traz para cá. */
  const abrirAqui = async (p) => {
    const outro = p.getByRole('heading', { name: 'O DelogoCon está aberto em outro aparelho' })
    await outro.or(p.locator('nav[aria-label="Navegação principal"]')).first().waitFor({ timeout: 30_000 })
    if (await outro.isVisible()) await botao(p, 'Usar aqui')
    await esperarApp(p)
  }
  const janelaDeApagar = (p) => p.getByRole('dialog', { name: 'Apagar meus dados?' })
  const pedirParaApagar = async (p) => {
    await botao(p, 'Apagar meus dados')
    await janelaDeApagar(p).waitFor()
    const confirmar = janelaDeApagar(p).getByRole('button', { name: 'Apagar meus dados' })
    afirmar(await confirmar.isDisabled(), 'o botão de apagar já nasce aceso')
    await janelaDeApagar(p).getByRole('textbox').fill('apagar')
    return confirmar
  }
  /** O que ficou deste navegador, fora o que não diz nada de ninguém. */
  const sobrasDe = async (p, uid) => [
    ...(await chaves(p)).filter((c) => c.startsWith(uid) && !/\/(dono|marca)$/.test(c)),
    ...(await p.evaluate((u) => Object.keys(localStorage).filter((c) => c.includes(u) && !/\/(dono|marca)$/.test(c)), uid))
  ]
  const uidDe = async (p) => (await chaves(p)).find((c) => c.endsWith('/dono')).split('/')[0]
  const registroNaNuvem = async (uid) => {
    const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-delogocon/databases/(default)/documents/registros/${uid}`, { headers: { Authorization: 'Bearer owner' } })
    return r.status === 404 ? null : r.json()
  }
  /** O que o servidor recusa a quem ficou sem os registros ou sem o login. */
  const APAGADO = /40[03]|PERMISSION_DENIED|permission-denied|Missing or insufficient permissions|net::ERR_|Failed to load resource|@firebase\/firestore/

  let carla = null

  parte('privacidade')
  await parada('privacidade: o resumo está na entrada, e o texto completo abre e fecha com Esc', async () => {
    carla = (await novoNavegador()).page
    await carla.getByText('Antes de entrar:').waitFor({ timeout: 30_000 })
    await capturarAviso(carla, '14-entrada')
    await botao(carla, 'O que o app guarda')
    const texto = carla.getByRole('dialog', { name: 'O que o app guarda' })
    await texto.getByText('Quem administra o app').first().waitFor()
    await capturarAviso(carla, '14-o-que-guarda')
    await carla.keyboard.press('Escape')
    await texto.waitFor({ state: 'detached' })
  })

  await parada('privacidade: Carla apaga tudo; some da Administração, dos dois navegadores e da nuvem', async () => {
    const antes = consoleErros.length
    const outra = (await novoNavegador()).page
    await entrarComo(outra, 'Carla Exemplo')
    await abrirAqui(outra)
    await bateria(outra, 19)
    await salvar(outra)
    await entrarComo(carla, 'Carla Exemplo')
    await abrirAqui(carla)
    const uid = await uidDe(carla)
    afirmar((await registroNaNuvem(uid)) !== null, 'os registros da Carla deveriam estar na nuvem antes de apagar')

    await menu(carla, 'Configurações')
    await carla.getByRole('heading', { name: 'Privacidade' }).scrollIntoViewIfNeeded()
    await capturar(carla, '14-conta')
    const confirmar = await pedirParaApagar(carla)
    await capturarAviso(carla, '14-apagar')
    // com o Google demorando, Esc não fecha a janela e o botão não aceita outro clique
    await carla.route('**/accounts:signInWithIdp*', async (r) => {
      await new Promise((ok) => setTimeout(ok, 1500))
      await r.continue()
    })
    await confirmar.click()
    await carla.getByRole('button', { name: 'Esperando o Google…' }).waitFor()
    await carla.keyboard.press('Escape')
    afirmar(await janelaDeApagar(carla).isVisible(), 'Esc fechou a janela no meio')
    afirmar(await carla.getByRole('button', { name: 'Esperando o Google…' }).isDisabled(), 'dá para clicar duas vezes')
    await titulo(carla, 'Seus dados foram apagados')
    await capturarAviso(carla, '14-apagado')

    await aba(outra, 'visible')
    await titulo(outra, 'Seus dados foram apagados')
    await outra.getByText(/Você apagou os dados de .*, em outro aparelho/).waitFor()
    await capturarAviso(outra, '14-apagado-em-outro')
    for (const p of [carla, outra]) {
      const sobrou = await sobrasDe(p, uid)
      afirmar(sobrou.length === 0, `sobrou neste navegador: ${sobrou.join(', ')}`)
    }
    afirmar((await registroNaNuvem(uid)) === null, 'o registro continua na nuvem')
    await atualizarPessoas()
    await grupo('Liberadas', 1)
    perdoar(antes, APAGADO)
  })

  await parada('privacidade: Carla entra de novo, espera a liberação e começa do zero', async () => {
    await botao(carla, 'Ir para a entrada')
    await entrarComo(carla, 'Carla Exemplo')
    await titulo(carla, 'Aguardando liberação')
    await capturarAviso(carla, '14-aguardando')
    await atualizarPessoas()
    await acaoDaAna('Liberar Carla Exemplo')
    await grupo('Liberadas', 2)
    await conferirDeNovo(carla)
    await concluirComeco(carla)
    afirmar((await registros(carla)).length === 0, 'os registros antigos voltaram')
  })

  await parada('privacidade: o login que não se apagou deixa "Falta terminar", e recarregar termina', async () => {
    const antes = consoleErros.length
    await carla.unroute('**/accounts:signInWithIdp*')
    await carla.route('**/accounts:delete*', (r) => r.abort())
    await menu(carla, 'Configurações')
    await (await pedirParaApagar(carla)).click()
    await titulo(carla, 'Falta terminar de apagar')
    await capturarAviso(carla, '14-falta-terminar')
    await carla.unroute('**/accounts:delete*')
    await carla.reload()
    await titulo(carla, 'Seus dados foram apagados')
    await carla.getByText('Os registros, o cadastro e o login foram apagados do app e deste aparelho.').waitFor()
    await atualizarPessoas()
    await grupo('Liberadas', 1)
    perdoar(antes, APAGADO)
  })

  await parada('privacidade: bloqueado, Bruno apaga os registros e continua bloqueado', async () => {
    const antes = consoleErros.length
    const limpo = (await novoNavegador()).page
    await entrarComo(limpo, 'Bruno Exemplo')
    await abrirAqui(limpo)
    const uid = await uidDe(limpo)
    await acaoDaAna('Bloquear Bruno Exemplo')
    await confirmarDaAna('Bloquear')
    await grupo('Bloqueadas', 1)
    await limpo.evaluate(() => dispatchEvent(new Event('online')))
    await titulo(limpo, 'Acesso bloqueado')
    await capturarAviso(limpo, '14-bloqueado')
    await (await pedirParaApagar(limpo)).click()
    const apagou = () => limpo.getByText(/Você apagou os seus registros em \d\d\/\d\d\/\d{4}\./).waitFor({ timeout: 30_000 })
    await apagou()
    await capturarAviso(limpo, '14-bloqueado-apagado')
    await limpo.reload()
    await titulo(limpo, 'Acesso bloqueado')
    await apagou()
    afirmar((await limpo.getByRole('button', { name: 'Apagar meus dados' }).count()) === 0, 'ainda oferece apagar o que já foi apagado')
    afirmar((await registroNaNuvem(uid)) === null, 'o registro continua na nuvem')
    await atualizarPessoas()
    await grupo('Bloqueadas', 1)
    perdoar(antes, APAGADO)
  })

  await parada('privacidade: Ana apaga, registra de novo, e nem recarregar, nem sair, nem uma cópia velha desfazem', async () => {
    const antes = consoleErros.length
    // as fotos trocam o tema dela, e essa mudança sobe sozinha só depois de um tempo: sem enviar agora, seria outro lado (6.28)
    await salvar(ana)
    // um navegador que fica fechado, com a cópia de antes
    const velho = await novoNavegador()
    await entrarComo(velho.page, 'Ana Exemplo')
    await abrirAqui(velho.page)
    await bateria(velho.page, 21)
    await salvar(velho.page)
    await velho.page.close()
    // e outro que fica aberto o tempo todo
    const aberta = (await novoNavegador()).page
    await entrarComo(aberta, 'Ana Exemplo')
    await abrirAqui(aberta)
    afirmar((await baterias(aberta)).split(',').includes('21'), 'a bateria não chegou ao navegador aberto')

    await ana.reload()
    await abrirAqui(ana)
    afirmar((await baterias(ana)).split(',').includes('21'), 'a bateria do outro navegador não chegou')
    await menu(ana, 'Configurações')
    await (await pedirParaApagar(ana)).click()
    await concluirComeco(ana)
    afirmar((await registros(ana)).length === 0, 'os registros da Ana continuam')
    await bateria(ana, 17)
    await salvar(ana)
    await ana.reload()
    await esperarApp(ana)
    afirmar((await baterias(ana)) === '17', `depois de recarregar: ${await baterias(ana)}`)
    await sairDaConta(ana)
    await entrarComo(ana, 'Ana Exemplo')
    await esperarApp(ana)
    afirmar((await baterias(ana)) === '17', `depois de sair e entrar: ${await baterias(ana)}`)
    await menu(ana, 'Administração')
    await acaoDaAna('Pessoas')
    await grupo('Bloqueadas', 1)

    const naNuvem = JSON.stringify((await registroNaNuvem(await uidDe(ana))).fields.concursos)
    await aba(aberta, 'visible')
    // o app antigo fecha, a cópia dele some, e só então ele volta a perguntar
    await titulo(aberta, 'O DelogoCon está aberto em outro aparelho')
    await abrirAqui(aberta)
    afirmar(JSON.stringify((await registroNaNuvem(await uidDe(ana))).fields.concursos) === naNuvem, 'o navegador aberto mexeu nos registros da nuvem')
    afirmar((await baterias(aberta)) === '17', `o navegador aberto trouxe de volta o que foi apagado: ${await baterias(aberta)}`)

    const volta = await velho.contexto.newPage()
    vigiar(volta)
    await volta.goto(base)
    await abrirAqui(volta)
    afirmar((await baterias(volta)) === '17', `a cópia velha voltou: ${await baterias(volta)}`)
    perdoar(antes, APAGADO)
  })

  // ---------- o baralho do Anki (6.36), com uma pessoa própria ----------
  parte('baralho')
  let davi = null
  let assunto = null
  await parada('baralho: Davi importa um .apkg inventado, estuda o assunto e responde os três tipos', async () => {
    davi = (await novoNavegador()).page
    await entrarComo(davi, 'Davi Exemplo')
    await titulo(davi, 'Aguardando liberação')
    await menu(ana, 'Administração')
    await atualizarPessoas()
    await acaoDaAna('Liberar Davi Exemplo')
    await conferirDeNovo(davi)
    await concluirComeco(davi)
    assunto = await assuntoDoEdital(davi)
    await abrirArena(davi)
    await importarBaralho(davi, assunto, {
      aoConferir: () => capturar(davi, '16-baralho-conferencia')
    })
    await davi.waitForFunction(() => window.pf.baralhoAnki.situacao().baralhos[0]?.fase === 'guardado', null, { timeout: 60_000 })
    await salvar(davi)
    await aba(davi, 'visible')
    await pf(davi, 'bateriaRegistrar', { disciplinaId: assunto.materia.id, topicoId: assunto.topico.id, certas: 8, erradas: 1, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 1 }, duracaoMin: 10, iniciadaEm: new Date(Date.now() - 20 * 60_000).toISOString() })
    await modoDaArena(davi, 'Revisão do dia')
    await responderOsTres(davi)
    await cardAtual(davi).getByText('Afirmativa inventada quatro.').waitFor()
    await tirarDaFila(davi, 'Afirmativa inventada quatro.')
    await cardAtual(davi).getByText('Afirmativa inventada cinco.').waitFor()
    await imagemDoCard(davi)
    await capturar(davi, '16-baralho-revisao')
  })

  await parada('baralho: a estatística é só dos cards, e o card tirado aparece em Fora da fila', async () => {
    await modoDaArena(davi, 'Estatística')
    await davi.getByRole('heading', { name: 'Acerto nos cards' }).waitFor()
    const e = await pf(davi, 'arenaEstatistica', 7)
    afirmar(e.contas.respostas === 3 && e.cards.foraDaFila === 1 && e.cards.noBaralho === 5, `estatística: ${JSON.stringify([e.contas, e.cards])}`)
    await capturar(davi, '16-baralho-estatistica')
    await modoDaArena(davi, 'Cards')
    await davi.getByRole('tab', { name: /^Fora da fila/ }).click()
    await davi.getByText('Afirmativa inventada quatro.').first().waitFor()
    await capturar(davi, '16-baralho-fora-da-fila')
  })

  await parada('baralho: recarregado sem a nuvem, a revisão e a imagem continuam', async () => {
    const antes = consoleErros.length
    await salvar(davi)
    await aba(davi, 'visible')
    await semRede(davi)
    await davi.reload()
    await abrirAqui(davi)
    await abrirArena(davi)
    await imagemDoCard(davi)
    await comRede(davi)
    await aba(davi, 'visible')
    await salvar(davi)
    perdoar(antes, SEM_REDE)
  })

  await parada('baralho: no segundo aparelho ele chega, com a imagem; Apagar meus dados limpa as vagas', async () => {
    const antes = consoleErros.length
    const outro = (await novoNavegador()).page
    await entrarComo(outro, 'Davi Exemplo')
    await abrirAqui(outro)
    await abrirArena(outro)
    await imagemDoCard(outro)
    await capturar(outro, '16-baralho-outro-aparelho')
    const uid = await uidDe(outro)
    const tinha = await baralhoNaNuvem(uid)
    afirmar(tinha.indice && tinha.vaga, 'o baralho deveria estar na nuvem')
    await menu(outro, 'Configurações')
    await (await pedirParaApagar(outro)).click()
    await titulo(outro, 'Seus dados foram apagados')
    const sobrou = await baralhoNaNuvem(uid)
    afirmar(!sobrou.indice && !sobrou.vaga, `sobrou na nuvem: índice ${!!sobrou.indice}, vaga ${!!sobrou.vaga}`)
    afirmar((await sobrasDe(outro, uid)).length === 0, 'sobrou baralho neste navegador')
    perdoar(antes, APAGADO)
  })

  parte(null)
  await cobrarAlinhamento()
  await parada('nenhum erro no console e nenhuma chamada a outro endereço', async () => {
    afirmar(consoleErros.length === 0, `erros no console: ${consoleErros.slice(0, 3).join(' | ')}`)
    afirmar(pedidosDeFora.length === 0, `chamadas para fora: ${pedidosDeFora.slice(0, 3).join(', ')}`)
  })

  await navegador.close()
} finally {
  servidor.kill()
  await google.fechar()
}

encerrar(capturas)
