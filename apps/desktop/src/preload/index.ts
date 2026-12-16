import { contextBridge, ipcRenderer } from 'electron'
import { CANAIS, type ApiPf } from '../shared/canais'

const chamar =
  (canal: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(canal, ...args)

const api = Object.fromEntries(Object.entries(CANAIS).map(([nome, canal]) => [nome, chamar(canal)])) as unknown as ApiPf

contextBridge.exposeInMainWorld('pf', {
  ...api,
  temaMudou: (tema: string) => ipcRenderer.send('tema:mudou', tema),
  aoMudarMateriais: (fn: (e: unknown) => void) => {
    const ouvinte = (_ev: unknown, estado: unknown): void => fn(estado)
    ipcRenderer.on('materiais:estado', ouvinte)
    return () => ipcRenderer.removeListener('materiais:estado', ouvinte)
  },
  aoPedirAbertura: (fn: () => void) => {
    const ouvinte = (): void => fn()
    ipcRenderer.on('abrir:pedido', ouvinte)
    return () => ipcRenderer.removeListener('abrir:pedido', ouvinte)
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
