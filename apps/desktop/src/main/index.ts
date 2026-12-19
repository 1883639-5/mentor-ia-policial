import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { resumirConcurso } from '@pf/core-engine'
import { abrirGerenciadorDePerfis, apagarStatusDoEscritorio, lerConfig, type GerenciadorDePerfis } from '@pf/database'
import { z } from 'zod'
import { CANAIS, type PerfisVisao, type Resposta } from '../shared/canais'
import { registrarIpc } from './ipc'
import { backupDiario } from './backup'
import { iniciarAtualizacao } from './atualizacao'
import { iniciarLog, registrar } from './log'
import { criarIndexador } from './indexador'
import { iniciarMotor } from './motor'
import { complementoDoPerfil, editaisDisponiveis, PERFIS } from './perfis'

// Dados em %APPDATA%\pf-mentor-os (SPEC 2.1): a pasta não muda com o nome do app. --dados=<pasta> usa outra pasta (teste de fumaça).
const argDados = process.argv.find((a) => a.startsWith('--dados='))
app.setPath('userData', argDados ? argDados.slice('--dados='.length) : join(app.getPath('appData'), 'pf-mentor-os'))
const argEditais = process.argv.find((a) => a.startsWith('--editais-teste='))
const argAtualizacao = process.argv.find((a) => a.startsWith('--atualizacao-teste='))

// O instalador grava este id no atalho: é dele que o Windows tira o nome mostrado nas notificações.
if (app.isPackaged) app.setAppUserModelId('br.pfmentor.os')

if (!app.requestSingleInstanceLock()) app.quit()

/** Igual ao --bg de estilos.css: a janela não pisca em outra cor antes de a tela montar. */
const FUNDO = {
  amarelo: { escuro: '#141312', claro: '#eae9e6' },
  azul: { escuro: '#101315', claro: '#e6e9eb' }
} as const

