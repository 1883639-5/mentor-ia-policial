// Fumaça do toque (SPEC 4.18 e 11): o app no celular e no tablet, simulados, com toque, num Chrome (ou Edge, com CANAL=msedge).
// Roda dentro de `firebase emulators:exec` (`pnpm --filter @pf/web fumaca:toque`). Capturas em docs/design/capturas/toque/.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { contrastesBaixos } from '../../desktop/scripts/contraste.mjs'
import { conquistasDeTeste } from './conquistas-de-teste.mjs'
import { PESSOAS_DE_TESTE } from '../src/acesso/pessoas-de-teste.ts'
import { acertarRelogio, afirmar, base, canal, comRelogio, concluirComeco, consoleErros, construirEmulador, DESVIO, encerrar, enderecoDoWorker, esperarApp, parada, pedidosDeFora, pf, raiz, servir, vigiar, vigiarRede } from './apoio-fumaca.mjs'
import { abrirAgendaDeMentira } from './agenda-de-mentira.mjs'
import { CARGO, CARGO_CORRIGIDO, cartoes, passosDoEdital, PDFS, registrosDe, retrato } from './edital-da-fumaca.mjs'
import { medirToque } from './medir-toque.mjs'
import { semear, semearColega } from './semear.mjs'
import { cobrarAlinhamento, definirPartes, parte } from './apoio-fumaca.mjs'
import { assuntoDoEdital, cardAtual, imagemDoCard, importarBaralho, modoDaArena, responderOsTres, tirarDaFila } from './baralho-da-fumaca.mjs'

const capturas = join(raiz, '..', '..', 'docs', 'design', 'capturas', 'toque')
mkdirSync(capturas, { recursive: true })

/** Uma pessoa por aparelho: cada um tem os seus registros, e um não toma a vez do outro na nuvem. */
const APARELHOS = [
  { nome: 'celular', formato: 'celular', viewport: { width: 390, height: 844 }, pessoa: 'Ana Exemplo' },
  { nome: 'tablet em pé', formato: 'tablet', viewport: { width: 820, height: 1180 }, pessoa: 'Bruno Exemplo' },
  { nome: 'tablet deitado', formato: 'tablet', viewport: { width: 1180, height: 820 }, pessoa: 'Carla Exemplo' }
]

// PARTES=cards roda só essa, com as de que ela depende; APARELHO=celular, só esse aparelho
definirPartes(
  {
    comeco: [],
    navegacao: ['comeco'],
    janelas: ['comeco'],
    planejamento: ['comeco'],
    extras: ['planejamento'],
    cronograma: ['comeco'],
    livre: ['comeco'],
    detalhes: ['comeco'],
    registrar: ['comeco'],
    cards: ['cronograma'],
    paineis: ['registrar'],
    telas: ['comeco'],
    conquistas: ['comeco'],
    backup: ['comeco'],
    colegas: ['comeco'],
    bizu: ['comeco'],
    mural: ['comeco'],
    baralho: ['comeco'],
    anotacao: ['comeco'],
    horarios: ['comeco'],
    agenda: ['horarios'],
    edital: ['comeco'],
    assuntos: ['comeco'],
    computador: [],
    entrada: []
  },
  APARELHOS.map((a) => a.nome)
)

await construirEmulador()
await semear(PESSOAS_DE_TESTE)

// Quem grava as datas é o worker. Para nascer uma avaliação, o primeiro cronograma tem de ter começado há dez
// dias: só no primeiro carregamento o worker recebe o relógio atrasado.
const WORKER = enderecoDoWorker()
const atrasarWorker = comRelogio(DESVIO - 10 * 86_400_000)

