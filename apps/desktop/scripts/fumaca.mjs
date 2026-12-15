// Teste de fumaça (SPEC 11): abre o app numa pasta de dados temporária, faz o onboarding,
// registra uma bateria e um simulado pela interface e captura cada tela nos dois temas.
// Uso: pnpm --filter @pf/desktop fumaca   (capturas em docs/design/capturas/fase-1, fase-2 e fase-3)
import { _electron as electron } from '@playwright/test'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const raiz = resolve(import.meta.dirname, '..')
const saidas = { 1: resolve(raiz, '../../docs/design/capturas/fase-1'), 2: resolve(raiz, '../../docs/design/capturas/fase-2'), 3: resolve(raiz, '../../docs/design/capturas/fase-3') }
let saida = saidas[1]
const dados = mkdtempSync(join(tmpdir(), 'pf-fumaca-'))
const pastaBackup = join(dados, 'backup')
for (const d of Object.values(saidas)) mkdirSync(d, { recursive: true })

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

  // ---------- Fase 2 ----------
  saida = saidas[2]
  await page.getByRole('heading', { name: 'Reforços para a próxima semana' }).waitFor()
  const avisoSim = page.getByRole('status', { name: 'Reforços do simulado' })
  verificar((await avisoSim.getByText('Informática', { exact: true }).count()) === 1 && (await avisoSim.getByText('Raciocínio Lógico').count()) === 0, 'EX-19: reforços do simulado sem Raciocínio Lógico')
  await page.evaluate(() => window.scrollTo(0, 0))
  await capturar('01-simulado-reforcos')

  // Bateria abaixo da régua gera reforço (6.2)
  await page.keyboard.press('Control+b')
  await page.getByRole('heading', { name: 'Registrar bateria' }).waitFor()
  await page.getByLabel('Disciplina').selectOption({ label: 'Contabilidade' })
  await page.getByLabel('Certas', { exact: true }).fill('9')
  await page.getByLabel('Erradas', { exact: true }).fill('5')
  await page.getByLabel('Em branco', { exact: true }).fill('6')
  for (let k = 0; k < 5; k++) await page.getByRole('button', { name: 'Aumentar Desconhecimento' }).click()
  await page.keyboard.press('Control+Enter')
  await page.getByRole('status', { name: 'Reforço gerado' }).waitFor()
  verificar((await page.getByText('Reforço Intenso').count()) >= 1, 'bateria de Contabilidade com AL 20% gera Reforço Intenso')
  await capturar('02-bateria-reforco')

  // Semana (6.4) e mover pelo menu (6.5)
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Meta da semana' }).waitFor()
  await page.waitForTimeout(300)
  const hojeSem = await page.evaluate(() => window.pf.semanaLer())
  const reforcoHoje = hojeSem.valor.itens.some((i) => i.kind === 'reinforcement' && i.disciplinaId === 'contabilidade' && i.data === hojeSem.valor.hoje)
  verificar(reforcoHoje, 'reforço de Contabilidade (fundido com o do simulado) agendado para hoje')
  await capturar('03-semana')
  const domingo = hojeSem.valor.dias[6].data
  const movivel = hojeSem.valor.itens.find((i) => i.kind === 'activity' && i.status === 'pendente' && i.data !== domingo)
  if (movivel) {
    const nome = `Ações: ${({ teoria: 'Teoria', questoes: 'Questões', mapeamento: 'Mapeamento', lei_seca: 'Lei Seca', revisao: 'Revisão', teste: 'Teste' })[movivel.activityType]}, ${movivel.disciplina}`
    await page.getByRole('button', { name: nome, exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Mover para domingo' }).click()
    await page.waitForTimeout(400)
    const depois = await page.evaluate(() => window.pf.semanaLer())
    verificar(depois.valor.itens.some((i) => i.disciplinaId === movivel.disciplinaId && i.activityType === movivel.activityType && i.data === domingo), 'bloco movido para domingo pelo menu')
  } else verificar(false, 'havia um bloco pendente para mover')

  // Modo Atraso (6.6): menos disponibilidade do que a semana pede
  await page.evaluate(() => window.pf.disponibilidadeSalvar([30, 30, 30, 30, 30, 30, 30]))
  await page.getByRole('region', { name: 'Modo Atraso' }).waitFor({ timeout: 5000 })
  verificar(true, 'Modo Atraso liga quando a capacidade cai')
  await page.getByRole('button', { name: 'Prioridades' }).click()
  await page.getByRole('heading', { name: 'Indispensável' }).waitFor()
  await capturar('04-modo-atraso')
  await page.getByRole('button', { name: 'Calendário' }).click()

  // Briefing com o motor
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Blocos de hoje' }).waitFor()
  await page.waitForTimeout(300)
  verificar((await page.getByRole('button', { name: /^Marcar como feito: Reforço Intenso, Contabilidade/ }).count()) === 1, 'Briefing: reforço de Contabilidade entre os blocos de hoje')
  await capturar('05-briefing')
  await page.evaluate((d) => window.pf.disponibilidadeSalvar(d), [150, 150, 150, 150, 150, 270, 180])
  saida = saidas[1]

  // ---------- Fase 3 ----------
  saida = saidas[3]
  const pastaCsv = join(dados, 'flashcards')
  mkdirSync(join(pastaCsv, 'INFORMÁTICA'), { recursive: true })
  writeFileSync(join(pastaCsv, 'INFORMÁTICA', 'Redes e Internet I.csv'), 'pergunta,resposta\n"O que é um endereço IP?","Identificador lógico de um host na rede."\n"Qual a porta padrão do HTTPS?","443."\n', 'utf8')
  mkdirSync(join(pastaCsv, 'IA'), { recursive: true })
  writeFileSync(
    join(pastaCsv, 'IA', 'piloto.json'),
    JSON.stringify({ disciplina: 'informatica', fonte: 'Dossiê de Informática', cards: [{ tipo: 'cebraspe', frente: 'O UDP é orientado à conexão e garante a entrega.', gabarito: 'E', pagina: 3, topico: '99.9' }] }),
    'utf8'
  )
  await page.evaluate((p) => window.pf.configSalvar({ pastaFlashcards: p }), pastaCsv)
  const card = await page.evaluate(() =>
    window.pf.cardCriar({
      tipo: 'cebraspe',
      disciplinaId: 'informatica',
      frente: 'O protocolo HTTP criptografa por padrão o conteúdo trafegado entre o navegador e o servidor.',
      gabarito: 'E',
      pegadinha: 'HTTP não cifra nada; quem cifra é o HTTPS (HTTP sobre TLS).',
      fundamento: 'RFC 9110 e RFC 8446.'
    })
  )
  verificar(card.ok, 'card Certo ou Errado criado pela API')

  // Biblioteca e importação dos CSVs (6.9)
  await page.keyboard.press('Control+4')
  await page.getByRole('heading', { name: 'Revisão do dia' }).waitFor()
  await page.getByRole('button', { name: 'Cards', exact: true }).click()
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('status', { name: 'Resultado da importação' }).waitFor()
  verificar((await page.getByText('2 novos').count()) === 1, 'importação: 2 cards novos de Informática')
  verificar((await page.getByText('1 novos (rascunhos)').count()) === 1, 'importação: card da IA entra como rascunho')
  verificar((await page.getByText('o tópico "99.9" não existe').count()) === 1, 'importação: tópico desconhecido vira aviso')
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.waitForTimeout(400)
  verificar((await page.getByText('2 repetidos pulados').count()) === 1, 'importar de novo não duplica')
  await capturar('01-cards')

  // Revisão: Certo ou Errado respondido errado (nota Errei) e P/R com nota
  await page.getByRole('button', { name: 'Revisar', exact: true }).click()
  await page.getByText('Certo ou Errado', { exact: true }).first().waitFor()
  await page.getByRole('button', { name: 'Certo', exact: true }).click()
  await page.getByText(/Errou\. O gabarito é Errado/).waitFor()
  verificar((await page.getByText('PEGADINHA').count()) === 1, 'resposta errada mostra a pegadinha')
  await capturar('02-arena-errou')
  await page.getByRole('button', { name: /Próximo card/ }).click()
  await page.getByRole('button', { name: /Mostrar resposta/ }).click()
  await page.getByText('RESPOSTA', { exact: true }).waitFor()
  await capturar('03-arena-pergunta')
  await page.getByRole('button', { name: /^Certeza/ }).click()
  await page.waitForTimeout(300)
  const ar = await page.evaluate(() => window.pf.arenaResumo())
  verificar(ar.ok && ar.valor.revisadosHoje === 2, 'duas revisões gravadas na Arena')

  // Falso Domínio (6.3): duas baterias seguidas abaixo da régua sem revisar
  const causas = { desconhecimento: 5, esquecimento: 0, confusao_conceitual: 0, interpretacao: 0, falta_atencao: 0, falta_tempo: 0 }
  const b1 = await page.evaluate(
    (c) => window.pf.bateriaRegistrar({ disciplinaId: 'direito-constitucional', certas: 6, erradas: 5, brancos: 4, revisouAntes: false, gabarito: 'ao_final', causas: c, duracaoMin: 30, source: 'manual' }),
    causas
  )
  verificar(b1.ok && b1.valor.falsoDominio === null, 'primeira bateria baixa ainda não dispara o falso domínio')
  await page.keyboard.press('Control+b')
  await page.getByRole('heading', { name: 'Registrar bateria' }).waitFor()
  await page.getByLabel('Disciplina').selectOption({ label: 'Direito Constitucional' })
  await page.getByLabel('Certas', { exact: true }).fill('9')
  await page.getByLabel('Erradas', { exact: true }).fill('5')
  await page.getByLabel('Em branco', { exact: true }).fill('1')
  for (let k = 0; k < 5; k++) await page.getByRole('button', { name: 'Aumentar Desconhecimento' }).click()
  await page.keyboard.press('Control+Enter')
  await page.getByRole('status', { name: 'Falso domínio' }).waitFor()
  verificar((await page.getByText('nível 3', { exact: true }).count()) >= 1, 'EX-08: Direito Constitucional cai do nível 3 para 2')
  await capturar('04-falso-dominio')

  // Briefing: card da Arena e histórico de nível
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Histórico de nível' }).waitFor()
  await capturar('05-briefing-arena')

  // Edital com conclusão (sem tópicos até a transcrição do edital oficial)
  await page.getByRole('button', { name: 'Edital' }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  await page.getByRole('button', { name: /Direito Constitucional/ }).first().click()
  await capturar('06-edital')

  // Bizu num bloco da semana (4.8)
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Meta da semana' }).waitFor()
  await page.waitForTimeout(300)
  const sem3 = await page.evaluate(() => window.pf.semanaLer())
  const alvo = sem3.valor.itens.find((i) => i.kind === 'activity' && i.status === 'pendente' && i.data)
  if (alvo) {
    const nomeAtiv = { teoria: 'Teoria', questoes: 'Questões', mapeamento: 'Mapeamento', lei_seca: 'Lei Seca', revisao: 'Revisão', teste: 'Teste' }[alvo.activityType]
    await page.getByRole('button', { name: `Ações: ${nomeAtiv}, ${alvo.disciplina}`, exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Bizu' }).click()
    const area = page.getByRole('dialog').getByRole('textbox')
    await area.fill('## Regra\n1. Receita **líquida** vem depois das deduções.')
    await capturar('07-bizu', false)
    await page.keyboard.press('Control+Enter')
    await page.waitForTimeout(300)
    const lido = await page.evaluate((id) => window.pf.bizuDoItem(id), alvo.id)
    verificar(lido.ok && lido.valor.md.includes('Receita'), 'Bizu salvo no bloco da semana')
  } else verificar(false, 'havia um bloco pendente para o Bizu')
  saida = saidas[1]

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

  // Fase 2: meta da semana gerada, reforços do simulado, status do Coruja
  const sem = await page.evaluate(() => window.pf.semanaLer())
  verificar(sem.ok && sem.valor.metaId !== null && sem.valor.itens.length > 0, `meta da semana gerada (${sem.ok ? sem.valor.itens.length : 0} itens)`)
  verificar(sem.ok && sem.valor.bandeja.some((i) => i.kind === 'reinforcement'), 'reforços do simulado na bandeja')
  const coruja = JSON.parse(readFileSync(join(dados, 'coruja-status.json'), 'utf8'))
  verificar(coruja.schemaVersion === 1 && typeof coruja.fala.texto === 'string', `coruja-status.json gravado: "${coruja.fala.texto}"`)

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
