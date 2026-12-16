// Fase 2 no processo principal: prazos de reforço, meta da semana, notificações (SPEC 6.7) e coruja-status.json (SPEC 9.6).
import { app, BrowserWindow, Notification } from 'electron'
import { renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { avaliarModoAtraso, gerarAvaliacaoPendente, gerarMetaSemanal, lerConfig, salvarConfig, statusCoruja, verificarPrazos, type Banco } from '@pf/database'
import { diaDeEstudo, FUSO, type EstadoCoruja } from '@pf/core-engine'
import { registrar } from './log'

const INTERVALO_MS = 15 * 60_000
const HORA_BRIEFING = 8
const horaSP = (t: string): number => Number(new Intl.DateTimeFormat('en-US', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' }).format(new Date(t)))

export type Motor = {
  /** Depois de qualquer mudança relevante: reavalia prazos, grava o status do Coruja e avisa a janela. */
  mudou(estado?: EstadoCoruja): Promise<void>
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

/** Escrita atômica: .tmp e rename, para o Escritório nunca ler um arquivo pela metade. */
function gravarStatus(pasta: string, conteudo: unknown): void {
  const final = join(pasta, 'coruja-status.json')
  const tmp = `${final}.tmp`
  writeFileSync(tmp, JSON.stringify(conteudo, null, 2), 'utf8')
  renameSync(tmp, final)
}

/** `coruja`: grava o coruja-status.json (só o perfil PF fala com o Escritório). */
export function iniciarMotor(b: Banco, pastaDados: string, coruja = true): Motor {
  const agora = (): string => new Date().toISOString()
  let ultimoEvento: { estado: EstadoCoruja; em: string } = { estado: 'auditing_metrics', em: agora() }

  const avisarJanela = (): void => {
    for (const j of BrowserWindow.getAllWindows()) j.webContents.send('motor:mudou')
  }

  async function ciclo(estado?: EstadoCoruja): Promise<void> {
    const t = agora()
    if (estado) ultimoEvento = { estado, em: t }
    const cfg = await lerConfig(b)
    if (cfg.onboardingConcluido) {
      const g = await gerarMetaSemanal(b, t)
      if (g.gerada) ultimoEvento = { estado: 'building_meta', em: t }
      // 6.19: a avaliação sai na primeira abertura depois que a quinzena fecha.
      if (await gerarAvaliacaoPendente(b, t)) {
        ultimoEvento = { estado: 'evaluating', em: t }
        notificar('Avaliação da quinzena', 'O Coruja terminou a sua avaliação. Abra o PF Mentor OS para ler.')
      }
      // Disponibilidade, sessões e a hora mudam a capacidade: o Modo Atraso é reavaliado a cada ciclo (6.6).
      await avaliarModoAtraso(b, t)
      for (const a of await verificarPrazos(b, t)) notificar(a.tipo === 'infracao' ? 'Infração de reforço' : 'Reforço nas últimas 24 h', a.texto)

      const hoje = diaDeEstudo(t)
      if (horaSP(t) >= HORA_BRIEFING && cfg.ultimaNotificacaoBriefing !== hoje) {
        await salvarConfig(b, { ultimaNotificacaoBriefing: hoje })
        // Com o app em primeiro plano o Briefing já está na tela.
        if (!BrowserWindow.getFocusedWindow()) notificar('Briefing do dia', 'Seus blocos de hoje estão prontos. Abra o PF Mentor OS.')
      }
    }
    if (coruja) {
      try {
        gravarStatus(pastaDados, await statusCoruja(b, t, ultimoEvento, app.isPackaged ? process.execPath : null))
      } catch (e) {
        registrar('erro', `coruja-status: ${(e as Error).message}`)
      }
    }
    avisarJanela()
  }

  const emCurso = new Set<Promise<void>>()
  let parado = false
  const seguro = (estado?: EstadoCoruja): Promise<void> => {
    if (parado) return Promise.resolve()
    const p = ciclo(estado).catch((e) => registrar('erro', `motor: ${(e as Error).message}`))
    emCurso.add(p)
    void p.finally(() => emCurso.delete(p))
    return p
  }
  void seguro('auditing_metrics')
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