function criarJanela(tema: 'escuro' | 'claro', cor: 'amarelo' | 'azul'): BrowserWindow {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    title: 'DelogoCon',
    backgroundColor: FUNDO[cor][tema],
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

app.whenReady().then(async () => {
  const raiz = app.getPath('userData')
  mkdirSync(raiz, { recursive: true })
  iniciarLog(raiz)
  // O Coruja no Escritório foi desativado: o status antigo sai, para o Escritório não mostrar dados parados.
  try {
    if (apagarStatusDoEscritorio(raiz)) registrar('info', 'coruja-status.json antigo apagado')
  } catch (e) {
    registrar('erro', `não apaguei o coruja-status.json: ${(e as Error).message}`)
  }

  const pastaDeTeste = argDados && argEditais ? argEditais.slice('--editais-teste='.length) : null
  const editais = editaisDisponiveis(pastaDeTeste)
  let perfis: GerenciadorDePerfis
  try {
    perfis = await abrirGerenciadorDePerfis({ raiz, editais, formatos: Object.fromEntries(PERFIS.map((p) => [p.id, p.formato])), agora: () => new Date().toISOString(), anotar: (t) => registrar('info', t) })
  } catch (e) {
    registrar('erro', `falha ao abrir o banco: ${(e as Error).message}`)
    app.exit(1)
    return
  }

  /** Tudo o que usa o banco do perfil ativo: motor, indexador, IPC e backup. */
  function ligar() {
    const { banco, pasta, id } = perfis.ativo()
    const motor = iniciarMotor(banco)
    const indexador = criarIndexador(banco, pasta, () => undefined)
    const encerrarIpc = registrarIpc(banco, motor, indexador, perfis.pastaDeBackup, PERFIS.find((p) => p.id === id)!, perfis.medidas)

    // varredura dos materiais ao abrir (SPEC 6.14); só se a pasta estiver configurada e fora do teste de fumaça
    if (!argDados) void indexador.iniciar().catch((e) => registrar('erro', `indexação: ${(e as Error).message}`))
    backupDiario(banco, new Date().toISOString(), false, perfis.pastaDeBackup).catch((e) => registrar('erro', `backup falhou: ${(e as Error).message}`))
    return { motor, indexador, encerrarIpc }
  }
  let servicos = ligar()

  ipcMain.on('tema:mudou', (_e, tema: unknown) => {
    if (tema === 'escuro' || tema === 'claro') nativeTheme.themeSource = tema === 'escuro' ? 'dark' : 'light'
  })

  const responder = async <T>(fn: () => Promise<T>): Promise<Resposta<T>> => {
    try {
      return { ok: true, valor: await fn() }
    } catch (e) {
      return { ok: false, erro: (e as Error).message }
    }
  }

  ipcMain.handle(CANAIS.perfisLer, () =>
    responder(async (): Promise<PerfisVisao> => ({
      ativo: perfis.ativo().id,
      disponiveis: PERFIS.filter((p) => editais[p.id]).map((p) => ({ ...p, diasDeEstudo: perfis.diasDeEstudo(p.id) })),
      instituicoes: PERFIS.map((p) => p.instituicao)
    }))
  )

  // Página Concurso (SPEC 6.22): fica fora do perfil porque só lê os arquivos do perfil aberto, não o banco.
  ipcMain.handle(CANAIS.concursoLer, () =>
    responder(async () => {
      const id = perfis.ativo().id
      const perfil = PERFIS.find((p) => p.id === id)
      if (!perfil) throw new Error('Perfil aberto não encontrado.')
      return resumirConcurso({ perfil, edital: editais[id] ?? null, complemento: complementoDoPerfil(id, pastaDeTeste) })
    })
  )

  ipcMain.handle(CANAIS.perfilTrocar, (evento: IpcMainInvokeEvent, id: unknown) =>
    responder(async () => {
      let desligado = false
      let mudou = false
      try {
        mudou = await perfis.trocar(z.string().min(1).parse(id), async () => {
          desligado = true
          await servicos.encerrarIpc()
          await servicos.motor.parar()
          servicos.indexador.parar()
        })
      } finally {
        // com ou sem erro, sempre fica um perfil ligado
        if (desligado) servicos = ligar()
      }
      if (mudou) {
        registrar('info', `perfil ativo: ${perfis.ativo().id}`)
        setImmediate(() => evento.sender.reload())
      }
      return null
    })
  )

  // Fica fora do perfil: vale para o app inteiro.
  const atualizacao = iniciarAtualizacao({
    aoMudar: () => BrowserWindow.getAllWindows().forEach((j) => j.webContents.send('atualizacao:mudou')),
    arquivoSimulado: argDados && argAtualizacao ? argAtualizacao.slice('--atualizacao-teste='.length) : null
  })
  const backupAntesDeInstalar = () => backupDiario(perfis.ativo().banco, new Date().toISOString(), true, perfis.pastaDeBackup)
  ipcMain.handle(CANAIS.atualizacaoLer, () => responder(async () => atualizacao.visao()))
  ipcMain.handle(CANAIS.atualizacaoProcurar, () =>
    responder(async () => {
      await atualizacao.procurar()
      return null
    })
  )
  ipcMain.handle(CANAIS.atualizacaoInstalar, () =>
    responder(async () => {
      if (!atualizacao.pronta()) throw new Error('Nenhuma versão baixada para instalar.')
      try {
        await backupAntesDeInstalar()
      } catch (e) {
        registrar('erro', `backup antes de atualizar falhou: ${(e as Error).message}`)
        throw new Error('O backup falhou, então a atualização não foi instalada. Confira a pasta de backup em Configurações.')
      }
      atualizacao.reiniciarEInstalar()
      return null
    })
  )

  const cfg = await lerConfig(perfis.ativo().banco)
  nativeTheme.themeSource = cfg.tema === 'escuro' ? 'dark' : 'light'
  const janela = criarJanela(cfg.tema, cfg.cor)

  // A versão anterior foi aberta depois da migração e gravou registros num banco que ficou fora do perfil.
  const reaparecido = perfis.bancoAntigoReaparecido()
  if (reaparecido) {
    janela.webContents.once('did-finish-load', () => {
      void dialog
        .showMessageBox(janela, {
          type: 'warning',
          title: 'Registros fora do perfil',
          message: `A versão anterior do app foi aberta depois da atualização e gravou ${reaparecido.registros} ${reaparecido.registros === 1 ? 'registro' : 'registros'} num banco separado.`,
          detail: `Eles não aparecem no perfil PF. Nada foi apagado: o arquivo está em\n${reaparecido.copia}\n\nPara não acontecer de novo, desinstale a versão anterior e use só esta.`,
          buttons: ['Abrir a pasta', 'Entendi'],
          defaultId: 1,
          cancelId: 1
        })
        .then(({ response }) => response === 0 && shell.showItemInFolder(reaparecido.copia))
    })
  }

  app.on('second-instance', () => {
    const [j] = BrowserWindow.getAllWindows()
    if (j) {
      if (j.isMinimized()) j.restore()
      j.focus()
    }
  })
  // Espera o ciclo do motor em andamento (até 3 s) antes de fechar o banco.
  let encerrado = false
  app.on('before-quit', (e) => {
    if (encerrado) return
    e.preventDefault()
    // As janelas fecham primeiro: a tela pode ter texto do Bizu por gravar, e o banco ainda está aberto.
    // Quando a última fechar, `window-all-closed` pede para sair de novo.
    const janelas = BrowserWindow.getAllWindows()
    if (janelas.length) return janelas.forEach((j) => j.close())
    void (async () => {
      // Versão baixada é instalada ao fechar: antes, o backup.
      if (atualizacao.pronta()) {
        await backupAntesDeInstalar().catch((err) => {
          registrar('erro', `backup antes de atualizar falhou: ${(err as Error).message}`)
          atualizacao.naoInstalarAoFechar()
        })
      }
      await Promise.race([servicos.motor.parar(), new Promise((r) => setTimeout(r, 3000))]).catch(() => undefined)
      servicos.indexador.parar()
      perfis.fechar()
      encerrado = true
      app.quit()
    })()
  })
})

app.on('window-all-closed', () => app.quit())
