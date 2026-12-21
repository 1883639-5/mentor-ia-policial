// O armazenamento no IndexedDB, com a imitação do fake-indexeddb.
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { armazemIndexedDb } from '../src/worker/armazem'

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const bytes = (...n: number[]) => new Uint8Array(n)

it('o que foi gravado aparece numa abertura nova', async () => {
  await armazemIndexedDb().gravar('local/prf', bytes(1, 2, 3))
  expect(await armazemIndexedDb().ler('local/prf')).toEqual(bytes(1, 2, 3))
})

it('chave que não existe devolve undefined', async () => {
  expect(await armazemIndexedDb().ler('local/prf')).toBeUndefined()
})

it('gravar de novo troca o conteúdo, e apagar não mexe nas outras chaves', async () => {
  const a = armazemIndexedDb()
  await a.gravar('local/prf', bytes(1))
  await a.gravar('local/pf-agente', bytes(9))
  await a.gravar('local/prf', bytes(2))
  expect(await a.ler('local/prf')).toEqual(bytes(2))
  await a.apagar('local/prf')
  expect(await a.ler('local/prf')).toBeUndefined()
  expect(await a.ler('local/pf-agente')).toEqual(bytes(9))
})

it('gravação cancelada pelo navegador rejeita e mantém o que havia', async () => {
  const a = armazemIndexedDb()
  await a.gravar('local/prf', bytes(1))
  // o pedido dá certo e a transação cai depois: é assim que o navegador avisa que o espaço acabou
  const put = IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (this: IDBObjectStore, ...args) {
    const pedido = put.apply(this, args)
    pedido.addEventListener('success', () => this.transaction.abort())
    return pedido
  })
  await expect(a.gravar('local/prf', bytes(2))).rejects.toThrow()
  expect(await a.ler('local/prf')).toEqual(bytes(1))
})

it('se o banco do navegador não abrir, a chamada seguinte tenta de novo', async () => {
  const a = armazemIndexedDb()
  vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
    throw new Error('bloqueado')
  })
  await expect(a.ler('x')).rejects.toThrow('bloqueado')
  expect(await a.ler('x')).toBeUndefined()
})
