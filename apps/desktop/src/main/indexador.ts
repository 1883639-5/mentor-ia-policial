// Controle da indexação no processo principal: varredura ao abrir o app, a cada 30 min e pelo botão "Reindexar" (SPEC 6.14).
import { BrowserWindow, utilityProcess } from 'electron'
import { join } from 'node:path'
import { lerConfig, type Banco, type ProgressoIndexacao, type ResumoIndexacao } from '@pf/database'
import { registrar } from './log'

const INTERVALO_MS = 30 * 60_000

export type EstadoIndexador = { rodando: boolean; progresso: ProgressoIndexacao | null; ultimoResumo: ResumoIndexacao | null; erro: string | null }

export type Indexador = {
  iniciar(): Promise<EstadoIndexador>
  estado(): EstadoIndexador
  parar(): void
}

export function criarIndexador(b: Banco, pastaDados: string, aoTerminar: () => void): Indexador {
  const estado: EstadoIndexador = { rodando: false, progresso: null, ultimoResumo: null, erro: null }
  let relogio: NodeJS.Timeout | null = null
  let filho: Electron.UtilityProcess | null = null

  let parado = false

  const avisar = (): void => {
    if (parado) return // o que sobrar do perfil anterior não chega à janela do novo
    for (const j of BrowserWindow.getAllWindows()) j.webContents.send('materiais:estado', estado)
  }

  async function iniciar(): Promise<EstadoIndexador> {
    if (estado.rodando) return estado
    const cfg = await lerConfig(b)
    if (parado) return estado
    if (!cfg.pastaMateriais) {
      estado.erro = 'Configure a pasta de materiais em Configurações.'
      return estado
    }
    estado.rodando = true
    estado.erro = null
    estado.progresso = { fase: 'varrendo', feitos: 0, total: 0 }
    avisar()
    filho = utilityProcess.fork(join(__dirname, 'indexador-worker.js'), [], { serviceName: 'Indexador de materiais' })
    const fim = (): void => {
      estado.rodando = false
      filho = null
      avisar()
      aoTerminar()
    }
    filho.on('message', (m: { tipo: string; progresso?: ProgressoIndexacao; resumo?: ResumoIndexacao; erro?: string }) => {
      if (m.tipo === 'progresso' && m.progresso) {
        estado.progresso = m.progresso
        avisar()
      } else if (m.tipo === 'fim' && m.resumo) {
        estado.ultimoResumo = m.resumo
        estado.progresso = null
        registrar('info', `indexação: ${m.resumo.documentos} documentos, ${m.resumo.novos} novos, ${m.resumo.atualizados} atualizados, ${m.resumo.removidos} removidos, ${m.resumo.erros} com erro, ${m.resumo.ms} ms`)
      } else if (m.tipo === 'erro') {
        estado.erro = m.erro ?? 'Falha na indexação.'
        estado.progresso = null
        registrar('erro', `indexação: ${estado.erro}`)
      }
    })
    filho.on('exit', fim)
    filho.postMessage({ banco: join(pastaDados, 'pf-mentor.db'), pasta: cfg.pastaMateriais, pastaBackup: cfg.pastaBackup })
    return estado
  }

  relogio = setInterval(() => void iniciar().catch(() => undefined), INTERVALO_MS)
  return {
    iniciar,
    estado: () => estado,
    parar: () => {
      parado = true
      if (relogio) clearInterval(relogio)
      filho?.kill()
    }
  }
}
