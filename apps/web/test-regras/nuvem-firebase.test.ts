// A nuvem de verdade (Firebase Auth e Firestore Lite) contra o emulador: rode com `pnpm regras:web`.
import { createServer, type AddressInfo, type Server, type Socket } from 'node:net'
import { inMemoryPersistence, type Persistence } from 'firebase/auth'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { semear } from '../scripts/semear.mjs'
import { nuvemDoFirebase } from '../src/acesso/firebase'
import type { Nuvem, Pessoa } from '../src/acesso/nuvem'
import { PESSOAS_DE_TESTE, type PessoaDeTeste } from '../src/acesso/pessoas-de-teste'

const AUTH = 'http://127.0.0.1:9099'
const FIRESTORE = 'http://127.0.0.1:8080'
const dona = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }

/** O Auth guarda o `fetch` ao carregar: o desvio entra antes dele e só muda o endereço. */
const rede = vi.hoisted(() => {
  const original = globalThis.fetch
  const rede = { auth: null as string | null }
  globalThis.fetch = (alvo, opcoes) =>
    original(rede.auth && typeof alvo === 'string' ? alvo.replace('http://127.0.0.1:9099', rede.auth) : alvo, opcoes)
  return rede
})

const c = { apiKey: 'chave-inventada', authDomain: 'demo-delogocon.firebaseapp.com', projectId: 'demo-delogocon', appId: '1:000:web:000' }
const nova = (opcoes: { persistencia?: Persistence; portaDoFirestore?: number } = {}): Promise<Nuvem> =>
  nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence, ...opcoes })

const [ana, bruno] = PESSOAS_DE_TESTE as [PessoaDeTeste, PessoaDeTeste, PessoaDeTeste]
const avulsa = (sub: string, nome = sub): PessoaDeTeste => ({ sub, nome, email: `${sub}@exemplo.com` })

/** Servidor que aceita a conexão e nunca responde, como um Wi-Fi de hotel. */
async function servidorParado(): Promise<{ porta: number; cair(): Promise<void> }> {
  const abertas = new Set<Socket>()
  const servidor: Server = createServer((s) => {
    abertas.add(s.on('error', () => undefined))
  })
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  return {
    porta: (servidor.address() as AddressInfo).port,
    cair: () =>
      new Promise((ok) => {
        for (const s of abertas) s.destroy()
        servidor.close(() => ok())
      })
  }
}

const guardados = new Map<string, string>()

beforeAll(async () => {
  await fetch(`${FIRESTORE}/emulator/v1/projects/demo-delogocon/databases/(default)/documents`, { method: 'DELETE', headers: dona })
  await semear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => guardados.get(k) ?? null,
    setItem: (k: string, v: string) => void guardados.set(k, v),
    removeItem: (k: string) => void guardados.delete(k)
  })
})
beforeEach(() => guardados.clear())
afterAll(() => vi.unstubAllGlobals())

