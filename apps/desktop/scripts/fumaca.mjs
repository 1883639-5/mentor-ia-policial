// Teste de fumaça (SPEC 11): abre o app numa pasta de dados temporária, faz o onboarding,
// registra uma bateria e um simulado pela interface e captura cada tela nos dois temas.
// Uso: pnpm --filter @pf/desktop fumaca   (capturas em docs/design/capturas/, uma pasta por entrega)
import { _electron as electron } from '@playwright/test'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const require = createRequire(import.meta.url)
const JSZip = require('jszip')

// O roteiro "roda" sempre numa quarta-feira, 10h de São Paulo: é o meio da semana (que começa no domingo), então há dia para onde mover um bloco, o bloco de hoje é sempre o mesmo e nada vira a meia-noite.
const HOJE = '2026-12-16'
const relogio = join(import.meta.dirname, 'relogio-fumaca.cjs')
const desvio = Date.parse(`${HOJE}T13:00:00Z`) - Date.now()
process.env.FUMACA_DESVIO_MS = String(desvio) // o app herda o ambiente
const { deslocarRelogio } = require(relogio)

/** Abre o app com o mesmo relógio no processo principal (-r) e na tela. */
async function abrirApp(args) {
  const app = await electron.launch({ args: ['-r', relogio, ...args], cwd: raiz })
  await app.context().addInitScript(deslocarRelogio, desvio)
  const janela = await app.firstWindow()
  await janela.waitForLoadState()
  // a janela pode ter carregado antes de o addInitScript valer
  if (!(await janela.evaluate(() => 'desvioMs' in Date))) await janela.reload()
  return app
}

