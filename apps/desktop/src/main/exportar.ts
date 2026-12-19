// SPEC 4.8 — imprime o documento numa janela escondida e grava o PDF na pasta escolhida.
import { app, BrowserWindow } from 'electron'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Bizu, ErrosPorAssunto, Perfil } from '@pf/database'
import type { OpcoesExportarBizu } from '../shared/canais'
import { segmentosDoPdfBizu, segmentosDoPdfCaderno } from '../shared/pdf-nomes'
import { gravarPdf } from './pdf-arquivo'
import { FONTES_PDF } from './pdf-fontes'
import { htmlDoBizu, htmlDoCaderno, rodapeDoPdf } from './pdf-html'

async function gerarPdf(html: string, rodape: string): Promise<Buffer> {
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

export async function exportarBizu(bizu: Bizu, opcoes: OpcoesExportarBizu, perfil: Perfil, base: string): Promise<{ arquivo: string }> {
  const paginas = bizu.paginas.filter((p) => opcoes.paginas.includes(p.id))
  if (!paginas.length || !bizu.editadoEm) throw new Error('Não há página para exportar.')
  const html = htmlDoBizu({
    concurso: `${perfil.instituicao} · ${perfil.cargo}`,
    materia: bizu.disciplina,
    assunto: bizu.topico,
    editadoEm: bizu.editadoEm,
    folhaNova: opcoes.folhaNova,
    fontes: FONTES_PDF,
    paginas
  })
  const pdf = await gerarPdf(html, rodapeDoPdf(`DelogoCon · Bizu · ${bizu.disciplina}`))
  return { arquivo: gravarPdf(base, segmentosDoPdfBizu(perfil, bizu.disciplina, bizu.topico), pdf) }
}

export async function exportarCaderno(erros: ErrosPorAssunto, umAssunto: boolean, perfil: Perfil, base: string, agora: string): Promise<{ arquivo: string }> {
  const assunto = umAssunto ? (erros.grupos[0]?.assunto ?? null) : null
  const html = htmlDoCaderno({ concurso: `${perfil.instituicao} · ${perfil.cargo}`, materia: erros.materia, assunto, geradoEm: agora, fontes: FONTES_PDF, grupos: erros.grupos })
  const pdf = await gerarPdf(html, rodapeDoPdf(`DelogoCon · Caderno de erros · ${erros.materia}`))
  return { arquivo: gravarPdf(base, segmentosDoPdfCaderno(perfil, erros.materia, assunto), pdf) }
}
