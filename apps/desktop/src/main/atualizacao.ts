// Atualização automática pelo GitHub Releases (docs/plano-perfis.md, "Atualizações").
// Aqui só se liga o electron-updater; o que cada evento muda está em @pf/core-engine.
import { app } from 'electron'
import { autoUpdater, type UpdateInfo } from 'electron-updater'
import { readFileSync } from 'node:fs'
import {
  ESTADO_INICIAL,
  juntarNovidades,
  lerNovidades,
  podeProcurar,
  proximoEstado,
  type EstadoAtualizacao,
  type EventoAtualizacao,
  type VersaoApp
} from '@pf/core-engine'
import novidades from '../../novidades.json'
import type { AtualizacaoVisao } from '../shared/canais'
import { registrar } from './log'

const INTERVALO = 6 * 60 * 60 * 1000

type Opcoes = {
  aoMudar(): void
  /** Só no teste de fumaça: finge uma versão já baixada, com as novidades deste arquivo. */
  arquivoSimulado: string | null
}

/** O script de lançamento grava a lista de novidades, em JSON, nas notas do latest.yml. */
function novidadesDe(info: UpdateInfo): VersaoApp[] {
  try {
    return typeof info.releaseNotes === 'string' ? lerNovidades(JSON.parse(info.releaseNotes)) : []
  } catch {
    registrar('erro', `novidades da versão ${info.version} ilegíveis`)
    return []
  }
}

export function iniciarAtualizacao({ aoMudar, arquivoSimulado }: Opcoes) {
  const doApp = lerNovidades(novidades)
  const agora = (): string => new Date().toISOString()
  const automatica = app.isPackaged
  let estado: EstadoAtualizacao = automatica ? ESTADO_INICIAL : { fase: 'indisponivel', procuradoEm: null }
  let baixadas: VersaoApp[] = []

  function mudar(evento: EventoAtualizacao): void {
    const antes = JSON.stringify(estado)
    estado = proximoEstado(estado, evento)
    if (JSON.stringify(estado) !== antes) aoMudar()
  }

  async function procurar(): Promise<void> {
    if (!automatica || !podeProcurar(estado)) return
    // o erro também chega pelo evento 'error'
    await autoUpdater.checkForUpdates().catch(() => undefined)
  }

  if (automatica) {
    autoUpdater.logger = {
      info: (m) => registrar('info', `atualização: ${String(m)}`),
      warn: (m) => registrar('info', `atualização: ${String(m)}`),
      error: (m) => registrar('erro', `atualização: ${String(m)}`)
    }
    autoUpdater.on('checking-for-update', () => mudar({ tipo: 'procurando' }))
    autoUpdater.on('update-not-available', () => mudar({ tipo: 'em-dia', quando: agora() }))
    autoUpdater.on('update-available', (info) => {
      baixadas = novidadesDe(info)
      mudar({ tipo: 'disponivel', versao: info.version, quando: agora() })
    })
    autoUpdater.on('download-progress', (p) => mudar({ tipo: 'progresso', percentual: p.percent }))
    autoUpdater.on('update-downloaded', (info) => mudar({ tipo: 'baixada', versao: info.version }))
    autoUpdater.on('error', (e) => mudar({ tipo: 'erro', mensagem: e.message }))
    setInterval(() => void procurar(), INTERVALO).unref()
    void procurar()
  } else if (arquivoSimulado) {
    baixadas = lerNovidades(JSON.parse(readFileSync(arquivoSimulado, 'utf8')))
    estado = { fase: 'pronta', versao: baixadas[0]!.versao, procuradoEm: agora() }
  }

  return {
    visao: (): AtualizacaoVisao => ({
      versaoAtual: app.getVersion(),
      estado,
      versoes: juntarNovidades(doApp, baixadas, app.getVersion())
    }),
    procurar,
    pronta: (): boolean => estado.fase === 'pronta',
    /** Fecha o app, instala em silêncio e abre de novo. */
    reiniciarEInstalar(): void {
      if (automatica) autoUpdater.quitAndInstall(true, true)
    },
    /** Sem backup não se instala nem ao fechar. */
    naoInstalarAoFechar(): void {
      if (automatica) autoUpdater.autoInstallOnAppQuit = false
    }
  }
}