const google = await abrirAgendaDeMentira()
const servidor = await servir()
try {
  const navegador = await chromium.launch({ channel: canal })

  async function abrirNavegador(viewport, toque, atrasado = toque) {
    const contexto = await navegador.newContext({ viewport, isMobile: toque, hasTouch: toque, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    vigiarRede(contexto)
    await acertarRelogio(contexto)
    if (atrasado) await contexto.route(WORKER, atrasarWorker) // registrada por último, vale antes da de cima
    contexto.setDefaultTimeout(10_000) // o que não aparece em 10 s não aparece mais: a falha se vê cedo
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
  parte('comeco')
  for (const a of APARELHOS) {
    await parada(`${a.nome}: entra, conclui o começo e o formato é ${a.formato}`, async () => {
      const page = await abrirNavegador(a.viewport, true)
      paginas.push({ ...a, page })
      await page.getByRole('button', { name: `Entrar como ${a.pessoa}` }).click({ timeout: 30_000 })
      paginas.at(-1).osQuatro = await cartoes(page) // a parte `edital` confere que não mudaram
      const disciplinas = await concluirComeco(page)
      const plano = { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.slice(0, 4).map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 14 }
      await pf(page, 'planejamentoCriar', plano) // com o worker dez dias atrás
      await page.context().unroute(WORKER, atrasarWorker)
      await page.reload()
      await esperarApp(page)
      await pf(page, 'tempoRegistrar', { disciplinaId: disciplinas[0].id, duracaoMin: 90, iniciadaEm: new Date(Date.now() - 5 * 86_400_000).toISOString(), tipo: 'teoria' })
      await pf(page, 'planejamentoCriar', plano) // fecha o primeiro, e o Coruja o avalia
      afirmar((await pf(page, 'avaliacaoListar')).length === 1, 'a avaliação do cronograma fechado não nasceu')
      await page.reload()
      await esperarApp(page)
      // já aparece em Colegas sem clicar em nada (EX-253); o aviso disso não fica por cima do resto
      await page.waitForFunction(() => window.pf.colegas.ler().fase === 'dentro', null, { timeout: 20_000 })
      await page.evaluate(() => window.pf.colegas.fecharAviso())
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

  parte('navegacao')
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
      const duracao = page.getByRole('dialog').getByLabel('Duração (min)')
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
      // o botão Salvar fica no fim do formulário: a tela precisa voltar ao recado do Coruja
      const recado = await page.getByRole('region', { name: 'Recado do Inspetor Coruja' }).boundingBox()
      afirmar(recado.y >= 0 && recado.y + recado.height <= antes.height, `recado do Coruja fora da tela (y = ${Math.round(recado.y)})`)
      await page.screenshot({ path: join(capturas, `coruja-bateria-${f}-${antes.width}.png`) })
    })
  }

  /** Troca a resposta de um canal, para provar o que a tela faz quando a gravação é recusada. */
  const responder = (page, canal, resposta) =>
    page.evaluate(([c, r]) => {
      window.__pf ??= window.pf
      window.pf = Object.assign(Object.create(window.__pf), { [c]: async () => r })
    }, [canal, resposta])
  const devolverPf = (page) => page.evaluate(() => void (window.pf = window.__pf))

  /** O que não cabe ou é pequeno demais. No celular, também a 360 px, a largura de muito Android. */
  async function defeitos(page) {
    const ver = async (onde) => {
      const { sobra, pequenos, cortados, vazados } = await page.evaluate(medirToque)
      return [
        sobra > 0 && `${onde}rola ${sobra} px para o lado`,
        pequenos.length && `${onde}alvos pequenos: ${pequenos.slice(0, 6).join('; ')}`,
        cortados.length && `${onde}cortados: ${cortados.slice(0, 6).join('; ')}`,
        vazados.length && `${onde}vazam: ${vazados.slice(0, 6).join('; ')}`
      ].filter(Boolean)
    }
    const ruins = await ver('')
    const tamanho = page.viewportSize()
    if (tamanho.width >= 640) return ruins
    await page.setViewportSize({ width: 360, height: 640 })
    await page.waitForTimeout(250)
    ruins.push(...(await ver('a 360 px, ')))
    await page.setViewportSize(tamanho)
    await page.waitForTimeout(150)
    return ruins
  }

  /** Janela por cima: a tela inteira no celular, sem alvo pequeno nem texto cortado. */
  async function telaCheia(page, janela, nome) {
    await page.waitForTimeout(450) // a janela entra animada
    const caixa = await janela.boundingBox()
    const { width, height } = page.viewportSize()
    afirmar(Math.abs(caixa.width - width) < 1 && Math.abs(caixa.height - height) < 1, `${nome}: a janela mede ${caixa.width}×${caixa.height}, e a tela ${width}×${height}`)
    const ruins = await defeitos(page)
    afirmar(ruins.length === 0, `${nome}: ${ruins.join(' | ')}`)
    await foto(page, `janela-${nome}`)
  }
  const visao = (page, nome) => page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: nome, exact: true }).tap()

  const QUATRO = ['escuro', 'claro'].flatMap((tema) => ['amarelo', 'azul'].map((cor) => ({ tema, cor })))
  /** As medidas das telas ajustadas: sem rolar para o lado, alvos de 44 px, nada cortado e contraste nos quatro temas. */
  async function medir(page, nome) {
    await page.waitForTimeout(450) // a tela entra animada
    const ruins = await defeitos(page)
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
    if (fracos.length) ruins.push(`contraste abaixo de 4,5: ${fracos.slice(0, 6).join('; ')}`)
    afirmar(ruins.length === 0, `${nome}: ${ruins.join(' | ')}`)
  }
  /** Amanhã no fuso do app, como o campo de data pede (AAAA-MM-DD). */
  const amanha = (page) => page.evaluate(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(Date.now() + 86_400_000))

  parte('janelas')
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

  parte('planejamento')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: o Resumo do planejamento cabe na tela, e − e + têm 44 px`, async () => {
      await irPara(page, 'Cronograma')
      for (const modo of ['Por dia', 'Ciclo']) {
        await page.getByRole('button', { name: 'Novo planejamento' }).tap()
        const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
        await janela.getByRole('radio', { name: new RegExp(`^${modo}`) }).tap()
        for (let i = 0; i < 4; i++) await janela.getByRole('button', { name: 'Continuar' }).tap()
        // o passo Tempo, com a reserva da Arena (6.31)
        await janela.getByRole('radio', { name: /^Reservar por dia/ }).tap()
        await medir(page, `tempo-${modo === 'Ciclo' ? 'ciclo' : 'cronograma'}-${nome}`)
        await janela.getByRole('button', { name: 'Continuar' }).tap()
        if (modo === 'Por dia') {
          // a duração livre do bloco (6.20)
          await janela.getByRole('spinbutton', { name: 'Horas do bloco' }).fill('4')
          await medir(page, `blocos-livres-${nome}`)
        }
        await janela.getByRole('button', { name: 'Continuar' }).tap()
        const tabela = janela.getByRole('table', { name: 'Tempo de cada matéria' })
        await tabela.waitFor()
        const mais = tabela.getByRole('button', { name: /^Aumentar / }).first()
        for (const botao of [mais, tabela.getByRole('button', { name: /^Diminuir / }).first()]) {
          const caixa = await botao.boundingBox()
          afirmar(caixa.width >= 43.5 && caixa.height >= 43.5, `− ou + mede ${caixa.width}×${caixa.height}`)
        }
        await mais.tap()
        await tabela.getByText('ajustada por você').waitFor()
        await medir(page, `resumo-${modo === 'Ciclo' ? 'ciclo' : 'cronograma'}-${nome}`)
        await janela.getByRole('button', { name: 'Fechar' }).tap()
        await janela.waitFor({ state: 'detached', timeout: 5_000 })
      }
    })

    await parada(`${nome}: a janela de trocar o mentor cabe na tela (6.23)`, async () => {
      await irPara(page, 'Configurações')
      await page.getByRole('region', { name: 'Nível de mentoria' }).getByRole('radio', { name: /Difícil/ }).tap()
      const janela = page.getByRole('dialog', { name: 'Trocar o mentor: Médio para Difícil' })
      await janela.waitFor()
      await medir(page, `trocar-mentor-${nome}`)
      await janela.getByRole('button', { name: 'Cancelar' }).tap()
      await janela.waitFor({ state: 'detached' })
    })

    await parada(`${nome}: a volta do ciclo em pizza cabe na tela, e o toque mostra a sessão (6.46)`, async () => {
      const { modo, conteudo, disciplinas, blocoMin, maxMateriasDia } = (await pf(page, 'planejamentoLer')).ativo
      const plano = { modo, conteudo, disciplinas, blocoMin, maxMateriasDia }
      await pf(page, 'planejamentoCriar', { ...plano, modo: 'ciclo' })
      await page.reload()
      await esperarApp(page)
      await irPara(page, 'Cronograma')
      const volta = page.getByRole('region', { name: 'Volta do ciclo' })
      if (!(await volta.isVisible())) await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana' }).tap()
      await volta.getByRole('button', { name: 'Pizza' }).tap()
      await medir(page, `ciclo-pizza-${nome}`)
      await volta.locator('[data-pizza] svg g').nth(2).tap()
      await volta.getByText('Sessão 3 · a fazer').waitFor()
      await volta.getByRole('button', { name: 'Cartões' }).tap()
      await pf(page, 'planejamentoCriar', plano)
      await page.reload()
      await esperarApp(page)
    })
  }

  for (const { nome, page } of paginas) {
    await parada(`${nome}: os quadradinhos do Panorama cabem na tela (6.13)`, async () => {
      await irPara(page, 'Hoje')
      const faixa = page.getByRole('img', { name: /dos últimos 28 dias/ })
      await faixa.scrollIntoViewIfNeeded()
      afirmar((await faixa.locator('> span').count()) === 28, 'deviam ser 28 quadradinhos')
      await medir(page, `panorama-dias-${nome}`)
    })
  }

  // ---------- matérias extras (6.33): a janela, o quadro, o Edital e a exclusão, em cada aparelho ----------
  parte('extras')
  for (const { nome, page, formato } of paginas) {
    await parada(`${nome}: a janela Adicionar matérias, o quadro, o Edital e a exclusão cabem, com alvos de 44 px`, async () => {
      await irPara(page, 'Cronograma')
      await page.getByRole('button', { name: 'Novo planejamento' }).tap()
      const janela = page.getByRole('dialog', { name: 'Novo planejamento' })
      await janela.getByRole('radio', { name: /^Por dia/ }).tap()
      await janela.getByRole('button', { name: 'Continuar' }).tap()
      const quadro = janela.getByRole('region', { name: 'Matérias extras' })
      await quadro.getByRole('button', { name: 'Adicionar matérias' }).tap()
      const adicionar = page.getByRole('dialog', { name: 'Adicionar matérias' })
      await adicionar.waitFor()
      if (formato === 'celular') await telaCheia(page, adicionar, `${nome} adicionar matérias`)
      else await medir(page, `adicionar-materias-${nome}`)
      await adicionar.getByRole('textbox', { name: 'Buscar ou digitar o nome' }).fill('Criminologia')
      await adicionar.getByRole('checkbox', { name: /^Criminologia/ }).tap()
      await adicionar.getByRole('button', { name: 'Adicionar', exact: true }).tap()
      await adicionar.waitFor({ state: 'detached', timeout: 30_000 })
      // o quadro vem da leitura do planejamento, que chega depois de a janela fechar: espera a extra
      await quadro.getByRole('checkbox', { name: /^Criminologia/ }).waitFor({ timeout: 20_000 })
      afirmar((await quadro.getByRole('checkbox').count()) === 1, `${nome}: o quadro devia mostrar 1 extra`)
      await medir(page, `extras-quadro-${nome}`)
      // a barra da fatia: em cada valor, o texto é o que a regra manda, e nenhum pedaço corta o texto
      const barra = quadro.locator('div[aria-hidden]').filter({ hasText: 'Edital' })
      for (const alvo of [5, 10, 15, 20, 25, 30, 50]) {
        const de = Number.parseInt(await quadro.locator('output').innerText(), 10)
        const passo = quadro.getByRole('button', { name: alvo > de ? 'Aumentar o tempo das extras' : 'Diminuir o tempo das extras' })
        for (let i = 0; i < Math.abs(alvo - de) / 5; i++) await passo.tap()
        await quadro.locator('output', { hasText: new RegExp(`^${alvo}%$`) }).waitFor({ timeout: 10_000 })
        // no celular a fatia some do texto abaixo de 10%, e a palavra "Extras" some abaixo de 30%
        const esperado = formato === 'celular' && alvo < 10 ? '' : alvo < 15 || (formato === 'celular' && alvo < 30) ? `${alvo}%` : `Extras ${alvo}%`
        const pedaco = await barra.evaluate((el) => el.lastElementChild.innerText.trim())
        afirmar(pedaco === esperado, `${nome}: a barra com ${alvo}% mostra "${pedaco}", e deveria mostrar "${esperado}"`)
        const cortes = await barra.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return [...el.children].filter((c) => {
            if (!c.getClientRects().length) return false // escondido pela regra do celular
            const b = c.getBoundingClientRect()
            return c.scrollWidth > c.clientWidth + 0.5 || b.right > r.right + 0.5 || b.left < r.left - 0.5
          }).map((c) => c.textContent.trim())
        })
        afirmar(cortes.length === 0, `${nome}: a barra com ${alvo}% corta o texto de ${cortes.join(' e ')}`)
        await barra.screenshot({ path: join(capturas, `barra-fatia-${nome.replaceAll(' ', '-')}-${alvo}.png`) })
      }
      await janela.getByRole('button', { name: 'Fechar' }).tap()
      await janela.waitFor({ state: 'detached', timeout: 5_000 })

      await irPara(page, 'Edital')
      await page.getByRole('button', { name: /^Criminologia/ }).tap()
      await medir(page, `edital-extra-${nome}`)
      await page.getByRole('button', { name: 'Excluir matéria', exact: true }).tap()
      const dialogo = page.getByRole('dialog', { name: 'Excluir Criminologia?' })
      await dialogo.waitFor()
      await medir(page, `excluir-extra-${nome}`)
      await dialogo.getByRole('button', { name: 'Excluir matéria', exact: true }).tap()
      await dialogo.waitFor({ state: 'detached', timeout: 20_000 })
      const { disciplinas } = await pf(page, 'editalLer')
      afirmar(!disciplinas.some((d) => d.nome === 'Criminologia'), `${nome}: a extra excluída continuou no banco`)
    })
  }

  parte('janelas')
  for (const { nome, page, viewport } of paginas.filter((p) => p.formato === 'tablet')) {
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

  parte('cronograma')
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

      // um estudo lançado antes já pode ter preenchido parte do bloco (6.38)
      const pendente = page.locator('button.cal-linha', { hasText: /previsto|\d de \d+ min/ }).first()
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
      // no sábado, amanhã já é da semana seguinte
      if (!(await botaoDeAmanha.count())) await page.getByRole('button', { name: 'Próximo' }).tap()
      await botaoDeAmanha.tap()
      await page.getByRole('button', { name: `Abrir o card: ${nomeDoCard}` }).first().waitFor({ timeout: 10_000 })
      await medir(page, `cronograma amanhã ${nome}`)
    })

    await parada(`${nome}: a mudança de dia recusada pela trava se lê por cima do card`, async () => {
      await page.getByRole('button', { name: /^Abrir o card:/ }).last().tap()
      const card = page.getByRole(deitado ? 'complementary' : 'dialog', { name: /^Card:/ })
      const data = card.locator('input[type=date]')
      await data.waitFor()
      await responder(page, 'itemMover', { ok: true, valor: { ok: false, trava: true, mensagem: 'Trava didática: estude antes o assunto anterior.' } })
      const depois = await page.evaluate(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(Date.now() + 2 * 86_400_000))
      await data.fill(depois)
      await card.getByRole('button', { name: /^Mover .* para / }).tap()
      const recusa = page.getByRole('alert').filter({ hasText: 'estude antes o assunto anterior' })
      await recusa.waitFor()
      const [aVista, caixa] = await recusa.evaluate((e) => {
        const r = e.getBoundingClientRect()
        return [r.top >= 0 && r.bottom <= innerHeight && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), JSON.stringify(r)]
      })
      await foto(page, `trava ${nome}`)
      await devolverPf(page)
      await page.goBack()
      await card.waitFor({ state: 'detached', timeout: 5_000 })
      afirmar(aVista, `o aviso da trava está fora da tela ou atrás do card: ${caixa}`)
    })
  }

  parte('registrar')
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
      const tempo = await bloco.getByRole('timer').getAttribute('aria-label')
      afirmar(/segundos/.test(tempo) && !/^(0 segundos|1 segundo)$/.test(tempo), `o relógio não seguiu contando: ${tempo}`)
      await medir(page, `cronometro ${nome}`)
      await semDicaDeTecla()
      const relogio = await bloco.getByRole('timer').locator('svg').first().boundingBox()
      afirmar(relogio.width <= 300.5, `relógio com ${Math.round(relogio.width)} px`)
      if (f === 'celular') {
        for (const b of ['Pausar', 'Concluir bloco']) {
          const caixa = await bloco.getByRole('button', { name: b }).boundingBox()
          afirmar(caixa.width >= viewport.width - 80, `${b} com ${Math.round(caixa.width)} px, não a largura toda`)
        }
      }
      // SPEC 4.18: na tela cheia, sem rolagem, botão de dedo, e o voltar do aparelho fecha só ela
      await bloco.getByRole('button', { name: 'Tela cheia' }).tap()
      const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
      await cheia.waitFor()
      const sobra = await cheia.evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])
      afirmar(sobra[0] <= 0 && sobra[1] <= 0, `a tela cheia rola: ${sobra}`)
      const principal = await cheia.getByRole('button', { name: 'Pausar' }).boundingBox()
      afirmar(principal.height >= 44 && principal.y + principal.height <= viewport.height, `botão da tela cheia: ${JSON.stringify(principal)}`)
      await foto(page, `tela cheia ${nome}`)
      await page.goBack()
      await cheia.waitFor({ state: 'detached' })
      await bloco.waitFor()
      // um minuto a mais: menos que isso o bloco não se registra
      await page.evaluate(() => {
        const agora = Date.now.bind(Date)
        window.__agora = Date.now
        Date.now = () => agora() + 61_000
      })
      await bloco.getByRole('button', { name: 'Pausar' }).tap()
      await bloco.getByRole('button', { name: 'Concluir bloco' }).tap()
      await aviso(/registrad/)
      await page.evaluate(() => (Date.now = window.__agora))
      // 6.4: depois de gravar, o cronômetro pergunta pelas revisões
      const perguntar = page.getByRole('dialog', { name: 'Estudo gravado' })
      await perguntar.waitFor()
      await medir(page, `revisoes do cronometro ${nome}`)
      await perguntar.getByRole('button', { name: 'Agora não' }).tap()
      await perguntar.waitFor({ state: 'detached' })
      await bloco.getByText('Alvo (min)').waitFor() // sem bloco, a matéria e o alvo se escolhem ali
      await medir(page, `cronometro livre ${nome}`)
    })

    await parada(`${nome}: questões com meta: os campos, a barra e as baterias cabem na tela (6.45)`, async () => {
      await irPara(page, 'Cronômetro')
      const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
      await bloco.getByText('Questões', { exact: true }).tap()
      const meta = bloco.getByRole('spinbutton', { name: 'Meta (questões)' })
      await meta.fill('30')
      await meta.blur()
      await medir(page, `cronometro meta ${nome}`)
      await bloco.getByRole('button', { name: 'Pomodoro' }).tap()
      await medir(page, `cronometro meta pomodoro ${nome}`)
      await bloco.getByRole('button', { name: 'Livre' }).tap()
      await bloco.getByRole('button', { name: 'Iniciar', exact: true }).tap()
      await bloco.getByRole('button', { name: '+ Bateria' }).tap()
      const janela = page.getByRole('dialog', { name: 'Anotar bateria' })
      await janela.getByRole('spinbutton', { name: 'Certas' }).fill('18')
      await janela.getByRole('button', { name: 'Salvar bateria' }).tap()
      await janela.waitFor({ state: 'detached' })
      await bloco.getByText('18 de 30 questões').waitFor()
      await medir(page, `cronometro meta correndo ${nome}`)
      page.once('dialog', (d) => d.accept())
      await bloco.getByRole('button', { name: 'Zerar', exact: true }).tap()
      await meta.fill('')
      await meta.blur()
    })

    await parada(`${nome}: teoria + questões: anota sem parar o relógio, e a janela cabe na tela (6.42)`, async () => {
      const registrados = async () => (await pf(page, 'historicoListar', { de: '2020-01-01', ate: '2100-01-01' })).itens
      const antes = new Set((await registrados()).map((i) => i.id))
      await irPara(page, 'Cronômetro')
      const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
      await bloco.getByText('Teoria + questões', { exact: true }).tap()
      await bloco.getByRole('button', { name: 'Iniciar', exact: true }).tap()
      await bloco.getByRole('button', { name: '+ Bateria' }).tap()
      const janela = page.getByRole('dialog', { name: 'Anotar bateria' })
      await janela.waitFor()
      await page.waitForTimeout(450) // a janela entra animada
      if (f === 'celular') {
        const caixa = await janela.boundingBox()
        afirmar(caixa.width >= viewport.width - 1, `a janela tem ${Math.round(caixa.width)} px, não a tela`)
      }
      await janela.getByRole('spinbutton', { name: 'Certas' }).fill('4')
      await janela.getByRole('spinbutton', { name: 'Erradas' }).fill('1')
      await janela.getByText('Por que errei (opcional)').tap()
      await medir(page, `misto anotar ${nome}`)
      await janela.getByRole('button', { name: 'Salvar bateria' }).tap()
      await janela.waitFor({ state: 'detached' })
      await bloco.getByRole('button', { name: 'Ver', exact: true }).tap()
      const lista = page.getByRole('dialog', { name: 'Baterias deste estudo' })
      await medir(page, `misto baterias ${nome}`)
      await lista.getByRole('button', { name: 'Fechar' }).last().tap()
      await lista.waitFor({ state: 'detached' })
      await medir(page, `misto cronometro ${nome}`)
      await semDicaDeTecla()
      // 6.44: a animação da força; em tela cheia os botões somem, o primeiro toque só os mostra, e a bateria abre por cima
      await bloco.getByRole('button', { name: 'Animação', exact: true }).tap()
      await bloco.getByRole('button', { name: 'NEPOM no Rio Paraná' }).tap()
      await page.waitForTimeout(600)
      await medir(page, `animacao ${nome}`)
      await bloco.getByRole('button', { name: 'Tela cheia' }).tap()
      const cheia = page.getByRole('dialog', { name: 'Cronômetro em tela cheia' })
      await cheia.waitFor()
      const mais = await cheia.getByRole('button', { name: '+ Bateria' }).elementHandle()
      const some = (v) => page.waitForFunction(([b, o]) => getComputedStyle(b.parentElement.parentElement).opacity === o, [mais, v])
      await some('0')
      await foto(page, `animacao cheia ${nome}`)
      // EX-373: em pé, a cena enche a altura; deitado, aparece inteira
      const desenho = await cheia.locator('canvas').evaluate((c) => ({ razao: c.height / c.width, alto: c.clientHeight }))
      const emPe = viewport.height > viewport.width
      afirmar(emPe ? Math.abs(desenho.razao - viewport.height / viewport.width) < 0.02 && desenho.alto === viewport.height : Math.abs(desenho.razao - 9 / 16) < 0.001, `cena em tela cheia: ${JSON.stringify(desenho)}`)
      const alvo = await cheia.getByRole('button', { name: 'Pausar' }).boundingBox()
      await page.touchscreen.tap(alvo.x + alvo.width / 2, alvo.y + alvo.height / 2)
      await some('1')
      afirmar(await cheia.getByRole('button', { name: 'Pausar' }).isVisible(), 'o toque que só mostra os botões pausou')
      const sobra = await cheia.evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])
      afirmar(sobra[0] <= 0 && sobra[1] <= 0, `a animação em tela cheia rola: ${sobra}`)
      await cheia.getByRole('button', { name: '+ Bateria' }).tap()
      await janela.waitFor()
      await page.waitForTimeout(450)
      await foto(page, `animacao bateria ${nome}`)
      await janela.getByRole('button', { name: 'Cancelar' }).tap()
      await janela.waitFor({ state: 'detached' })
      afirmar(await cheia.isVisible(), 'a bateria fechou a tela cheia')
      await cheia.getByRole('button', { name: 'Pausar' }).tap()
      await some('0')
      await foto(page, `animacao pausa ${nome}`)
      await page.touchscreen.tap(viewport.width / 2, viewport.height / 2)
      await some('1')
      await cheia.getByRole('button', { name: 'Continuar' }).tap()
      await page.goBack()
      await cheia.waitFor({ state: 'detached' })
      // 6.47: os bits enchem a tela em pé e deitado, com as baterias acima do painel de botões
      await bloco.getByRole('button', { name: 'Bits', exact: true }).tap()
      await page.waitForTimeout(600)
      await medir(page, `bits ${nome}`)
      await bloco.getByRole('button', { name: 'Tela cheia' }).tap()
      await cheia.waitFor()
      await page.waitForTimeout(700)
      await foto(page, `bits cheia botoes ${nome}`)
      const bits = await cheia.locator('canvas').evaluate((c) => [c.clientWidth, c.clientHeight])
      afirmar(bits[0] === viewport.width && bits[1] === viewport.height, `os bits não enchem a tela: ${bits}`)
      await page.waitForTimeout(3200)
      await foto(page, `bits cheia ${nome}`)
      await page.goBack()
      await cheia.waitFor({ state: 'detached' })
      await bloco.getByRole('button', { name: 'Círculo' }).tap()
      // dez minutos a mais, para o tempo se dividir
      await page.evaluate(() => {
        const agora = Date.now.bind(Date)
        window.__agora = Date.now
        Date.now = () => agora() + 600_000
      })
      await bloco.getByRole('button', { name: 'Concluir bloco' }).tap()
      await titulo(page, 'Registrar teoria + questões')
      await page.evaluate(() => (Date.now = window.__agora))
      await medir(page, `misto registro ${nome}`)
      await page.getByRole('button', { name: 'Aumentar Desconhecimento' }).tap()
      await page.getByRole('button', { name: /^Salvar/ }).tap()
      await aviso(/Teoria e questões de .+ salvas/)
      const novos = (await registrados()).filter((i) => !antes.has(i.id))
      afirmar(novos.length === 2, `esperados dois registros, vieram ${novos.length}`)
      // apaga, para as contagens das outras paradas não mudarem
      for (const n of novos) await pf(page, 'sessaoExcluir', n.id)
      await irPara(page, 'Cronômetro')
      await bloco.getByText('Teoria', { exact: true }).tap()
      // com a tela de bateria já aberta, o lançamento manual também tem de chegar preenchido
      await registrar(page, 'Bateria de questões')
      await titulo(page, 'Registrar bateria')
      await registrar(page, 'Tempo de estudo')
      const manual = page.getByRole('dialog', { name: 'Registrar estudo manual' })
      await manual.getByText('Teoria + questões', { exact: true }).tap()
      await manual.getByLabel('Duração (min)').fill('90')
      await manual.getByRole('button', { name: 'Continuar' }).tap()
      await manual.waitFor({ state: 'detached' })
      await titulo(page, 'Registrar teoria + questões')
      const total = await page.getByRole('spinbutton', { name: 'Tempo total (min)' }).inputValue()
      afirmar(total === '90', `o tempo total ficou ${total}, e não 90`)
      afirmar((await page.getByRole('spinbutton', { name: 'Em questões (min)' }).inputValue()) === '30', 'a sugestão não acompanhou o tempo')
      await page.reload()
      await esperarApp(page)
    })

    await parada(`${nome}: a bateria mostra o resultado antes de salvar, salva no fim e aparece no Histórico`, async () => {
      await registrar(page, 'Bateria de questões')
      await titulo(page, 'Registrar bateria')
      await page.locator('#campo-C').fill('22')
      await page.locator('#campo-E').fill('5')
      await page.locator('#campo-B').fill('3')
      // a bateria começa "agora menos a duração": com os 30 min de praxe, logo depois da meia-noite ela seria de ontem
      // e não apareceria em "Baterias de hoje"
      await page.getByLabel('Duração (min)').fill('0')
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

    await parada(`${nome}: a janela de editar a bateria cabe na tela`, async () => {
      await page.getByRole('group', { name: 'Tipo de registro' }).getByRole('button', { name: 'Baterias' }).tap()
      await page.locator('main').getByRole('button', { name: /^Editar/ }).first().tap()
      const janela = page.getByRole('dialog', { name: 'Editar bateria' })
      await janela.waitFor()
      const tecla = await janela.getByText('Ctrl Enter').isVisible()
      try {
        await medir(page, `editar bateria ${nome}`)
      } finally {
        await page.goBack()
        await janela.waitFor({ state: 'detached', timeout: 5_000 })
      }
      afirmar(!tecla, 'há dica de tecla numa tela de toque')
    })

    await parada(`${nome}: o aviso de falso domínio não manda arrastar`, async () => {
      await registrar(page, 'Bateria de questões')
      await page.locator('#campo-C').fill('4')
      await page.evaluate(() => {
        window.__pf ??= window.pf
        const falsoDominio = { tipo: 'rebaixar', de: 4, para: 3, sessoes: [], motivo: 'Três baterias abaixo da régua.', limite: 0.7, disciplinaId: 'x', disciplina: 'Português', mapeamento: { id: 'x', data: null } }
        const bateriaRegistrar = async (e) => {
          const r = await window.__pf.bateriaRegistrar(e)
          return r.ok ? { ...r, valor: { ...r.valor, falsoDominio } } : r
        }
        window.pf = Object.assign(Object.create(window.__pf), { bateriaRegistrar })
      })
      await page.getByRole('button', { name: 'Salvar bateria' }).tap()
      const falso = page.getByRole('status', { name: 'Falso domínio' })
      await falso.waitFor({ timeout: 10_000 })
      await devolverPf(page)
      const texto = await falso.innerText()
      await medir(page, `falso dominio ${nome}`)
      afirmar(!/arraste/i.test(texto), 'o aviso manda arrastar numa tela de toque')
    })

    await parada(`${nome}: o tempo de estudo se lança por Registrar`, async () => {
      await irPara(page, 'Hoje')
      await registrar(page, 'Tempo de estudo')
      const janela = page.getByRole('dialog', { name: 'Registrar estudo manual' })
      await janela.getByLabel('Duração (min)').fill('45')
      await medir(page, `estudo manual ${nome}`)
      await janela.getByRole('button', { name: 'Lançar estudo' }).tap()
      await aviso('45 min lançado')
      await janela.waitFor({ state: 'detached' })
    })

    await parada(`${nome}: a revisão marcada no lançamento aparece em Hoje e se conclui por lá (6.4)`, async () => {
      await irPara(page, 'Hoje')
      await registrar(page, 'Tempo de estudo')
      const janela = page.getByRole('dialog', { name: 'Registrar estudo manual' })
      await janela.getByLabel('Duração (min)').fill('15')
      const peca = janela.getByRole('group', { name: /^Revisar est/ })
      await peca.getByRole('button', { name: /^Outro dia/ }).tap()
      await peca.getByLabel('Dia da revisão').fill(await page.evaluate(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(Date.now())))
      await medir(page, `marcar revisao ${nome}`)
      await janela.getByRole('button', { name: 'Lançar estudo' }).tap()
      await aviso('1 revisão marcada')
      await janela.waitFor({ state: 'detached' })
      await irPara(page, 'Hoje')
      const quadro = page.locator('[aria-label="Revisões de hoje"]')
      await quadro.getByRole('button').first().tap()
      const painel = page.getByRole('dialog', { name: /^Card/ })
      await painel.getByRole('button', { name: 'Concluir revisão' }).waitFor()
      await medir(page, `painel da revisao ${nome}`)
      await painel.getByRole('button', { name: 'Concluir revisão' }).tap()
      await aviso('Revisão concluída')
      await painel.getByText('Conta como Revisão').waitFor()
      await painel.getByRole('button', { name: 'Fechar', exact: true }).last().tap()
      await painel.waitFor({ state: 'detached' })
      await quadro.getByText('todas feitas').waitFor()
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
    parte('cards')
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

      await modo.getByRole('button', { name: 'Revisão do dia' }).tap()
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

    parte('paineis')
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

  // as outras telas, o mínimo: nada cortado, a tela sem rolar para o lado (tabela larga rola dentro do cartão), alvos de 44 px e nenhuma dica de tecla
  const OUTRAS = ['Caderno de erros', 'Histórico', 'Conquistas', 'Seu perfil', 'Bizus', 'Edital', 'Concurso', 'Configurações', 'Ajuda', 'Atualizações', 'Administração']
  parte('telas')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: as outras telas abrem inteiras`, async () => {
      const ruins = []
      for (const tela of OUTRAS) {
        await irPara(page, tela)
        await page.locator('main').getByRole('heading').first().waitFor()
        await page.waitForTimeout(700) // os dados chegam e a tela entra animada
        const daTela = await defeitos(page)
        if (await page.locator('main kbd').filter({ visible: true }).count()) daTela.push('há dica de tecla')
        if (daTela.length) ruins.push(`${tela}: ${daTela.join(' | ')}`)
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

  // ---------- o baralho do Anki (6.36): as telas dele no toque ----------
  parte('baralho')
  for (const { nome, formato: f, page } of paginas) {
    await parada(`${nome}: o baralho se importa, se revisa com imagem e sai da fila; as telas cabem`, async () => {
      const assunto = await assuntoDoEdital(page)
      // as partes de antes deixam cards próprios na fila, que viriam na frente dos do baralho
      for (const c of await pf(page, 'cardsListar', {})) await pf(page, 'cardExcluir', c.id)
      const inteira = async (janela, qual) => (f === 'celular' ? telaCheia(page, janela, `${qual} ${nome}`) : foto(page, `${qual} ${nome}`))
      await irPara(page, f === 'celular' ? 'Arena de flashcards' : 'Cards')
      await titulo(page, 'Revisão do dia')
      await importarBaralho(page, assunto, {
        aoConferir: (j) => inteira(j, 'baralho conferencia'),
        aoLigar: (j) => inteira(j, 'baralho assuntos')
      })
      await page.getByRole('region', { name: 'Baralhos do Anki' }).or(page.getByLabel('Baralhos do Anki')).first().waitFor()
      await medir(page, `baralho na lista ${nome}`)
      await pf(page, 'bateriaRegistrar', { disciplinaId: assunto.materia.id, topicoId: assunto.topico.id, certas: 8, erradas: 1, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 1 }, duracaoMin: 10, iniciadaEm: new Date(Date.now() - 20 * 60_000).toISOString() })
      await modoDaArena(page, 'Revisão do dia')
      await responderOsTres(page, {
        certoOuErrado: () => medir(page, `baralho imagem ${nome}`),
        multiplaEscolha: () => medir(page, `baralho multipla escolha ${nome}`)
      })
      await tirarDaFila(page, 'Afirmativa inventada quatro.', (j) => inteira(j, 'baralho tirar'))
      await cardAtual(page).getByText('Afirmativa inventada cinco.').waitFor()
      await imagemDoCard(page)
      await modoDaArena(page, 'Estatística')
      await page.locator('main').getByRole('heading', { name: 'Acerto nos cards' }).waitFor()
      await medir(page, `baralho estatistica ${nome}`)
    })
  }

  parte('conquistas')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: medalhas, brevês, graduações e bichos cabem na tela (4.15)`, async () => {
      await irPara(page, 'Hoje')
      await page.evaluate(conquistasDeTeste, { novas: [], celebrado: true })
      await irPara(page, 'Conquistas')
      await page.locator('main .escada svg.graduacao').nth(6).waitFor()
      await medir(page, `conquistas-medalhas-${nome}`)
      await page.locator('main').getByRole('tab', { name: 'Desafios' }).tap()
      await page.locator('main li svg.breve').nth(6).waitFor()
      await page.locator('main').getByRole('list', { name: 'Lendários de 2027' }).waitFor()
      await medir(page, `conquistas-breves-${nome}`)
      await irPara(page, 'Hoje')
      const lendario = page.getByRole('region', { name: 'Desafio lendário Plantão da folia' })
      await lendario.waitFor()
      await lendario.scrollIntoViewIfNeeded()
      await medir(page, `hoje-desafios-${nome}`)
      await irPara(page, 'Conquistas')
      await irPara(page, 'Seu perfil')
      await page.locator('main li svg.breve').first().waitFor()
      await medir(page, `perfil-conquistas-${nome}`)
      await page.getByRole('button', { name: 'Editar perfil' }).tap()
      afirmar((await page.getByRole('group', { name: 'Avatar' }).locator('svg.avatar').count()) === 10, 'deviam ser 10 bichos')
      await medir(page, `perfil-bichos-${nome}`)
      await page.reload()
      await page.locator('main').getByRole('heading').first().waitFor({ timeout: 30_000 })
    })
  }

  parte('backup')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: backup em arquivo, pelo Compartilhar e de volta (6.35)`, async () => {
      await irPara(page, 'Configurações')
      const cartao = page.getByRole('region', { name: 'Backup em arquivo' })
      await cartao.scrollIntoViewIfNeeded()
      // o Compartilhar de verdade é do sistema: aqui só se confere o que o app entrega a ele
      await page.evaluate(() => {
        navigator.canShare = () => true
        navigator.share = async ({ files }) => void (window.entregue = files[0])
      })
      await cartao.getByRole('button', { name: 'Baixar backup' }).tap()
      await cartao.getByText('Último backup neste aparelho:').waitFor()
      const { nome: arquivo, bytes } = await page.evaluate(async () => ({ nome: window.entregue.name, bytes: [...new Uint8Array(await window.entregue.arrayBuffer())] }))
      afirmar(arquivo.endsWith('.delogocon'), arquivo)
      await medir(page, `backup-cartao-${nome}`)
      const seletor = page.waitForEvent('filechooser')
      await cartao.getByRole('button', { name: 'Carregar backup' }).tap()
      await (await seletor).setFiles({ name: arquivo, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) })
      const janela = page.getByRole('dialog')
      await janela.getByRole('button', { name: /^Carregar \d concurso/ }).waitFor()
      await medir(page, `backup-conferir-${nome}`)
      await janela.getByRole('button', { name: 'Cancelar' }).tap()
      await janela.waitFor({ state: 'detached' })
    })
  }

  // ---------- colegas (6.37) ----------

  parte('colegas')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: aparece em Colegas, recebe o aviso, lê e responde (6.37)`, async () => {
      await irPara(page, 'Colegas')
      await page.getByRole('button', { name: 'Seu cartão' }).tap()
      await page.getByRole('button', { name: 'Editar' }).tap()
      await page.getByRole('textbox', { name: 'Apelido' }).fill('Quem estuda')
      await page.getByRole('button', { name: 'Salvar', exact: true }).tap()
      await page.getByText('Quem estuda', { exact: true }).waitFor()
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await tocarNaBarra(page, 'Hoje')
      await semearColega(await page.evaluate(() => window.pf.recursos.prefixoLocal.replace('/', '')))
      await page.evaluate(() => dispatchEvent(new Event('online')))
      const aviso = page.locator('[data-aviso-de-recado]')
      await aviso.waitFor()
      await foto(page, `colegas-aviso-${nome}`) // espera a animação
      const pe = await page.evaluate(() => {
        const a = document.querySelector('[data-aviso-de-recado]').getBoundingClientRect()
        const n = document.querySelector('nav[aria-label="Navegação principal"]').getBoundingClientRect()
        return { cobre: a.left < n.right && a.right > n.left && a.top < n.bottom && a.bottom > n.top, fora: a.right > innerWidth || a.left < 0 }
      })
      afirmar(!pe.cobre && !pe.fora, `o aviso cobre a barra ou sai da tela: ${JSON.stringify(pe)}`)
      await nav(page).getByRole('button', { name: 'Mais, 1 conversa com recado novo' }).waitFor()
      await aviso.getByRole('button', { name: 'Fechar' }).tap()

      await nav(page).getByRole('button', { name: /^Mais/ }).tap()
      await page.locator('main').getByRole('button', { name: /^Colegas.*1 conversa com recado novo/ }).tap()
      await page.getByText('Recado novo', { exact: true }).waitFor()
      await medir(page, `colegas-lista-${nome}`)
      await page.locator('main').getByRole('button', { name: /Dora Maximiliana/ }).tap()
      const fio = page.getByRole('log')
      await fio.getByText(/Bora fechar a semana juntos/).waitFor()
      await medir(page, `colegas-recados-${nome}`)
      await page.getByRole('textbox', { name: 'Recado para Dora Maximiliana' }).fill('Bora!')
      await page.getByRole('button', { name: 'Enviar', exact: true }).tap()
      await fio.getByText('Bora!', { exact: true }).waitFor()
      await nav(page).getByRole('button', { name: 'Mais', exact: true }).waitFor()
      const aba = page.getByRole('button', { name: 'Perfil', exact: true })
      if (await aba.count()) {
        await aba.tap()
        await medir(page, `colegas-perfil-${nome}`)
      }
      // o voltar do aparelho fecha a visita
      await page.goBack()
      await page.getByRole('button', { name: 'Seu cartão' }).tap()
      await page.getByRole('button', { name: 'Deixar de aparecer' }).tap()
      await medir(page, `colegas-sair-${nome}`)
      await page.getByRole('dialog', { name: 'Deixar de aparecer?' }).getByRole('button', { name: 'Deixar de aparecer' }).tap()
      await page.getByRole('heading', { name: 'Aparecer para os colegas' }).waitFor()
      await medir(page, `colegas-entrada-${nome}`)
    })
  }

  parte('bizu')
  await parada('celular: com a gravação recusada, o voltar não fecha o Bizu nem perde o texto', async () => {
    const { page } = paginas[0]
    const { disciplinas } = await pf(page, 'editalLer')
    const topico = (await pf(page, 'editalProgresso')).find((d) => d.id === disciplinas[0].id).topicos[0]
    const { id } = await pf(page, 'bizuPaginaCriar', topico.id, { titulo: 'Página de teste' })
    await irPara(page, 'Hoje')
    await irPara(page, 'Bizus')
    await page.getByRole('button', { name: `Abrir o Bizu de ${topico.titulo}`, exact: true }).tap()
    const texto = page.getByRole('textbox', { name: 'Texto da página' })
    await texto.waitFor()
    await foto(page, 'bizu aberto celular')
    for (const height of [844, 640]) {
      await page.setViewportSize({ width: 360, height })
      const folha = await texto.evaluate((e) => {
        const [t, v] = [e.getBoundingClientRect(), e.closest('.overflow-y-auto').getBoundingClientRect()]
        return { largura: t.width, altura: v.height }
      })
      afirmar(folha.largura >= 300 && folha.altura >= 150, `numa tela de 360 × ${height}, o texto do Bizu tem ${Math.round(folha.largura)} × ${Math.round(folha.altura)} px`)
      const x = await page.getByRole('dialog', { name: 'Bizu' }).getByRole('button', { name: 'Fechar', exact: true }).boundingBox()
      afirmar(x.x >= 0 && x.x + x.width <= 360 && x.y >= 0, `Fechar fora da tela: ${JSON.stringify(x)}`)
    }
    await page.setViewportSize(paginas[0].viewport)
    await responder(page, 'bizuPaginaSalvar', { ok: false, erro: 'sem espaço' })
    await texto.pressSequentially('Texto que não pode sumir')
    const aviso = page.getByText('Se fechar agora, o que você escreveu por último se perde.')
    for (const vez of ['primeiro', 'segundo', 'terceiro']) {
      await page.goBack()
      await page.waitForTimeout(500)
      afirmar((await texto.count()) === 1 && (await aviso.isVisible()), `o ${vez} voltar fechou o Bizu com o texto por gravar`)
    }
    await page.getByRole('button', { name: 'Voltar ao texto' }).tap()
    await devolverPf(page)
    await page.goBack()
    await texto.waitFor({ state: 'detached', timeout: 5_000 })
    await titulo(page, 'Bizus')
    afirmar(JSON.stringify((await pf(page, 'bizuAbrir', topico.id)).paginas).includes('Texto que não pode sumir'), `a página ${id} não guardou o texto`)
    await page.goBack()
    await titulo(page, 'Ordem do dia')
  })

  for (const { nome, formato: f, page } of paginas)
    await parada(`${nome}: o Bizu em tela cheia usa a tela toda, sem rolar para o lado, e o voltar sai dela primeiro (4.8)`, async () => {
      const { disciplinas } = await pf(page, 'editalLer')
      const topico = (await pf(page, 'editalProgresso')).find((d) => d.id === disciplinas[0].id).topicos[1]
      await pf(page, 'bizuPaginaCriar', topico.id, { titulo: 'Folha cheia' })
      await irPara(page, 'Hoje')
      await irPara(page, 'Bizus')
      await page.getByRole('button', { name: `Abrir o Bizu de ${topico.titulo}`, exact: true }).tap()
      const janela = page.getByRole('dialog', { name: 'Bizu' })
      const texto = page.getByRole('textbox', { name: 'Texto da página' })
      await texto.waitFor()
      await janela.getByRole('button', { name: 'Tela cheia', exact: true }).tap()
      await janela.getByRole('button', { name: 'Sair da tela cheia' }).waitFor()
      const [largura, altura, folha] = await janela.evaluate((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height, e.querySelector('article').getBoundingClientRect().width])
      const tela = page.viewportSize()
      afirmar(Math.round(largura) === tela.width && Math.round(altura) === tela.height, `a folha não cobre a tela: ${largura} × ${altura}`)
      afirmar(tela.width - folha <= 20, `a folha tem ${Math.round(folha)} px numa tela de ${tela.width}`)
      const lado = await page.evaluate(() => document.querySelector('[role="dialog"][aria-label="Bizu"]').scrollWidth - innerWidth)
      afirmar(lado <= 0, `a tela cheia rola ${lado} px para o lado`)
      // os alvos cobrados são os do cabeçalho: a barra de formatação é a mesma de antes
      if (f === 'tablet') await alvos(page, '[role="dialog"][aria-label="Bizu"] header')
      await foto(page, `bizu cheia ${nome}`)
      await janela.getByRole('button', { name: /^Página 1 de/ }).tap()
      await janela.getByRole('navigation', { name: 'Páginas do Bizu' }).waitFor()
      // o voltar fecha a lista, depois a tela cheia e só então o Bizu
      await page.goBack()
      await janela.getByRole('navigation', { name: 'Páginas do Bizu' }).waitFor({ state: 'hidden' })
      afirmar((await janela.getByRole('button', { name: 'Sair da tela cheia' }).count()) === 1, 'o voltar com a lista aberta saiu da tela cheia')
      await page.goBack()
      await janela.getByRole('button', { name: 'Tela cheia', exact: true }).waitFor()
      await page.goBack()
      await janela.waitFor({ state: 'detached' })
    })

  parte('mural')
  for (const { nome, formato: f, page } of paginas) {
    const coluna = (c) => page.locator(`[data-coluna="${c}"]`)
    const cartao = (c, id) => coluna(c).locator(`article[data-card="${id}"]`)
    const aberto = async () => (await pf(page, 'muralLer')).cards.find((c) => !c.concluidoEm && c.feitoMin === 0 && c.kind === 'activity' && !c.revisaoMarcada && c.disciplinaId && c.activityType === 'questoes')
    /** O cronograma recém-feito avisa a trava nos blocos de questões: segue mesmo assim. */
    const passarDaTrava = async (id) => {
      const trava = page.getByRole('button', { name: 'Começar mesmo assim' })
      const relogio = cartao('fazendo', id).getByRole('button', { name: 'Concluir' })
      await trava.or(relogio).first().waitFor()
      if (await trava.count()) await trava.tap()
      await relogio.waitFor()
    }
    const abrir = async () => {
      await irPara(page, 'Cronograma')
      await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Mural' }).tap()
      await page.locator('[data-coluna]').first().waitFor()
    }
    /** No celular o filtro só aparece na aba A fazer, e o Mural pode abrir em Fazendo. */
    const mostrarTudo = async () => {
      const filtro = page.getByRole('combobox', { name: 'Mostrar em A fazer' })
      if (await filtro.count()) await filtro.selectOption('tudo')
    }
    const soltarORelogio = async (id) => {
      await cartao('fazendo', id).getByRole('button', { name: /^Mais ações de/ }).tap()
      await cartao('fazendo', id).getByRole('menuitem', { name: 'Voltar para A fazer' }).tap()
    }

    if (f === 'celular') {
      await parada(`${nome}: Mural em abas, começar e voltar, sem rolagem lateral em 360 px`, async () => {
        await abrir()
        const abas = page.getByRole('tablist', { name: 'Colunas do Mural' })
        await abas.waitFor()
        await abas.getByRole('tab', { name: /^A fazer/ }).tap()
        await mostrarTudo()
        const q = await aberto()
        await cartao('a_fazer', q.id).getByRole('button', { name: 'Começar', exact: true }).tap()
        await passarDaTrava(q.id)
        afirmar((await abas.getByRole('tab', { name: /^Fazendo/ }).getAttribute('aria-selected')) === 'true', 'começar não levou à aba Fazendo')
        await cartao('fazendo', q.id).getByRole('button', { name: 'Aumentar erradas' }).tap()
        await medir(page, `mural ${nome}`)
        await foto(page, `mural ${nome}`)
        const antes = page.viewportSize()
        await page.setViewportSize({ width: 360, height: antes.height })
        await page.waitForTimeout(300)
        const sobra = await page.evaluate(() => document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth)
        await page.setViewportSize(antes)
        afirmar(sobra <= 0, `rolagem lateral de ${sobra} px em 360 px`)
        await soltarORelogio(q.id)
        await page.getByRole('dialog', { name: 'Há tempo no cronômetro' }).getByRole('button', { name: 'Descartar' }).tap()
        await abas.getByRole('tab', { name: /^A fazer/ }).tap()
        await cartao('a_fazer', q.id).waitFor()
      })
    } else {
      await parada(`${nome}: toque longo arrasta, deslizar rola a coluna e o toque curto abre o card`, async () => {
        await abrir()
        await mostrarTudo()
        afirmar((await page.getByRole('tablist', { name: 'Colunas do Mural' }).count()) === 0, 'o tablet mostrou abas')
        await medir(page, `mural ${nome}`)
        await foto(page, `mural ${nome}`)
        const q = await aberto()
        const cdp = await page.context().newCDPSession(page)
        const tocar = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
        const centro = async (l) => {
          const b = await l.boundingBox()
          return [b.x + b.width / 2, b.y + Math.min(b.height / 2, 100)]
        }
        const lista = coluna('a_fazer').locator('> div').last()
        const [lx, ly] = await centro(lista)
        await tocar('touchStart', lx, ly + 150)
        for (let i = 1; i <= 8; i++) await tocar('touchMove', lx, ly + 150 - i * 30)
        await tocar('touchEnd')
        await page.waitForTimeout(500)
        const rolou = await lista.evaluate((e) => e.scrollTop)
        afirmar(rolou > 0, 'deslizar não rolou a coluna')
        await lista.evaluate((e) => (e.scrollTop = 0))

        const corpo = cartao('a_fazer', q.id).locator('[data-corpo]')
        await corpo.scrollIntoViewIfNeeded()
        const [x0, y0] = await centro(corpo)
        const [x1, y1] = await centro(coluna('fazendo'))
        await tocar('touchStart', x0, y0)
        await page.waitForTimeout(500)
        for (let i = 1; i <= 8; i++) await tocar('touchMove', x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8)
        await coluna('fazendo').getByText('Solte para começar').waitFor()
        await tocar('touchEnd')
        await passarDaTrava(q.id)
        await cartao('fazendo', q.id).getByRole('button', { name: 'Aumentar erradas' }).tap()
        await medir(page, `mural fazendo ${nome}`)
        await foto(page, `mural fazendo ${nome}`)
        await soltarORelogio(q.id)
        await page.getByRole('dialog', { name: 'Há tempo no cronômetro' }).getByRole('button', { name: 'Descartar' }).tap()

        await cartao('a_fazer', q.id).locator('[data-corpo]').tap()
        const painel = page.getByRole('dialog', { name: /^Card:/ })
        await painel.waitFor()
        await page.keyboard.press('Escape')
        await painel.waitFor({ state: 'detached' })
        await cdp.detach()
      })
    }
  }

  parte('cronograma')
  await parada('celular: no Mês, tocar num dia o abre', async () => {
    const { page } = paginas[0]
    await irPara(page, 'Cronograma')
    await visao(page, 'Mês')
    await page.locator('main').getByText('Toque num dia para ver os estudos dele.').waitFor({ timeout: 5_000 })
    await page.locator('.cal-mes .cal-ponto').first().waitFor({ timeout: 10_000 })
    afirmar((await page.locator('.cal-mes .cal-ent').count()) === 0, 'o mês do celular mostra os nomes, não os pontos')
    await page.locator('.cal-mes').getByRole('button', { name: /^Abrir o dia/ }).nth(20).tap()
    await page.getByRole('group', { name: 'Visão' }).locator('[aria-pressed="true"]', { hasText: 'Dia' }).waitFor()
  })

  // ---------- cronograma livre (6.16 e 6.17) ----------

  parte('livre')
  for (const { page, f, nome } of paginas)
    await parada(`${nome}: Editar volta pelas setas, Adicionar estudo e o painel do card`, async () => {
      const { disciplinas } = await pf(page, 'editalLer')
      const tres = disciplinas.slice(0, 3).map((d) => d.id)
      const planejar = async (modo) => {
        await pf(page, 'planejamentoCriar', { modo, conteudo: 'livre', disciplinas: tres, blocoMin: 60, ...(modo === 'ciclo' ? { voltaMin: Object.fromEntries(tres.map((d) => [d, 60])) } : {}) })
        await irPara(page, 'Configurações')
        await irPara(page, 'Cronograma')
      }
      const ver = async (janela, qual) => {
        if (f === 'celular') return telaCheia(page, janela, `${qual} ${nome}`)
        await page.waitForTimeout(450)
        const ruins = await defeitos(page)
        afirmar(ruins.length === 0, `${qual}: ${ruins.join(' | ')}`)
        await foto(page, `${qual} ${nome}`)
      }
      await planejar('ciclo')
      await visao(page, 'Semana')
      const antes = (await pf(page, 'semanaLer')).ciclo.sessoes.map((s) => s.disciplinaId)
      await page.getByRole('button', { name: 'Editar volta' }).tap()
      const j = page.getByRole('dialog', { name: /^Editar volta/ })
      await j.getByRole('button', { name: /^Subir .*, sessão 3$/ }).tap()
      await ver(j, 'editar volta')
      await j.getByRole('button', { name: 'Salvar' }).tap()
      await j.waitFor({ state: 'detached' })
      const depois = (await pf(page, 'semanaLer')).ciclo.sessoes.map((s) => s.disciplinaId)
      afirmar(JSON.stringify(depois) === JSON.stringify([antes[0], antes[2], antes[1]]), `ordem errada: ${depois}`)
      await planejar('cronograma')
      await page.getByRole('button', { name: 'Adicionar estudo' }).tap()
      const a = page.getByRole('dialog', { name: 'Adicionar estudo' })
      await a.getByLabel('Matéria').selectOption(disciplinas[5].id)
      await ver(a, 'adicionar estudo')
      await a.getByRole('button', { name: 'Adicionar', exact: true }).tap()
      await a.waitFor({ state: 'detached' })
      await visao(page, 'Dia')
      // a visão Dia abre no dia em que o calendário está: hoje
      await page.locator('.cal-linha').filter({ hasText: disciplinas[5].nome }).tap()
      await page.getByText('Por que este bloco').waitFor()
      const card = page.getByRole('dialog', { name: /^Card/ })
      if (await card.count()) await ver(card, 'card seu')
      else await foto(page, `card seu ${nome}`)
      if (await card.count()) await card.getByRole('button', { name: 'Fechar' }).first().tap()
      else await page.getByRole('button', { name: 'Fechar' }).first().tap()
    })

  // ---------- horários fixos (6.31) ----------

  parte('horarios')
  await parada('celular: o editor de faixas cabe em 375 px, com alvos de 44 px', async () => {
    const { page } = paginas[0]
    await page.setViewportSize({ width: 375, height: 812 })
    await irPara(page, 'Configurações')
    await page.getByRole('radio', { name: /^Horários fixos/ }).tap()
    for (const [n, ini, fim] of [[1, '06:00', '09:00'], [2, '19:00', '22:00']]) {
      await page.getByRole('button', { name: '+ Faixa em Sábado' }).tap()
      await page.getByLabel(`Sábado, faixa ${n}, começo`).fill(ini)
      await page.getByLabel(`Sábado, faixa ${n}, fim`).fill(fim)
    }
    await page.getByRole('button', { name: 'Copiar a todos: faixas de Sábado' }).tap()
    await page.getByText('42h por semana').waitFor()
    await page.getByRole('button', { name: 'Salvar tempo' }).tap()
    await page.getByText(/Horários atualizados/).waitFor()
    await medir(page, 'horarios-editor celular')
  })

  await parada('celular: Hoje, Semana e Dia mostram a hora, e um bloco troca de horário pelo painel', async () => {
    const { page } = paginas[0]
    const hoje = await page.evaluate(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(Date.now()))
    const semHora = async () => (await pf(page, 'semanaLer')).itens.filter((i) => i.data > hoje && i.status === 'pendente' && i.horario)
    // o primeiro dia à frente com dois blocos: hoje depende da hora em que a fumaça roda
    const depois = await semHora()
    const data = [...new Set(depois.map((i) => i.data))].sort().find((d) => new Set(depois.filter((i) => i.data === d).map((i) => i.grupo ?? i.id)).size > 1)
    afirmar(data, 'nenhum dia à frente com dois blocos com hora')
    const ordemDoDia = async () => (await semHora()).filter((i) => i.data === data).sort((a, b) => a.horario.ini - b.horario.ini).map((i) => i.id).join()

    await irPara(page, 'Hoje')
    await medir(page, 'horarios-hoje celular')
    await irPara(page, 'Cronograma')
    await visao(page, 'Semana')
    await page.locator('.cal-sem .cal-ent .h').first().waitFor()
    await medir(page, 'horarios-semana celular')
    await visao(page, 'Dia')
    const tira = page.getByRole('group', { name: 'Dias da semana' })
    const doDia = tira.getByRole('button', { name: new RegExp(`${data.slice(8)}/${data.slice(5, 7)}`) })
    if (!(await doDia.count())) await page.getByRole('button', { name: 'Próximo' }).tap()
    await doDia.tap()
    await page.locator('.cal-hora .hh').first().waitFor()
    await medir(page, 'horarios-dia celular')

    const antes = await ordemDoDia()
    await page.locator('button.cal-linha').first().tap()
    const card = page.getByRole('dialog', { name: /^Card:/ })
    await card.getByRole('button', { name: 'Trocar de horário' }).tap()
    const opcoes = card.getByRole('group', { name: 'Trocar de lugar com' })
    await medir(page, 'horarios-trocar celular')
    await opcoes.getByRole('button').first().tap()
    await opcoes.waitFor({ state: 'detached', timeout: 10_000 })
    afirmar((await ordemDoDia()) !== antes, 'as horas não trocaram de lugar')
    await page.goBack()
    await card.waitFor({ state: 'detached', timeout: 5_000 })
  })

  parte('agenda')
  await parada('celular: o quadro e as janelas do Google Agenda cabem em 375 px, com alvos de 44 px (6.32)', async () => {
    const { page } = paginas[0]
    const quadro = page.getByRole('region', { name: 'Google Agenda' })
    const janela = page.getByRole('dialog')
    await irPara(page, 'Configurações')
    await quadro.getByRole('button', { name: 'Ligar ao Google Agenda' }).tap()
    await janela.getByText('Uva').tap()
    await medir(page, 'agenda-ligar celular')
    await janela.getByRole('button', { name: 'Continuar com o Google' }).tap()
    await quadro.getByText('Agenda em dia', { exact: true }).waitFor({ timeout: 30_000 })
    await quadro.scrollIntoViewIfNeeded()
    await medir(page, 'agenda-quadro celular')

    await pf(page, 'agendaGravar', { enviado: null }) // como se o envio não tivesse terminado
    await page.reload()
    await esperarApp(page)
    await irPara(page, 'Cronograma')
    await page.getByRole('button', { name: 'Continuar', exact: true }).waitFor()
    await medir(page, 'agenda-cronograma celular')

    await irPara(page, 'Configurações')
    await quadro.getByRole('button', { name: 'Desligar', exact: true }).tap()
    await medir(page, 'agenda-desligar celular')
    await janela.getByRole('button', { name: 'Excluir e desligar' }).tap()
    await quadro.getByRole('button', { name: 'Ligar ao Google Agenda' }).waitFor({ timeout: 20_000 })
    afirmar(google.estado().agendas.length === 0, 'a agenda continua no Google')
  })

  parte('horarios')
  await parada('celular: desligar os horários tira as horas', async () => {
    const { page, viewport } = paginas[0]
    const tempo = await pf(page, 'tempoLer')
    await pf(page, 'tempoSalvar', { ...tempo, ativo: false, minutos: [120, 120, 120, 120, 120, 120, 120] })
    await page.reload()
    await esperarApp(page)
    await irPara(page, 'Cronograma')
    await visao(page, 'Dia')
    await page.locator('button.cal-linha').first().waitFor()
    afirmar((await page.locator('.cal-hora').count()) === 0, 'o Dia ainda é uma linha do tempo')
    await irPara(page, 'Hoje')
    await page.setViewportSize(viewport)
  })

  // ---------- subir edital (6.34) ----------

  parte('edital')
  for (const { nome, page, formato, osQuatro } of paginas) {
    const subir = passosDoEdital(page, 'tap')
    let antes = ''

    await parada(`${nome}: subir o edital, os avisos e a conferência cabem, com alvos de 44 px`, async () => {
      antes = await retrato(page)
      await subir.abrir()
      await medir(page, `edital-subir-${nome}`)
      await subir.escolherPdf(PDFS.digitalizado)
      await page.getByText('Este PDF é uma imagem, sem texto.').waitFor()
      await medir(page, `edital-digitalizado-${nome}`)
      await subir.descartar()
      for (const [arquivo, aviso] of [[PDFS.semCota, 'A leitura de editais esgotou por hoje'], [PDFS.cortado, 'A leitura veio incompleta']]) {
        await subir.escolherPdf(arquivo)
        await page.getByText(aviso).waitFor()
        await medir(page, `${arquivo.name.replace('.pdf', '')}-${nome}`)
        await page.reload()
        await esperarApp(page)
        await subir.abrir()
        await subir.descartar()
      }
      await subir.lerAteConferir(PDFS.comDuvida)
      await subir.abrirMateria('Criminalística')
      await medir(page, `edital-conferir-${nome}`)
      await subir.apertar(/^Corrigir Balística forense/)
      await medir(page, `edital-corrigir-assunto-${nome}`)
      await page.getByRole('textbox', { name: 'Assunto' }).fill('Balística forense e munições')
      await subir.apertar('Guardar')
      await page.getByText('Balística forense e munições').waitFor()
      await subir.confirmarTudo()
    })

    await parada(`${nome}: cria, define os níveis, planeja e registra; os quatro cartões são os mesmos`, async () => {
      afirmar((await subir.criar()) === 3, 'os níveis deviam ser de 3 matérias')
      await page.reload()
      const agora = await cartoes(page)
      afirmar(osQuatro.length === 4 && JSON.stringify(agora.slice(0, 4)) === JSON.stringify(osQuatro), `os quatro cartões mudaram: ${agora.join(' | ')}`)
      afirmar(agora.length === 5 && agora[4].includes(CARGO), `o quinto cartão devia ser o criado: ${agora[4]}`)
      await medir(page, `edital-pagina-inicial-${nome}`)
      await subir.apertar('Continuar')
      await subir.concluirNiveis()
      await subir.planejarEEstudar()
      await page.reload()
      await esperarApp(page)
      afirmar((await registrosDe(page)).length === 1, 'o estudo não ficou depois de recarregar')
    })

    await parada(`${nome}: corrige o edital e exclui o concurso; a PF continua igual`, async () => {
      await irPara(page, 'Edital')
      await medir(page, `edital-da-pessoa-${nome}`)
      await subir.apertar('Corrigir edital')
      await subir.apertar('Corrigir os dados')
      await page.getByLabel('Cargo').fill(CARGO_CORRIGIDO)
      await subir.apertar('Guardar')
      await subir.apertar('Salvar edital')
      await page.getByText('Edital corrigido.').waitFor()
      afirmar((await pf(page, 'perfisLer')).disponiveis.some((p) => p.cargo === CARGO_CORRIGIDO), 'o cargo corrigido não chegou à lista')
      await subir.apertar('Excluir concurso')
      const janela = page.getByRole('dialog', { name: /^Excluir / })
      await janela.waitFor()
      await medir(page, `edital-excluir-${nome}`)
      await subir.apertar('Excluir concurso', janela)
      await page.getByRole('button', { name: /Concurso: .*PF.*Trocar de perfil/ }).waitFor({ timeout: 40_000 })
      await esperarApp(page)
      afirmar(formato === (await page.evaluate(() => document.documentElement.dataset.formato)), 'o formato mudou')
      afirmar((await pf(page, 'perfisLer')).disponiveis.length === 4, 'o concurso excluído continua na lista')
      afirmar((await retrato(page)) === antes, 'a PF mudou depois de criar e excluir outro concurso')
    })
  }

  // ---------- situação do assunto e edição dos assuntos (6.40) ----------

  parte('assuntos')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: marcar, excluir e restaurar um assunto, com alvos de 44 px e sem rolar para o lado`, async () => {
      const materia = (await pf(page, 'editalProgresso')).find((d) => !d.extra && d.topicos.filter((t) => t.situacao === 'nao_iniciado').length >= 2)
      afirmar(materia, 'nenhuma matéria do edital tem dois assuntos não iniciados')
      const [um, dois] = materia.topicos.filter((t) => t.situacao === 'nao_iniciado')
      const linha = (t) => page.locator('[data-linha]').filter({ has: page.getByRole('group', { name: `Situação de ${t.titulo}`, exact: true }) })
      const marcar = (t, valor) => linha(t).getByRole('button', { name: valor, exact: true }).tap()
      const marcado = (t, valor) => linha(t).getByRole('button', { name: valor, exact: true, pressed: true }).waitFor()
      await page.reload()
      await esperarApp(page)
      await irPara(page, 'Edital')
      await page.getByRole('button', { name: new RegExp(`^${materia.nome}`) }).first().tap()
      await marcar(um, 'Finalizado')
      await marcado(um, 'Finalizado')
      await medir(page, `assuntos-${nome}`)

      await page.getByRole('button', { name: `Excluir ${dois.titulo}`, exact: true }).tap()
      await linha(dois).waitFor({ state: 'detached' })
      await page.getByRole('button', { name: '1 excluído', exact: true }).tap()
      await medir(page, `assuntos-excluidos-${nome}`)
      await page.getByRole('button', { name: `Restaurar ${dois.titulo}`, exact: true }).tap()
      await linha(dois).waitFor()

      await page.getByRole('button', { name: 'Adicionar assuntos', exact: true }).tap()
      await page.locator('textarea').waitFor()
      await medir(page, `assuntos-adicionar-${nome}`)
      await page.getByRole('button', { name: 'Cancelar', exact: true }).tap()

      await marcar(um, 'Não iniciado')
      await marcado(um, 'Não iniciado')
    })
  }

  // ---------- anotação (SPEC 6.39): os campos, a linha do Histórico e a janela Estudo gravado ----------

  parte('anotacao')
  for (const { page, formato: f, nome } of paginas)
    await parada(`${nome}: as páginas e a observação cabem no formulário, no Histórico e na janela Estudo gravado`, async () => {
      const PERIODO = { de: '2020-01-01', ate: '2100-01-01' }
      const antes = new Set((await pf(page, 'historicoListar', PERIODO)).itens.map((i) => i.id))
      const { disciplinas } = await pf(page, 'editalLer')
      // 500 caracteres sem um espaço: o pior texto para caber na tela
      const comprida = 'observação-sem-espaço_'.repeat(30).slice(0, 500)
      const semRolar = async (onde) => {
        const [largura, tela] = await page.evaluate(() => [Math.max(document.documentElement.scrollWidth, document.querySelector('main').scrollWidth), window.innerWidth])
        afirmar(largura <= tela, `${onde}: rola ${largura - tela} px para o lado`)
      }
      const janela = async (j, qual) => {
        if (f === 'celular') return telaCheia(page, j, `${qual} ${nome}`)
        await medir(page, `${qual} ${nome}`)
      }

      await irPara(page, 'Histórico')
      await titulo(page, 'Histórico')
      const abrirManual = async () => {
        await page.getByRole('button', { name: /Registrar estudo manual/ }).tap()
        const j = page.getByRole('dialog', { name: 'Registrar estudo manual' })
        await j.getByLabel('Disciplina').selectOption(disciplinas[1].id)
        return j
      }
      const manual = await abrirManual()
      await manual.getByLabel('Da página').fill('42')
      await manual.getByLabel('Até a página').fill('57')
      await manual.getByText('= 16 páginas').waitFor()
      await manual.getByLabel('Observação (opcional)').fill(comprida)
      await janela(manual, 'anotacao manual')
      await manual.getByRole('button', { name: 'Lançar estudo' }).tap()
      await manual.waitFor({ state: 'detached' })
      const linha = page.locator('div.an-lista').filter({ hasText: 'p. 42–57 · 16 páginas' })
      await linha.waitFor()
      // o aviso da baixa (1.15.0) tem um botão de 32 px no toque: mede depois que ele sai
      const semAviso = () => page.getByRole('button', { name: 'Não era esse' }).first().waitFor({ state: 'detached', timeout: 15_000 })
      await semAviso()
      await semRolar('Histórico')
      await medir(page, `anotacao historico ${nome}`)

      const denovo = await abrirManual()
      await denovo.getByText('parou na p. 57').waitFor()
      await denovo.getByRole('button', { name: 'Continuar da 58' }).waitFor()
      await semRolar('Da última vez')
      await janela(denovo, 'anotacao ultima vez')
      await denovo.getByRole('button', { name: 'Cancelar' }).tap()
      await denovo.waitFor({ state: 'detached' })

      await linha.getByRole('button', { name: /^Editar/ }).tap()
      const editar = page.getByRole('dialog', { name: 'Editar tempo de estudo' })
      await editar.getByLabel('Observação (opcional)').waitFor()
      await janela(editar, 'anotacao editar')
      await editar.getByRole('button', { name: 'Cancelar' }).tap()
      await editar.waitFor({ state: 'detached' })

      await irPara(page, 'Cronômetro')
      const bloco = page.getByRole('region', { name: 'Bloco em andamento' })
      await bloco.getByRole('button', { name: 'Regressivo' }).tap()
      await bloco.getByRole('combobox', { name: 'Disciplina' }).selectOption(disciplinas[1].id)
      await bloco.getByText('Teoria', { exact: true }).tap()
      await bloco.getByRole('checkbox', { name: /abrir o registro de bateria/ }).uncheck()
      await bloco.getByRole('button', { name: 'Iniciar', exact: true }).tap()
      await page.evaluate(() => {
        const agora = Date.now.bind(Date)
        window.__agora = Date.now
        Date.now = () => agora() + 5 * 60_000
      })
      await bloco.getByRole('button', { name: 'Concluir bloco' }).tap()
      const gravado = page.getByRole('dialog', { name: 'Estudo gravado' })
      await gravado.waitFor()
      await page.evaluate(() => (Date.now = window.__agora))
      afirmar((await page.getByText(/Da última vez/).count()) === 0, 'o cronômetro mostrou "Da última vez"')
      await gravado.getByRole('button', { name: 'Só a quantidade' }).tap()
      await gravado.getByLabel('Quantidade de páginas').fill('3')
      await gravado.getByLabel('Observação (opcional)').fill('Parei antes das súmulas.')
      await semAviso()
      await medir(page, `anotacao estudo gravado ${nome}`)
      await gravado.getByRole('button', { name: 'Salvar', exact: true }).tap()
      await gravado.waitFor({ state: 'detached' })
      await irPara(page, 'Histórico')
      await page.locator('div.an-lista').filter({ hasText: 'Parei antes das súmulas.' }).getByText('3 páginas', { exact: true }).waitFor()

      for (const i of (await pf(page, 'historicoListar', PERIODO)).itens) if (!antes.has(i.id)) await pf(page, 'sessaoExcluir', i.id)
      await page.evaluate(() => localStorage.removeItem('anotacao.modo'))
    })

  // ---------- detalhes do cronograma (6.41) ----------

  parte('detalhes')
  for (const { nome, page } of paginas) {
    await parada(`${nome}: Detalhes do cronograma cabe na tela, nos dois modos, com alvos de 44 px (6.41)`, async () => {
      const { disciplinas } = await pf(page, 'editalLer')
      const quatro = disciplinas.slice(0, 4).map((d) => d.id)
      for (const [modo, conteudo] of [['cronograma', 'livre'], ['ciclo', 'mentor']]) {
        await pf(page, 'planejamentoCriar', { modo, conteudo, disciplinas: quatro, blocoMin: 60, maxMateriasDia: 2, dias: 10 })
        await irPara(page, 'Hoje')
        await irPara(page, 'Cronograma')
        await titulo(page, 'Cronograma de estudo')
        const botao = page.getByRole('button', { name: 'Detalhes do cronograma' })
        const alvo = await botao.boundingBox()
        afirmar(alvo.height >= 43.5, `${nome}: o botão tem ${alvo.height} px`)
        await botao.tap()
        const janela = page.getByRole('dialog', { name: 'Detalhes do cronograma atual' })
        await janela.getByRole('table').waitFor()
        await medir(page, `detalhes-${modo}-${nome.replaceAll(' ', '-')}`)
        const sobra = await janela.evaluate((e) => e.scrollWidth - e.clientWidth)
        afirmar(sobra <= 0, `${nome}: a janela rola ${sobra} px para o lado`)
        await janela.getByRole('button', { name: 'Fechar' }).tap()
        await janela.waitFor({ state: 'detached' })
      }
    })
  }

  parte('computador')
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
  const [ana, bruno, carla] = PESSOAS_DE_TESTE
  await semear([ana])

  /** Com as bordas de um iPhone (entalhe em cima, barra do sistema embaixo), nada da tela de entrada fica debaixo delas. */
  async function respeitaBordas(page, nome) {
    const [antes, cdp] = [page.viewportSize(), await page.context().newCDPSession(page)]
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } })
    await page.setViewportSize({ width: antes.width, height: 300 }) // baixa, para a tela sempre rolar
    await page.waitForTimeout(300)
    const { alto, pe } = await page.evaluate(() => {
      const main = document.querySelector('main')
      const caixas = () => [...main.querySelectorAll('h1, p, span, button, a, label, img')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1)
      main.scrollTop = 0
      const alto = Math.min(...caixas().map((r) => r.top))
      main.scrollTop = main.scrollHeight
      const pe = innerHeight - Math.max(...caixas().map((r) => r.bottom))
      main.scrollTop = 0
      return { alto, pe }
    })
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
    await cdp.detach()
    await page.setViewportSize(antes)
    afirmar(alto >= 47 && pe >= 34, `${nome}: o conteúdo entra nas bordas do aparelho (${Math.round(alto)} px no alto, ${Math.round(pe)} no pé)`)
  }

  parte('entrada')
  await parada('celular: entrar, aguardar, escolher o concurso, os três passos e "aberto em outro aparelho"', async () => {
    const { viewport } = APARELHOS[0]
    const page = await abrirNavegador(viewport, true, false)
    const botao = (nome) => page.getByRole('button', { name: nome })
    const pergunta = (nome) => page.getByRole('heading', { name: nome }).waitFor({ timeout: 30_000 })
    await botao(`Entrar como ${bruno.nome}`).waitFor({ timeout: 30_000 })
    await medir(page, 'entrar celular')
    await respeitaBordas(page, 'entrar')
    await botao(`Entrar como ${bruno.nome}`).tap()
    await pergunta('Aguardando liberação')
    await medir(page, 'aguardando celular')
    const cartao = await page.locator('main > *').first().boundingBox()
    afirmar(cartao.x <= 12.5 && cartao.width >= viewport.width - 25, `o cartão não ocupa a largura: ${JSON.stringify(cartao)}`)

    await semear([bruno]) // no emulador, virar administrador libera
    await botao('Conferir de novo').tap()
    await page.getByText(/Passo 1 de 3/).waitFor({ timeout: 30_000 })
    await medir(page, 'escolha do concurso celular')
    await respeitaBordas(page, 'escolha do concurso')
    await botao('Continuar').tap()
    const etapa = (n) => page.getByRole('list', { name: 'Etapas' }).locator('[aria-current=step]').filter({ hasText: n }).waitFor({ timeout: 30_000 })
    await etapa('Diagnóstico')
    await medir(page, 'primeiro uso passo 2 celular')
    await respeitaBordas(page, 'primeiro uso')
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

  // SPEC 6.29
  await parada('celular: ler o que o app guarda e apagar os dados, também com o teclado aberto', async () => {
    const antes = consoleErros.length
    const { viewport } = APARELHOS[0]
    const page = await abrirNavegador(viewport, true, false)
    const botao = (nome) => page.getByRole('button', { name: nome, exact: true })
    const pagina = (nome) => page.getByRole('heading', { name: nome }).waitFor({ timeout: 30_000 })
    await botao('O que o app guarda').tap({ timeout: 30_000 })
    const texto = page.getByRole('dialog', { name: 'O que o app guarda' })
    await texto.waitFor()
    await medir(page, 'o que o app guarda celular')
    await page.goBack()
    await texto.waitFor({ state: 'detached' })
    await botao(`Entrar como ${carla.nome}`).tap()
    await pagina('Aguardando liberação')

    const janela = page.getByRole('dialog', { name: 'Apagar meus dados?' })
    const pedir = async () => {
      await botao('Apagar meus dados').tap()
      await janela.waitFor()
      await janela.getByRole('textbox').fill('APAGAR')
      return janela.getByRole('button', { name: 'Apagar meus dados' })
    }
    let confirmar = await pedir()
    const letra = await janela.getByRole('textbox').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    afirmar(letra >= 16, `o campo tem letra de ${letra} px: o iPhone ampliaria a página`)
    await medir(page, 'apagar meus dados celular')
    await page.setViewportSize({ width: 390, height: 500 })
    for (const alvo of [janela.getByRole('textbox'), confirmar]) {
      await alvo.scrollIntoViewIfNeeded()
      const { y, height } = await alvo.boundingBox()
      const naFrente = await alvo.evaluate((e) => {
        const r = e.getBoundingClientRect()
        const topo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return e === topo || e.contains(topo)
      })
      afirmar(y >= 0 && y + height <= 500 && naFrente, `fora do alcance com o teclado aberto: ${Math.round(y)} a ${Math.round(y + height)} px`)
    }
    await foto(page, 'janela-apagar-com-teclado')
    await page.setViewportSize(viewport)

    // o pedido sai e a rede cai antes da resposta
    const BANCO = 'http://127.0.0.1:8080/**'
    let caiu = false
    await page.route(BANCO, (r) => {
      caiu ||= r.request().url().includes(':commit')
      return caiu ? r.abort() : r.continue()
    })
    await confirmar.tap()
    await pagina('Não sei se foi apagado')
    await medir(page, 'nao sei se foi apagado celular')
    await page.unroute(BANCO)
    await botao('Conferir de novo').tap()
    await pagina('Aguardando liberação')

    await page.route('**/accounts:delete*', (r) => r.abort())
    confirmar = await pedir()
    await confirmar.tap()
    await pagina('Falta terminar de apagar')
    await medir(page, 'falta terminar celular')
    await page.unroute('**/accounts:delete*')
    await botao('Terminar de apagar').tap()
    await pagina('Seus dados foram apagados')
    await medir(page, 'dados apagados celular')
    consoleErros.splice(antes, Infinity, ...consoleErros.slice(antes).filter((e) => !/net::ERR_|@firebase\/firestore/.test(e)))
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
