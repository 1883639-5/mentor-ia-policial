// O que a página sabe e apaga deste navegador, com o app fechado (SPEC 6.29).
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarCopiaLocal, type CopiaLocal } from '../src/nuvem/copia-local'
import { armazemIndexedDb, type ArmazemDaAba } from '../src/worker/armazem'

const BRUNO = 'uid-bruno'
const CARLA = 'uid-carla'
const T1 = '2026-12-22T12:00:00.000Z'
const T2 = '2026-12-23T12:00:00.000Z'
const bytes = new Uint8Array([1])

function memoriaFalsa(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear()
  }
}

let armazem: ArmazemDaAba
let memoria: Storage
let copia: CopiaLocal
const naMemoria = (): string[] => Array.from({ length: memoria.length }, (_, i) => memoria.key(i)!).sort()

async function encher(uid: string): Promise<void> {
  for (const chave of ['pf-agente', 'pf-agente/nuvem', 'perfis']) await armazem.gravar(`${uid}/${chave}`, bytes)
  for (const chave of ['acesso', 'pf-agente/cronometro', 'pf-agente/tema']) memoria.setItem(`${uid}/${chave}`, '{}')
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  armazem = armazemIndexedDb()
  memoria = memoriaFalsa()
  copia = criarCopiaLocal({ armazem: armazemIndexedDb(), memoria })
})
afterEach(() => vi.unstubAllGlobals())

it('apagar tira bancos, preferências, conferência e cronômetro, e guarda a data', async () => {
  await encher(BRUNO)
  memoria.setItem('delogocon/tema', 'escuro')
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: null, temRegistros: true })
  await copia.apagar(BRUNO, T1)
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: false })
  expect(await armazem.chaves()).toEqual([`${BRUNO}/dono`, `${BRUNO}/marca`])
  expect(naMemoria()).toEqual(['delogocon/tema'])
})

it('apagar os dados de uma pessoa não toca nos da outra, nem nos de um identificador que começa igual', async () => {
  for (const uid of [BRUNO, `${BRUNO}2`, CARLA]) await encher(uid)
  await copia.apagar(BRUNO, T1)
  for (const uid of [`${BRUNO}2`, CARLA]) {
    expect(await copia.ler(uid)).toEqual({ conhecida: null, temRegistros: true })
    expect(naMemoria().filter((k) => k.startsWith(`${uid}/`))).toHaveLength(3)
  }
})

it('aba congelada que tenta gravar depois de apagar é recusada', async () => {
  await armazem.assumir(BRUNO)
  await encher(BRUNO)
  await copia.apagar(BRUNO, T1)
  await expect(armazem.gravar(`${BRUNO}/pf-agente`, bytes)).rejects.toThrow('outra aba')
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: false })
})

it('contas lista quem tem algo no IndexedDB ou só no localStorage; ignora local, delogocon e quem só tem dono e marca', async () => {
  await armazem.gravar('local/prf', bytes)
  memoria.setItem('local/prf/cronometro', '{}')
  memoria.setItem('delogocon/login', '{}')
  memoria.setItem('sem-barra', '1')
  expect(await copia.contas()).toEqual([])
  await armazem.gravar(`${BRUNO}/pf-agente`, bytes)
  memoria.setItem(`${CARLA}/prf/cronometro`, '{}')
  expect((await copia.contas()).sort()).toEqual([BRUNO, CARLA])
  await copia.apagar(BRUNO, T1)
  expect(await copia.contas()).toEqual([CARLA])
})

it('Sair preserva a data conhecida: os registros feitos depois não são tomados por antigos', async () => {
  await copia.apagar(BRUNO, T1)
  await armazem.assumir(BRUNO)
  await armazem.gravar(`${BRUNO}/pf-agente`, bytes)
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: true })
  await armazem.apagarConta(BRUNO)
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: false })
})

it('sem data para aprender, apaga e mantém a que conhecia', async () => {
  await copia.apagar(BRUNO, T1)
  await armazem.assumir(BRUNO)
  await armazem.gravar(`${BRUNO}/pf-agente`, bytes)
  await copia.apagar(BRUNO, null)
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: false })
})

it('se apagar falhar, rejeita e a data conhecida não muda', async () => {
  await copia.apagar(BRUNO, T1)
  await armazem.assumir(BRUNO)
  await armazem.gravar(`${BRUNO}/pf-agente`, bytes)
  const cheio = armazemIndexedDb()
  const comFalha = criarCopiaLocal({ armazem: { ...cheio, apagarConta: () => Promise.reject(new Error('sem espaço')) }, memoria })
  await expect(comFalha.apagar(BRUNO, T2)).rejects.toThrow('sem espaço')
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: true })
})
