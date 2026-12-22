// Fumaça do toque (SPEC 4.18 e 11): o app no celular e no tablet, simulados, com toque, num Chrome (ou Edge, com CANAL=msedge).
// Roda dentro de `firebase emulators:exec` (`pnpm --filter @pf/web fumaca:toque`). Capturas em docs/design/capturas/toque/.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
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

const servidor = await servir()
try {
  const navegador = await chromium.launch({ channel: canal })

  async function abrirNavegador(viewport, toque) {
    const contexto = await navegador.newContext({ viewport, isMobile: toque, hasTouch: toque, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    vigiarRede(contexto)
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
      await pf(page, 'planejamentoCriar', { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.slice(0, 4).map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 14 })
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

  await parada('computador (1280 × 800): o formato é computador', async () => {
    const page = await abrirNavegador({ width: 1280, height: 800 }, false)
    await page.getByRole('button', { name: 'Entrar com Google' }).waitFor({ timeout: 30_000 })
    afirmar((await formato(page)) === 'computador', `formato: ${await formato(page)}`)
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