describe('pessoas e dossiês', () => {
  let daAna: Nuvem
  let doBruno: Nuvem
  let pessoa: Pessoa

  beforeAll(async () => {
    daAna = await nova()
    doBruno = await nova()
    await daAna.entrar(ana)
  })

  it('quem entra sem cadastro pede acesso e fica pendente', async () => {
    expect(await doBruno.usuario()).toBeNull()
    pessoa = await doBruno.entrar(bruno)
    expect(pessoa).toEqual({ uid: expect.stringMatching(/^[\w-]{1,128}$/), nome: bruno.nome, email: bruno.email })
    expect(await doBruno.usuario()).toEqual(pessoa)
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: null })
    await doBruno.pedirAcesso(pessoa)
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: 'pendente' })
  })

  it('quem está pendente não lê dossiê nem a lista de pessoas', async () => {
    await expect(doBruno.dossie('pf-agente')).rejects.toThrow()
    await expect(doBruno.listarPessoas()).rejects.toThrow()
  })

  it('a administradora semeada lista e libera', async () => {
    const quem = (await daAna.usuario())!
    expect(await daAna.consultar(quem)).toEqual({ tipo: 'resposta', administrador: true, situacao: null })
    const iso = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
    expect(await daAna.listarPessoas()).toEqual([{ ...pessoa, situacao: 'pendente', pedidoEm: iso, decididoEm: null }])
    await daAna.decidir(pessoa.uid, 'liberada')
    expect(await daAna.listarPessoas()).toEqual([{ ...pessoa, situacao: 'liberada', pedidoEm: iso, decididoEm: iso }])
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: 'liberada' })
  })

  it('publica e retira um dossiê', async () => {
    const arquivo = '{"formato":"delogocon-dossie/1","tema":"Ação inventada"}'
    expect(await doBruno.dossie('pf-agente')).toBeNull()
    await daAna.publicarDossie('pf-agente', arquivo)
    expect(await doBruno.dossie('pf-agente')).toEqual({ arquivo, publicadoEm: expect.stringMatching(/Z$/) })
    await daAna.retirarDossie('pf-agente')
    expect(await doBruno.dossie('pf-agente')).toBeNull()
  })

  it('remover apaga o cadastro', async () => {
    await daAna.remover(pessoa.uid)
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: null })
  })
})

describe('nome da pessoa', () => {
  it('sem nome no Google, é o e-mail', async () => {
    const p = await (await nova()).entrar(avulsa('sem-nome', ''))
    expect(p.nome).toBe('sem-nome@exemplo.com')
  })
  it('é cortado em 100 letras, o limite das regras', async () => {
    const nuvem = await nova()
    const p = await nuvem.entrar(avulsa('nome-longo', 'n'.repeat(150)))
    expect(p.nome).toBe('n'.repeat(100))
    await nuvem.pedirAcesso(p)
  })
})

describe('entrar e sair', () => {
  it('avisa cada mudança uma vez, e para quando pedem', async () => {
    const nuvem = await nova()
    const vistos: (string | null)[] = []
    const parar = nuvem.quandoMudar((p) => vistos.push(p && p.email))
    await nuvem.usuario()
    await nuvem.entrar(ana)
    await nuvem.sair()
    expect(await nuvem.usuario()).toBeNull()
    await nuvem.entrar(bruno)
    parar()
    await nuvem.sair()
    expect(vistos).toEqual([null, ana.email, null, bruno.email])
  })

  it('a janela do Google que não abre vira ErroDeLogin', async () => {
    // no Node não existe janela: o que importa é o tipo do erro
    await expect((await nova()).entrar()).rejects.toMatchObject({ name: 'ErroDeLogin', codigo: expect.any(String) })
  })
})

describe('consultar sem resposta do servidor', () => {
  it('Firestore fora do ar', async () => {
    const nuvem = await nova({ portaDoFirestore: 9 })
    expect(await nuvem.consultar(await nuvem.entrar(bruno))).toEqual({ tipo: 'sem-resposta' })
  })

  it('Firestore que aceita a conexão e não responde: desiste em 8 segundos', async () => {
    const parado = await servidorParado()
    const nuvem = await nova({ portaDoFirestore: parado.porta })
    const p = await nuvem.entrar(bruno)
    const inicio = Date.now()
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-resposta' })
    expect(Date.now() - inicio).toBeGreaterThan(7_500)
    expect(Date.now() - inicio).toBeLessThan(8_500)
    await parado.cair()
  }, 20_000)
})

