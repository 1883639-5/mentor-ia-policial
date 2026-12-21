// Uma aba por vez (desenho da versão web, 4.2), com um LockManager falso e várias "abas".
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarTrava, type Trava } from '../src/worker/trava'

type Espera = { conceder(): void }

/** O que a trava usa da Web Locks: fila, desistência por `signal` e tomada com `steal`. */
function locksFalsos() {
  let dona: { perder(): void } | null = null
  const fila: Espera[] = []
  const proxima = (): void => {
    if (!dona) fila.shift()?.conceder()
  }
  const abortado = () => new DOMException('abortado', 'AbortError')
  const request = vi.fn((_nome: string, o: { steal?: boolean; signal?: AbortSignal }, fn: () => Promise<void>) => {
    return new Promise<void>((ok, falhou) => {
      const espera: Espera = {
        conceder() {
          const eu = { perder: () => falhou(abortado()) }
          dona = eu
          void fn().then(() => {
            if (dona === eu) dona = null
            ok()
            proxima()
          })
        }
      }
      if (o.steal) {
        dona?.perder()
        return espera.conceder()
      }
      o.signal?.addEventListener('abort', () => {
        const i = fila.indexOf(espera)
        if (i >= 0) (fila.splice(i, 1), falhou(abortado()))
      })
      fila.push(espera)
      proxima()
    })
  })
  return { request } as unknown as LockManager & { request: typeof request }
}

/** Entrega às outras abas, e não a quem mandou, como o BroadcastChannel. */
function canaisFalsos() {
  const todos: { fn: (e: MessageEvent) => void }[] = []
  return () => {
    const eu = { fn: (_e: MessageEvent): void => undefined }
    todos.push(eu)
    return {
      postMessage: (data: unknown) => todos.filter((c) => c !== eu).forEach((c) => c.fn({ data } as MessageEvent)),
      addEventListener: (_tipo: string, fn: (e: MessageEvent) => void) => void (eu.fn = fn)
    } as unknown as BroadcastChannel
  }
}

let locks: ReturnType<typeof locksFalsos>
let canal: ReturnType<typeof canaisFalsos>
beforeEach(() => {
  vi.useFakeTimers()
  locks = locksFalsos()
  canal = canaisFalsos()
})
afterEach(() => void vi.useRealTimers())

type Aba = { trava: Trava; aoPedirem: ReturnType<typeof vi.fn<() => Promise<void>>>; aoPerder: ReturnType<typeof vi.fn<() => void>> }
function aba(aoPedirem = vi.fn(async () => undefined as void)): Aba {
  const aoPerder = vi.fn()
  return { trava: criarTrava({ nome: 'delogocon/local', locks, canal: canal(), aoPedirem, aoPerder }), aoPedirem, aoPerder }
}

/** Observa a promessa sem esperar por ela. */
function ver<T>(p: Promise<T>): { valor?: T } {
  const v: { valor?: T } = {}
  void p.then((x) => (v.valor = x))
  return v
}

describe('pegar', () => {
  it('sozinha, a aba abre na hora, e pedir de novo continua valendo', async () => {
    const a = aba()
    expect(await a.trava.pegar(false)).toBe(true)
    expect(await a.trava.pegar(false)).toBe(true)
    expect(locks.request).toHaveBeenCalledTimes(1)
  })

  it('a segunda aba não abre sozinha', async () => {
    const [a, b] = [aba(), aba()]
    await a.trava.pegar(false)
    const r = ver(b.trava.pegar(false))
    await vi.advanceTimersByTimeAsync(900)
    expect(r).toEqual({})
    await vi.advanceTimersByTimeAsync(200)
    expect(r).toEqual({ valor: false })
    expect(a.aoPedirem).not.toHaveBeenCalled()
    // quem desistiu não fica na fila: a trava solta depois não cai no colo dela
    a.trava.soltar()
    await vi.advanceTimersByTimeAsync(0)
    expect(await aba().trava.pegar(false)).toBe(true)
  })

  it('ao recarregar, espera a página anterior soltar', async () => {
    const [antes, depois] = [aba(), aba()]
    await antes.trava.pegar(false)
    const r = ver(depois.trava.pegar(false))
    await vi.advanceTimersByTimeAsync(300)
    antes.trava.soltar()
    await vi.advanceTimersByTimeAsync(0)
    expect(r).toEqual({ valor: true })
    expect(antes.aoPerder).not.toHaveBeenCalled()
  })

  it('erro da trava que não é desistência chega a quem pediu', async () => {
    vi.mocked(locks.request).mockRejectedValueOnce(new DOMException('sem permissão', 'SecurityError'))
    await expect(aba().trava.pegar(false)).rejects.toThrow('sem permissão')
  })
})

describe('usar aqui', () => {
  it('pede, espera a outra gravar e abre', async () => {
    const ordem: string[] = []
    let gravou = (): void => undefined
    const a = aba(vi.fn(() => new Promise<void>((ok) => (gravou = () => (ordem.push('gravou'), ok())))))
    const b = aba()
    await a.trava.pegar(false)
    void b.trava.pegar(true).then((r) => ordem.push(`abriu ${r}`))
    await vi.advanceTimersByTimeAsync(500)
    expect(a.aoPedirem).toHaveBeenCalledTimes(1)
    expect(ordem).toEqual([])
    gravou()
    await vi.advanceTimersByTimeAsync(0)
    expect(ordem).toEqual(['gravou', 'abriu true'])
    expect(a.aoPerder).not.toHaveBeenCalled()
  })

  it('solta mesmo se a outra não conseguir gravar', async () => {
    const a = aba(vi.fn(() => Promise.reject(new Error('sem espaço'))))
    await a.trava.pegar(false)
    expect(await aba().trava.pegar(true)).toBe(true)
    expect(a.aoPerder).not.toHaveBeenCalled()
  })

  it('vai e volta entre duas abas', async () => {
    const [a, b] = [aba(), aba()]
    await a.trava.pegar(false)
    expect(await b.trava.pegar(true)).toBe(true)
    expect(await a.trava.pegar(true)).toBe(true)
    expect(await b.trava.pegar(true)).toBe(true)
    expect([a.aoPedirem.mock.calls.length, b.aoPedirem.mock.calls.length]).toEqual([2, 1])
  })

  it('aba congelada: toma a trava após 3 s', async () => {
    const a = aba(vi.fn(() => new Promise<void>(() => undefined)))
    const b = aba()
    await a.trava.pegar(false)
    const r = ver(b.trava.pegar(true))
    await vi.advanceTimersByTimeAsync(2900)
    expect(r).toEqual({})
    expect(a.aoPerder).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(200)
    expect(r).toEqual({ valor: true })
    expect(a.aoPerder).toHaveBeenCalledTimes(1)
  })

  it('quem perdeu e retomou não solta a trava nova por causa do pedido antigo', async () => {
    let gravou = (): void => undefined
    const a = aba(vi.fn(() => new Promise<void>((ok) => (gravou = ok))))
    const b = aba()
    await a.trava.pegar(false)
    void b.trava.pegar(true)
    await vi.advanceTimersByTimeAsync(3100) // b tomou
    expect(await a.trava.pegar(true)).toBe(true)
    gravou() // a resposta atrasada ao primeiro pedido
    const r = ver(b.trava.pegar(false))
    await vi.advanceTimersByTimeAsync(1100)
    expect(r).toEqual({ valor: false })
  })
})
