// O que o ciclo do motor (@pf/servicos) usa do Windows: notificações, janela e registro.
import { BrowserWindow, Notification } from 'electron'
import type { PlataformaMotor } from '@pf/servicos'
import { registrar } from './log'

export const PLATAFORMA_DO_MOTOR: PlataformaMotor = {
  notificar(titulo, corpo) {
    if (!Notification.isSupported()) return
    const n = new Notification({ title: titulo, body: corpo, silent: false })
    n.on('click', () => {
      const [j] = BrowserWindow.getAllWindows()
      if (j) {
        if (j.isMinimized()) j.restore()
        j.focus()
      }
    })
    n.show()
  },
  emPrimeiroPlano: () => BrowserWindow.getFocusedWindow() !== null,
  avisarTela() {
    for (const j of BrowserWindow.getAllWindows()) j.webContents.send('motor:mudou')
  },
  registrarErro: (texto) => registrar('erro', texto)
}