it('login recusado pelo Firebase é sem-login, e não falta de rede', async () => {
  const nuvem = await nova()
  const p = await nuvem.entrar(avulsa('desativada'))
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-delogocon/accounts:update`, {
    method: 'POST',
    headers: dona,
    body: JSON.stringify({ localId: p.uid, disableUser: true })
  })
  expect(r.ok).toBe(true)
  // duas horas depois a credencial venceu e precisa ser renovada
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 3_600_000 })
  try {
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-login' })
  } finally {
    vi.useRealTimers()
  }
})

describe('login guardado', () => {
  /** Como o IndexedDB do navegador: continua lá quando a página abre de novo (aqui, com outro nome de app). */
  class LoginGuardado {
    static readonly type = 'LOCAL'
    static dados = new Map<string, string>()
    readonly type = 'LOCAL'
    static semApp = (chave: string): string => chave.slice(0, chave.lastIndexOf(':'))
    _isAvailable = async (): Promise<boolean> => true
    _set = async (k: string, v: unknown): Promise<void> => void LoginGuardado.dados.set(LoginGuardado.semApp(k), JSON.stringify(v))
    _get = async (k: string): Promise<unknown> => JSON.parse(LoginGuardado.dados.get(LoginGuardado.semApp(k)) ?? 'null')
    _remove = async (k: string): Promise<void> => void LoginGuardado.dados.delete(LoginGuardado.semApp(k))
    _addListener(): void {}
    _removeListener(): void {}
  }
  const abrirPagina = (): Promise<Nuvem> => nova({ persistencia: LoginGuardado })
  let parado: Awaited<ReturnType<typeof servidorParado>>
  let p: Pessoa

  beforeEach(async () => {
    LoginGuardado.dados.clear()
    p = await (await abrirPagina()).entrar(bruno)
    parado = await servidorParado()
    return async () => {
      rede.auth = null
      await parado.cair()
    }
  })
  const pararRede = (): void => void (rede.auth = `http://127.0.0.1:${parado.porta}`)

  it('volta ao abrir a página de novo', async () => {
    const nuvem = await abrirPagina()
    expect(await nuvem.usuario()).toEqual(p)
    expect(await nuvem.consultar(p)).toMatchObject({ tipo: 'resposta' })
  })

  it('com a rede parada, a página decide em 8 segundos ao todo, sem perder o login', async () => {
    pararRede()
    const inicio = Date.now()
    const nuvem = await abrirPagina()
    expect(await nuvem.usuario()).toEqual(p)
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-resposta' })
    expect(Date.now() - inicio).toBeLessThan(8_500)
  }, 20_000)

  it('quando a rede responde depois, quandoMudar avisa e a consulta volta a valer', async () => {
    pararRede()
    const nuvem = await abrirPagina()
    const avisos: (Pessoa | null)[] = []
    nuvem.quandoMudar((q) => avisos.push(q))
    expect(await nuvem.usuario()).toEqual(p)
    expect(avisos).toEqual([])
    rede.auth = null
    await parado.cair()
    await vi.waitFor(() => expect(avisos).toEqual([p]))
    expect(await nuvem.consultar(p)).toMatchObject({ tipo: 'resposta' })
  }, 20_000)

  it('sair com a rede parada vale na hora e continua valendo ao abrir de novo', async () => {
    pararRede()
    const nuvem = await abrirPagina()
    const avisos: (Pessoa | null)[] = []
    nuvem.quandoMudar((q) => avisos.push(q))
    await nuvem.usuario()
    const inicio = Date.now()
    await nuvem.sair()
    expect(Date.now() - inicio).toBeLessThan(500)
    expect(await nuvem.usuario()).toBeNull()
    // a página fecha antes de o Firebase apagar o login guardado
    expect(LoginGuardado.dados.size).toBe(1)
    rede.auth = null
    const denovo = await abrirPagina()
    expect(await denovo.usuario()).toBeNull()
    await vi.waitFor(() => expect(LoginGuardado.dados.size).toBe(0))
    // a página antiga também termina de sair, sem voltar atrás
    await parado.cair()
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-login' })
    await vi.waitFor(() => expect(guardados.size).toBe(0))
    expect(avisos).toEqual([null])
  }, 20_000)

  it('sem login no Firebase, a cópia da pessoa não vale e some', async () => {
    expect(guardados.size).toBe(1)
    LoginGuardado.dados.clear()
    expect(await (await abrirPagina()).usuario()).toBeNull()
    expect(guardados.size).toBe(0)
  })
})