/** PDF mínimo: um título e uma linha de corpo por página (Helvetica, WinAnsi). */
function pdfMinimo(paginas) {
  const objs = []
  const esc = (s) => s.replace(/[\\()]/g, (m) => '\\' + m)
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objs[2] = `<< /Type /Pages /Kids [${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${paginas.length} >>`
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  paginas.forEach(([titulo, corpo], i) => {
    const fluxo = `BT /F1 16 Tf 50 740 Td (${esc(titulo)}) Tj ET BT /F1 11 Tf 50 710 Td (${esc(corpo)}) Tj ET`
    objs[4 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`
    objs[5 + i * 2] = `<< /Length ${Buffer.byteLength(fluxo, 'latin1')} >>\nstream\n${fluxo}\nendstream`
  })
  let out = '%PDF-1.4\n'
  const pos = []
  for (let n = 1; n < objs.length; n++) {
    pos[n] = Buffer.byteLength(out, 'latin1')
    out += `${n} 0 obj\n${objs[n]}\nendobj\n`
  }
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${pos.slice(1).map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

async function docxMinimo(paragrafos) {
  const z = new JSZip()
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragrafos.map((p) => `<w:p><w:r><w:t xml:space="preserve">${p}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`)
  return z.generateAsync({ type: 'nodebuffer' })
}

const raiz = resolve(import.meta.dirname, '..')
const saidas = { 1: resolve(raiz, '../../docs/design/capturas/fase-1'), 2: resolve(raiz, '../../docs/design/capturas/fase-2'), 3: resolve(raiz, '../../docs/design/capturas/fase-3'), 4: resolve(raiz, '../../docs/design/capturas/fase-4'), 5: resolve(raiz, '../../docs/design/capturas/historico'), 6: resolve(raiz, '../../docs/design/capturas/planejamento'), 7: resolve(raiz, '../../docs/design/capturas/avaliacao'), 8: resolve(raiz, '../../docs/design/capturas/blocos-ajuda'), 9: resolve(raiz, '../../docs/design/capturas/perfis'), 10: resolve(raiz, '../../docs/design/capturas/formato'), 11: resolve(raiz, '../../docs/design/capturas/tipo-e-animo'), 12: resolve(raiz, '../../docs/design/capturas/cronograma') }
let saida = saidas[1]
const dados = mkdtempSync(join(tmpdir(), 'pf-fumaca-'))
const pastaBackup = join(dados, 'backup')
for (const d of Object.values(saidas)) mkdirSync(d, { recursive: true })

const falhas = []
const verificar = (ok, msg) => {
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${msg}`)
  if (!ok) falhas.push(msg)
}

// Todos os perfis têm edital (Etapa 5): a pasta de editais de teste fica vazia, e o edital embutido de cada perfil vale.
const pastaEditais = join(dados, 'editais-teste')
mkdirSync(pastaEditais)
// Etapas, datas e observações (concurso.json): o PF real não tem; o PRF de teste recebe um arquivo para a página mostrar tudo.
writeFileSync(
  join(pastaEditais, 'prf.concurso.json'),
  JSON.stringify({
    etapas: [{ nome: 'Prova objetiva', descricao: 'Eliminatória e classificatória.', fonte: 'Edital de teste, p. 2' }],
    datas: [
      { rotulo: 'Prova objetiva', data: '2030-05-10', fonte: 'Edital de teste, p. 4' },
      { rotulo: 'Inscrições abertas', data: '2030-03-02', fonte: 'Edital de teste, p. 3' }
    ],
    observacoes: [{ texto: 'Observação de teste sobre o edital.', fonte: 'Edital de teste, p. 7' }]
  })
)
/** Dossiê inventado, com um tópico de incidência alta para cada matéria da lista (repetir pega o seguinte). */
function arquivoDoDossie(materias) {
  const edital = JSON.parse(readFileSync(resolve(raiz, '../../data/perfis/pf-agente/edital.json'), 'utf8'))
  const topicos = materias.map((m, i) => {
    const vez = materias.slice(0, i).filter((x) => x === m).length
    return { id: edital.topicos.filter((t) => t.disciplina === m)[vez].id, incidencia: 'alta', documento: 'Dossiê Exemplo', pagina: vez + 1, tema: `Tema exemplo ${i + 1}` }
  })
  const arquivo = join(dados, 'exemplo.dossie.json')
  writeFileSync(arquivo, JSON.stringify({ formato: 'delogocon-dossie/1', concurso: 'pf-agente', editalVersao: edital.versao, topicos }))
  return arquivo
}
const argumentos = [raiz, `--dados=${dados}`, `--editais-teste=${pastaEditais}`]

// Como o app instalado: só os perfis com edital aparecem em "Qual concurso?"
{
  const limpa = mkdtempSync(join(tmpdir(), 'pf-fumaca-limpa-'))
  const real = await abrirApp([raiz, `--dados=${limpa}`])
  try {
    const page = await real.firstWindow()
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.getByRole('heading', { name: 'Qual concurso você vai prestar?' }).waitFor()
    const opcao = async (nome) => (await page.getByRole('radio', { name: nome }).count()) === 1
    verificar((await page.getByRole('radio').count()) === 4 && (await opcao(/Polícia Federal/)) && (await opcao(/Polícia Rodoviária Federal/)) && (await opcao(/Polícia Civil do Paraná/)) && (await opcao(/Polícia Militar do Paraná/)), 'os quatro concursos aparecem para escolha')
    await page.screenshot({ path: join(saidas[9], '01-escolha-so-pf-escuro.png') })
  } finally {
    await real.close()
    rmSync(limpa, { recursive: true, force: true })
  }
}

// Como a 0.1.0 deixava: o status que o Escritório lia fica na raiz dos dados.
const statusAntigo = ['coruja-status.json', 'coruja-status.json.tmp'].map((n) => join(dados, n))
for (const arquivo of statusAntigo) writeFileSync(arquivo, '{"schemaVersion":2}')
const semStatus = () => !statusAntigo.some((arquivo) => existsSync(arquivo))

/** A janela de conquista (SPEC 4.15) pode abrir a qualquer registro: o teste a fecha, como a pessoa faria. */
const fecharPremios = async (p) => {
  const janela = p.getByRole('dialog').filter({ has: p.getByRole('button', { name: 'Ver conquistas' }) })
  await p.addLocatorHandler(janela, async () => janela.getByRole('button', { name: 'Continuar' }).click(), { noWaitAfter: true })
}

let app = await abrirApp(argumentos)
try {
  // Diálogos nativos não são automatizáveis: o main devolve a pasta temporária.
  await app.evaluate(({ dialog }, pasta) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [pasta] })
  }, pastaBackup)

  let page = await app.firstWindow()
  await page.setViewportSize({ width: 1280, height: 800 })
  await fecharPremios(page)
  const erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))

  // SPEC 8: todo texto ≥ 4,5:1, nas duas cores e nos dois temas. Devolve os textos abaixo disso na tela aberta.
  const baixos = new Set()
  const contrastesBaixos = (cor) => {
    const html = document.documentElement
    const antes = html.dataset.cor
    const parado = document.createElement('style')
    parado.textContent = '*{transition:none!important}'
    document.head.append(parado)
    html.dataset.cor = cor
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const rgb = (c) => (cv.clearRect(0, 0, 1, 1), (cv.fillStyle = c), cv.fillRect(0, 0, 1, 1), [...cv.getImageData(0, 0, 1, 1).data])
    const lum = (c) => c.slice(0, 3).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
    const ruins = new Set()
    for (const e of document.querySelectorAll('#root *, [role=dialog] *')) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !e.checkVisibility({ opacityProperty: true }) || e.closest(':disabled')) continue
      let f = e
      let fundo = [0, 0, 0, 0]
      while (f && fundo[3] < 255) (fundo = rgb(getComputedStyle(f).backgroundColor)), (f = f.parentElement)
      const [a, b] = [lum(rgb(getComputedStyle(e).color)), lum(fundo)]
      const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      if (k < 4.5) ruins.add(`${k.toFixed(2)} "${e.textContent.trim().slice(0, 30)}" ${String(e.className).slice(0, 80)}`)
    }
    html.dataset.cor = antes
    parado.remove()
    return [...ruins]
  }

  // real = troca o tema pelo atalho (o app inteiro muda); senão só o atributo (onboarding e paleta não têm o atalho).
  // telas que o README mostra também em azul
  const emAzul = new Set(['01-mes', '02-semana', '04-dia-passado', '01-briefing-avaliacao', '10-configuracoes', '01-briefing', '02-conquistas', '03-desafios', '04-perfil', '05-mentor'])
  // as outras do README, que também esperam os avisos sumirem
  const semAvisos = new Set([...emAzul, '02-arena-errou', '07-bizus-materiais', '07d-caderno', '01-briefing', '02-conquistas', '03-desafios', '04-perfil', '05-mentor', 'tipo-cronometro', 'tipo-manual-reforco', 'tipo-paineis', 'tipo-versiculo'])
  const capturar = async (nome, real = true) => {
    // foto de tela não dispara o fechamento automático da janela de conquista
    const continuar = page.getByRole('button', { name: 'Ver conquistas' })
    for (let i = 0; i < 6 && (await continuar.isVisible()); i++) await page.keyboard.press('Escape')
    if (semAvisos.has(nome)) {
      await page.waitForTimeout(4500) // os avisos de "Feito" somem em 4 s
      await page.evaluate(() => document.querySelector('main')?.scrollTo(0, 0))
    }
    for (const tema of ['escuro', 'claro']) {
      if (tema === 'claro') {
        if (real) await page.keyboard.press('Control+Shift+L')
        else await page.evaluate(() => (document.documentElement.dataset.tema = 'claro'))
        await page.waitForFunction(() => document.documentElement.dataset.tema === 'claro')
      }
      await page.waitForTimeout(200)
      await page.screenshot({ path: join(saida, `${nome}-${tema}.png`) })
      if (emAzul.has(nome)) {
        await page.evaluate(() => (document.documentElement.dataset.cor = 'azul'))
        await page.waitForTimeout(200)
        await page.screenshot({ path: join(saida, `${nome}-azul-${tema}.png`) })
        await page.evaluate(() => (document.documentElement.dataset.cor = 'amarelo'))
        await page.waitForTimeout(200)
      }
      for (const cor of ['amarelo', 'azul']) for (const r of await page.evaluate(contrastesBaixos, cor)) baixos.add(`${nome} ${tema} ${cor}: ${r}`)
    }
    if (real) await page.keyboard.press('Control+Shift+L')
    else await page.evaluate(() => (document.documentElement.dataset.tema = 'escuro'))
    await page.waitForFunction(() => document.documentElement.dataset.tema === 'escuro')
  }

  // Onboarding: concurso (p2) e depois pastas
  await page.getByRole('heading', { name: 'Qual concurso você vai prestar?' }).waitFor()
  verificar(semStatus(), 'o coruja-status.json antigo é apagado na abertura')
  verificar((await page.title()) === 'DelogoCon', 'a janela se chama DelogoCon')
  verificar((await page.getByRole('radio').count()) === 4, 'com os editais de teste, os quatro concursos aparecem')
  verificar(await page.getByRole('radio', { name: /Polícia Federal/ }).first().isChecked(), 'PF vem marcado')
  verificar((await page.getByText(/sem vínculo com a Polícia Federal/).count()) === 1, 'aviso de app independente no primeiro uso')
  saida = saidas[9]
  await capturar('02-escolha', false)
  await page.setViewportSize({ width: 1024, height: 680 })
  await page.waitForTimeout(400) // a troca de tema ainda está em transição
  await page.screenshot({ path: join(saida, '03-escolha-janela-minima-escuro.png') })
  await page.setViewportSize({ width: 1280, height: 800 })
  saida = saidas[1]
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('heading', { name: 'Onde ficam os seus arquivos?' }).waitFor()
  verificar((await page.getByText('DelogoCon', { exact: true }).count()) === 1, 'o primeiro uso mostra o nome novo')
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

  // Dossiê (SPEC 6.26): sem ele a página avisa; um inventado entra pela janela e vale no resto do roteiro
  await page.getByRole('button', { name: 'Concurso', exact: true }).click()
  await page.getByText('Nenhum dossiê neste concurso.').waitFor()
  verificar((await page.getByRole('button', { name: 'Retirar dossiê' }).count()) === 0 && (await page.getByText(/^Sem ele, todos os tópicos contam como incidência média/).count()) === 1, 'Dossiê: sem ele, a página diz que tudo conta como média')
  const escolherNoDialogo = (caminho) => app.evaluate(({ dialog }, c) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [c] }) }, caminho)
  await escolherNoDialogo(arquivoDoDossie(['informatica', 'informatica', 'informatica', 'contabilidade', 'contabilidade', 'portugues']))
  await page.getByRole('button', { name: 'Importar dossiê' }).click()
  const janelaDossie = page.getByRole('dialog', { name: 'Importar dossiê' })
  await janelaDossie.getByText('6 tópicos com incidência').waitFor()
  verificar((await janelaDossie.getByText('Novos (6)').count()) === 1 && (await janelaDossie.getByText(/outra versão do edital/).count()) === 0, 'Dossiê: a janela mostra os seis novos, sem aviso de edital diferente')
  saida = saidas[9]
  await capturar('12-dossie-conferir', false)
  saida = saidas[1]
  await janelaDossie.getByRole('button', { name: 'Usar este dossiê' }).click()
  await page.getByText('Dossiê importado: 6 tópicos com incidência.').waitFor()
  await page.getByRole('button', { name: 'Trocar dossiê' }).waitFor()
  verificar((await page.getByRole('main').innerText()).includes('Dossiê Exemplo, p. 1'), 'Dossiê: importado, a página mostra o tema e a fonte')
  await escolherNoDialogo(pastaBackup)

  // Bateria pela interface (EX-01)
  await page.keyboard.press('Control+b')
  await page.getByRole('heading', { name: 'Registrar bateria' }).waitFor()
  await page.getByLabel('Certas', { exact: true }).fill('14')
  await page.getByLabel('Erradas', { exact: true }).fill('4')
  await page.getByLabel('Em branco', { exact: true }).fill('2')
  for (const c of ['Desconhecimento', 'Desconhecimento', 'Falta de atenção', 'Esquecimento']) await page.getByRole('button', { name: `Aumentar ${c}` }).click()
  verificar((await page.getByText('4 de 4 classificadas').count()) === 1, 'causas somam as erradas')
  verificar((await page.getByText('Equilibrado').count()) === 1, 'EX-01 classificado como equilibrado')
  verificar((await page.getByRole('heading', { name: 'Calculadora Cebraspe' }).count()) === 1, 'a calculadora leva o nome da banca do perfil')
  verificar((await page.getByRole('button', { name: 'Certo ou Errado', pressed: true }).count()) === 1, '6.21: no PF a bateria começa em Certo ou Errado')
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
  verificar((await page.getByPlaceholder('Ex.: Simulado 4 · Agente PF').count()) === 1, 'Simulados usa o cargo e a sigla do perfil')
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

  // Cronograma (6.4) e mover pelo painel do bloco (6.5)
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
  await page.waitForTimeout(300)
  const hojeSem = await page.evaluate(() => window.pf.semanaLer())
  const reforcoHoje = hojeSem.valor.itens.some((i) => i.kind === 'reinforcement' && i.disciplinaId === 'contabilidade' && i.data === hojeSem.valor.hoje)
  verificar(reforcoHoje, 'reforço de Contabilidade (fundido com o do simulado) agendado para hoje')
  const naTela = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()))
  verificar(hojeSem.valor.hoje === HOJE && naTela === HOJE, `o app e a tela estão no dia fixo do teste, ${HOJE} (app ${hojeSem.valor.hoje}, tela ${naTela})`)
  await capturar('03-semana')
  const visao = page.getByRole('group', { name: 'Visão' })
  await visao.getByRole('button', { name: 'Semana', exact: true }).click()
  const ultimo = hojeSem.valor.dias[hojeSem.valor.dias.length - 1].data
  const diaMesBR = (d) => `${d.slice(8)}/${d.slice(5, 7)}`
  const NOME_TIPO = { teoria: 'Teoria', questoes: 'Questões', mapeamento: 'Mapeamento', lei_seca: 'Lei Seca', revisao: 'Revisão', teste: 'Teste' }
  const movivel = hojeSem.valor.itens.find((i) => i.kind === 'activity' && i.status === 'pendente' && i.data && i.data !== ultimo && i.data >= HOJE)
  if (movivel) {
    const coluna = page.getByRole('region', { name: new RegExp(`, ${diaMesBR(movivel.data)}$`) })
    await coluna.getByRole('button', { name: new RegExp(`^${NOME_TIPO[movivel.activityType]} · ${movivel.disciplina}`) }).first().click()
    await page.getByLabel(/^Mover para: /).fill(ultimo)
    await page.getByRole('button', { name: new RegExp(`^Mover .* para ${diaMesBR(ultimo)}$`) }).click()
    await page.waitForTimeout(400)
    const depois = await page.evaluate(() => window.pf.semanaLer())
    verificar(depois.valor.itens.some((i) => i.disciplinaId === movivel.disciplinaId && i.activityType === movivel.activityType && i.data === ultimo), `bloco movido para ${diaMesBR(ultimo)} pelo campo de data do painel`)
  } else verificar(false, 'havia um bloco pendente para mover')

  // Modo Atraso (6.6): menos disponibilidade do que a semana pede
  await page.evaluate(() => window.pf.disponibilidadeSalvar([30, 30, 30, 30, 30, 30, 30]))
  await page.getByRole('region', { name: 'Modo Atraso' }).waitFor({ timeout: 5000 })
  verificar(true, 'Modo Atraso liga quando a capacidade cai')
  await page.getByRole('button', { name: 'Prioridades' }).click()
  await page.getByRole('heading', { name: 'Indispensável' }).waitFor()
  await capturar('04-modo-atraso')
  await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana', exact: true }).click()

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
    JSON.stringify({ disciplina: 'informatica', fonte: 'Apostila de Informática', cards: [{ tipo: 'cebraspe', frente: 'O UDP é orientado à conexão e garante a entrega.', gabarito: 'E', pagina: 3, topico: '99.9' }] }),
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
  verificar((await page.getByText('Pegadinha').count()) === 1, 'resposta errada mostra a pegadinha')
  await capturar('02-arena-errou')
  await page.getByRole('button', { name: /Próximo card/ }).click()
  await page.getByRole('button', { name: /Mostrar resposta/ }).click()
  await page.getByText('Resposta', { exact: true }).waitFor()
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
  verificar((await page.getByText(/Tópicos do edital de Agente de 2025/).count()) === 1, 'Edital mostra a nota do perfil PF')
  await capturar('06-edital')

  // Bizu com páginas (4.8): janela aberta pela lâmpada do painel do bloco (o card se abre pelo calendário)
  const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  /** Põe o calendário na visão Semana, na semana que tem o dia, e devolve a coluna dele. */
  const irParaODia = async (pg, data) => {
    await pg.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana', exact: true }).click()
    await pg.getByRole('button', { name: 'Hoje', exact: true }).click()
    const coluna = pg.getByRole('region', { name: new RegExp(`, ${data.slice(8)}/${data.slice(5, 7)}$`) })
    await pg.getByRole('button', { name: 'Hoje', exact: true }).waitFor()
    await pg.waitForTimeout(300) // os dias da semana chegam do main logo depois do clique
    for (let k = 0; k < 6 && (await coluna.count()) === 0; k++) {
      await pg.getByRole('button', { name: 'Próximo' }).click()
      await coluna.waitFor({ timeout: 3000 }).catch(() => undefined)
    }
    return coluna
  }
  /** Abre o card pelo calendário (visão Semana); o painel do bloco abre ao lado. */
  const abrirCardPeloCalendario = async (pg, item, nomeTipo) => {
    const coluna = await irParaODia(pg, item.data)
    const nomeCard = new RegExp(`^${nomeTipo} · ${reEsc(item.disciplina)}${item.topico ? ` · ${reEsc(item.topico)}` : ''}`)
    // clicar de novo no card aberto fecha o painel: só se abre o que ainda não está aberto
    const aberto = coluna.getByRole('button', { name: nomeCard, pressed: true })
    if ((await aberto.count()) === 0) await coluna.getByRole('button', { name: nomeCard }).first().click()
  }
  /** Abre o card e, no painel, a lâmpada do Bizu. */
  const abrirBizuDoCard = async (pg, item, nomeTipo) => {
    await abrirCardPeloCalendario(pg, item, nomeTipo)
    await pg.getByRole('region', { name: 'Bizu' }).getByRole('button', { name: /^(Abrir|Escrever)/ }).click()
  }
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
  await page.waitForTimeout(300)
  const sem3 = await page.evaluate(() => window.pf.semanaLer())
  // o resto do roteiro (Materiais › Bizus, PDF) espera o primeiro assunto de Contabilidade: "Conceitos, objetivos e finalidades"
  const pendentesComAssunto = sem3.valor.itens.filter((i) => i.kind === 'activity' && i.status === 'pendente' && i.data && i.data >= HOJE && i.topicoId)
  const alvo = pendentesComAssunto.find((i) => i.disciplinaId === 'contabilidade' && /^Conceitos/.test(i.topico ?? '')) ?? pendentesComAssunto[0]
  if (alvo) {
    const nomeAtiv = { teoria: 'Teoria', questoes: 'Questões', mapeamento: 'Mapeamento', lei_seca: 'Lei Seca', revisao: 'Revisão', teste: 'Teste' }[alvo.activityType]
    const abrirPeloCard = async () => {
      await abrirBizuDoCard(page, alvo, nomeAtiv)
    }
    await abrirPeloCard()
    const janela = page.getByRole('dialog', { name: 'Bizu' })
    const texto = janela.getByRole('textbox', { name: 'Texto da página' })
    await texto.waitFor()
    const lerBizu = () => page.evaluate((id) => window.pf.bizuAbrir(id).then((r) => r.valor), alvo.topicoId)
    verificar((await lerBizu()).paginas.length === 0, 'Bizu: abrir um assunto sem Bizu não cria nada')
    await texto.click()
    await janela.getByRole('button', { name: /^Tipo de texto/ }).click()
    await janela.getByRole('menuitemradio', { name: 'Título', exact: true }).click()
    await page.keyboard.type('Receita')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Control+b')
    await page.keyboard.type('Pegadinha: ')
    await page.keyboard.press('Control+b')
    verificar((await janela.count()) === 1 && (await page.getByRole('heading', { name: 'Cronograma de estudo' }).count()) === 1, 'Bizu: Ctrl+B faz negrito e não troca de tela')
    await janela.getByRole('button', { name: 'Marca-texto amarelo' }).click()
    await janela.getByRole('button', { name: 'Cor vermelho' }).click()
    await page.keyboard.type('líquida vem depois das deduções.')
    await janela.getByRole('button', { name: 'Cor padrão' }).click()
    await janela.getByRole('button', { name: 'Marca-texto amarelo' }).click()
    await page.keyboard.press('Enter')
    await janela.getByRole('button', { name: /^Fonte:/ }).click()
    await janela.getByRole('menuitemradio', { name: /^Patrick Hand/ }).click()
    await janela.getByRole('button', { name: 'Aumentar a fonte' }).click()
    await page.keyboard.type('aviso ≠ autorização')
    await page.keyboard.press('Enter')
    await page.keyboard.type('- primeiro item')
    await janela.getByText('Salvo', { exact: true }).waitFor()
    const p1 = JSON.stringify((await lerBizu()).paginas[0]?.conteudo)
    verificar(['"level":1', '"bold"', '"marca"', '"amarelo"', '"vermelho"', '"mao"', '"tamanho":18', '"bulletList"'].every((x) => p1?.includes(x)), `Bizu: salva sozinho com a formatação (${p1?.slice(0, 80)}…)`)

    await janela.getByRole('button', { name: 'Nova página' }).click()
    await janela.getByRole('button', { name: 'Ações da página Página 2' }).waitFor()
    await texto.click()
    await page.keyboard.type('Segunda página.')
    await janela.getByRole('button', { name: 'Ações da página Página 2' }).click()
    await page.keyboard.press('Escape')
    verificar((await janela.count()) === 1 && (await page.getByRole('menu').count()) === 0, 'Bizu: Esc fecha o menu, não a janela')
    await janela.getByRole('button', { name: 'Ações da página Página 2' }).click()
    await janela.getByRole('menuitem', { name: 'Renomear' }).click()
    await janela.getByRole('textbox', { name: 'Título da página' }).fill('Remédios')
    await page.keyboard.press('Enter')
    await janela.getByRole('button', { name: 'Ações da página Remédios' }).click()
    await janela.getByRole('menuitem', { name: 'Mover para cima' }).click()
    await page.waitForTimeout(300)
    await janela.getByRole('button', { name: /^2\s*Página 2$/ }).click()
    await texto.getByText('aviso ≠ autorização').waitFor()
    await page.keyboard.press('Control+z')
    verificar((await texto.getByText('aviso ≠ autorização').count()) === 1, 'Bizu: o desfazer de uma página não mexe na outra')
    const corpo = (s) => texto.locator(s).first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    verificar((await corpo('h1')) === 24, 'Bizu: o Título aparece maior que o texto')
    await capturar('07-bizu', false)
    await texto.click()
    await page.keyboard.type(' Fim.')
    await page.keyboard.press('Escape')
    await janela.waitFor({ state: 'detached' })
    const depois = await lerBizu()
    verificar(depois.paginas.map((p) => p.titulo).join() === 'Remédios,Página 2' && JSON.stringify(depois.paginas).includes('Fim.'), 'Bizu: fechar grava o que faltava; a ordem e o título ficam')

    await abrirPeloCard()
    await texto.getByText('Segunda página.').waitFor()
    await janela.getByRole('button', { name: 'Ações da página Remédios' }).click()
    await janela.getByRole('menuitem', { name: 'Excluir' }).click()
    await janela.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click()
    await texto.getByText('aviso ≠ autorização').waitFor()
    verificar((await lerBizu()).paginas.length === 1, 'Bizu: excluir a página pede confirmação')
    await janela.getByRole('button', { name: 'Fechar' }).click()

    await abrirCardPeloCalendario(page, alvo, nomeAtiv)
    const previa = page.locator('aside[aria-label^="Card:"]').getByRole('region', { name: 'Bizu' })
    await previa.getByText('aviso ≠ autorização').waitFor()
    verificar(true, 'Bizu: o painel do bloco mostra a prévia da página')
    await capturar('07-bizu-painel', false)
    await page.keyboard.press('Escape')
  } else verificar(false, 'havia um bloco pendente com assunto para o Bizu')
  // ---------- Fase 4 ----------
  saida = saidas[4]
  const pastaMat = join(dados, 'materiais')
  mkdirSync(join(pastaMat, 'D. PENAL e PROCESSUAL PENAL'), { recursive: true })
  mkdirSync(join(pastaMat, 'CONTABILIDADE', 'CADERNOS DE ERROS'), { recursive: true })
  mkdirSync(join(pastaMat, 'BACKUP - MENTOR'), { recursive: true })
  const pagina = (t, corpo) => [t, corpo + ' Este trecho de aula existe para o teste de fumaca ter texto de verdade em cada pagina.']
  writeFileSync(
    join(pastaMat, 'D. PENAL e PROCESSUAL PENAL', 'Lavagem de dinheiro.pdf'),
    pdfMinimo([pagina('LAVAGEM DE DINHEIRO', 'A Lei 9.613 define a lavagem de dinheiro em tres fases: colocacao, ocultacao e integracao.'), pagina('SUJEITOS OBRIGADOS', 'Os sujeitos obrigados comunicam operacoes suspeitas ao COAF.'), pagina('PENAS', 'A pena e de reclusao de tres a dez anos e multa.')])
  )
  writeFileSync(join(pastaMat, 'BACKUP - MENTOR', 'ignorado.pdf'), pdfMinimo([pagina('NAO ENTRA', 'lavagem'), pagina('A', 'b'), pagina('C', 'd')]))
  writeFileSync(join(pastaMat, 'CONTABILIDADE', 'Atalho.gdoc'), '{}')
  writeFileSync(
    join(pastaMat, 'CONTABILIDADE', 'CADERNOS DE ERROS', 'Conceitos Básicos.docx'),
    await docxMinimo(['004. (QUADRIX/CRO-DF/CONTADOR/2023)', '', 'O patrimonio liquido e a diferenca entre o ativo e o passivo exigivel.', '', '006.(CESPE/FUB/CONTADOR/2022)', '', 'A depreciacao nao e fonte de recursos do caixa.'])
  )
  await page.evaluate(([p, bk]) => window.pf.configSalvar({ pastaMateriais: p, pastaBackup: bk }), [pastaMat, join(pastaMat, 'BACKUP - MENTOR')])

  await page.keyboard.press('Control+6')
  await page.getByRole('heading', { name: 'Materiais', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Reindexar' }).click()
  let ind = null
  for (let k = 0; k < 120; k++) {
    await page.waitForTimeout(500)
    const e = await page.evaluate(() => window.pf.materiaisEstado())
    ind = e.valor
    if (e.ok && !e.valor.indexador.rodando && e.valor.indice.documentos > 0) break
  }
  verificar(ind && ind.indice.documentos === 3, `indexação: 3 documentos (PDF, Caderno e gdoc), sem a pasta de backup (veio ${ind?.indice.documentos})`)
  verificar(ind && ind.indice.pendentesExport.length === 1, 'indexação: .gdoc fica em "Precisam de você"')
  await page.getByRole('searchbox').fill('lavagem de dinh')
  await page.locator('mark').first().waitFor()
  verificar((await page.locator('mark').count()) >= 1, 'busca acha o trecho nos PDFs e marca o termo')
  verificar((await page.getByText('ignorado.pdf').count()) === 0, 'a pasta de backup não entra na busca')
  verificar((await page.getByText('Precisam de você').count()) === 1, 'tela lista o que precisa de ação')
  await capturar('01-materiais-busca')

  // Aba Bizus (4.9): lista, filtros, busca e Novo Bizu. O Bizu do bloco da semana, escrito acima, está aqui.
  await page.getByRole('button', { name: 'Bizus', exact: true }).click()
  const linhas = page.getByRole('row').filter({ has: page.getByRole('button', { name: /^Abrir o Bizu de/ }) })
  await linhas.first().waitFor()
  verificar((await linhas.count()) === 1 && (await page.getByText('1 Bizu, 1 página').count()) === 1, 'Bizus: a aba lista o Bizu com a contagem de páginas')
  verificar(await page.getByRole('combobox', { name: 'Assunto' }).isDisabled(), 'Bizus: o assunto libera depois da matéria')
  const busca = page.getByRole('searchbox', { name: 'Buscar no texto dos Bizus' })
  await busca.fill('AUTORIZACAO aviso')
  await linhas.first().waitFor()
  await busca.fill('palavra que não existe')
  await page.getByText('Nenhum Bizu com esses filtros.').waitFor()
  await busca.fill('')
  verificar(true, 'Bizus: a busca acha o texto sem ligar para acento e maiúscula')
  await page.getByRole('button', { name: 'Novo Bizu' }).click()
  const modal = page.getByRole('dialog', { name: 'Novo Bizu' })
  await modal.getByRole('combobox', { name: 'Matéria' }).selectOption('portugues')
  await modal.getByRole('combobox', { name: 'Assunto' }).selectOption({ index: 1 })
  await modal.getByRole('button', { name: 'Abrir o Bizu' }).click()
  await page.getByRole('dialog', { name: 'Bizu' }).getByRole('textbox', { name: 'Texto da página' }).click()
  await page.keyboard.type('Crase antes de masculino não.')
  await page.keyboard.press('Escape')
  await page.getByText('2 Bizus, 2 páginas').waitFor()
  verificar(true, 'Bizus: o novo aparece na lista ao fechar a janela')
  await page.getByRole('combobox', { name: 'Matéria' }).selectOption('portugues')
  await page.getByText('1 Bizu, 1 página').waitFor()
  verificar(true, 'Bizus: filtra por matéria')
  await page.getByRole('combobox', { name: 'Matéria' }).selectOption('')
  await capturar('07-bizus-materiais')
  // PDF do Bizu (4.8): pasta escolhida, concurso, Bizus, matéria, assunto
  const pastaPdf = join(dados, 'exportados')
  mkdirSync(pastaPdf, { recursive: true })
  const semPasta = await page.evaluate(() => window.pf.configLer())
  verificar(semPasta.ok && semPasta.valor.pastaExportacao === '', 'PDF: nenhuma pasta vem escolhida')
  await page.getByRole('button', { name: /^Exportar em PDF o Bizu de Conceitos/ }).click()
  const exportar = page.getByRole('dialog', { name: 'Exportar Bizu em PDF' })
  verificar(await exportar.getByRole('button', { name: 'Exportar PDF' }).isDisabled(), 'PDF: sem pasta não exporta')
  await exportar.getByRole('button', { name: 'Cancelar' }).click()
  await page.evaluate((p) => window.pf.configSalvar({ pastaExportacao: p }), pastaPdf)
  await page.reload()
  await page.getByRole('heading', { name: 'Materiais', exact: true }).or(page.getByRole('heading', { name: /./ }).first()).first().waitFor()
  await page.getByRole('button', { name: /^Materiais/ }).click()
  await page.getByRole('button', { name: 'Bizus', exact: true }).click()
  await page.getByRole('button', { name: /^Abrir o Bizu de Conceitos/ }).click()
  const janelaBizu = page.getByRole('dialog', { name: 'Bizu' })
  await janelaBizu.getByRole('textbox', { name: 'Texto da página' }).waitFor()
  await janelaBizu.getByRole('button', { name: 'Nova página' }).click()
  await janelaBizu.getByRole('navigation', { name: 'Páginas do Bizu' }).getByText('Página 2').waitFor()
  await janelaBizu.getByRole('textbox', { name: 'Texto da página' }).click()
  await page.keyboard.press('Control+b')
  await page.keyboard.type('Ativo é bem e direito.')
  await page.keyboard.press('Control+b')
  // exporta sem esperar o salvamento: a janela grava antes
  await janelaBizu.getByRole('button', { name: 'Exportar PDF' }).click()
  await exportar.getByRole('checkbox', { name: /^2\. Página 2/ }).waitFor()
  await capturar('08-exportar-bizu', false)
  await page.keyboard.press('Escape')
  verificar((await exportar.count()) === 0 && (await janelaBizu.count()) === 1, 'PDF: Esc fecha só a escolha, não o Bizu')
  await janelaBizu.getByRole('button', { name: 'Exportar PDF' }).click()
  await exportar.getByRole('button', { name: 'Exportar PDF' }).click()
  await page.getByText(/PDF salvo em/).waitFor({ timeout: 30_000 })
  const pdfBizu = join(pastaPdf, 'PF - Agente', 'Bizus', 'Contabilidade', 'Conceitos, objetivos e finalidades da contabilidade.pdf')
  verificar(existsSync(pdfBizu), 'PDF: gravado em concurso, Bizus, matéria')
  const folhasDoPdf = () => (readFileSync(pdfBizu, 'latin1').match(/\/Type\s*\/Page\b/g) ?? []).length
  verificar(readFileSync(pdfBizu, 'latin1').startsWith('%PDF') && folhasDoPdf() === 2, 'PDF: duas páginas do Bizu, duas folhas')
  mkdirSync(saidas[4], { recursive: true })
  writeFileSync(join(saidas[4], '08-bizu.pdf'), readFileSync(pdfBizu))
  await janelaBizu.getByRole('button', { name: 'Exportar PDF' }).click()
  await exportar.getByRole('checkbox', { name: /^1\./ }).uncheck()
  await exportar.getByRole('button', { name: 'Exportar PDF' }).click()
  await exportar.waitFor({ state: 'detached', timeout: 30_000 })
  verificar(folhasDoPdf() === 1, 'PDF: só as páginas marcadas, e a versão nova fica no lugar')
  await page.keyboard.press('Escape')
  await janelaBizu.waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Busca', exact: true }).click()
  await page.getByRole('button', { name: 'Cadernos .docx', exact: true }).click()
  await page.getByText('nº 4').waitFor()
  verificar((await page.getByRole('button', { name: 'Virar rascunho' }).count()) === 2, 'Caderno: duas questões, cada uma com "Virar rascunho"')
  await capturar('02-caderno-de-erros')
  await page.getByRole('button', { name: 'Virar rascunho' }).first().click()
  await page.getByText('já virou card').waitFor()
  const rasc = await page.evaluate(() => window.pf.cardsListar({ status: 'rascunho' }))
  verificar(rasc.ok && rasc.valor.some((x) => (x.fonteTexto ?? '').includes('Conceitos Básicos.docx')), 'Caderno: rascunho do card criado com a fonte')

  // Favoritas e Painéis
  const sem4 = await page.evaluate(() => window.pf.semanaLer())
  const fav = sem4.valor.itens.find((i) => i.kind === 'activity' && i.topicoId)
  if (fav) {
    await page.evaluate((id) => window.pf.favoritaMarcar(id, true), fav.id)
    await page.evaluate((id) => window.pf.favoritaEtiquetas(id, ['vespera', '#pegadinha']), fav.id)
  }
  await page.evaluate(() => window.pf.notaCorteSalvar({ ano: 2021, cargo: 'Agente', notaLiquida: 70 }))
  await page.keyboard.press('Control+5')
  await page.getByRole('heading', { name: 'Benchmark', exact: true }).waitFor()
  await page.waitForTimeout(400)
  verificar((await page.getByText('Corte de referência').count()) >= 1, 'Benchmark mostra o corte de referência cadastrado')
  verificar((await page.getByRole('cell', { name: 'III · Contabilidade' }).count()) === 1, 'Painéis usa os nomes dos blocos do perfil')
  await capturar('03-paineis-benchmark')
  for (const [aba, arq] of [['Desempenho', '04-paineis-desempenho'], ['Padrão de Erros', '05-paineis-erros'], ['Jornada', '06-paineis-jornada'], ['Favoritas', '07-paineis-favoritas']]) {
    await page.getByRole('navigation', { name: 'Painéis' }).getByRole('button', { name: aba, exact: true }).click()
    await page.getByRole('heading', { name: aba, exact: true }).waitFor()
    await page.waitForTimeout(300)
    await capturar(arq)
  }
  verificar(!fav || (await page.getByText('#vespera').count()) >= 1, 'Favoritas mostra o bloco e as etiquetas')
  saida = saidas[1]

  // ---------- Histórico e edição de baterias ----------
  saida = saidas[5]
  const rlm = await page.evaluate(() =>
    window.pf.bateriaRegistrar({ disciplinaId: 'rlm', certas: 4, erradas: 14, brancos: 2, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 14 }, duracaoMin: 25, source: 'manual' })
  )
  verificar(rlm.ok && rlm.valor.reforco !== null, 'bateria de RLM com AL −50% gera reforço (preparo do Histórico)')
  const reforcosDe = async (disc) => {
    const s = await page.evaluate(() => window.pf.semanaLer())
    return s.valor.itens.concat(s.valor.bandeja).filter((i) => i.kind === 'reinforcement' && i.disciplinaId === disc && i.status === 'pendente').length
  }
  verificar((await reforcosDe('rlm')) === 1, 'reforço de RLM pendente antes da edição')

  await page.keyboard.press('Control+7')
  await page.getByRole('heading', { name: 'Histórico', exact: true }).waitFor()
  await page.getByRole('button', { name: /^Editar bateria de Raciocínio Lógico/ }).waitFor()
  verificar((await page.getByText('gerou Reforço Intenso').count()) >= 1, 'Histórico: a linha mostra o reforço que a bateria gerou')
  verificar((await page.getByRole('button', { name: /^Abrir simulado/ }).count()) >= 1, 'Histórico: o simulado aparece com "Abrir"')
  await page.waitForTimeout(500)
  await capturar('01-historico')

  // Filtros: disciplina e período
  await page.locator('main select').first().selectOption({ label: 'Raciocínio Lógico' })
  await page.waitForTimeout(250)
  verificar((await page.getByRole('button', { name: /^Editar bateria de Contabilidade/ }).count()) === 0, 'filtro de disciplina esconde as outras baterias')
  await page.getByRole('group', { name: 'Período' }).getByRole('button', { name: 'Semana', exact: true }).click()
  await page.getByRole('button', { name: 'Período anterior' }).click()
  await page.getByText('Nenhum registro com esses filtros.').waitFor()
  verificar(true, 'semana anterior sem registro mostra o aviso de lista vazia')
  await page.getByRole('group', { name: 'Período' }).getByRole('button', { name: 'Ano', exact: true }).click()
  await page.getByRole('button', { name: /^Editar bateria de Raciocínio Lógico/ }).waitFor()
  verificar(true, 'período Ano traz a bateria de volta')
  await page.getByRole('group', { name: 'Período' }).getByRole('button', { name: 'Mês', exact: true }).click()

  // Edição: melhorar a bateria tira o reforço pendente
  await page.getByRole('button', { name: /^Editar bateria de Raciocínio Lógico/ }).click()
  await page.getByRole('dialog', { name: 'Editar bateria' }).waitFor()
  await page.getByLabel('Certas', { exact: true }).fill('17')
  await page.getByLabel('Erradas', { exact: true }).fill('2')
  await page.getByLabel('Em branco', { exact: true }).fill('1')
  verificar((await page.getByRole('button', { name: 'Salvar alterações' }).isDisabled()) === true, 'Salvar fica desligado enquanto as causas não somam as erradas')
  for (let k = 0; k < 12; k++) await page.getByRole('button', { name: 'Diminuir Desconhecimento' }).click()
  await page.getByText('nenhum reforço').waitFor()
  verificar((await page.getByText('2 de 2 erros classificados').count()) === 1, 'edição: causas somam as erradas')
  await capturar('02-editar-bateria', false)
  await page.keyboard.press('Control+Enter')
  await page.getByText('O reforço que ela pedia foi desfeito.').waitFor()
  verificar((await reforcosDe('rlm')) === 0, 'edição: o reforço pendente da bateria saiu')
  const edit = await page.evaluate(() => window.pf.historicoListar({ de: '2020-01-01', ate: '2099-12-31', disciplinaId: 'rlm', tipo: 'bateria' }))
  verificar(edit.ok && edit.valor.itens[0].certas === 17 && edit.valor.itens[0].causas.desconhecimento === 2, 'edição: placar e causas gravados')

  // Exclusão com confirmação na linha
  await page.getByRole('button', { name: /^Excluir bateria de Raciocínio Lógico/ }).click()
  await page.getByRole('alertdialog', { name: 'Confirmar exclusão' }).waitFor()
  await capturar('03-historico-excluir')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir', exact: true }).click()
  await page.getByRole('button', { name: /^Editar bateria de Raciocínio Lógico/ }).waitFor({ state: 'detached' })
  verificar(true, 'excluir a bateria pela lista a tira do Histórico')

  // Estudo manual (tablet → computador): lançado depois, com data de ontem
  const ontem = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() - 86_400_000))
  await page.getByRole('button', { name: 'Registrar estudo manual' }).click()
  await page.getByRole('dialog', { name: 'Registrar estudo manual' }).waitFor()
  await page.locator('input[type="datetime-local"]').fill(`${ontem}T20:00`)
  await page.getByRole('button', { name: '1h30', exact: true }).click()
  await capturar('04-estudo-manual', false)
  await page.keyboard.press('Control+Enter')
  await page.getByText('Estudo de 1h30 lançado.').waitFor()
  const man = await page.evaluate((d) => window.pf.historicoListar({ de: d, ate: d, tipo: 'tempo' }), ontem)
  verificar(man.ok && man.valor.itens.length === 1 && man.valor.itens[0].duracaoMin === 90 && man.valor.itens[0].dia === ontem, 'estudo manual lançado com a data de ontem aparece no Histórico')

  // Bateria lançada depois: o campo de data grava o dia informado
  await page.keyboard.press('Control+B')
  await page.getByRole('heading', { name: 'Registrar bateria' }).waitFor()
  await page.locator('input[type="datetime-local"]').fill(`${ontem}T21:00`)
  await page.locator('#campo-C').fill('10')
  await page.getByRole('button', { name: /^Salvar bateria/ }).click()
  await page.getByText(/Bateria de .* salva/).waitFor()
  const bat = await page.evaluate((d) => window.pf.historicoListar({ de: d, ate: d, tipo: 'bateria' }), ontem)
  verificar(bat.ok && bat.valor.itens.length === 1 && bat.valor.itens[0].dia === ontem, 'bateria lançada depois grava o dia informado')
  saida = saidas[1]

  // Cronômetro
  await page.keyboard.press('Control+2')
  await page.getByRole('button', { name: /Iniciar/ }).waitFor()
  await capturar('07-cronometro')

  // Aviso do cronômetro: aparece fora do Foco enquanto corre, some ao pausar (e no próprio Foco)
  await page.getByRole('button', { name: /Iniciar/ }).click()
  verificar((await page.getByRole('region', { name: 'Cronômetro ativo' }).count()) === 0, 'aviso do cronômetro não aparece no Foco')
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  await page.getByRole('region', { name: 'Cronômetro ativo' }).waitFor()
  await capturar('07b-aviso-cronometro')
  await page.getByRole('region', { name: 'Cronômetro ativo' }).getByRole('button', { name: 'Voltar ao Foco' }).click()
  await page.getByRole('heading', { name: 'Foco' }).first().waitFor().catch(() => undefined)
  await page.keyboard.press('Control+1')
  await page.getByRole('region', { name: 'Cronômetro ativo' }).getByRole('button', { name: 'Pausar' }).click()
  await page.getByRole('region', { name: 'Cronômetro ativo' }).waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined)
  verificar((await page.getByRole('region', { name: 'Cronômetro ativo' }).count()) === 0, 'o aviso do cronômetro some ao pausar')
  // zera para os passos seguintes começarem do cronômetro limpo
  page.once('dialog', (d) => void d.accept())
  await page.keyboard.press('Control+2')
  await page.getByRole('button', { name: /Zerar/ }).click()
  await page.getByRole('button', { name: /Iniciar/ }).waitFor()

  // Caderno de erros (prévia caderno-cronometro c2/c3)
  await page.keyboard.press('Control+e')
  await page.getByRole('heading', { name: 'Caderno de erros' }).waitFor()
  verificar(await page.getByText('Nenhum erro anotado ainda', { exact: false }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'caderno de erros começa vazio')
  await page.getByRole('button', { name: '+ Novo erro' }).click()
  const formErro = page.getByRole('dialog', { name: 'Novo erro' })
  await formErro.waitFor()
  const materiaErro = await formErro.getByLabel('Matéria').inputValue()
  const opcoesTopico = await formErro.getByLabel('Tópico do edital').locator('option').count()
  if (opcoesTopico > 1) await formErro.getByLabel('Tópico do edital').selectOption({ index: 1 })
  await formErro.getByRole('button', { name: 'Confundi' }).click()
  await formErro.getByLabel('Enunciado (ou um resumo)').fill('Questão de teste: a cooperação dolosamente distinta é causa de aumento.')
  await formErro.getByLabel('Resposta certa').fill('Errado: é causa de diminuição.')
  await formErro.getByLabel('Anotação').fill('Reler o art. 29.')
  await capturar('07c-novo-erro', false)
  await formErro.getByRole('button', { name: 'Salvar erro' }).click()
  await page.getByRole('region', { name: /^Erro de / }).first().waitFor()
  const errosApi = await page.evaluate(() => window.pf.errosListar({}))
  verificar(errosApi.ok && errosApi.valor.total === 1 && errosApi.valor.itens[0].motivo === 'confundi' && errosApi.valor.porMotivo.confundi === 1, 'caderno de erros: erro salvo com o motivo')
  verificar(opcoesTopico <= 1 || errosApi.valor.itens[0].topicoId !== null, 'caderno de erros: erro salvo com o tópico')
  await page.getByLabel('Filtrar por matéria').selectOption(materiaErro)
  verificar(!(await page.getByLabel('Filtrar por tópico').isDisabled()) || opcoesTopico <= 1, 'caderno de erros: filtro de tópico liberado depois da matéria')
  if (opcoesTopico > 1) {
    await page.getByLabel('Filtrar por tópico').selectOption({ index: 1 })
    await page.waitForTimeout(300)
    verificar((await page.getByRole('region', { name: /^Erro de / }).count()) === 1, 'caderno de erros: filtro por tópico mostra o erro')
  }
  await capturar('07d-caderno')

  // PDF do caderno (prévia bizu b5): a matéria inteira separada por assunto, ou um assunto só
  const pastaErros = join(dados, 'exportados-erros')
  mkdirSync(pastaErros, { recursive: true })
  await page.evaluate(async ([pasta, materia]) => {
    await window.pf.configSalvar({ pastaExportacao: pasta })
    await window.pf.erroRegistrar({ disciplinaId: materia, topicoId: null, motivo: 'chute', enunciado: 'Questão sem assunto, marcada no chute.', respostaCerta: 'Certo', anotacao: '' })
  }, [pastaErros, materiaErro])
  // a tela lê a configuração ao abrir
  await page.reload()
  await page.getByRole('button', { name: /^Caderno de erros/ }).click()
  await page.getByRole('region', { name: /^Erro de / }).first().waitFor()
  await page.getByRole('button', { name: 'Exportar PDF' }).click()
  const exportarErros = page.getByRole('dialog', { name: 'Exportar Caderno de erros em PDF' })
  await exportarErros.getByText('2 erros', { exact: true }).waitFor()
  verificar((await exportarErros.getByText('(1 sem assunto), separados por assunto', { exact: false }).count()) === (opcoesTopico > 1 ? 1 : 0), 'PDF do caderno: avisa quantos erros e assuntos vão')
  await capturar('08b-exportar-erros', false)
  await exportarErros.getByRole('button', { name: 'Exportar PDF' }).click()
  await page.getByText(/PDF salvo em/).first().waitFor({ timeout: 30_000 })
  const nomeMateria = errosApi.valor.itens[0].disciplina
  const pdfMateria = join(pastaErros, 'PF - Agente', 'Caderno de erros', `${nomeMateria}.pdf`)
  verificar(existsSync(pdfMateria) && readFileSync(pdfMateria, 'latin1').startsWith('%PDF'), 'PDF do caderno: a matéria gravada em concurso, Caderno de erros')
  mkdirSync(saidas[4], { recursive: true })
  writeFileSync(join(saidas[4], '08b-caderno.pdf'), readFileSync(pdfMateria))
  if (opcoesTopico > 1) {
    await page.getByRole('button', { name: 'Exportar PDF' }).click()
    await exportarErros.getByLabel('Assunto').selectOption({ index: 1 })
    await exportarErros.getByText('deste assunto', { exact: false }).waitFor()
    await exportarErros.getByRole('button', { name: 'Exportar PDF' }).click()
    await exportarErros.waitFor({ state: 'detached', timeout: 30_000 })
    const arquivos = readdirSync(join(pastaErros, 'PF - Agente', 'Caderno de erros'))
    verificar(arquivos.length === 2 && arquivos.some((n) => n.startsWith(`${nomeMateria} - `)), 'PDF do caderno: um assunto só vira outro arquivo')
  }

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

  // Cor da interface (SPEC 8): escolhida em Configurações, muda na hora e fica gravada
  verificar(cfg.valor.cor === 'amarelo', 'a cor padrão é o amarelo queimado')
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('button', { name: 'Azul escuro' }).click()
  await page.waitForFunction(() => document.documentElement.dataset.cor === 'azul')
  const cfgAzul = await page.evaluate(() => window.pf.configLer())
  verificar(cfgAzul.ok && cfgAzul.valor.cor === 'azul' && cfgAzul.valor.tema === 'claro', 'Configurações troca e grava a cor, sem mexer no tema')
  await page.screenshot({ path: join(saida, '00-config-azul-claro.png') })
  await page.getByRole('button', { name: 'Amarelo queimado' }).click()
  await page.waitForFunction(() => document.documentElement.dataset.cor === 'amarelo')

  // Fase 2: meta da semana gerada e reforços do simulado
  const sem = await page.evaluate(() => window.pf.semanaLer())
  verificar(sem.ok && sem.valor.metaId !== null && sem.valor.itens.length > 0, `meta da semana gerada (${sem.ok ? sem.valor.itens.length : 0} itens)`)
  // o simulado de quarta manda os reforços para o domingo seguinte (6.8): na bandeja ou nos dias do cronograma que passam dele
  const domingoSeguinte = new Date(Date.parse(`${HOJE}T12:00:00Z`) + 4 * 86_400_000).toISOString().slice(0, 10)
  verificar(sem.ok && [...sem.valor.itens, ...sem.valor.bandeja].some((i) => i.kind === 'reinforcement' && (!i.data || i.data >= domingoSeguinte)), 'reforços do simulado só a partir do domingo seguinte (ou na bandeja)')
  verificar(semStatus(), 'o app não grava mais o coruja-status.json')

  // ───────── Planejamento (SPEC 6.15–6.18): card aberto, assistente, Ciclo e incidência no Edital ─────────
  await page.keyboard.press('Control+Shift+L') // volta ao tema escuro (o teste acima deixou o claro)
  await page.waitForFunction(() => document.documentElement.dataset.tema === 'escuro')
  saida = saidas[6]

  // Card aberto: registra 30 min de um bloco de estudo ("parei no meio") e a sobra vira card
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
  await page.waitForTimeout(300)
  const antes = (await page.evaluate(() => window.pf.semanaLer())).valor
  const estudo = antes.itens.find((i) => i.kind === 'activity' && i.status === 'pendente' && i.data && ['teoria', 'mapeamento', 'lei_seca'].includes(i.activityType) && i.duracaoMin >= 45 && i.data >= HOJE)
  verificar(!!estudo, 'havia um bloco de estudo pendente para abrir')
  if (estudo) {
    const rotulos = { teoria: 'Teoria', mapeamento: 'Mapeamento', lei_seca: 'Lei Seca' }
    await abrirCardPeloCalendario(page, estudo, rotulos[estudo.activityType])
    const painel = page.locator('aside[aria-label^="Card:"]')
    await painel.waitFor()
    verificar((await painel.getByText('Por que este bloco').count()) === 1, 'painel do card mostra "Por que este bloco"')
    await capturar('01-card-aberto')
    await painel.getByRole('spinbutton', { name: 'Minutos estudados' }).fill('30')
    await painel.getByRole('radio', { name: /Parei no meio/ }).click()
    await capturar('02-card-parei-no-meio')
    await painel.getByRole('button', { name: /^Registrar 30 min/ }).click()
    await page.getByText(/30 min registrados\./).waitFor()
    const depois = (await page.evaluate(() => window.pf.semanaLer())).valor
    const feito = depois.itens.find((i) => i.id === estudo.id)
    verificar(feito?.status === 'concluido' && feito.concluidoMin === 30 && feito.parcial === true, 'card concluído com 30 min reais e marcado como "parei no meio"')
    verificar(depois.bandeja.some((i) => i.continuacao && i.duracaoMin === estudo.duracaoMin - 30), `a sobra de ${estudo.duracaoMin - 30} min virou card de continuação na bandeja`)
    await page.keyboard.press('Escape')
  }

  // Assistente: Ciclo com 4 matérias, conteúdo do Mentor
  await page.getByRole('button', { name: 'Novo planejamento' }).click()
  const assistente = page.getByRole('dialog', { name: 'Novo planejamento' })
  await assistente.waitFor()
  await capturar('03-assistente-modo', false)
  await assistente.getByRole('button', { name: 'Continuar' }).click()
  await assistente.getByText('Começar com').waitFor()
  await capturar('04-assistente-materias', false)
  verificar((await assistente.locator('input[type="checkbox"]:checked').count()) === 4, 'assistente sugere 4 matérias de partida')
  await assistente.getByRole('button', { name: 'Continuar' }).click()
  await capturar('05-assistente-conteudo', false)
  await assistente.getByRole('button', { name: 'Continuar' }).click()
  await assistente.getByText('Quantos dias tem o seu cronograma?').waitFor() // passo Período, também no Ciclo
  await assistente.getByRole('button', { name: 'Continuar' }).click()
  await assistente.getByText('Quanto tempo tem cada bloco?').waitFor()
  await assistente.getByRole('button', { name: 'Continuar' }).click()
  await assistente.getByRole('table', { name: 'Minutos por matéria' }).waitFor()
  await capturar('06-assistente-resumo', false)
  await assistente.getByRole('button', { name: 'Criar planejamento' }).click()
  await page.getByText(/Ciclo criado/).waitFor()
  await page.waitForTimeout(400)
  const cic = (await page.evaluate(() => window.pf.semanaLer())).valor
  verificar(cic.planejamento?.modo === 'ciclo' && cic.ciclo?.resumo.length === 4, 'Ciclo criado com 4 matérias na volta 1')
  verificar(cic.ciclo?.sequencia.length > 0 && cic.ciclo.sequencia.every((x) => x.minutos <= 60), 'sequência da volta em sessões de até 60 min')
  await capturar('07-semana-ciclo')

  // Registrar a sugestão de hoje no Ciclo
  // Hoje pode estar cheio (reforço + estudo já registrado): então a primeira projeção também serve.
  await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana', exact: true }).click()
  await page.getByRole('button', { name: 'Hoje', exact: true }).click()
  const sugestao = page.getByRole('button', { name: / · projeção$/ }).first()
  if ((await sugestao.count()) > 0) {
    await sugestao.click()
    const painelCiclo = page.locator('aside[aria-label^="Card:"]')
    await painelCiclo.waitFor()
    await painelCiclo.getByRole('spinbutton', { name: 'Minutos estudados' }).fill('20')
    await painelCiclo.getByRole('button', { name: /^Registrar 20 min/ }).click()
    await page.getByText(/20 min registrados\./).waitFor()
    const ap = (await page.evaluate(() => window.pf.semanaLer())).valor
    verificar(ap.ciclo.resumo.reduce((a, r) => a + r.feitoMin, 0) >= 20, 'registro de 20 min entra na volta do ciclo')
    await capturar('08-ciclo-registrado')
  } else verificar(false, 'havia uma sessão do Ciclo para registrar')

  // Edital: incidência por tópico, com ajuste do usuário
  await page.getByRole('button', { name: 'Edital' }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  await page.getByRole('button', { name: /Contabilidade/ }).first().click()
  await page.getByRole('button', { name: 'Mais cobrados' }).click()
  const grupo = page.getByRole('group', { name: /^Incidência de / }).first()
  await grupo.waitFor()
  await grupo.scrollIntoViewIfNeeded()
  await capturar('09-edital-incidencia')
  const nomeTopico = (await grupo.getAttribute('aria-label')).replace('Incidência de ', '')
  await grupo.getByRole('button', { name: 'Baixa' }).click()
  await page.getByText(/Incidência de .* ajustada para baixa/).waitFor()
  const ed = (await page.evaluate(() => window.pf.editalProgresso())).valor
  const t = ed.flatMap((d) => d.topicos).find((x) => x.titulo === nomeTopico)
  verificar(t?.incidencia === 'baixa' && t.incidenciaUsuario === 'baixa' && t.incidenciaDossie === 'alta', 'ajuste do usuário prevalece sobre o dossiê (e o dossiê continua guardado)')

  // ───────── Avaliação do cronograma (SPEC 6.19): um cronograma de 14 dias fechado no passado, o anterior com compromissos ─────────
  saida = saidas[7]
  const somar = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  // o cronograma anterior (14 dias, fechado na véspera do atual) é semeado direto no banco
  const inicio = somar(hoje, -14)
  const semente = new DatabaseSync(join(dados, 'perfis', 'pf-agente', 'pf-mentor.db'))
  semente.exec('pragma busy_timeout = 4000')
  semente.prepare('insert into weekly_metas (id, week_start, fim, legado, gerada_em, modo_atraso) values (?, ?, ?, 0, ?, 0)').run('cron-anterior', inicio, somar(inicio, 13), new Date().toISOString())
  semente.close()
  const lancados = await page.evaluate(
    async ({ dias }) => {
      const semCausas = { desconhecimento: 0, esquecimento: 0, confusao_conceitual: 0, interpretacao: 0, falta_atencao: 0, falta_tempo: 0 }
      const topicos = (await window.pf.editalProgresso()).valor
      const topico = (d) => topicos.find((x) => x.id === d).topicos[0].id
      const ok = []
      for (const [k, dia] of dias.entries()) {
        if (k % 7 > 4) continue
        ok.push((await window.pf.tempoRegistrar({ disciplinaId: 'informatica', duracaoMin: 70, iniciadaEm: `${dia}T21:00:00.000Z`, source: 'manual' })).ok)
      }
      for (const [k, disciplinaId, certas, erradas, causa] of [[0, 'informatica', 12, 8, 'falta_atencao'], [2, 'contabilidade', 15, 6, 'desconhecimento'], [3, 'portugues', 22, 3, 'interpretacao'], [8, 'informatica', 9, 7, 'falta_atencao']])
        ok.push((await window.pf.bateriaRegistrar({ disciplinaId, topicoId: topico(disciplinaId), certas, erradas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { ...semCausas, [causa]: erradas }, duracaoMin: 45, iniciadaEm: `${dias[k]}T22:30:00.000Z`, source: 'manual' })).ok)
      return ok.every(Boolean)
    },
    { dias: Array.from({ length: 14 }, (_, k) => somar(inicio, k)) }
  )
  verificar(lancados, 'cronograma anterior lançado')
  const atual = (await page.evaluate(() => window.pf.avaliacaoLer())).valor
  verificar(atual?.avaliacao.periodo.inicio === inicio, `avaliação gerada sozinha para o cronograma de ${inicio}`)

  // A avaliação anterior é semeada direto no banco (pela interface só nasce a do último cronograma).
  const db = new DatabaseSync(join(dados, 'perfis', 'pf-agente', 'pf-mentor.db'))
  db.exec('pragma busy_timeout = 4000')
  await page.evaluate((id) => window.pf.avaliacaoRefazer(id), atual.id)
  const retrato = JSON.parse(db.prepare('select dados_json as j from avaliacoes where id = ?').get(atual.id).j)
  const antes14 = { inicio: somar(inicio, -14), fim: somar(inicio, -1) }
  db.prepare('insert into avaliacoes (id, inicio, fim, tom, dados_json, criada_em, lida_em) values (?, ?, ?, ?, ?, ?, ?)').run('anterior', antes14.inicio, antes14.fim, 'alerta', JSON.stringify({ ...retrato, periodo: antes14, tom: 'alerta', compromissos: [] }), new Date().toISOString(), new Date().toISOString())
  db.prepare("insert into compromissos (id, avaliacao_id, chave, ordem, compromisso_json) select id || '-a', 'anterior', chave, ordem, compromisso_json from compromissos where avaliacao_id = ?").run(atual.id)
  db.close()
  await page.evaluate((id) => window.pf.avaliacaoRefazer(id), atual.id)
  const medida = (await page.evaluate(() => window.pf.avaliacaoLer())).valor.avaliacao
  verificar(medida.compromissos.length > 0 && medida.compromissos.some((x) => x.resultado !== 'sem_medida'), `compromissos anteriores medidos (${medida.compromissos.length}); tom ${medida.tom}`)

  await page.keyboard.press('Control+1')
  await page.getByRole('button', { name: 'Ler avaliação' }).waitFor()
  await page.waitForTimeout(400)
  await capturar('01-briefing-avaliacao')
  await page.getByRole('button', { name: 'Ler avaliação' }).click()
  await page.getByRole('heading', { name: 'Avaliação do cronograma', exact: true }).waitFor()
  await page.getByRole('heading', { name: /Desempenho do cronograma/ }).waitFor()
  await page.waitForTimeout(4500) // os avisos de "Feito" somem em 4 s: a captura da avaliação sai limpa (vai para o README)
  await capturar('02-avaliacao-topo')
  for (const [id, nome] of [['assuntos', '03-avaliacao-diagnostico'], ['ritmo', '04-avaliacao-orientacoes'], ['recado', '05-avaliacao-recado']]) {
    await page.evaluate((x) => document.getElementById(x).scrollIntoView({ block: 'start' }), id)
    await capturar(nome)
  }
  await page.getByRole('button', { name: 'Pôr no cronograma' }).first().click()
  await page.getByText('Card criado nos blocos de hoje.').waitFor()
  verificar((await page.getByText('No cronograma', { exact: true }).count()) > 0, '"Pôr no cronograma" cria o card e marca a orientação')

  await page.keyboard.press('Control+5')
  await page.getByRole('navigation', { name: 'Painéis' }).getByRole('button', { name: 'Avaliações' }).click()
  await page.getByText('Como o Coruja escolhe o tom').waitFor()
  await capturar('06-historico')
  await page.getByRole('button', { name: 'Configurações', exact: true }).click()
  await page.getByLabel(/Seu contexto/).fill('Trabalho de dia e estudo à noite.')
  await page.getByLabel(/Seu contexto/).blur()
  await capturar('07-configuracoes-mentoria')
  const cfg2 = (await page.evaluate(() => window.pf.configLer())).valor
  verificar(cfg2.contextoPessoal === 'Trabalho de dia e estudo à noite.', 'contexto pessoal gravado')
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Compromissos' }).waitFor()
  verificar((await page.getByRole('button', { name: 'Ler avaliação' }).count()) === 0, 'lida a avaliação, o aviso some do Briefing')
  await capturar('08-briefing-compromissos')

  // ───────── Blocos do planejamento (SPEC 6.20) e Ajuda ─────────
  saida = saidas[8]
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
  await page.getByRole('button', { name: 'Novo planejamento' }).click()
  const as2 = page.getByRole('dialog', { name: 'Novo planejamento' })
  await as2.waitFor()
  await as2.getByRole('radio', { name: /^Por dia/ }).click()
  await as2.getByRole('button', { name: 'Continuar' }).click()
  await as2.getByText('Começar com').waitFor()
  await as2.getByRole('button', { name: 'Continuar' }).click()
  await as2.getByRole('button', { name: 'Continuar' }).click()
  // passo Período (6.16): 20 dias pelo atalho
  await as2.getByText('Quantos dias tem o seu cronograma?').waitFor()
  await as2.getByRole('group', { name: 'Duração do cronograma' }).getByRole('button', { name: '20 dias', exact: true }).click()
  await capturar('00-assistente-periodo', false)
  await as2.getByRole('button', { name: 'Continuar' }).click()
  await as2.getByText('Quanto tempo tem cada bloco?').waitFor()
  await as2.getByRole('group', { name: 'Duração do bloco' }).getByRole('button', { name: '2h', exact: true }).click()
  await as2.getByRole('group', { name: 'Máximo de matérias por dia' }).getByRole('button', { name: '2', exact: true }).click()
  await as2.getByText(/^Como fica a /).waitFor()
  await capturar('01-assistente-blocos', false)
  await as2.getByRole('button', { name: 'Continuar' }).click()
  await as2.getByText(/Blocos de 2h nos 20 dias/).waitFor()
  await as2.getByText(/Cronograma de 20 dias: de /).waitFor()
  await capturar('02-assistente-resumo', false)
  await as2.getByRole('button', { name: 'Criar planejamento' }).click()
  await page.getByText(/Planejamento criado/).waitFor()
  await page.waitForTimeout(400)
  const crono = (await page.evaluate(() => window.pf.semanaLer())).valor
  verificar(crono.planejamento?.blocoMin === 120 && crono.planejamento?.maxMateriasDia === 2, 'planejamento gravado com blocos de 2h e até 2 matérias por dia')
  const porDia = new Map()
  for (const i of crono.itens.filter((x) => x.kind === 'activity' && x.data && x.status === 'pendente' && !x.continuacao)) (porDia.get(i.data) ?? porDia.set(i.data, new Set()).get(i.data)).add(i.disciplinaId)
  verificar([...porDia.values()].every((s) => s.size <= 2), 'nenhum dia passa de 2 matérias')
  const grupos = new Map()
  for (const i of crono.itens.filter((x) => x.grupo !== null)) grupos.set(i.grupo, [...(grupos.get(i.grupo) ?? []), i])
  // o bloco de hoje pode ser menor (só cabe o que resta do dia): vale conferir um bloco inteiro
  const par = [...grupos.values()].find((g) => g.length === 2 && g[0].duracaoMin + g[1].duracaoMin === 120 && g[1].activityType === 'questoes' && g[0].topicoId === g[1].topicoId)
  if (par?.[0].duracaoMin !== 80) console.log('      blocos:', JSON.stringify([...grupos.values()].map((g) => g.map((i) => `${i.data} ${i.activityType} ${i.duracaoMin} ${i.topicoId}`))))
  verificar(!!par && par[0].duracaoMin === 80 && par[1].duracaoMin === 40, 'bloco de 2h com teoria (1h20) e questões (40 min) do mesmo tópico')
  verificar(crono.dias.length === 20, 'o cronograma novo tem 20 dias')
  await page.getByRole('group', { name: 'Visão' }).getByRole('button', { name: 'Semana', exact: true }).click()
  const diaDoPar = new RegExp(`, ${par[0].data.slice(8)}/${par[0].data.slice(5, 7)}$`)
  verificar((await page.getByRole('region', { name: diaDoPar }).getByRole('button', { name: /^(Teoria|Questões) · / }).count()) >= 2, 'o calendário mostra a teoria e as questões do bloco no mesmo dia')
  await page.getByText(/blocos de 2h/i).waitFor()
  await capturar('03-semana-blocos')

  // ───────── Cronograma de 20 dias: Mês, Semana e Dia, com o histórico (SPEC 4.4) ─────────
  saida = saidas[12]
  await page.setViewportSize({ width: 1280, height: 1100 }) // o Mês tem seis linhas: a de hoje precisa caber na foto
  await page.waitForTimeout(300)
  const dMes = (d) => `${d.slice(8)}/${d.slice(5, 7)}`
  const visaoCal = page.getByRole('group', { name: 'Visão' })
  await visaoCal.getByRole('button', { name: 'Mês', exact: true }).click()
  await page.getByText('dezembro de 2026', { exact: true }).waitFor()
  const celula = (d) => page.getByRole('region', { name: new RegExp(`, ${dMes(d)}$`) })
  const apareceu = (loc) => loc.waitFor({ timeout: 8000 }).then(() => true, () => false) // os dias chegam do main depois do rótulo
  verificar(await apareceu(celula('2026-12-16').getByRole('button', { name: /^(Teoria|Questões|Mapeamento|Lei Seca|Revisão|Teste|Reforço|Aprofundamento) · / }).first()), 'Mês: o dia de hoje traz entradas do cronograma')
  verificar(await apareceu(celula('2026-12-10').getByRole('button', { name: / · / }).first()), 'Mês: o passado fica no calendário (dia 10/12 com o que foi estudado)')
  await capturar('01-mes')
  await visaoCal.getByRole('button', { name: 'Semana', exact: true }).click()
  await celula('2026-12-16').waitFor()
  await capturar('02-semana')
  await visaoCal.getByRole('button', { name: 'Dia', exact: true }).click()
  await page.getByRole('region', { name: 'Resumo do dia' }).waitFor()
  await capturar('03-dia-hoje')
  await visaoCal.getByRole('button', { name: 'Mês', exact: true }).click()
  await page.getByRole('button', { name: /^Abrir o dia .*, 10\/12$/ }).click()
  await page.getByText('O que você fez neste dia', { exact: true }).waitFor()
  await capturar('04-dia-passado')
  await visaoCal.getByRole('button', { name: 'Mês', exact: true }).click()
  await page.getByRole('button', { name: 'Hoje', exact: true }).click()
  await page.getByRole('button', { name: 'Próximo' }).click()
  await page.getByText('janeiro de 2027', { exact: true }).waitFor()
  verificar(true, 'Mês: o Próximo chega a janeiro, onde o cronograma de 20 dias termina')
  await page.getByRole('button', { name: 'Hoje', exact: true }).click()
  await page.setViewportSize({ width: 1280, height: 800 })
  saida = saidas[8]

  await page.keyboard.press('F1')
  await page.getByRole('navigation', { name: 'Artigos da ajuda' }).waitFor()
  await page.getByRole('navigation', { name: 'Artigos da ajuda' }).getByRole('button', { name: 'Como o Mentor monta o cronograma' }).click()
  await page.getByRole('heading', { name: 'Como o Mentor monta o cronograma' }).waitFor()
  await capturar('04-ajuda-artigo')
  await page.getByLabel('Buscar na ajuda').fill('reforço')
  await page.getByText(/\d+ resultados?/i).waitFor()
  verificar((await page.getByRole('navigation', { name: 'Artigos da ajuda' }).getByRole('button', { name: /Reforços e prazos/ }).count()) === 1, 'a busca da Ajuda encontra "Reforços e prazos"')
  await capturar('05-ajuda-busca')
  await page.getByLabel('Buscar na ajuda').press('Enter')
  await page.getByRole('navigation', { name: 'Artigos da ajuda' }).getByRole('button', { name: 'Glossário' }).click()
  await page.getByRole('table').first().waitFor()
  await capturar('06-ajuda-glossario')
  await page.keyboard.press('Control+k')
  await page.keyboard.type('glossário')
  await page.getByRole('option', { name: /Glossário/ }).first().waitFor()
  verificar(true, 'o Ctrl+K encontra artigos da Ajuda')
  await page.keyboard.press('Escape')

  const indice = page.getByRole('navigation', { name: 'Artigos da ajuda' })
  await indice.getByRole('button', { name: 'O que é o DelogoCon' }).click()
  verificar((await page.getByRole('article').getByText('Polícia Federal · Agente').count()) === 1, 'a Ajuda apresenta o concurso do perfil PF')
  verificar((await indice.getByRole('button', { name: /Escritório/ }).count()) === 0, 'o artigo do Coruja no Escritório saiu da Ajuda')
  saida = saidas[9]
  await capturar('03-ajuda-pf')

  // ───────── Página Concurso (SPEC 6.22, docs/plano-perfis.md Etapa 4) ─────────
  await page.getByRole('button', { name: 'Concurso', exact: true }).click()
  await page.getByRole('heading', { name: 'Agente de Polícia Federal', level: 1 }).waitFor()
  const pagConcursoPF = await page.getByRole('main').innerText()
  verificar(/Polícia Federal/i.test(pagConcursoPF), 'Concurso: a página abre com o título do concurso do perfil PF')
  verificar(/Cebraspe/.test(pagConcursoPF) && /Certo ou Errado · erro anula acerto/.test(pagConcursoPF), 'Concurso: banca e forma de correção')
  verificar(/120 itens/.test(pagConcursoPF) && /em 3 blocos/.test(pagConcursoPF), 'Concurso: 120 itens em 3 blocos')
  verificar(/4h30/.test(pagConcursoPF) && /2 min e 15 s por item/.test(pagConcursoPF), 'Concurso: duração e tempo por item')
  verificar(/10 matérias/.test(pagConcursoPF) && /195 tópicos no edital/.test(pagConcursoPF), 'Concurso: 10 matérias e 195 tópicos')
  verificar((await page.getByRole('heading', { name: /^Bloco (I|II|III) · \d+ itens$/i }).count()) === 3, 'Concurso: peso na prova em três blocos')
  verificar((await page.getByRole('listitem').filter({ hasText: /^Informática\s*36$/ }).count()) === 1, 'Concurso: Informática pesa 36 itens')
  verificar(/Dossiê Exemplo, p\. 1/.test(pagConcursoPF) && /Tema exemplo 1/.test(pagConcursoPF), 'Concurso: o que mais cai cita o tema e a fonte do dossiê')
  verificar(/Sem incidência alta no dossiê: .*Direito Administrativo/.test(pagConcursoPF), 'Concurso: matérias sem incidência alta aparecem à parte')
  verificar((await page.getByRole('heading', { name: /^(Etapas|Datas|Observações do edital)$/ }).count()) === 0, 'Concurso: PF não tem etapas, datas nem observações, e a página não inventa nenhuma')
  verificar((await page.getByRole('button', { name: 'Concurso', exact: true }).getAttribute('aria-current')) === 'page', 'Concurso: o item da barra lateral fica marcado')
  await capturar('10-concurso-pf')
  await page.getByRole('button', { name: 'Abrir o Edital' }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  verificar(true, 'Concurso: o botão leva ao Edital')
  await page.getByRole('button', { name: 'Concurso', exact: true }).click()
  await page.getByRole('button', { name: 'Retirar dossiê' }).click()
  await page.getByRole('dialog', { name: 'Retirar dossiê?' }).getByRole('button', { name: 'Retirar dossiê' }).click()
  await page.getByText('Nenhum dossiê neste concurso.').waitFor()
  const semDossie = (await page.evaluate(() => window.pf.editalProgresso())).valor.flatMap((d) => d.topicos)
  verificar(semDossie.every((x) => x.incidenciaDossie === null) && semDossie.some((x) => x.incidenciaUsuario === 'baixa'), 'Dossiê: retirado, a incidência some e o ajuste da pessoa fica')

  // ───────── Perfis por concurso (docs/plano-perfis.md, Etapa 1) ─────────
  saida = saidas[9]
  const registros = async (janela) => (await janela.evaluate(() => window.pf.historicoListar({ de: '2020-01-01', ate: '2099-12-31' }))).valor.itens.length
  const nivelPF = async (janela) => (await janela.evaluate(() => window.pf.editalLer())).valor.disciplinas.map((d) => d.nivelEfetivo).join()
  const antesPF = await registros(page)
  const niveisPF = await nivelPF(page)
  await page.keyboard.press('Control+2')
  await page.getByRole('button', { name: /Iniciar/ }).click()
  await page.waitForTimeout(1200)
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  await page.waitForTimeout(400)

  const seletor = page.getByRole('button', { name: /Trocar de perfil$/ })
  const popup = page.getByRole('dialog', { name: 'Trocar de perfil' })
  await capturar('04-barra-lateral')
  await page.setViewportSize({ width: 1024, height: 680 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(saida, '05-barra-lateral-janela-minima-escuro.png') })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seletor.click()
  await popup.getByText(/\d+ dias? de estudo/).waitFor()
  verificar((await popup.getByText(/ainda não começou/).count()) === 3, 'seletor: PF com dias de estudo, os outros ainda sem começar')
  await capturar('06-seletor', false)
  await page.keyboard.press('Escape')
  verificar((await popup.count()) === 0, 'Esc fecha o seletor')

  // PF → PRF: perfil novo passa pelo primeiro uso, já depois de "Qual concurso?"
  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Rodoviária Federal/ }).click()
  await page.getByRole('heading', { name: 'Onde ficam os seus arquivos?' }).waitFor()
  verificar(true, 'trocar de perfil recarrega e o perfil novo começa o primeiro uso')
  await page.getByRole('button', { name: 'Voltar' }).click()
  verificar(await page.getByRole('radio', { name: /Polícia Rodoviária/ }).isChecked(), '"Voltar" mostra o concurso em uso marcado')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Escolher' }).nth(1).click()
  await page.getByText(pastaBackup).waitFor()
  await page.getByRole('button', { name: /Continuar/ }).click()
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio', { name: /^2:/ }).click()
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.getByRole('button', { name: 'Começar a estudar' }).click()
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  verificar((await page.getByRole('button', { name: /^Concurso: PRF · Policial/ }).count()) === 1, 'barra lateral mostra o perfil PRF')
  verificar((await registros(page)) === 0, 'PRF começa sem histórico')
  verificar(await page.evaluate(() => !JSON.parse(localStorage.getItem('pf.cronometro.prf') ?? 'null')?.iniciadaEm), 'o cronômetro do PF não aparece no PRF')
  await page.evaluate(() => window.pf.bateriaRegistrar({ disciplinaId: 'portugues', certas: 8, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 20, source: 'manual' }))
  await page.waitForTimeout(300)
  await capturar('07-perfil-prf')
  verificar(existsSync(join(pastaBackup, 'prf')), 'o backup do PRF vai para uma subpasta própria')

  await page.keyboard.press('F1')
  await page.getByRole('navigation', { name: 'Artigos da ajuda' }).getByRole('button', { name: 'O que é o DelogoCon' }).click()
  const artigoPRF = await page.getByRole('article').innerText()
  verificar(artigoPRF.includes('Polícia Rodoviária Federal · Policial') && !/Agente|Polícia Federal/.test(artigoPRF), 'no PRF, a Ajuda não fala do concurso da PF')
  await capturar('08-ajuda-prf')
  await page.getByRole('button', { name: 'Edital', exact: true }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  verificar((await page.getByText(/edital de Agente/).count()) === 0, 'no PRF, o Edital não mostra a nota da PF')
  // Etapa 5: o seed da PRF vem do edital de 2021
  await page.getByRole('button', { name: /Legislação de Trânsito/ }).first().click()
  verificar((await page.getByText(/Resoluções do CONTRAN/).count()) >= 1, 'Edital da PRF: Legislação de Trânsito com as resoluções do CONTRAN')
  verificar((await page.getByText(/edital da PRF de 2021/).count()) === 1, 'Edital da PRF mostra a nota do perfil')
  verificar((await page.getByRole('button', { name: /Contabilidade/ }).count()) === 0, 'Edital da PRF não tem as matérias da PF')
  await capturar('09-edital-prf')
  await page.getByRole('button', { name: 'Concurso', exact: true }).click()
  await page.getByRole('heading', { name: 'Policial Rodoviário Federal', level: 1 }).waitFor()
  const pagConcursoPRF = await page.getByRole('main').innerText()
  verificar(!/Agente|Polícia Federal/.test(pagConcursoPRF), 'Concurso: no PRF, nada da PF')
  verificar(/Polícia Rodoviária Federal/i.test(pagConcursoPRF), 'Concurso: o PRF mostra a própria instituição')
  verificar((await page.getByRole('heading', { name: 'Datas', exact: true }).count()) === 1 && /2 de março de 2030/.test(pagConcursoPRF), 'Concurso: datas do concurso.json, com o dia por extenso')
  verificar(pagConcursoPRF.indexOf('2 de março de 2030') < pagConcursoPRF.indexOf('10 de maio de 2030'), 'Concurso: datas em ordem cronológica')
  verificar(/Edital de teste, p\. 4/.test(pagConcursoPRF) && /Edital de teste, p\. 2/.test(pagConcursoPRF) && /Edital de teste, p\. 7/.test(pagConcursoPRF), 'Concurso: cada etapa, data e observação mostra a fonte (documento e página)')
  verificar((await page.getByRole('heading', { name: 'Etapas', exact: true }).count()) === 1 && (await page.getByRole('heading', { name: 'Observações do edital', exact: true }).count()) === 1, 'Concurso: etapas e observações aparecem')
  await capturar('11-concurso-prf')
  await page.keyboard.press('Control+5')
  await page.getByRole('heading', { name: 'Benchmark', exact: true }).waitFor()
  await page.getByRole('cell', { name: /^I · Gerais/ }).waitFor()
  verificar((await page.getByRole('cell', { name: /^II · Trânsito/ }).count()) === 1 && (await page.getByRole('cell', { name: /^III · Direito/ }).count()) === 1, 'no PRF, o Benchmark mostra os três blocos com os nomes da PRF')
  verificar((await page.getByRole('cell', { name: /Gerais e Direitos|Contabilidade/ }).count()) === 0, 'no PRF, os blocos não levam os nomes da PF')
  await capturar('10-benchmark-prf')
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
  await page.waitForTimeout(300)
  verificar(true, 'Planejamento da PRF abre')
  await capturar('11-planejamento-prf')
  await page.keyboard.press('Control+s')
  await page.getByPlaceholder('Ex.: Simulado 4 · Policial PRF').waitFor()
  verificar(true, 'no PRF, o exemplo de simulado usa o cargo e a sigla dele')
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()

  // PRF → PF: nada se perde
  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Federal · Agente/ }).click()
  await page.getByRole('button', { name: /^Concurso: PF · Agente/ }).waitFor()
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  verificar((await registros(page)) === antesPF && (await nivelPF(page)) === niveisPF, `de volta ao PF: os ${antesPF} registros e os níveis continuam`)
  const crono1 = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.cronometro')))
  verificar(crono1.correndoDesde === null && crono1.acumuladoMs >= 1000, 'o cronômetro do PF voltou pausado, com o tempo guardado')
  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Rodoviária Federal/ }).click()
  await page.getByRole('button', { name: /^Concurso: PRF · Policial/ }).waitFor()
  verificar((await registros(page)) === 1, 'de novo no PRF: a bateria está lá, sem repetir o primeiro uso')
  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Federal · Agente/ }).click()
  await page.getByRole('button', { name: /^Concurso: PF · Agente/ }).waitFor()
  const reg = JSON.parse(readFileSync(join(dados, 'perfis.json'), 'utf8'))
  verificar(reg.ultimo === 'pf-agente' && reg.criados.join() === 'pf-agente,prf', 'perfis.json guarda o último usado e os criados')
  verificar(semStatus(), 'trocar de perfil também não grava o coruja-status.json')

  // ───────── Formato de questão (SPEC 6.21, Etapa 6): perfil de múltipla escolha ─────────
  saida = saidas[10]
  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Civil do Paraná/ }).click()
  await page.getByRole('heading', { name: 'Onde ficam os seus arquivos?' }).waitFor()
  await page.getByRole('button', { name: 'Escolher' }).nth(1).click()
  await page.getByText(pastaBackup).waitFor()
  await page.getByRole('button', { name: /Continuar/ }).click()
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio', { name: /^2:/ }).click()
  await page.getByRole('button', { name: /Continuar/ }).click()
  verificar((await page.getByText('Régua da múltipla escolha (acerto)').count()) === 1, '6.21: no primeiro uso da PC-PR a régua é a da múltipla escolha')
  verificar((await page.getByText('70%', { exact: true }).count()) >= 1, '6.21: a régua da múltipla escolha começa em 70%')
  await capturar('01-primeiro-uso-regua-me', false)
  await page.getByRole('button', { name: 'Começar a estudar' }).click()
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  verificar((await page.getByRole('button', { name: /^Concurso: PC-PR · Delegado/ }).count()) === 1, 'barra lateral mostra o perfil PC-PR')
  // Etapa 5: o seed da PC-PR vem do edital de 2026
  await page.getByRole('button', { name: 'Edital', exact: true }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  await page.getByRole('button', { name: /Ciências Forenses/ }).first().click()
  verificar((await page.getByText(/Tanatologia Forense: Fenômenos cadavéricos/).count()) >= 1, 'Edital da PC-PR: tópicos de Ciências Forenses')
  verificar((await page.getByText(/edital de Delegado de 2026/).count()) === 1, 'Edital da PC-PR mostra a nota do perfil')
  saida = saidas[9]
  await capturar('15-edital-pcpr')
  saida = saidas[10]
  await page.keyboard.press('Control+1')
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()

  // EX-38: 18 certas, 6 erradas e 1 em branco → acerto de 72%, acima da régua de 70%
  await page.keyboard.press('Control+b')
  await page.getByRole('heading', { name: 'Registrar bateria' }).waitFor()
  verificar((await page.getByRole('button', { name: 'Múltipla escolha', pressed: true }).count()) === 1, '6.21: na PC-PR a bateria começa em múltipla escolha')
  // EX-39 é de matéria de peso baixo: Direitos Humanos (5 de 100). em Direito Penal (20), o peso alto promove o Leve a Médio.
  await page.getByLabel('Disciplina').selectOption({ label: 'Direitos Humanos' })
  await page.getByLabel('Certas', { exact: true }).fill('18')
  await page.getByLabel('Erradas', { exact: true }).fill('6')
  await page.getByLabel('Em branco', { exact: true }).fill('1')
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Aumentar Desconhecimento' }).click()
  const resultado = page.getByRole('region', { name: 'Resultado' })
  verificar((await resultado.getByText('72%', { exact: true }).count()) === 1 && (await resultado.getByText('Acima da régua.').count()) === 1, 'EX-38: acerto de 72%, acima da régua')
  verificar((await page.getByText('Agressividade', { exact: true }).count()) === 0, '6.21: sem calculadora de agressividade na múltipla escolha')
  await capturar('02-bateria-me')
  await page.keyboard.press('Control+Enter')
  await page.getByText(/acerto de 72% \(18 de 25\)/).waitFor()
  verificar((await page.getByRole('status', { name: 'Reforço gerado' }).count()) === 0, 'EX-38: sem reforço')

  // EX-39: 13/0/7 → 65% (o em branco conta) → Leve; a mesma bateria em Certo ou Errado mostra a calculadora
  await page.getByLabel('Certas', { exact: true }).fill('13')
  await page.getByLabel('Erradas', { exact: true }).fill('0')
  await page.getByLabel('Em branco', { exact: true }).fill('7')
  verificar((await resultado.getByText('Abaixo da régua.').count()) === 1, 'EX-39: 65% fica abaixo da régua')
  await page.getByRole('button', { name: 'Certo ou Errado' }).click()
  verificar((await page.getByText('Agressividade', { exact: true }).count()) === 1, 'trocar para Certo ou Errado traz a calculadora de volta')
  await page.getByRole('button', { name: 'Múltipla escolha' }).click()
  await page.keyboard.press('Control+Enter')
  await page.getByRole('status', { name: 'Reforço gerado' }).getByText('Reforço Leve').waitFor()
  verificar(true, 'EX-39: bateria de múltipla escolha gera reforço Leve pela régua dela')
  await capturar('03-bateria-me-reforco')

  // Simulado em múltipla escolha
  await page.keyboard.press('Control+s')
  await page.getByRole('heading', { name: 'Lançar placar do simulado' }).waitFor()
  verificar((await page.getByRole('button', { name: 'Múltipla escolha', pressed: true }).count()) === 1, '6.21: o simulado começa no formato do perfil')
  await page.getByLabel('Título').fill('Simulado ME de fumaça')
  await page.getByLabel('Certas em Direito Penal', { exact: true }).fill('7')
  await page.getByLabel('Erradas em Direito Penal', { exact: true }).fill('2')
  await page.getByLabel('Em branco em Direito Penal', { exact: true }).fill('1')
  verificar((await page.getByRole('columnheader', { name: 'Acerto', exact: true }).count()) === 1, 'simulado de múltipla escolha mostra a coluna Acerto')
  await capturar('04-simulado-me')
  await page.keyboard.press('Control+Enter')
  await page.getByText(/7 acertos de 10 \(70%\)/).waitFor()
  verificar(true, 'simulado de múltipla escolha salvo com 7 acertos')

  const itensME = (await page.evaluate(() => window.pf.historicoListar({ de: '2020-01-01', ate: '2099-12-31' }))).valor.itens
  verificar(itensME.length === 3 && itensME.every((i) => i.formato === 'me'), 'baterias e simulado da PC-PR gravados em múltipla escolha')

  await page.getByRole('button', { name: 'Configurações', exact: true }).click()
  await page.getByRole('heading', { name: 'Configurações', exact: true }).waitFor()
  verificar((await page.getByText('Régua da múltipla escolha (acerto)').count()) >= 1, 'Configurações tem a régua da múltipla escolha')
  await capturar('05-configuracoes-reguas')

  await page.keyboard.press('Control+5')
  await page.getByRole('heading', { name: 'Benchmark', exact: true }).waitFor()
  await page.getByText(/^acertos de \d+$/).waitFor() // ancorado: o aviso "Feito. Simulado ME…" também diz "acertos de"
  verificar(true, 'Benchmark da PC-PR projeta acertos')
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  await page.getByRole('heading', { name: /^Acerto por semana/ }).waitFor()
  verificar((await page.getByRole('columnheader', { name: 'Acerto', exact: true }).count()) === 1, 'Desempenho da PC-PR mostra o acerto')
  await capturar('06-desempenho-me')
  // uma bateria de Certo ou Errado na PC-PR: o painel passa a oferecer os dois formatos
  const bateriaCE = await page.evaluate(() => window.pf.bateriaRegistrar({ disciplinaId: 'direito-penal', certas: 14, erradas: 4, brancos: 2, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 4 }, duracaoMin: 20, source: 'manual', formato: 'ce' }))
  verificar(bateriaCE.ok && bateriaCE.valor.resultado.formato === 'ce' && bateriaCE.valor.resultado.L === 10, 'na PC-PR, uma bateria pode ser de Certo ou Errado')
  await page.keyboard.press('Control+7')
  await page.getByRole('heading', { name: 'Histórico', exact: true }).waitFor()
  await page.getByText('Acerto · múltipla escolha').waitFor()
  verificar((await page.getByText('Líquido · certo ou errado').count()) === 1, 'Histórico mostra um quadro por formato')
  await capturar('07-historico-formatos')
  await page.keyboard.press('Control+5')
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  await page.getByRole('group', { name: 'Formato das questões' }).waitFor()
  await page.getByRole('group', { name: 'Formato das questões' }).getByRole('button', { name: 'Certo ou Errado' }).click()
  await page.getByRole('heading', { name: /^Acerto líquido por semana/ }).waitFor()
  verificar(true, 'Desempenho troca para Certo ou Errado sem somar os formatos')
  await capturar('08-desempenho-ce-na-pcpr')

  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Federal · Agente/ }).click()
  await page.getByRole('button', { name: /^Concurso: PF · Agente/ }).waitFor()
  verificar((await registros(page)) === antesPF, 'de volta ao PF depois da PC-PR: nada mudou')

  // ───────── Etapa 5: Cadete PM-PR abre com o seed do próprio edital ─────────
  saida = saidas[9]
  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Militar do Paraná/ }).click()
  await page.getByRole('heading', { name: 'Onde ficam os seus arquivos?' }).waitFor()
  await page.getByRole('button', { name: 'Escolher' }).nth(1).click()
  await page.getByText(pastaBackup).waitFor()
  await page.getByRole('button', { name: /Continuar/ }).click()
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio', { name: /^2:/ }).click()
  await page.getByRole('button', { name: /Continuar/ }).click()
  verificar((await page.getByText('Régua da múltipla escolha (acerto)').count()) === 1, 'no primeiro uso do Cadete a régua é a da múltipla escolha')
  await page.getByRole('button', { name: 'Começar a estudar' }).click()
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  verificar((await page.getByRole('button', { name: /^Concurso: PM-PR · Cadete/ }).count()) === 1, 'barra lateral mostra o perfil PM-PR')
  verificar((await registros(page)) === 0, 'Cadete começa sem histórico')
  const discCadete = (await page.evaluate(() => window.pf.bateriaRegistrar({ disciplinaId: 'direito-penal-militar', certas: 6, erradas: 1, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 1 }, duracaoMin: 20, source: 'manual' })))
  verificar(discCadete.ok && discCadete.valor.resultado.formato === 'me', 'Cadete: bateria em Direito Penal Militar, em múltipla escolha')
  await page.getByRole('button', { name: 'Edital', exact: true }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  await page.getByRole('button', { name: /Direito Penal Militar/ }).first().click()
  verificar((await page.getByText(/crimes contra a autoridade ou disciplina militar/).count()) >= 1, 'Edital do Cadete: tópicos do Código Penal Militar')
  verificar((await page.getByText(/edital de Cadete de 2025/).count()) === 1, 'Edital do Cadete mostra a nota do perfil')
  await capturar('12-edital-cadete')
  await page.keyboard.press('Control+5')
  await page.getByRole('heading', { name: 'Benchmark', exact: true }).waitFor()
  await page.getByRole('cell', { name: /^I · Básicos/ }).waitFor()
  verificar((await page.getByRole('cell', { name: /^II · Específicos/ }).count()) === 1, 'no Cadete, o Benchmark mostra Básicos e Específicos')
  await capturar('13-benchmark-cadete')
  await page.keyboard.press('Control+3')
  await page.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
  await page.waitForTimeout(300)
  verificar(true, 'Planejamento do Cadete abre')
  await capturar('14-planejamento-cadete')

  await seletor.click()
  await popup.getByRole('button', { name: /Polícia Federal · Agente/ }).click()
  await page.getByRole('button', { name: /^Concurso: PF · Agente/ }).waitFor()
  verificar((await registros(page)) === antesPF, 'de volta ao PF depois do Cadete: nada mudou')
  await page.getByRole('button', { name: 'Edital', exact: true }).click()
  await page.getByRole('heading', { name: 'Edital', exact: true }).waitFor()
  await page.getByRole('button', { name: /Contabilidade/ }).first().click()
  await page.getByText(/Tópicos do edital de Agente de 2025/).waitFor()
  verificar((await page.getByRole('button', { name: /Direito Penal Militar|Legislação de Trânsito/ }).count()) === 0, 'o Edital do PF continua o do PF')

  // Bizu pela lâmpada do Edital (4.8) e fechar o app sem esperar o salvamento
  const assuntoEdital = (await page.evaluate(() => window.pf.editalProgresso())).valor.find((d) => d.nome.startsWith('Contabilidade')).topicos.at(-1)
  await page.getByRole('button', { name: `Bizu do tópico ${assuntoEdital.titulo}`, exact: true }).click()
  await page.getByRole('dialog', { name: 'Bizu' }).getByRole('textbox', { name: 'Texto da página' }).click()
  await page.keyboard.type('escrito na hora de fechar')
  await app.close()
  app = await abrirApp(argumentos)
  page = await app.firstWindow()
  await page.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  const salvoAoSair = await page.evaluate((id) => window.pf.bizuAbrir(id), assuntoEdital.id)
  verificar(salvoAoSair.ok && JSON.stringify(salvoAoSair.valor.paginas).includes('escrito na hora de fechar'), 'Bizu: fechar o app logo depois de digitar não perde o texto')

  // Migração no app de verdade: volta o banco ao lugar antigo (como na versão anterior) e abre de novo
  const antesDeMudar = await registros(page)
  await app.close()
  for (const s of ['', '-wal', '-shm']) {
    const de = join(dados, 'perfis', 'pf-agente', `pf-mentor.db${s}`)
    if (existsSync(de)) renameSync(de, join(dados, `pf-mentor.db${s}`))
  }
  rmSync(join(dados, 'perfis'), { recursive: true, force: true })
  rmSync(join(dados, 'perfis.json'))
  app = await abrirApp(argumentos)
  const migrada = await app.firstWindow()
  await migrada.getByRole('heading', { name: 'Ordem do dia' }).waitFor()
  verificar((await registros(migrada)) === antesDeMudar, `dados antigos abrem intactos no perfil PF (${antesDeMudar} registros)`)
  verificar(!existsSync(join(dados, 'pf-mentor.db')) && existsSync(join(dados, 'antes-de-perfis', 'pf-mentor.db')), 'o banco antigo saiu da raiz e ficou guardado em antes-de-perfis')

  // Atualizações (p4): fora do app instalado não há procura; a versão baixada é simulada
  const pastaCapturas = resolve(raiz, '../../docs/design/capturas/atualizacoes')
  mkdirSync(pastaCapturas, { recursive: true })
  const fotografar = async (p, nome) => {
    for (const tema of ['escuro', 'claro']) {
      if ((await p.evaluate(() => document.documentElement.dataset.tema)) !== tema) await p.keyboard.press('Control+Shift+L')
      await p.waitForFunction((t) => document.documentElement.dataset.tema === t, tema)
      await p.waitForTimeout(250)
      await p.screenshot({ path: join(pastaCapturas, `${nome}-${tema}.png`) })
    }
  }
  await migrada.setViewportSize({ width: 1280, height: 800 })
  await migrada.getByRole('button', { name: 'Atualizações', exact: true }).click()
  await migrada.getByRole('heading', { name: 'O que há de novo' }).waitFor()
  verificar((await migrada.getByText('funciona só no app instalado').count()) === 1, 'sem instalar, a página avisa que não há atualização automática')
  verificar((await migrada.getByText(/sem vínculo com a Polícia Federal/).count()) === 1, 'aviso de app independente em Atualizações')
  await fotografar(migrada, '01-sem-atualizacao')

  // Mentoria (SPEC 4.14, 4.15, 6.23 a 6.25), sobre um histórico cheio
  page = migrada
  await fecharPremios(page)
  saida = resolve(raiz, '../../docs/design/capturas/mentoria')
  mkdirSync(saida, { recursive: true })
  await page.getByRole('button', { name: /^Briefing/ }).click()
  await page.getByRole('img', { name: /blocos feitos$/ }).waitFor()
  const feitos = async () => Number((await page.getByRole('img', { name: /blocos feitos$/ }).getAttribute('aria-label')).split(' ')[0])
  const marcar = page.getByRole('button', { name: /^Marcar como feito/ }).first()
  // as divisas aparecem antes da lista de blocos: espera o botão, em vez de só contar
  if (await marcar.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
    const antes = await feitos()
    await marcar.click()
    await page.waitForTimeout(900)
    verificar((await feitos()) === antes + 1, 'concluir um bloco preenche uma divisa no Briefing')
  } else verificar(false, 'havia um bloco de hoje para marcar no Briefing')
  // as capturas partem sempre do escuro, para o nome do arquivo dizer o tema certo
  if ((await page.evaluate(() => document.documentElement.dataset.tema)) !== 'escuro') await page.keyboard.press('Control+Shift+L')
  await page.waitForTimeout(600)
  await capturar('01-briefing')
  await page.getByRole('button', { name: /^Conquistas/ }).click()
  await page.getByRole('heading', { name: 'Conquistas' }).waitFor()
  await page.locator('.grade button').first().waitFor()
  verificar((await page.locator('.grade button').count()) === 8, 'Conquistas mostra as oito trilhas de insígnia')
  await capturar('02-conquistas')
  await page.getByRole('tab', { name: 'Desafios' }).click()
  const aceitar = page.getByRole('button', { name: 'Aceitar desafio' })
  if (await aceitar.count()) {
    await aceitar.click()
    await page.getByText(/termina em|termina hoje/).waitFor()
    verificar(true, 'o desafio da semana pode ser aceito e mostra o progresso')
  }
  await capturar('03-desafios')
  await page.getByRole('button', { name: 'Seu perfil' }).click()
  await page.getByRole('button', { name: 'Editar perfil' }).click()
  await page.getByRole('textbox', { name: 'Nome' }).fill('Seu nome')
  await page.getByRole('textbox', { name: 'Nome' }).press('Enter')
  await page.getByRole('button', { name: 'Harpia' }).click()
  await page.getByRole('button', { name: 'Concluir' }).click()
  verificar(await page.getByRole('heading', { name: 'Seu nome' }).isVisible(), 'o nome do perfil é salvo')
  await capturar('04-perfil')
  await page.getByRole('button', { name: 'Configurações', exact: true }).click()
  await page.getByRole('radio', { name: /Corujão/ }).click()
  await page.getByText(/começa em/).waitFor()
  const depois = (await page.evaluate(() => window.pf.configLer())).valor
  verificar(depois.nivelMentorProximo === 'dificil' && depois.nivelMentor === 'medio', 'a troca de nível fica marcada para o domingo')
  await capturar('05-mentor')
  await page.setViewportSize({ width: 1024, height: 700 })
  for (const tela of [/^Briefing/, /^Conquistas/]) {
    await page.getByRole('button', { name: tela }).click()
    await page.waitForTimeout(500)
    verificar(await page.evaluate(() => document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth), `${tela.source.slice(1)} não estoura na janela mínima`)
  }
  await app.close()

  const simulada = join(dados, 'atualizacao-teste.json')
  writeFileSync(
    simulada,
    JSON.stringify([
      { versao: '0.2.0', data: '2027-01-05', itens: [{ tipo: 'novidade', texto: 'Perfil PRF.' }, { tipo: 'melhoria', texto: 'A página Concurso mostra o que mais cai.' }] },
      { versao: '0.1.0', data: '2026-12-20', itens: [{ tipo: 'correcao', texto: 'O bloco menor não some mais ao arrastar.' }] }
    ])
  )
  app = await abrirApp([...argumentos, `--atualizacao-teste=${simulada}`])
  const nova = await app.firstWindow()
  await nova.setViewportSize({ width: 1280, height: 800 })
  await nova.getByText('Versão 0.2.0 pronta para instalar: veja em Atualizações.').waitFor()
  verificar(true, 'versão baixada gera aviso na tela')
  await nova.getByRole('button', { name: /^Atualizações/ }).click()
  await nova.getByText('Versão 0.2.0 pronta para instalar', { exact: true }).waitFor()
  verificar((await nova.getByRole('button', { name: 'Reiniciar e atualizar' }).count()) === 1, 'oferece reiniciar e atualizar')
  verificar((await nova.getByRole('heading', { name: '0.2.0' }).count()) === 1, 'mostra as novidades da versão baixada')
  await nova.waitForTimeout(4500) // o aviso some sozinho
  await fotografar(nova, '02-pronta')
  await nova.getByRole('button', { name: 'Depois' }).click()
  await nova.getByText('Ela será instalada quando você fechar o app.').waitFor()
  verificar(true, '"Depois" adia para o fechamento')
  await nova.getByRole('button', { name: 'Recolher barra lateral' }).click()
  await fotografar(nova, '03-adiada-barra-recolhida')
  await nova.getByRole('button', { name: 'Expandir barra lateral' }).click()

  // Bloco sem assunto (4.8): a lâmpada pede o assunto. Fica no fim: a bateria abaixo cria um reforço sem tópico.
  await nova.evaluate(() => window.pf.bateriaRegistrar({ disciplinaId: 'informatica', certas: 2, erradas: 18, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 18 }, duracaoMin: 20, source: 'manual' }))
  const semAssunto = await nova.evaluate(() => window.pf.semanaLer().then((r) => r.valor.itens.find((i) => i.disciplinaId && !i.topicoId && i.kind === 'reinforcement' && i.status === 'pendente' && i.data && i.data >= r.valor.hoje)))
  if (semAssunto) {
    await nova.keyboard.press('Control+3')
    await nova.getByRole('heading', { name: 'Cronograma de estudo' }).waitFor()
    // o reforço sem tópico pode dividir o nome do botão com outros da mesma matéria: abre um a um até achar
    await irParaODia(nova, semAssunto.data)
    const botoes = nova.getByRole('button', { name: new RegExp(`^Reforço · ${reEsc(semAssunto.disciplina)}`) })
    await botoes.first().waitFor()
    const janela = nova.getByRole('dialog', { name: 'Bizu' })
    for (let n = 0; n < (await botoes.count()); n++) {
      await botoes.nth(n).click()
      await nova.getByRole('region', { name: 'Bizu' }).getByRole('button', { name: /^(Abrir|Escrever)/ }).click()
      await janela.getByRole('button', { name: 'Fechar' }).waitFor()
      if (await janela.getByRole('combobox', { name: 'Assunto' }).count()) break
      await janela.getByRole('button', { name: 'Fechar' }).click()
    }
    await janela.getByRole('combobox', { name: 'Assunto' }).selectOption({ index: 1 })
    await janela.getByRole('button', { name: 'Abrir o Bizu' }).click()
    await janela.getByRole('textbox', { name: 'Texto da página' }).waitFor()
    verificar(true, 'Bizu: bloco sem assunto pede o assunto antes de abrir')
    await janela.getByRole('button', { name: 'Fechar' }).click()
  } else verificar(false, 'havia um bloco sem assunto para o Bizu')

  // ---------- Tipo de estudo e palavra do Coruja (desenho 2026-12-19, seções 6 e 9) ----------
  // Fica no fim: os reforços e as sessões criados aqui não entram nas contagens de antes.
  page = nova
  saida = saidas[11]
  await fecharPremios(page)
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
  await page.setViewportSize({ width: 1280, height: 1100 })
  // capturar() parte do tema escuro; a parte de antes pode ter deixado o claro
  if ((await page.evaluate(() => document.documentElement.dataset.tema)) !== 'escuro') await page.keyboard.press('Control+Shift+L')
  await page.waitForFunction(() => document.documentElement.dataset.tema === 'escuro')
  const abertos = () => page.evaluate(() => window.pf.reforcosAbertos().then((r) => r.valor))
  await page.evaluate(() => window.pf.bateriaRegistrar({ disciplinaId: 'contabilidade', certas: 2, erradas: 18, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 18 }, duracaoMin: 20, source: 'manual' }))
  const reforco = (await abertos()).find((r) => r.disciplinaId === 'contabilidade')
  verificar(!!reforco, 'há um reforço aberto de Contabilidade para os tipos de estudo')

  await page.keyboard.press('Control+2')
  const zerar = page.getByRole('button', { name: /Zerar/ })
  if (await zerar.count()) {
    page.once('dialog', (d) => void d.accept())
    await zerar.click()
  }
  const tipos = page.getByRole('group', { name: 'Tipo de estudo' })
  const tipo = (nome) => tipos.getByRole('radio', { name: nome, exact: true })
  const escolher = (nome) => tipos.getByText(nome, { exact: true }).click()
  const caixa = page.getByRole('checkbox', { name: 'Ao concluir, abrir o registro de bateria' })
  await page.getByRole('combobox', { name: 'Disciplina' }).selectOption('contabilidade')
  await escolher('Questões')
  verificar((await tipo('Questões').isChecked()) && (await caixa.isChecked()), 'cronômetro: Questões marca a caixa de bateria')
  await escolher('Lei Seca')
  verificar(!(await caixa.isChecked()), 'cronômetro: Lei Seca desmarca a caixa de bateria')
  await escolher('Reforço')
  verificar((await page.getByRole('combobox', { name: 'Qual reforço' }).inputValue()) === reforco.itemId, 'cronômetro: Reforço já traz o reforço aberto da matéria')

  const palavra = page.locator('blockquote')
  await palavra.waitFor()
  const palavraAntes = await palavra.innerText()
  await capturar('tipo-cronometro')

  // o relógio adiantado faz o bloco ter 70 s sem o teste esperar
  const adiantar = () => page.evaluate(() => ((window.__agora ??= Date.now.bind(Date)), (Date.now = () => window.__agora() + 70_000)))
  const acertar = () => page.evaluate(() => (Date.now = window.__agora))
  await page.getByRole('button', { name: /^Iniciar/ }).click()
  await adiantar()
  await page.waitForTimeout(1500)
  verificar((await palavra.innerText()) === palavraAntes, 'a palavra do Coruja não muda com o cronômetro correndo')
  await page.getByRole('button', { name: 'Concluir bloco' }).click()
  await page.getByText(/no reforço de Contabilidade/).waitFor()
  await acertar()
  verificar((await abertos()).find((r) => r.itemId === reforco.itemId)?.faltaMin === reforco.faltaMin - 1, 'cronômetro: o reforço abate o tempo e continua aberto')
  await page.waitForFunction((t) => document.querySelector('blockquote')?.textContent !== t, palavraAntes, { timeout: 5000 }).catch(() => undefined)
  verificar((await palavra.innerText()) !== palavraAntes, 'a palavra do Coruja muda ao concluir um bloco')
  verificar(await tipo('Questões').isChecked(), 'depois do reforço, o tipo volta a Questões')

  await escolher('Revisão')
  // o foco ficou na opção escolhida: Espaço ainda liga o relógio
  await page.keyboard.press('Space')
  verificar((await page.getByRole('button', { name: /^Pausar/ }).count()) === 1, 'depois de escolher o tipo, Espaço ainda liga o cronômetro')
  await adiantar()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Concluir bloco' }).click()
  await page.getByText(/de Contabilidade registrados/).waitFor()
  await acertar()
  verificar(await page.getByText('Revisão · 1 min').waitFor({ timeout: 5000 }).then(() => true, () => false), 'cronômetro: a sessão de hoje diz o tipo')

  // lançamento manual, com e sem reforço
  await page.getByRole('button', { name: 'Lançar estudo manual' }).click()
  const manual = page.getByRole('dialog', { name: 'Registrar estudo manual' })
  await manual.waitFor()
  await manual.getByRole('combobox', { name: 'Disciplina' }).selectOption('contabilidade')
  verificar(await manual.getByRole('radio', { name: 'Teoria' }).isChecked(), 'manual: o tipo começa em Teoria')
  verificar((await manual.getByRole('radio', { name: 'Questões' }).count()) === 0, 'manual: Questões não é oferecido')
  await capturar('tipo-manual', false)
  await manual.getByRole('radio', { name: 'Teoria' }).focus()
  await page.keyboard.press('Space')
  verificar((await page.locator('button', { hasText: 'Pausar' }).count()) === 0, 'com a janela de lançamento aberta, Espaço não liga o cronômetro')
  await manual.getByRole('group', { name: 'Tipo de estudo' }).getByText('Reforço', { exact: true }).click()
  await manual.getByRole('combobox', { name: 'Qual reforço' }).waitFor()
  await manual.getByLabel('Duração (min)').fill('10')
  await capturar('tipo-manual-reforco', false)
  const faltava = (await abertos()).find((r) => r.itemId === reforco.itemId).faltaMin
  await manual.getByRole('button', { name: 'Lançar estudo' }).click()
  await manual.waitFor({ state: 'detached' })
  verificar((await abertos()).find((r) => r.itemId === reforco.itemId)?.faltaMin === faltava - 10, 'manual: o reforço abate o tempo lançado')
  verificar(await page.getByText('Reforço · 10 min').waitFor({ timeout: 5000 }).then(() => true, () => false), 'manual: a sessão de hoje diz Reforço')
  await page.getByRole('button', { name: 'Lançar estudo manual' }).click()
  await manual.waitFor()
  const semReforco = await page.evaluate(async () => {
    const [e, r] = await Promise.all([window.pf.editalLer(), window.pf.reforcosAbertos()])
    return e.valor.disciplinas.find((d) => !r.valor.some((x) => x.disciplinaId === d.id))?.id
  })
  await manual.getByRole('combobox', { name: 'Disciplina' }).selectOption(semReforco)
  verificar((await manual.getByRole('radio', { name: 'Reforço' }).isDisabled()) && (await manual.getByText('Sem reforço aberto nesta matéria').count()) === 1, 'manual: sem reforço aberto, a opção fica desligada')
  await manual.getByRole('button', { name: 'Cancelar' }).click()

  // versículos desligados: só frases, sem referência
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('group', { name: 'Versículos no cronômetro' }).getByRole('button', { name: 'Desligado' }).click()
  let referencias = 0
  for (let n = 0; n < 6; n++) {
    // sair e voltar sorteia de novo; o laço termina no Cronômetro, para a captura
    await page.keyboard.press('Control+1')
    await page.keyboard.press('Control+2')
    await palavra.waitFor()
    referencias += await page.locator('cite').count()
  }
  verificar(referencias === 0, 'versículos desligados: o Coruja fica só com as frases')
  await capturar('tipo-so-frases')
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('group', { name: 'Versículos no cronômetro' }).getByRole('button', { name: 'Ligado', exact: true }).click()
  await capturar('tipo-configuracoes')
  // ligados, um versículo aparece em poucas aberturas da tela
  let comReferencia = false
  for (let n = 0; n < 30 && !comReferencia; n++) {
    await page.keyboard.press('Control+2')
    await palavra.waitFor()
    comReferencia = (await page.locator('cite').count()) === 1
    if (!comReferencia) await page.keyboard.press('Control+1')
  }
  verificar(comReferencia, 'versículos ligados: a referência aparece com o texto')
  await capturar('tipo-versiculo')

  // Painéis › Jornada: tempo por tipo
  await page.keyboard.press('Control+5')
  await page.getByRole('navigation', { name: 'Painéis' }).getByRole('button', { name: 'Jornada', exact: true }).click()
  await page.getByRole('heading', { name: 'Tempo por tipo de estudo' }).waitFor()
  const quadro = page.getByRole('region', { name: 'Tempo por tipo de estudo' })
  await quadro.getByRole('listitem').first().waitFor()
  const linhasTipos = (await quadro.locator('li > span:first-child').allInnerTexts()).map((t) => t.trim())
  verificar(linhasTipos.includes('Reforço') && linhasTipos.includes('Revisão') && linhasTipos.includes('Questões'), `tempo por tipo mostra Reforço, Revisão e Questões (${linhasTipos.join(', ')})`)
  await quadro.scrollIntoViewIfNeeded()
  await capturar('tipo-paineis')
  await quadro.getByRole('button', { name: 'Tudo' }).click()
  await page.waitForTimeout(400)
  await capturar('tipo-paineis-tudo')

  verificar(baixos.size === 0, `contraste ≥ 4,5:1 nas duas cores e nos dois temas${baixos.size ? ':\n        ' + [...baixos].join('\n        ') : ''}`)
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
