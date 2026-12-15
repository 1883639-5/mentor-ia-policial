import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { abrirBanco, aplicarSeed, lerConfig, migracoesPendentes, migrar, MIGRACOES, type Banco, type Edital } from '@pf/database'
import edital from '../../../../data/edital-pf-agente.json'
import { registrarIpc } from './ipc'
import { backupDiario, copiaAntesDeMigrar } from './backup'
import { iniciarLog, registrar } from './log'
import { criarIndexador } from './indexador'
import { iniciarMotor } from './motor'

// Dados em %APPDATA%\pf-mentor-os (SPEC 2.1). --dados=<pasta> usa outra pasta (teste de fumaça).
const argDados = process.argv.find((a) => a.startsWith('--dados='))
app.setPath('userData', argDados ? argDados.slice('--dados='.length) : join(app.getPath('appData'), 'pf-mentor-os'))

if (!app.requestSingleInstanceLock()) app.quit()

const FUNDO = { escuro: '#0B0E14', claro: '#F6F7F9' } as const

function criarJanela(tema: 'escuro' | 'claro'): BrowserWindow {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    title: 'PF Mentor OS',
    backgroundColor: FUNDO[tema],
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  janela.once('ready-to-show', () => janela.show())
  // Links externos nunca abrem dentro do app.
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  janela.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(process.env.ELECTRON_RENDERER_URL ?? 'file://')) e.preventDefault()
  })
  if (process.env.ELECTRON_RENDERER_URL) janela.loadURL(process.env.ELECTRON_RENDERER_URL)
  else janela.loadFile(join(__dirname, '../renderer/index.html'))
  return janela
}

async function abrir(pastaDados: string): Promise<Banco> {
  const b = abrirBanco(join(pastaDados, 'pf-mentor.db'))
  const pendentes = migracoesPendentes(b.raw)
  const jaTinhaDados = pendentes.length > 0 && pendentes.length < MIGRACOES.length
  if (jaTinhaDados) registrar('info', `cópia antes de migrar: ${copiaAntesDeMigrar(b.raw, pastaDados, new Date().toISOString())}`)
  const aplicadas = migrar(b.raw)
  if (aplicadas.length) registrar('info', `migrações aplicadas: ${aplicadas.join(', ')}`)
  await aplicarSeed(b, edital as Edital)
  return b
}

app.whenReady().then(async () => {
  const pastaDados = app.getPath('userData')
  mkdirSync(pastaDados, { recursive: true })
  iniciarLog(pastaDados)

  let b: Banco
  try {
    b = await abrir(pastaDados)
  } catch (e) {
    registrar('erro', `falha ao abrir o banco: ${(e as Error).message}`)
    app.exit(1)
    return
  }

  const motor = iniciarMotor(b, pastaDados)
  const indexador = criarIndexador(b, pastaDados, () => undefined)
  // "Ler avaliação" no Escritório abre o app com --avaliacao; a janela busca o pedido quando estiver pronta.
  let pedido: 'avaliacao' | null = process.argv.includes('--avaliacao') ? 'avaliacao' : null
  registrarIpc(b, motor, indexador, () => {
    const p = pedido
    pedido = null
    return p
  })
  ipcMain.on('tema:mudou', (_e, tema: unknown) => {
    if (tema === 'escuro' || tema === 'claro') nativeTheme.themeSource = tema === 'escuro' ? 'dark' : 'light'
  })

  const cfg = await lerConfig(b)
  nativeTheme.themeSource = cfg.tema === 'escuro' ? 'dark' : 'light'
  criarJanela(cfg.tema)

  // varredura dos materiais ao abrir (SPEC 6.14); só se a pasta estiver configurada e fora do teste de fumaça
  if (!argDados) void indexador.iniciar().catch((e) => registrar('erro', `indexação: ${(e as Error).message}`))

  backupDiario(b, new Date().toISOString()).catch((e) => registrar('erro', `backup falhou: ${(e as Error).message}`))

  app.on('second-instance', (_e, argv) => {
    const [j] = BrowserWindow.getAllWindows()
    if (j) {
      if (j.isMinimized()) j.restore()
      j.focus()
      if (argv.includes('--avaliacao')) {
        pedido = 'avaliacao'
        j.webContents.send('abrir:pedido')
      }
    }
  })
  app.on('before-quit', () => {
    motor.parar()
    indexador.parar()
    b.fechar()
  })
})

app.on('window-all-closed', () => app.quit())
