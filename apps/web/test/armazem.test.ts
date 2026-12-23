// O armazenamento no IndexedDB, com a imitação do fake-indexeddb.
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { armazemIndexedDb, chaveDaMarca } from '../src/worker/armazem'

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
})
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

describe('assumir', () => {
  const abas = () => [armazemIndexedDb('assumir'), armazemIndexedDb('assumir')] as const

  it('quem perdeu a vez não grava nem apaga, mesmo sem saber que perdeu', async () => {
    const [a, b] = abas()
    await a.assumir('local')
    await a.gravar('local/prf', new Uint8Array([1]))
    await b.assumir('local')
    await b.gravar('local/prf', new Uint8Array([2]))
    await expect(a.gravar('local/prf', new Uint8Array([3]))).rejects.toThrow('outra aba')
    await expect(a.apagar('local/prf')).rejects.toThrow('outra aba')
    expect(await b.ler('local/prf')).toEqual(new Uint8Array([2]))
  })

  it('quem assume de novo volta a gravar', async () => {
    const [a, b] = abas()
    await a.assumir('local')
    await b.assumir('local')
    await a.assumir('local')
    await a.gravar('local/prf', new Uint8Array([4]))
    expect(await b.ler('local/prf')).toEqual(new Uint8Array([4]))
  })

  it('cada conta tem a sua vez', async () => {
    const [a, b] = abas()
    await a.assumir('ana')
    await b.assumir('bia')
    await a.gravar('ana/prf', new Uint8Array([5]))
    await b.gravar('bia/prf', new Uint8Array([6]))
    expect(await a.ler('ana/prf')).toEqual(new Uint8Array([5]))
  })
})

describe('banco e estado da nuvem', () => {
  const estado = (n: number) => ({ chave: 'local/prf/nuvem', dados: bytes(n) })

  it('são gravados juntos, e caem juntos quando a transação falha', async () => {
    const a = armazemIndexedDb()
    await a.gravar('local/prf', bytes(1), estado(1))
    expect(await a.ler('local/prf/nuvem')).toEqual(bytes(1))
    const put = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put')
      .mockImplementationOnce(function (this: IDBObjectStore, ...args) {
        return put.apply(this, args)
      })
      .mockImplementationOnce(function (this: IDBObjectStore, ...args) {
        const pedido = put.apply(this, args)
        pedido.addEventListener('success', () => this.transaction.abort())
        return pedido
      })
    await expect(a.gravar('local/prf', bytes(2), estado(2))).rejects.toThrow()
    expect(await a.ler('local/prf')).toEqual(bytes(1))
    expect(await a.ler('local/prf/nuvem')).toEqual(bytes(1))
  })

  it('apagar aceita os dois de uma vez', async () => {
    const a = armazemIndexedDb()
    await a.gravar('local/prf', bytes(1), estado(1))
    await a.apagar('local/prf', 'local/prf/nuvem')
    expect([await a.ler('local/prf'), await a.ler('local/prf/nuvem')]).toEqual([undefined, undefined])
  })
})

describe('apagarConta', () => {
  it('apaga tudo da conta, sem tocar nas outras nem no dono da aba', async () => {
    const a = armazemIndexedDb('conta')
    const b = armazemIndexedDb('conta')
    for (const conta of ['x', 'xy', 'w']) for (const chave of ['prf', 'prf/nuvem', 'perfis']) await a.gravar(`${conta}/${chave}`, bytes(1))
    await a.assumir('x')
    await a.apagarConta('x')
    for (const chave of ['prf', 'prf/nuvem', 'perfis']) {
      expect(await a.ler(`x/${chave}`)).toBeUndefined()
      expect(await a.ler(`xy/${chave}`)).toEqual(bytes(1))
      expect(await a.ler(`w/${chave}`)).toEqual(bytes(1))
    }
    await expect(b.gravar('x/prf', bytes(2))).rejects.toThrow('outra aba') // o dono continua lá
  })

  it('a data da marca de dados apagados fica (SPEC 6.29)', async () => {
    const a = armazemIndexedDb('conta')
    await a.gravar(chaveDaMarca('x'), bytes(7))
    await a.gravar('x/prf', bytes(1))
    await a.apagarConta('x')
    expect(await a.chaves()).toEqual(['x/marca'])
  })

  it('quem perdeu a aba não apaga', async () => {
    const [a, b] = [armazemIndexedDb('conta'), armazemIndexedDb('conta')]
    await a.assumir('x')
    await a.gravar('x/prf', bytes(1))
    await b.assumir('x')
    await expect(a.apagarConta('x')).rejects.toThrow('outra aba')
    expect(await b.ler('x/prf')).toEqual(bytes(1))
  })
})
