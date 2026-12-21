// Fase 2 no processo principal: prazos de reforço, meta da semana, notificações (SPEC 6.7).
import { app, BrowserWindow, Notification } from 'electron'
import { avaliarModoAtraso, gerarAvaliacaoPendente, gerarMetaSemanal, lerConfig, salvarConfig, verificarPrazos, type Banco } from '@pf/database'
import { diaDeEstudo, FUSO } from '@pf/core-engine'
import { registrar } from './log'

const INTERVALO_MS = 15 * 60_000
const HORA_BRIEFING = 8
const horaSP = (t: string): number => Number(new Intl.DateTimeFormat('en-US', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' }).format(new Date(t)))

export type Motor = {
  /** Depois de qualquer mudança relevante: reavalia prazos e avisa a janela. */
  mudou(): Promise<void>
  /** Para o relógio e espera o ciclo em andamento, para o banco poder ser fechado. */
  parar(): Promise<void>
}

function notificar(titulo: string, corpo: string): void {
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
}

export function iniciarMotor(b: Banco): Motor {
  const agora = (): string => new Date().toISOString()

  const avisarJanela = (): void => {
    for (const j of BrowserWindow.getAllWindows()) j.webContents.send('motor:mudou')
  }

  async function ciclo(): Promise<void> {
    const t = agora()
    const cfg = await lerConfig(b)
    if (cfg.onboardingConcluido) {
      // 6.19: a avaliação sai na primeira abertura depois que o período fecha, antes de o próximo cronograma começar.
      if (await gerarAvaliacaoPendente(b, t)) {
        notificar('Avaliação do cronograma', 'O Coruja terminou a sua avaliação. Abra o DelogoCon para ler.')
      }
      await gerarMetaSemanal(b, t)
      // Disponibilidade, sessões e a hora mudam a capacidade: o Modo Atraso é reavaliado a cada ciclo (6.6).
      await avaliarModoAtraso(b, t)
      for (const a of await verificarPrazos(b, t)) notificar(a.tipo === 'infracao' ? 'Infração de reforço' : 'Reforço nas últimas 24 h', a.texto)

      const hoje = diaDeEstudo(t)
      if (horaSP(t) >= HORA_BRIEFING && cfg.ultimaNotificacaoBriefing !== hoje) {
        await salvarConfig(b, { ultimaNotificacaoBriefing: hoje })
        // Com o app em primeiro plano o Briefing já está na tela.
        if (!BrowserWindow.getFocusedWindow()) notificar('Briefing do dia', 'Seus blocos de hoje estão prontos. Abra o DelogoCon.')
      }
    }
    avisarJanela()
  }

  const emCurso = new Set<Promise<void>>()
  let parado = false
  const seguro = (): Promise<void> => {
    if (parado) return Promise.resolve()
    const p = ciclo().catch((e) => registrar('erro', `motor: ${(e as Error).message}`))
    emCurso.add(p)
    void p.finally(() => emCurso.delete(p))
    return p
  }
  void seguro()
  const timer = setInterval(() => void seguro(), INTERVALO_MS)
  return {
    mudou: seguro,
    async parar() {
      parado = true
      clearInterval(timer)
      await Promise.all(emCurso)
    }
  }
}
