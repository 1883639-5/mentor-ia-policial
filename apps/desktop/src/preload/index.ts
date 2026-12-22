import { contextBridge, ipcRenderer } from 'electron'
import { CANAIS, type ApiPf, type Recursos } from '../shared/canais'

const chamar =
  (canal: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(canal, ...args)

const api = Object.fromEntries(Object.entries(CANAIS).map(([nome, canal]) => [nome, chamar(canal)])) as unknown as ApiPf

const recursos: Recursos = { materiais: true, pastas: true, abrirArquivo: true, atualizacao: true, fechaJanela: true, importarDossie: true, nuvem: false, conta: null, administracao: false, prefixoLocal: '' }

const soNoNavegador = async () => ({ ok: false, erro: 'Disponível só no navegador.' })

contextBridge.exposeInMainWorld('pf', {
  ...api,
  recursos,
  contaSair: soNoNavegador,
  instalacaoLer: () => null,
  aoMudarInstalacao: () => () => undefined,
  instalar: soNoNavegador,
  nuvemLer: () => null,
  aoMudarNuvem: () => () => undefined,
  nuvemEnviar: soNoNavegador,
  nuvemVoltarCopia: soNoNavegador,
  temaMudou: (tema: string) => ipcRenderer.send('tema:mudou', tema),
  aoMudarMateriais: (fn: (e: unknown) => void) => {
    const ouvinte = (_ev: unknown, estado: unknown): void => fn(estado)
    ipcRenderer.on('materiais:estado', ouvinte)
    return () => ipcRenderer.removeListener('materiais:estado', ouvinte)
  },
  aoMudarAtualizacao: (fn: () => void) => {
    const ouvinte = (): void => fn()
    ipcRenderer.on('atualizacao:mudou', ouvinte)
    return () => ipcRenderer.removeListener('atualizacao:mudou', ouvinte)
  },
  aoMudarMotor: (fn: () => void) => {
    const ouvinte = (): void => fn()
    ipcRenderer.on('motor:mudou', ouvinte)
    return () => ipcRenderer.removeListener('motor:mudou', ouvinte)
  }
})
