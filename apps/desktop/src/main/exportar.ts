// SPEC 4.8 — imprime o documento numa janela escondida e grava o PDF na pasta escolhida.
import { app, BrowserWindow } from 'electron'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { lerConfig, type Banco, type Perfil } from '@pf/database'
import { documentoDoBizu, documentoDoCaderno, type Documento } from '@pf/servicos'
import { FONTES_PDF } from '@pf/servicos/pdf-fontes'
import { gravarPdf } from './pdf-arquivo'

async function gerarPdf({ html, rodape }: Documento): Promise<Buffer> {
  const pasta = mkdtempSync(join(app.getPath('temp'), 'delogocon-pdf-'))
  const janela = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } })
  try {
    const arquivo = join(pasta, 'documento.html')
    writeFileSync(arquivo, html)
    await janela.loadFile(arquivo)
    await janela.webContents.executeJavaScript('document.fonts.ready.then(() => 1)')
    return await janela.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: rodape,
      margins: { top: 0.65, bottom: 0.75, left: 0.71, right: 0.71 }
    })
  } finally {
    janela.destroy()
    rmSync(pasta, { recursive: true, force: true })
  }
}

async function exportar(b: Banco, d: Documento): Promise<{ arquivo: string }> {
  const { pastaExportacao } = await lerConfig(b)
  return { arquivo: gravarPdf(pastaExportacao, d.segmentos, await gerarPdf(d)) }
}

export async function exportarBizu(b: Banco, perfil: Perfil, topicoId: unknown, opcoes: unknown): Promise<{ arquivo: string }> {
  return exportar(b, await documentoDoBizu(b, perfil, topicoId, opcoes, FONTES_PDF))
}

export async function exportarCaderno(b: Banco, perfil: Perfil, disciplinaId: unknown, topicoId: unknown, agora: string): Promise<{ arquivo: string }> {
  return exportar(b, await documentoDoCaderno(b, perfil, disciplinaId, topicoId, FONTES_PDF, agora))
}
