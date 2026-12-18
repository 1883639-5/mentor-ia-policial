// Prova do PDF: o Electron do app imprime o HTML em A4 com rodapé numerado. Rode: electron pdf.cjs
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')
app.on('window-all-closed', () => {})
app.whenReady().then(async () => {
  const d = path.join(__dirname, 'pdf')
  for (const [f, pe] of [['exemplo-bizu', 'DelogoCon · Bizu · Direito Constitucional'], ['exemplo-caderno-de-erros', 'DelogoCon · Caderno de erros · Direito Constitucional']]) {
    const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
    await w.loadFile(path.join(d, f + '.html'))
    await w.webContents.executeJavaScript('document.fonts.ready.then(() => 1)')
    await new Promise((r) => setTimeout(r, 900))
    const pdf = await w.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font:8pt Arial;color:#526071;padding:0 18mm;display:flex;justify-content:space-between"><span>${pe}</span><span><span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
      margins: { top: 0.65, bottom: 0.75, left: 0.71, right: 0.71 }
    })
    fs.writeFileSync(path.join(d, f + '.pdf'), pdf)
    w.destroy()
  }
  app.quit()
})
