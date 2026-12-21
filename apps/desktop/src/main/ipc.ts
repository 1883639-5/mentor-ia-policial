// Liga os canais ao ipcMain (SPEC 11): os comuns vêm de @pf/servicos; aqui ficam os que usam janela, pasta ou arquivo.
import { BrowserWindow, dialog, ipcMain, nativeImage, shell, type IpcMainInvokeEvent } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { z } from 'zod'
import { LIMITE_DOSSIE } from '@pf/core-engine'
import { buscarMateriais, criarRascunhoDoCaderno, estadoDoIndice, lerConfig, listarCaderno, type Banco, type Edital, type Medidas, type Perfil } from '@pf/database'
import { CANAIS, criarTratadores, esquemas, responder, salvarFoto, type CANAIS_DO_WINDOWS, type Motor, type Resposta } from '@pf/servicos'
import { backupDiario } from './backup'
import { exportarBizu, exportarCaderno } from './exportar'
import { importarFlashcards, pastaDosFlashcards } from './flashcards'
import type { Indexador } from './indexador'

type TratadorDoWindows = (e: IpcMainInvokeEvent, ...args: unknown[]) => unknown

/**
 * Registra os canais do perfil ativo (trocando os do anterior). Devolve a função que encerra: recusa chamadas novas
 * e espera as que estão em andamento, para o banco poder ser fechado.
 */
export function registrarIpc(b: Banco, motor: Motor, indexador: Indexador, pastaDeBackup: (base: string) => string, perfil: Perfil, edital: Edital, medidas: () => Medidas[]): () => Promise<void> {
  const agora = (): string => new Date().toISOString()
  const emAndamento = new Set<Promise<unknown>>()
  let encerrado = false

  function lidar(canal: string, fn: TratadorDoWindows): void {
    ipcMain.removeHandler(canal)
    ipcMain.handle(canal, (evento, ...args): Resposta<unknown> | Promise<Resposta<unknown>> => {
      if (encerrado) return { ok: false, erro: 'Trocando de perfil.' }
      const p = responder(() => fn(evento, ...args))
      emAndamento.add(p)
      void p.finally(() => emAndamento.delete(p))
      return p
    })
  }

  const comuns = criarTratadores({
    b,
    motor,
    medidas,
    concurso: { id: perfil.id, edital },
    exigePastaDeBackup: true,
    depoisDoOnboarding: async () => void (await backupDiario(b, agora(), false, pastaDeBackup)),
    agora
  })
  for (const [canal, fn] of Object.entries(comuns)) lidar(canal, (_e, ...args) => fn(...args))

  // o tipo cobra todos: canal da lista sem tratador não compila
  const doWindows: Record<(typeof CANAIS_DO_WINDOWS)[number], TratadorDoWindows> = {
    [CANAIS.fotoEscolher]: async (e) => {
      const janela = BrowserWindow.fromWebContents(e.sender)
      const r = await dialog.showOpenDialog(janela!, { title: 'Escolher sua foto', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg'] }] })
      if (r.canceled || !r.filePaths[0]) return lerConfig(b)
      const imagem = nativeImage.createFromPath(r.filePaths[0])
      if (imagem.isEmpty()) throw new Error('Não consegui abrir essa imagem. Use um arquivo PNG ou JPG.')
      // recorte quadrado no centro, pequeno o bastante para caber no banco
      const { width, height } = imagem.getSize()
      const lado = Math.min(width, height)
      const foto = imagem.crop({ x: Math.floor((width - lado) / 2), y: Math.floor((height - lado) / 2), width: lado, height: lado }).resize({ width: 240, height: 240, quality: 'best' })
      return salvarFoto(b, `data:image/jpeg;base64,${foto.toJPEG(85).toString('base64')}`)
    },
    [CANAIS.flashcardsImportar]: async () => {
      await motor.mudou()
      const r = await importarFlashcards(b, agora())
      await motor.mudou()
      return r
    },
    [CANAIS.flashcardsPasta]: () => pastaDosFlashcards(b),
    [CANAIS.bizuExportarPdf]: (_e, id, o) => exportarBizu(b, perfil, id, o),
    [CANAIS.errosExportarPdf]: (_e, d, t) => exportarCaderno(b, perfil, d, t, agora()),
    [CANAIS.materiaisBuscar]: (_e, t, d) => buscarMateriais(b, esquemas.busca.parse(t), { disciplinaId: d === undefined ? undefined : esquemas.id.parse(d) }),
    [CANAIS.materiaisEstado]: async () => ({ indice: await estadoDoIndice(b), indexador: indexador.estado() }),
    [CANAIS.materiaisReindexar]: () => indexador.iniciar(),
    [CANAIS.cadernoListar]: (_e, d) => listarCaderno(b, { disciplinaId: d === undefined ? undefined : esquemas.id.parse(d) }),
    [CANAIS.cadernoRascunho]: (_e, id) => criarRascunhoDoCaderno(b, esquemas.id.parse(id), agora()),
    [CANAIS.backupAgora]: async () => {
      const r = await backupDiario(b, agora(), true, pastaDeBackup)
      if (!r) throw new Error('Configure a pasta de backup em Configurações.')
      return { arquivo: r }
    },
    [CANAIS.escolherPasta]: async (e, t) => {
      const janela = BrowserWindow.fromWebContents(e.sender)
      const r = await dialog.showOpenDialog(janela!, { title: esquemas.texto.parse(t), properties: ['openDirectory', 'createDirectory'] })
      return r.canceled ? null : (r.filePaths[0] ?? null)
    },
    [CANAIS.escolherArquivo]: async (e, t) => {
      const janela = BrowserWindow.fromWebContents(e.sender)
      const cfg = await lerConfig(b)
      const r = await dialog.showOpenDialog(janela!, {
        title: esquemas.texto.parse(t),
        defaultPath: cfg.pastaMateriais || undefined,
        properties: ['openFile'],
        filters: [{ name: 'Documentos', extensions: ['pdf', 'docx'] }]
      })
      return r.canceled ? null : (r.filePaths[0] ?? null)
    },
    [CANAIS.dossieEscolher]: async (e) => {
      const janela = BrowserWindow.fromWebContents(e.sender)
      const r = await dialog.showOpenDialog(janela!, { title: 'Importar dossiê', properties: ['openFile'], filters: [{ name: 'Dossiê (JSON)', extensions: ['json'] }] })
      const caminho = r.canceled ? undefined : r.filePaths[0]
      if (!caminho) return null
      // antes de ler: um arquivo errado pode ter gigabytes
      if ((await stat(caminho)).size > LIMITE_DOSSIE) throw new Error('O arquivo passa de 900 KB.')
      return { nome: basename(caminho), texto: await readFile(caminho, 'utf8') }
    },
    [CANAIS.abrirArquivo]: async (_e, caminho) => {
      const erro = await shell.openPath(z.string().min(1).parse(caminho))
      if (erro) throw new Error(erro)
    }
  }
  for (const [canal, fn] of Object.entries(doWindows)) lidar(canal, fn)

  return async () => {
    encerrado = true
    await Promise.allSettled([...emAndamento])
  }
}
