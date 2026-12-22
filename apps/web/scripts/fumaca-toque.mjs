// Fumaça do toque (SPEC 4.18 e 11): o app no celular e no tablet, simulados, com toque, num Chrome (ou Edge, com CANAL=msedge).
// Roda dentro de `firebase emulators:exec` (`pnpm --filter @pf/web fumaca:toque`). Capturas em docs/design/capturas/toque/.
import { chromium } from '@playwright/test'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { contrastesBaixos } from '../../desktop/scripts/contraste.mjs'
import { PESSOAS_DE_TESTE } from '../src/acesso/pessoas-de-teste.ts'
import { afirmar, base, canal, concluirComeco, consoleErros, construirEmulador, encerrar, esperarApp, parada, pedidosDeFora, pf, raiz, servir, vigiar, vigiarRede } from './apoio-fumaca.mjs'
import { medirToque } from './medir-toque.mjs'
import { semear } from './semear.mjs'

const capturas = join(raiz, '..', '..', 'docs', 'design', 'capturas', 'toque')
mkdirSync(capturas, { recursive: true })

/** Uma pessoa por aparelho: cada um tem os seus registros, e um não toma a vez do outro na nuvem. */
const APARELHOS = [
  { nome: 'celular', formato: 'celular', viewport: { width: 390, height: 844 }, pessoa: 'Ana Exemplo' },
  { nome: 'tablet em pé', formato: 'tablet', viewport: { width: 820, height: 1180 }, pessoa: 'Bruno Exemplo' },
  { nome: 'tablet deitado', formato: 'tablet', viewport: { width: 1180, height: 820 }, pessoa: 'Carla Exemplo' }
]

await construirEmulador()
await semear(PESSOAS_DE_TESTE)

