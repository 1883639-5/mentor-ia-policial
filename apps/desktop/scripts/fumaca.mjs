// Teste de fumaça (SPEC 11): abre o app numa pasta de dados temporária, faz o onboarding,
// registra uma bateria e um simulado pela interface e captura cada tela nos dois temas.
// Uso: pnpm --filter @pf/desktop fumaca   (capturas em docs/design/capturas/fase-1)
import { _electron as electron } from '@playwright/test'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const raiz = resolve(import.meta.dirname, '..')
const saida = resolve(raiz, '../../docs/design/capturas/fase-1')
const dados = mkdtempSync(join(tmpdir(), 'pf-fumaca-'))
const pastaBackup = join(dados, 'backup')
mkdirSync(saida, { recursive: true })

const falhas = []
const verificar = (ok, msg) => {
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${msg}`)
  if (!ok) falhas.push(msg)
}

const app = await electron.launch({ args: [raiz, `--dados=${dados}`], cwd: raiz })
try {
  // Diálogos nativos não são automatizáveis: o main devolve a pasta temporária.
  await app.evaluate(({ dialog }, pasta) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [pasta] })
  }, pastaBackup)

  const page = await app.firstWindow()
  await page.setViewportSize({ width: 1280, height: 800 })
  const erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))

  // real = troca o tema pelo atalho (o app inteiro muda); senão só o atributo (onboarding e paleta não têm o atalho).
  const capturar = async (nome, real = true) => {
    for (const tema of ['escuro', 'claro']) {
      if (tema === 'claro') {
        if (real) await page.keyboard.press('Control+Shift+L')
        else await page.evaluate(() => (document.documentElement.dataset.tema = 'claro'))
        await page.waitForFunction(() => document.documentElement.dataset.tema === 'claro')
      }
      await page.waitForTimeout(200)
      await page.screenshot({ path: join(saida, `${nome}-${tema}.png`) })
    }
    if (real) await page.keyboard.press('Control+Shift+L')
    else await page.evaluate(() => (document.documentElement.dataset.tema = 'escuro'))
    await page.waitForFunction(() => document.documentElement.dataset.tema === 'escuro')
  }

  // Onboarding
  await page.getByRole('heading', { name: 'Onde ficam os seus arquivos?' }).waitFor()
  await capturar('01-onboarding-pastas', false)
  await page.getByRole('button', { name: 'Escolher' }).nth(1).click()
  await page.getByText(pastaBackup).waitFor()
  await page.getByRole('button', { name: /Continuar/ }).click()
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio', { name: /^3:/ }).click()
  await capturar('02-onboarding-diagnostico', false)
  await page.getByRole('button', { name: /Continuar/ }).click()
  await capturar('03-onboarding-regua', false)
  await page.getByRole('button', { name: 'Começar a estudar' }).click()

  // Briefing
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  await capturar('04-briefing-vazio')

  // Bateria pela interface (EX-01)
  await page.keyboard.press('Control+b')
  await page.getByRole('heading', { name: 'Registrar bateria' }).waitFor()
  await page.getByLabel('Certas', { exact: true }).fill('14')
  await page.getByLabel('Erradas', { exact: true }).fill('4')
  await page.getByLabel('Em branco', { exact: true }).fill('2')
  for (const c of ['Desconhecimento', 'Desconhecimento', 'Falta de atenção', 'Esquecimento']) await page.getByRole('button', { name: `Aumentar ${c}` }).click()
  verificar((await page.getByText('4 de 4 classificadas').count()) === 1, 'causas somam as erradas')
  verificar((await page.getByText('Equilibrado').count()) === 1, 'EX-01 classificado como equilibrado')
  await capturar('05-bateria')
  await page.keyboard.press('Control+Enter')
  await page.getByText(/nota líquida 10 em 20/).waitFor()
  verificar(true, 'bateria salva pela interface')

  // Simulado pela interface (EX-19)
  await page.keyboard.press('Control+s')
  await page.getByRole('heading', { name: 'Lançar placar do simulado' }).waitFor()
  await page.getByLabel('Título').fill('Simulado de fumaça')
  const placar = {
    Português: [10, 3, 2],
    'Direito Administrativo': [5, 2, 1],
    'Direito Constitucional': [5, 1, 2],
    'Direito Penal e Processual Penal': [4, 2, 2],
    'Legislação Especial': [3, 1, 1],
    'Direitos Humanos': [2, 1, 1],
    'Raciocínio Lógico': [4, 1, 1],
    Estatística: [5, 1, 0],
    Informática: [18, 10, 8],
    Contabilidade: [10, 6, 8]
  }
  for (const [d, [c, e, b]] of Object.entries(placar)) {
    await page.getByLabel(`Certas em ${d}`, { exact: true }).fill(String(c))
    await page.getByLabel(`Erradas em ${d}`, { exact: true }).fill(String(e))
    await page.getByLabel(`Em branco em ${d}`, { exact: true }).fill(String(b))
  }
  await capturar('06-simulado')
  await page.keyboard.press('Control+Enter')
  await page.getByText(/nota líquida 38 de 120/).waitFor()
  verificar(true, 'simulado EX-19 salvo com L = 38')

  // Cronômetro
  await page.keyboard.press('Control+2')
  await page.getByRole('button', { name: /Iniciar/ }).waitFor()
  await capturar('07-cronometro')

  // Briefing com dados
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  await page.waitForTimeout(300)
  await capturar('08-briefing')
  verificar((await page.getByText('Bloco I', { exact: true }).count()) === 1, 'projeção por bloco aparece')

  // Edital e Configurações
  await page.getByRole('button', { name: 'Edital' }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  await capturar('09-edital')
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('heading', { name: 'Configurações', exact: true }).waitFor()
  verificar((await page.getByText('nunca').count()) === 0, 'backup feito ao concluir o onboarding')
  await capturar('10-configuracoes')

  // Paleta Ctrl+K
  await page.keyboard.press('Control+1')
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog').waitFor()
  await capturar('11-paleta', false)
  await page.keyboard.press('Escape')

  // Alternar tema pelo atalho e conferir a persistência
  await page.keyboard.press('Control+Shift+L')
  await page.waitForTimeout(200)
  const cfg = await page.evaluate(() => window.pf.configLer())
  verificar(cfg.ok && cfg.valor.tema === 'claro', 'Ctrl Shift L troca e grava o tema')

  verificar(erros.length === 0, `sem erros no console${erros.length ? ': ' + erros.join(' | ') : ''}`)
} catch (e) {
  falhas.push(String(e))
  console.error(e)
} finally {
  await app.close()
  rmSync(dados, { recursive: true, force: true })
}

console.log(falhas.length ? `\n${falhas.length} falha(s).` : `\nTudo certo. Capturas em ${saida}`)
process.exit(falhas.length ? 1 : 0)
