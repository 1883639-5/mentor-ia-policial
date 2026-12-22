// Fumaça do toque (SPEC 4.18 e 11): o app no celular e no tablet, simulados, com toque, num Chrome (ou Edge, com CANAL=msedge).
// Roda dentro de `firebase emulators:exec` (`pnpm --filter @pf/web fumaca:toque`). Capturas em docs/design/capturas/toque/.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { PESSOAS_DE_TESTE } from '../src/acesso/pessoas-de-teste.ts'
import { afirmar, base, canal, concluirComeco, consoleErros, construirEmulador, encerrar, parada, pedidosDeFora, raiz, servir, vigiar, vigiarRede } from './apoio-fumaca.mjs'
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

  const paginas = []
  for (const a of APARELHOS) {
    await parada(`${a.nome}: entra, conclui o começo e o formato é ${a.formato}`, async () => {
      const page = await abrirNavegador(a.viewport, true)
      paginas.push({ ...a, page })
      await page.getByRole('button', { name: `Entrar como ${a.pessoa}` }).click({ timeout: 30_000 })
      await concluirComeco(page)
      afirmar((await formato(page)) === a.formato, `formato: ${await formato(page)}`)
      // com menos de 16 px, o iPhone dá zoom na página ao tocar no campo
      await page.keyboard.press('Control+b')
      const campo = page.locator('main input, main select').first()
      await campo.waitFor()
      const letra = await campo.evaluate((e) => getComputedStyle(e).fontSize)
      afirmar(letra === '16px', `campo sem zoom: letra de ${letra}`)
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