// Quem grava as datas é o worker. Para nascer uma avaliação, o primeiro cronograma tem de ter começado há dez
// dias: só no primeiro carregamento o worker recebe o relógio atrasado (a mesma função da fumaça do Windows).
const { deslocarRelogio } = createRequire(import.meta.url)('../../desktop/scripts/relogio-fumaca.cjs')
const assets = join(raiz, 'dist-emulador', 'assets')
const worker = readdirSync(assets)
  .filter((f) => f.endsWith('.js'))
  .map((f) => readFileSync(join(assets, f), 'utf8').match(/new Worker\(new URL\([`'"]\/assets\/([^`'"]+)/)?.[1])
  .find(Boolean)
if (!worker) throw new Error('não achei o arquivo do worker no pacote')
const DESVIO = -10 * 86_400_000
const atrasarWorker = async (rota) => {
  const resposta = await rota.fetch()
  await rota.fulfill({ response: resposta, body: `;(${deslocarRelogio})(${DESVIO});\n${await resposta.text()}` })
}

const servidor = await servir()
try {
  const navegador = await chromium.launch({ channel: canal })

  async function abrirNavegador(viewport, toque, atrasado = toque) {
    const contexto = await navegador.newContext({ viewport, isMobile: toque, hasTouch: toque, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    vigiarRede(contexto)
    if (atrasado) await contexto.route(`**/assets/${worker}`, atrasarWorker)
    const page = await contexto.newPage()
    vigiar(page)
    await page.goto(base)
    return page
  }
  const formato = (page) => page.evaluate(() => document.documentElement.dataset.formato)
  /** Espera a animação de entrada antes de fotografar. */
  const foto = async (page, nome) => {
    await page.waitForTimeout(450)
    await page.screenshot({ path: join(capturas, `${nome.replaceAll(' ', '-')}.png`) })
  }

  const paginas = []
  for (const a of APARELHOS) {
    await parada(`${a.nome}: entra, conclui o começo e o formato é ${a.formato}`, async () => {
      const page = await abrirNavegador(a.viewport, true)
      paginas.push({ ...a, page })
      await page.getByRole('button', { name: `Entrar como ${a.pessoa}` }).click({ timeout: 30_000 })
      const disciplinas = await concluirComeco(page)
      const plano = { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.slice(0, 4).map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 14 }
      await pf(page, 'planejamentoCriar', plano) // com o worker dez dias atrás
      await page.context().unroute(`**/assets/${worker}`)
      await page.reload()
      await esperarApp(page)
      await pf(page, 'tempoRegistrar', { disciplinaId: disciplinas[0].id, duracaoMin: 90, iniciadaEm: new Date(Date.now() - 5 * 86_400_000).toISOString(), tipo: 'teoria' })
      await pf(page, 'planejamentoCriar', plano) // fecha o primeiro, e o Coruja o avalia
      afirmar((await pf(page, 'avaliacaoListar')).length === 1, 'a avaliação do cronograma fechado não nasceu')
      await page.reload()
      await esperarApp(page)
      afirmar((await formato(page)) === a.formato, `formato: ${await formato(page)}`)
      // com menos de 16 px, o iPhone dá zoom na página ao tocar no campo
      await page.keyboard.press('Control+b')
      const campo = page.locator('main input, main select').first()
      await campo.waitFor()
      const letra = await campo.evaluate((e) => getComputedStyle(e).fontSize)
      afirmar(letra === '16px', `campo sem zoom: letra de ${letra}`)
    })
  }

  const NAVEGACAO = 'nav[aria-label="Navegação principal"]'
  const BARRA = {
    celular: ['Hoje', 'Cronograma', 'Registrar', 'Painéis', 'Mais'],
    tablet: ['Hoje', 'Cronograma', 'Cronômetro', 'Cards', 'Painéis', 'Registrar', 'Mais']
  }
  const nav = (page) => page.getByRole('navigation', { name: 'Navegação principal' })
  const tocarNaBarra = (page, nome) => nav(page).getByRole('button', { name: nome, exact: true }).tap()
  /** Pela barra ou pelo trilho; o que não está neles, pelo Mais. */
  async function irPara(page, nome) {
    if (await nav(page).getByRole('button', { name: nome, exact: true }).count()) return tocarNaBarra(page, nome)
    await tocarNaBarra(page, 'Mais')
    await page.locator('main').getByRole('button', { name: nome, exact: true }).tap()
  }
  const aceso = (page) => nav(page).locator('[aria-current="page"]').innerText().then((t) => t.trim())
  const titulo = (page, nome) => page.locator('main').getByRole('heading', { name: nome, exact: true }).waitFor()
  const folha = (page) => page.getByRole('dialog', { name: 'O que registrar?' })
  async function alvos(page, onde) {
    const { pequenos } = await page.evaluate(medirToque, { onde })
    afirmar(pequenos.length === 0, `alvos pequenos em ${onde}: ${pequenos.join('; ')}`)
  }
  async function registrar(page, o) {
    await tocarNaBarra(page, 'Registrar')
    await folha(page).getByRole('button', { name: o }).tap()
  }

  for (const { nome, formato: f, page } of paginas) {
    await parada(`${nome}: a navegação tem os itens certos e toda tela se alcança`, async () => {
      await irPara(page, 'Hoje')
      await titulo(page, 'Ordem do dia')
      const itens = (await nav(page).getByRole('button').allInnerTexts()).map((t) => t.trim())
      afirmar(itens.join() === BARRA[f].join(), `itens: ${itens.join(', ')}`)
      afirmar((await aceso(page)) === 'Hoje', `aceso: ${await aceso(page)}`)
      await irPara(page, 'Caderno de erros')
      afirmar((await aceso(page)) === 'Mais', `no caderno, aceso: ${await aceso(page)}`)
      await alvos(page, NAVEGACAO)
      await alvos(page, '[data-barra-topo]')

      await tocarNaBarra(page, 'Registrar')
      await folha(page).waitFor()
      await alvos(page, '[role=dialog]')
      await foto(page, `registrar-${nome}`)
      await folha(page).getByRole('button', { name: 'Bateria de questões' }).tap()
      await titulo(page, 'Registrar bateria')
      afirmar((await aceso(page)) === 'Registrar', `na bateria, aceso: ${await aceso(page)}`)
      await registrar(page, 'Tempo de estudo')
      await page.getByRole('dialog', { name: 'Registrar estudo manual' }).waitFor()
      await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).tap()
      await registrar(page, 'Placar de simulado')
      await titulo(page, 'Lançar placar do simulado')
      await irPara(page, 'Hoje')
      await foto(page, `hoje-${nome}`)
      await tocarNaBarra(page, 'Mais')
      await titulo(page, 'Mais')
      await alvos(page, 'main')
      await foto(page, `mais-${nome}`)
      await irPara(page, 'Hoje')
    })

    await parada(`${nome}: girar o aparelho não perde o que foi digitado, e o aviso não cobre a navegação`, async () => {
      const antes = page.viewportSize()
      await registrar(page, 'Bateria de questões')
      await page.locator('#campo-C').fill('7')
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForFunction(() => document.documentElement.dataset.formato === 'tablet')
      // o celular deitado usa o trilho, que rola: Mais continua ao alcance
      await nav(page).getByRole('button', { name: 'Mais', exact: true }).scrollIntoViewIfNeeded()
      const mais = await nav(page).getByRole('button', { name: 'Mais', exact: true }).boundingBox()
      afirmar(mais.y + mais.height <= 390, `Mais fora da tela deitada: ${JSON.stringify(mais)}`)
      afirmar((await page.locator('#campo-C').inputValue()) === '7', 'deitado, o campo perdeu o que foi digitado')
      await page.setViewportSize(antes)
      await page.waitForFunction((f) => document.documentElement.dataset.formato === f, f)
      afirmar((await page.locator('#campo-C').inputValue()) === '7', 'de volta, o campo perdeu o que foi digitado')

      // o registro manual é uma janela: também não se perde ao girar
      await registrar(page, 'Tempo de estudo')
      const duracao = page.getByRole('dialog').locator('input[type=number]')
      await duracao.fill('47')
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForFunction(() => document.documentElement.dataset.formato === 'tablet')
      await page.setViewportSize(antes)
      afirmar((await duracao.inputValue()) === '47', 'o registro manual perdeu a duração ao girar')
      await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).tap()

      await page.getByRole('button', { name: 'Salvar bateria' }).tap()
      const aviso = page.getByRole('status').filter({ hasText: 'salva' })
      await aviso.waitFor()
      await page.waitForTimeout(600) // o aviso entra deslizando
      const [a, b] = [await aviso.boundingBox(), await nav(page).boundingBox()]
      const limite = f === 'celular' ? b.y : antes.height
      afirmar(a.y + a.height <= limite + 0.5 && a.x >= 0 && a.x + a.width <= antes.width, `aviso ${JSON.stringify(a)} passa de ${limite}`)
    })
  }

  /** Janela por cima: a tela inteira no celular, sem alvo pequeno nem texto cortado. */
  async function telaCheia(page, janela, nome) {
    await page.waitForTimeout(450) // a janela entra animada
    const caixa = await janela.boundingBox()
    const { width, height } = page.viewportSize()
    afirmar(Math.abs(caixa.width - width) < 1 && Math.abs(caixa.height - height) < 1, `${nome}: a janela mede ${caixa.width}×${caixa.height}, e a tela ${width}×${height}`)
    const { pequenos, cortados, sobra } = await page.evaluate(medirToque)
    afirmar(pequenos.length === 0, `${nome}: alvos pequenos: ${pequenos.join('; ')}`)
    afirmar(cortados.length === 0 && sobra <= 0, `${nome}: cortado (sobra ${sobra}): ${cortados.join('; ')}`)
    await foto(page, `janela-${nome}`)
  }
  const visao = (page, nome) => page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: nome, exact: true }).tap()

  const QUATRO = ['escuro', 'claro'].flatMap((tema) => ['amarelo', 'azul'].map((cor) => ({ tema, cor })))
  /** As medidas das telas ajustadas: sem rolar para o lado, alvos de 44 px, nada cortado e contraste nos quatro temas. */
  async function medir(page, nome) {
    await page.waitForTimeout(450) // a tela entra animada
    const { sobra, pequenos, cortados } = await page.evaluate(medirToque)
    const antes = await page.evaluate(() => ({ ...document.documentElement.dataset }))
    const fracos = []
    for (const a of QUATRO) {
      await page.evaluate((a) => Object.assign(document.documentElement.dataset, a), a)
      for (const r of await page.evaluate(contrastesBaixos, { cor: a.cor })) fracos.push(`${a.tema} ${a.cor}: ${r}`)
      await page.evaluate((a) => Object.assign(document.documentElement.dataset, a), a)
      await page.screenshot({ path: join(capturas, `${nome.replaceAll(' ', '-')}-${a.tema}-${a.cor}.png`) })
    }
    // a tela rola por dentro: a janela alta mostra o que fica abaixo da dobra
    const janela = page.viewportSize()
    await page.setViewportSize({ width: janela.width, height: 2200 })
    await page.screenshot({ path: join(capturas, `${nome.replaceAll(' ', '-')}-inteira.png`) })
    await page.setViewportSize(janela)
    await page.evaluate((v) => {
      document.documentElement.dataset.tema = v.tema
      if (v.cor) document.documentElement.dataset.cor = v.cor
      else delete document.documentElement.dataset.cor
    }, antes)
    const ruins = [
      sobra > 0 && `rola ${sobra} px para o lado`,
      pequenos.length && `alvos pequenos: ${pequenos.join('; ')}`,
      cortados.length && `cortados: ${cortados.join('; ')}`,
      fracos.length && `contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`
    ].filter(Boolean)
    afirmar(ruins.length === 0, `${nome}: ${ruins.join(' | ')}`)
  }
  /** Amanhã no fuso do app, como o campo de data pede (AAAA-MM-DD). */
  const amanha = (page) => page.evaluate(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(Date.now() + 86_400_000))

  await parada('celular: voltar fecha o que está aberto, e as janelas ocupam a tela', async () => {
    const { page } = paginas[0]
    const sumiu = (l) => l.waitFor({ state: 'detached', timeout: 5_000 })
    await irPara(page, 'Cronograma')
    await visao(page, 'Dia')
    await page.getByRole('button', { name: /^Abrir o card:/ }).first().tap()
    const card = page.getByRole('dialog', { name: /^Card:/ })
    await card.waitFor()
    await telaCheia(page, card, 'card')
    await page.goBack()
    await sumiu(card)
    await titulo(page, 'Cronograma de estudo')
    await page.goBack()
    await titulo(page, 'Ordem do dia')

    await tocarNaBarra(page, 'Registrar')
    await folha(page).waitFor()
    await page.goBack()
    await sumiu(folha(page))

    await registrar(page, 'Tempo de estudo')
    const manual = page.getByRole('dialog', { name: 'Registrar estudo manual' })
    await manual.waitFor()
    await telaCheia(page, manual, 'estudo-manual')
    await page.goBack()
    await sumiu(manual)
    await titulo(page, 'Ordem do dia')

    await page.getByRole('button', { name: /^Concurso:/ }).tap()
    const perfis = page.getByRole('dialog', { name: 'Trocar de perfil' })
    await perfis.waitFor()
    await page.goBack()
    await sumiu(perfis)

    await irPara(page, 'Mais')
    await page.locator('main').getByRole('button', { name: 'Buscar' }).tap()
    const busca = page.getByRole('dialog', { name: 'Paleta de comandos' })
    await busca.waitFor()
    await page.goBack()
    await sumiu(busca)
    await titulo(page, 'Mais')

    // fechar pelo botão gasta a entrada: o voltar seguinte ainda leva ao Hoje
    await registrar(page, 'Tempo de estudo')
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).tap()
    await sumiu(manual)
    await page.goBack()
    await titulo(page, 'Ordem do dia')
  })

  for (const { nome, page, viewport } of paginas.slice(1)) {
    const emPe = viewport.width < 1000
    await parada(`${nome}: o card abre ${emPe ? 'numa janela' : 'ao lado'}, e o voltar o fecha`, async () => {
      await irPara(page, 'Cronograma')
      await visao(page, 'Dia')
      await page.getByRole('button', { name: /^Abrir o card:/ }).first().tap()
      const card = emPe ? page.getByRole('dialog', { name: /^Card:/ }) : page.getByRole('complementary', { name: /^Card:/ })
      await card.waitFor()
      afirmar((await page.getByRole('dialog').count()) === (emPe ? 1 : 0), 'janelas abertas')
      await foto(page, `card-${nome}`)
      await page.goBack()
      await card.waitFor({ state: 'detached', timeout: 5_000 })
      await titulo(page, 'Cronograma de estudo')
      await page.goBack()
      await titulo(page, 'Ordem do dia')
    })
  }

  for (const { nome, formato: f, page, viewport } of paginas) {
    const deitado = f === 'tablet' && viewport.width >= 1000
    await parada(`${nome}: Hoje cabe na tela, e um bloco se marca como feito`, async () => {
      const { disciplinas } = await pf(page, 'editalLer')
      await pf(page, 'cardCriar', { tipo: 'pergunta_resposta', disciplinaId: disciplinas[0].id, frente: 'Pergunta de teste', verso: 'Resposta de teste' })
      await irPara(page, 'Cronograma')
      await irPara(page, 'Hoje')
      await titulo(page, 'Ordem do dia')
      const revisar = page.getByRole('button', { name: /cards? para revisar$/ })
      await revisar.waitFor({ timeout: 10_000 })
      afirmar(!(await page.locator('main kbd').first().isVisible()), 'a dica da tecla Enter aparece numa tela de toque')
      await medir(page, `hoje ${nome}`)
      if (f === 'celular') {
        const iniciar = await page.getByRole('button', { name: /Iniciar missão|Voltar ao bloco/ }).boundingBox()
        afirmar(iniciar.width >= viewport.width - 40, `Iniciar missão com ${Math.round(iniciar.width)} px, não a largura toda`)
        const bloco = await page.locator('main ol li').last().boundingBox()
        const soma = await page.locator('main').getByText(/de \d+ blocos? feitos?$/).boundingBox()
        afirmar(soma.y >= bloco.y + bloco.height, 'a contagem de blocos fica ao lado da lista, não embaixo')
      }
      await revisar.tap()
      await titulo(page, 'Revisão do dia')
      await irPara(page, 'Hoje')
      const contagem = page.locator('main').getByText(/de \d+ blocos? feitos?$/)
      const antes = await contagem.innerText()
      await page.getByRole('button', { name: /^Marcar como feito:/ }).first().tap()
      await page.waitForFunction((t) => [...document.querySelectorAll('main p')].some((p) => /blocos? feitos?$/.test(p.innerText) && p.innerText !== t), antes, { timeout: 10_000 })
    })

    await parada(`${nome}: Cronograma abre em ${deitado ? 'Semana' : 'Dia'}, cabe na tela em cada visão, e um estudo muda de dia sem arrastar`, async () => {
      await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('cronograma-visao')).forEach((k) => localStorage.removeItem(k)))
      await irPara(page, 'Cronograma')
      await titulo(page, 'Cronograma de estudo')
      const aberta = page.getByRole('group', { name: 'Visão' }).locator('[aria-pressed="true"]')
      afirmar((await aberta.innerText()).trim().toLowerCase() === (deitado ? 'semana' : 'dia'), `abriu em ${await aberta.innerText()}`)
      for (const v of ['Mês', 'Semana', 'Dia', 'Prioridades']) {
        await visao(page, v)
        await medir(page, `cronograma ${v} ${nome}`)
        if (v === 'Semana') {
          const escondido = await page.locator('.cal-sem').evaluate((e) => e.scrollWidth - e.clientWidth)
          afirmar(escondido <= 0, `a semana rola ${escondido} px para o lado`)
        }
      }
      await visao(page, 'Dia')
      afirmar((await page.locator('[draggable="true"]').count()) === 0, 'há o que arrastar numa tela de toque')

      const pendente = page.locator('button.cal-linha', { hasText: 'previsto' }).first()
      const nomeDoCard = (await pendente.getAttribute('aria-label')).replace('Abrir o card: ', '')
      await pendente.tap()
      const card = page.getByRole(f === 'tablet' && deitado ? 'complementary' : 'dialog', { name: /^Card:/ })
      const dia = await amanha(page)
      await card.locator('input[type=date]').fill(dia)
      await card.getByRole('button', { name: /^Mover .* para / }).tap()
      await page.waitForTimeout(600)
      await page.goBack()
      await card.waitFor({ state: 'detached', timeout: 5_000 })
      const tira = page.getByRole('group', { name: 'Dias da semana' })
      const botaoDeAmanha = tira.getByRole('button', { name: new RegExp(`${dia.slice(8)}/${dia.slice(5, 7)}`) })
      await botaoDeAmanha.tap()
      await page.getByRole('button', { name: `Abrir o card: ${nomeDoCard}` }).first().waitFor({ timeout: 10_000 })
      await medir(page, `cronograma amanhã ${nome}`)
    })
  }

  for (const { nome, formato: f, page, viewport } of paginas) {
    const aviso = (texto) => page.getByRole('status').filter({ hasText: texto }).first().waitFor({ timeout: 10_000 })
    const semDicaDeTecla = async () => afirmar((await page.locator('main kbd').filter({ visible: true }).count()) === 0, 'há dica de tecla numa tela de toque')

    await parada(`${nome}: o cronômetro conta fora da tela, volta pelo tempo no alto, pausa e conclui`, async () => {
      await irPara(page, 'Hoje')
      await page.getByRole('button', { name: /Iniciar missão|Voltar ao bloco/ }).tap()
      const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
      await bloco.getByText('Teoria', { exact: true }).tap()
      await bloco.getByRole('checkbox', { name: /abrir o registro de bateria/ }).uncheck()
      await bloco.getByRole('button', { name: 'Iniciar', exact: true }).tap()
      await page.waitForTimeout(3000)
      await irPara(page, 'Hoje')
      await page.locator('[data-barra-topo]').getByRole('button', { name: 'Tempo do bloco: abrir o cronômetro' }).tap()
      const tempo = await bloco.getByRole('img').getAttribute('aria-label')
      afirmar(!tempo.startsWith('00:00') && !tempo.startsWith('00:01'), `o relógio não seguiu contando: ${tempo}`)
      await medir(page, `cronometro ${nome}`)
      await semDicaDeTecla()
      const relogio = await bloco.getByRole('img').boundingBox()
      afirmar(relogio.width <= 300.5, `relógio com ${Math.round(relogio.width)} px`)
      if (f === 'celular') {
        for (const b of ['Pausar', 'Concluir bloco']) {
          const caixa = await bloco.getByRole('button', { name: b }).boundingBox()
          afirmar(caixa.width >= viewport.width - 80, `${b} com ${Math.round(caixa.width)} px, não a largura toda`)
        }
      }
      // um minuto a mais: menos que isso o bloco não se registra
      await page.evaluate(() => {
        const agora = Date.now.bind(Date)
        window.__agora = Date.now
        Date.now = () => agora() + 61_000
      })
      await bloco.getByRole('button', { name: 'Pausar' }).tap()
      await bloco.getByRole('button', { name: 'Concluir bloco' }).tap()
      await aviso('registrados')
      await page.evaluate(() => (Date.now = window.__agora))
    })

    await parada(`${nome}: a bateria mostra o resultado antes de salvar, salva no fim e aparece no Histórico`, async () => {
      await registrar(page, 'Bateria de questões')
      await titulo(page, 'Registrar bateria')
      await page.locator('#campo-C').fill('22')
      await page.locator('#campo-E').fill('5')
      await page.locator('#campo-B').fill('3')
      const causas = page.getByRole('group', { name: 'Por que você errou?' })
      const mais = causas.getByRole('button', { name: /^Aumentar / })
      for (let k = 0; k < 3; k++) await mais.nth(0).tap()
      for (let k = 0; k < 2; k++) await mais.nth(1).tap()
      await causas.getByText('5 de 5 classificadas').waitFor()
      const salvar = page.getByRole('button', { name: 'Salvar bateria' })
      const [c, b] = [await causas.boundingBox(), await salvar.boundingBox()]
      if (f === 'celular') afirmar(b.y >= c.y + c.height && b.width >= viewport.width - 80, `Salvar bateria fora do fim ou estreito: ${JSON.stringify(b)}`)
      await page.locator('main').getByText('17', { exact: true }).waitFor()
      await medir(page, `bateria ${nome}`)
      await semDicaDeTecla()
      await salvar.tap()
      await aviso('salva')
      const deHoje = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Baterias de hoje' }) })
      await deHoje.getByText('Certo ou Errado').first().waitFor({ timeout: 10_000 })
      await irPara(page, 'Histórico')
      await page.locator('main').getByText(/C 22 · E 5 · B 3/).first().waitFor({ timeout: 10_000 })
    })

    await parada(`${nome}: o tempo de estudo se lança por Registrar`, async () => {
      await irPara(page, 'Hoje')
      await registrar(page, 'Tempo de estudo')
      const janela = page.getByRole('dialog', { name: 'Registrar estudo manual' })
      await janela.locator('input[type=number]').fill('45')
      await medir(page, `estudo manual ${nome}`)
      await janela.getByRole('button', { name: 'Lançar estudo' }).tap()
      await aviso('45 min lançado')
      await janela.waitFor({ state: 'detached' })
    })

    await parada(`${nome}: o simulado se lança com duas matérias, salva no fim e entra na lista`, async () => {
      await registrar(page, 'Placar de simulado')
      await titulo(page, 'Lançar placar do simulado')
      const rotulo = `Simulado do ${nome}`
      await page.locator('main input[type=text]').fill(rotulo)
      await page.locator('main input[type=date]').fill(await amanha(page).then(() => page.locator('main input[type=date]').inputValue()))
      const certas = page.locator('main input[aria-label^="Certas em "]')
      await certas.nth(0).fill('10')
      await page.locator('main input[aria-label^="Erradas em "]').nth(0).fill('2')
      await certas.nth(1).fill('8')
      await page.locator('main button[aria-label^="Aumentar Em branco em "], main input[aria-label^="Em branco em "]').first().waitFor()
      await page.locator('main input[aria-label^="Em branco em "]').nth(1).fill('1')
      afirmar((await page.locator('main table').filter({ visible: true }).count()) === (f === 'celular' ? 0 : 1), 'a tabela do placar não bate com o formato')
      await medir(page, `simulado ${nome}`)
      await semDicaDeTecla()
      const salvar = page.getByRole('button', { name: 'Salvar simulado' })
      const ultimo = await certas.last().boundingBox()
      afirmar((await salvar.boundingBox()).y > ultimo.y, 'Salvar simulado está no alto, não no fim')
      await salvar.tap()
      await aviso('salvo')
      // o primeiro simulado rende uma conquista, numa janela: o voltar a fecha
      const conquista = page.getByRole('dialog').first()
      await conquista.waitFor({ timeout: 3000 }).catch(() => {})
      for (let k = 0; k < 4 && (await conquista.count()); k++) {
        await page.goBack()
        await page.waitForTimeout(300)
      }
      afirmar((await page.getByRole('dialog').count()) === 0, 'a conquista não fecha pelo voltar')
      await page.locator('main').getByText(rotulo, { exact: true }).waitFor({ timeout: 10_000 })
    })
  }

  for (const { nome, formato: f, page, viewport } of paginas) {
    await parada(`${nome}: um card se cria, se revisa com as notas no pé, e vem o próximo`, async () => {
      await irPara(page, f === 'celular' ? 'Arena de flashcards' : 'Cards')
      await titulo(page, 'Revisão do dia')
      const modo = page.getByRole('group', { name: 'Modo da Arena' })
      await modo.getByRole('button', { name: 'Cards' }).tap()
      const novo = page.getByRole('region', { name: 'Novo card' })
      await novo.getByRole('button', { name: 'Pergunta e resposta' }).tap()
      await novo.locator('textarea').nth(0).fill(`Pergunta do ${nome}`)
      await novo.locator('textarea').nth(1).fill('Resposta do card')
      await medir(page, `cards ${nome}`)
      await novo.getByRole('button', { name: 'Salvar card' }).tap()
      await page.locator('main').getByText(`Pergunta do ${nome}`).first().waitFor({ timeout: 10_000 })

      await modo.getByRole('button', { name: 'Revisar' }).tap()
      const card = page.getByRole('region', { name: 'Card atual' })
      const frente = card.locator('p').first()
      await frente.waitFor({ timeout: 10_000 })
      const antes = await frente.innerText()
      afirmar((await page.locator('main kbd').filter({ visible: true }).count()) === 0, 'há dica de tecla numa tela de toque')
      afirmar(!(await page.locator('main').getByRole('heading', { name: 'Teclado' }).isVisible()), 'o quadro Teclado aparece numa tela de toque')
      await medir(page, `arena ${nome}`)
      await card.getByRole('button', { name: /^Mostrar resposta/ }).tap()
      const notas = card.getByRole('group', { name: 'Notas' })
      await notas.waitFor()
      await medir(page, `arena resposta ${nome}`)
      const caixas = await Promise.all((await notas.getByRole('button').all()).map((b) => b.boundingBox()))
      afirmar(caixas.length === 4, `${caixas.length} notas`)
      const limite = f === 'celular' ? (await nav(page).boundingBox()).y : viewport.height
      afirmar(caixas.every((c) => c.y >= 0 && c.y + c.height <= limite + 0.5), `notas fora do pé da tela: ${JSON.stringify(caixas)}`)
      if (f === 'celular') afirmar(Math.abs(caixas[0].y - caixas[1].y) < 1 && caixas[2].y > caixas[0].y, 'as notas não estão em duas colunas')
      const fila = await page.locator('main').getByRole('heading', { name: 'Fila de hoje' }).boundingBox()
      if (f === 'celular') afirmar(fila.y > (await card.boundingBox()).y, 'a fila não está depois do card')
      await notas.getByRole('button', { name: /Fácil/ }).tap()
      await page.waitForFunction((t) => document.querySelector('[aria-label="Card atual"] p')?.textContent !== t, antes, { timeout: 10_000 })
    })

    await parada(`${nome}: os Painéis trocam de aba sem rolar a tela, e o que estava na dica se lê com um toque`, async () => {
      await irPara(page, 'Painéis')
      const abas = page.getByRole('navigation', { name: 'Painéis' })
      for (const aba of ['Benchmark', 'Desempenho', 'Padrão de Erros', 'Jornada', 'Favoritas', 'Avaliações']) {
        await abas.getByRole('button', { name: aba, exact: true }).tap()
        await titulo(page, aba)
        await page.waitForTimeout(700) // a faixa rola até a aba aberta
        const caixa = await abas.getByRole('button', { name: aba, exact: true }).boundingBox()
        afirmar(caixa.x >= 0 && caixa.x + caixa.width <= viewport.width + 0.5, `a aba ${aba} ficou fora da vista: ${JSON.stringify(caixa)}`)
        await medir(page, `painel ${aba} ${nome}`)
        if (aba === 'Padrão de Erros') {
          await page.locator('main').getByRole('button', { name: /erros? de .+ em / }).first().tap()
          await page.locator('main [aria-live=polite]').filter({ hasText: /erros? de .+ em / }).waitFor({ timeout: 5_000 })
        }
        if (aba === 'Jornada') {
          const semana = page.locator('main').getByRole('button', { name: /^Semana de / }).last()
          afirmar((await semana.boundingBox()).height >= 43.5, 'a coluna da semana tem menos de 44 px')
          await semana.tap()
          await page.locator('main [aria-live=polite]').filter({ hasText: /\d\d\/\d\d.*min/ }).waitFor({ timeout: 5_000 })
        }
      }
    })

    await parada(`${nome}: a avaliação abre em uma coluna`, async () => {
      await irPara(page, 'Painéis')
      await page.getByRole('navigation', { name: 'Painéis' }).getByRole('button', { name: 'Avaliações', exact: true }).tap()
      await page.locator('main button').filter({ hasText: /cumpridos|primeira avaliação/ }).first().tap()
      await titulo(page, 'Avaliação do cronograma')
      await medir(page, `avaliacao ${nome}`)
    })
  }

  // as outras telas, o mínimo: nada cortado nem a tela rolando para o lado (tabela larga rola dentro do cartão)
  const OUTRAS = ['Caderno de erros', 'Histórico', 'Conquistas', 'Seu perfil', 'Bizus', 'Edital', 'Concurso', 'Configurações', 'Ajuda', 'Atualizações', 'Administração']
  for (const { nome, page } of paginas) {
    await parada(`${nome}: as outras telas abrem inteiras`, async () => {
      const ruins = []
      for (const tela of OUTRAS) {
        await irPara(page, tela)
        await page.locator('main').getByRole('heading').first().waitFor()
        await page.waitForTimeout(700) // os dados chegam e a tela entra animada
        const { sobra, cortados } = await page.evaluate(medirToque)
        if (sobra > 0 || cortados.length) ruins.push(`${tela}: sobra ${sobra}; ${cortados.slice(0, 4).join('; ')}`)
        await foto(page, `outra ${tela} ${nome}`)
        const janela = page.viewportSize()
        await page.setViewportSize({ width: janela.width, height: 2200 })
        await page.screenshot({ path: join(capturas, `outra-${tela.replaceAll(' ', '-')}-${nome.replaceAll(' ', '-')}-inteira.png`) })
        await page.setViewportSize(janela)
        if (tela === 'Bizus') await page.locator('main').getByText('Para editar, prefira o computador.').waitFor({ timeout: 5_000 })
      }
      afirmar(ruins.length === 0, ruins.join(' | '))
    })
  }

  await parada('celular: no Mês, tocar num dia o abre', async () => {
    const { page } = paginas[0]
    await irPara(page, 'Cronograma')
    await visao(page, 'Mês')
    await page.locator('.cal-mes .cal-ponto').first().waitFor({ timeout: 10_000 })
    afirmar((await page.locator('.cal-mes .cal-ent').count()) === 0, 'o mês do celular mostra os nomes, não os pontos')
    await page.locator('.cal-mes').getByRole('button', { name: /^Abrir o dia/ }).nth(20).tap()
    await page.getByRole('group', { name: 'Visão' }).locator('[aria-pressed="true"]', { hasText: 'Dia' }).waitFor()
  })

  await parada('computador (1280 × 800): o formato é computador', async () => {
    const page = await abrirNavegador({ width: 1280, height: 800 }, false)
    await page.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 30_000 })
    afirmar((await formato(page)) === 'computador', `formato: ${await formato(page)}`)
  })

  // As telas de entrada precisam de gente que nunca entrou: os navegadores de antes fecham e o emulador recomeça do zero.
  for (const c of navegador.contexts()) await c.close()
  for (const endereco of ['http://127.0.0.1:8080/emulator/v1/projects/demo-delogocon/databases/(default)/documents', 'http://127.0.0.1:9099/emulator/v1/projects/demo-delogocon/accounts']) {
    const r = await fetch(endereco, { method: 'DELETE' })
    if (!r.ok) throw new Error(`O emulador não se limpou: ${r.status}`)
  }
  const [ana, bruno] = PESSOAS_DE_TESTE
  await semear([ana])

  await parada('celular: entrar, aguardar, escolher o concurso, os três passos e "aberto em outro aparelho"', async () => {
    const { viewport } = APARELHOS[0]
    const page = await abrirNavegador(viewport, true, false)
    const botao = (nome) => page.getByRole('button', { name: nome })
    const pergunta = (nome) => page.getByRole('heading', { name: nome }).waitFor({ timeout: 30_000 })
    await botao(`Entrar como ${bruno.nome}`).waitFor({ timeout: 30_000 })
    await medir(page, 'entrar celular')
    await botao(`Entrar como ${bruno.nome}`).tap()
    await pergunta('Aguardando liberação')
    await medir(page, 'aguardando celular')
    const cartao = await page.locator('main > *').first().boundingBox()
    afirmar(cartao.x <= 12.5 && cartao.width >= viewport.width - 25, `o cartão não ocupa a largura: ${JSON.stringify(cartao)}`)

    await semear([bruno]) // no emulador, virar administrador libera
    await botao('Conferir de novo').tap()
    await page.getByText(/Passo 1 de 3/).waitFor({ timeout: 30_000 })
    await medir(page, 'escolha do concurso celular')
    await botao('Continuar').tap()
    const etapa = (n) => page.getByRole('list', { name: 'Etapas' }).locator('[aria-current=step]').filter({ hasText: n }).waitFor({ timeout: 30_000 })
    await etapa('Diagnóstico')
    await medir(page, 'primeiro uso passo 2 celular')
    for (const grupo of await page.getByRole('radiogroup').all()) await grupo.getByRole('radio').nth(1).tap()
    await botao(/^Continuar:/).tap()
    await etapa('Régua')
    await medir(page, 'primeiro uso passo 3 celular')
    await botao('Começar a estudar').tap()
    await esperarApp(page)

    const outro = await abrirNavegador(viewport, true, false)
    await outro.getByRole('button', { name: `Entrar como ${bruno.nome}` }).tap({ timeout: 30_000 })
    await outro.getByRole('heading', { name: 'O DelogoCon está aberto em outro aparelho' }).waitFor({ timeout: 30_000 })
    await medir(outro, 'outro aparelho celular')
  })

  await parada('nenhum erro no console e nenhuma chamada a outro endereço', async () => {
    afirmar(consoleErros.length === 0, `erros no console: ${consoleErros.slice(0, 3).join(' | ')}`)
    afirmar(pedidosDeFora.length === 0, `chamadas para fora: ${pedidosDeFora.slice(0, 3).join(', ')}`)
  })

  await navegador.close()
} finally {
  servidor.kill()
}

encerrar(capturas)
