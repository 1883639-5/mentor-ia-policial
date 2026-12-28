// A nuvem de verdade (Firebase Auth e Firestore Lite) contra o emulador: rode com `pnpm regras:web`.
import { createServer as createHttp } from 'node:http'
import type { AddressInfo } from 'node:net'
import { inMemoryPersistence } from 'firebase/auth'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { semear } from '../scripts/semear.mjs'
import { nuvemDoFirebase, PRAZOS } from '../src/acesso/firebase'
import { ErroDaNuvem, type Nuvem, type Pessoa } from '../src/acesso/nuvem'
import { PESSOAS_DE_TESTE, type PessoaDeTeste } from '../src/acesso/pessoas-de-teste'
import { CONCURSOS } from '../src/telas/textos-da-nuvem'
import { servidorParado } from './apoio'
import { abrirAgendaDeMentira, CHAVE_DE_TESTE } from '../scripts/agenda-de-mentira.mjs'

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
type Opcoes = NonNullable<Parameters<typeof nuvemDoFirebase>[1]>
const nova = (opcoes: Opcoes = {}): Promise<Nuvem> =>
  nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence, ...opcoes })

const [ana, bruno, carla] = PESSOAS_DE_TESTE as [PessoaDeTeste, PessoaDeTeste, PessoaDeTeste]
const avulsa = (sub: string, nome = sub): PessoaDeTeste => ({ sub, nome, email: `${sub}@exemplo.com` })

/** Duas horas depois a credencial venceu e precisa ser renovada. */
async function comCredencialVencida<T>(fazer: () => Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 3_600_000 })
  try {
    return await fazer()
  } finally {
    vi.useRealTimers()
  }
}

/** O localStorage do navegador, com o evento `storage` que avisa as outras abas um instante depois. */
const guardados = new Map<string, string>()
const abas = new Set<(e: { key: string; newValue: string | null }) => void>()
let cheio = false
function guardar(key: string, newValue: string | null): void {
  if (newValue === null) guardados.delete(key)
  else guardados.set(key, newValue)
  setTimeout(() => abas.forEach((fn) => fn({ key, newValue })))
}

beforeAll(async () => {
  await fetch(`${FIRESTORE}/emulator/v1/projects/demo-delogocon/databases/(default)/documents`, { method: 'DELETE', headers: dona })
  await semear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => guardados.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (cheio) throw new Error('QuotaExceededError')
      guardar(k, v)
    },
    removeItem: (k: string) => guardar(k, null)
  })
  vi.stubGlobal('addEventListener', (tipo: string, fn: (e: { key: string; newValue: string | null }) => void) => {
    if (tipo === 'storage') abas.add(fn)
  })
})
// as abas do teste anterior não ouvem mais nada
beforeEach(() => {
  abas.clear()
  guardados.clear()
  cheio = false
})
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
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: null, decididoEm: null })
    await doBruno.pedirAcesso(pessoa)
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: 'pendente', decididoEm: null })
  })

  it('quem está pendente não lê dossiê nem a lista de pessoas', async () => {
    await expect(doBruno.dossie('pf-agente')).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'recusado' })
    await expect(doBruno.listarPessoas()).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'recusado' })
  })

  it('a administradora semeada lista e libera', async () => {
    const quem = (await daAna.usuario())!
    expect(await daAna.consultar(quem)).toEqual({ tipo: 'resposta', administrador: true, situacao: null, decididoEm: null })
    const iso = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
    expect(await daAna.listarPessoas()).toEqual([{ ...pessoa, situacao: 'pendente', pedidoEm: iso, decididoEm: null, apelido: null }])
    await daAna.decidir(pessoa.uid, 'liberada')
    expect(await daAna.listarPessoas()).toEqual([{ ...pessoa, situacao: 'liberada', pedidoEm: iso, decididoEm: iso, apelido: null }])
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: 'liberada', decididoEm: expect.any(String) })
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
    expect(await doBruno.consultar(pessoa)).toEqual({ tipo: 'resposta', administrador: false, situacao: null, decididoEm: null })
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

it('login que falha antes de o SDK terminar de abrir não prende a página', async () => {
  const parado = await servidorParado()
  rede.auth = `http://127.0.0.1:${parado.porta}`
  try {
    const nuvem = await nova()
    const entrando = nuvem.entrar(bruno).catch((e: unknown) => e)
    await new Promise((ok) => setTimeout(ok, 100))
    await parado.cair()
    expect(await entrando).toMatchObject({ name: 'ErroDeLogin', codigo: 'auth/network-request-failed' })
    expect(await nuvem.usuario()).toBeNull()
  } finally {
    rede.auth = null
  }
})

describe('sair sem ninguém', () => {
  it('não prende o próximo login', async () => {
    const nuvem = await nova()
    await nuvem.usuario()
    await nuvem.sair()
    expect(guardados.size).toBe(0)
    const vistos: (string | null)[] = []
    nuvem.quandoMudar((p) => vistos.push(p && p.email))
    const p = await nuvem.entrar(bruno)
    expect(await nuvem.usuario()).toEqual(p)
    expect(vistos).toEqual([bruno.email])
  })
})

describe('toda operação tem prazo', () => {
  const operacoes: [string, 'leitura' | 'escrita', (n: Nuvem, p: Pessoa) => Promise<unknown>][] = [
    ['pedirAcesso', 'leitura', (n, p) => n.pedirAcesso(p)],
    ['dossie', 'leitura', (n) => n.dossie('pf-agente')],
    ['listarPessoas', 'leitura', (n) => n.listarPessoas()],
    ['decidir', 'escrita', (n, p) => n.decidir(p.uid, 'liberada')],
    ['remover', 'escrita', (n, p) => n.remover(p.uid)],
    ['publicarDossie', 'escrita', (n) => n.publicarDossie('pf-agente', '{}')],
    ['retirarDossie', 'escrita', (n) => n.retirarDossie('pf-agente')]
  ]
  const prazos = { leitura: 300, escrita: 900 }
  let parado: Awaited<ReturnType<typeof servidorParado>>
  let semResposta: Nuvem
  let foraDoAr: Nuvem
  let p: Pessoa

  beforeAll(async () => {
    parado = await servidorParado()
    semResposta = await nova({ portaDoFirestore: parado.porta, prazos })
    foraDoAr = await nova({ portaDoFirestore: 9, prazos })
    p = await semResposta.entrar(bruno)
    await foraDoAr.entrar(bruno)
    return () => parado.cair()
  })

  it('8 segundos para ler e pedir, 30 para o que o administrador grava, 3 minutos para a parte de um baralho', () => {
    expect(PRAZOS).toEqual({ leitura: 8_000, escrita: 30_000, vaga: 180_000 })
  })

  it.each(operacoes)('%s: servidor que não responde é prazo-esgotado', async (_nome, tipo, fazer) => {
    const inicio = performance.now()
    const erro = await fazer(semResposta, p).catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ErroDaNuvem)
    expect(erro).toMatchObject({ codigo: 'prazo-esgotado' })
    expect(performance.now() - inicio).toBeGreaterThan(prazos[tipo] - 50)
    expect(performance.now() - inicio).toBeLessThan(prazos[tipo] + 300)
  })

  it.each(operacoes)('%s: conexão que nem abre é sem-resposta', async (_nome, _tipo, fazer) => {
    await expect(fazer(foraDoAr, p)).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'sem-resposta' })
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
  expect(await comCredencialVencida(() => nuvem.consultar(p))).toEqual({ tipo: 'sem-login' })
})

it('portal de Wi-Fi que responde uma página no lugar do Firebase é falta de rede', async () => {
  const portal = createHttp((_pedido, r) => r.writeHead(200, { 'Content-Type': 'text/html' }).end('<h1>Aceite os termos</h1>'))
  await new Promise<void>((ok) => portal.listen(0, '127.0.0.1', ok))
  const nuvem = await nova()
  const p = await nuvem.entrar(bruno)
  rede.auth = `http://127.0.0.1:${(portal.address() as AddressInfo).port}`
  try {
    expect(await comCredencialVencida(() => nuvem.consultar(p))).toEqual({ tipo: 'sem-resposta' })
  } finally {
    rede.auth = null
    portal.closeAllConnections()
    portal.close()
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
    static ouvintes = new Map<string, Set<(v: unknown) => void>>()
    /** O IndexedDB é conferido de tempos em tempos: as outras abas sabem um pouco depois. */
    static avisarOutras(k: string): void {
      const v: unknown = JSON.parse(LoginGuardado.dados.get(LoginGuardado.semApp(k)) ?? 'null')
      for (const [outra, fns] of LoginGuardado.ouvintes)
        if (outra !== k && LoginGuardado.semApp(outra) === LoginGuardado.semApp(k)) setTimeout(() => fns.forEach((fn) => fn(v)), 30)
    }
    _set = async (k: string, v: unknown): Promise<void> => {
      LoginGuardado.dados.set(LoginGuardado.semApp(k), JSON.stringify(v))
      LoginGuardado.avisarOutras(k)
    }
    _get = async (k: string): Promise<unknown> => JSON.parse(LoginGuardado.dados.get(LoginGuardado.semApp(k)) ?? 'null')
    _remove = async (k: string): Promise<void> => {
      LoginGuardado.dados.delete(LoginGuardado.semApp(k))
      LoginGuardado.avisarOutras(k)
    }
    _addListener = (k: string, fn: (v: unknown) => void): void =>
      void LoginGuardado.ouvintes.set(k, (LoginGuardado.ouvintes.get(k) ?? new Set()).add(fn))
    _removeListener = (k: string, fn: (v: unknown) => void): void => void LoginGuardado.ouvintes.get(k)?.delete(fn)
  }
  const abrirPagina = (opcoes: Opcoes = {}): Promise<Nuvem> => nova({ persistencia: LoginGuardado, ...opcoes })
  let parado: Awaited<ReturnType<typeof servidorParado>>
  let p: Pessoa

  beforeEach(async () => {
    LoginGuardado.dados.clear()
    LoginGuardado.ouvintes.clear()
    p = await (await abrirPagina()).entrar(bruno)
    abas.clear()
    LoginGuardado.ouvintes.clear()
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

  it('sair com a rede parada responde sem-login na hora', async () => {
    pararRede()
    const nuvem = await abrirPagina({ prazos: { leitura: 1_000, escrita: 1_000 } })
    await nuvem.usuario()
    await nuvem.sair()
    const inicio = Date.now()
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-login' })
    expect(Date.now() - inicio).toBeLessThan(200)
  })

  it('a primeira consulta muito depois de abrir tem o prazo inteiro', async () => {
    const lento = await servidorParado()
    const nuvem = await abrirPagina({ portaDoFirestore: lento.porta, prazos: { leitura: 1_000, escrita: 1_000 } })
    await nuvem.usuario()
    await new Promise((ok) => setTimeout(ok, 1_100))
    const inicio = Date.now()
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-resposta' })
    expect(Date.now() - inicio).toBeGreaterThan(900)
    await lento.cair()
  })

  it('a cópia que não coube no localStorage não deixa a da pessoa anterior', async () => {
    cheio = true
    const c = await (await abrirPagina()).entrar(carla)
    expect(guardados.size).toBe(0)
    cheio = false
    expect(await (await abrirPagina()).usuario()).toEqual(c)
  })

  it('credencial que o Firebase não conhece mais é sem-login', async () => {
    const [[chave, valor]] = [...LoginGuardado.dados] as [[string, string]]
    const login = JSON.parse(valor) as { stsTokenManager: { refreshToken: string; expirationTime: number } }
    login.stsTokenManager = { ...login.stsTokenManager, refreshToken: 'inventado', expirationTime: 0 }
    LoginGuardado.dados.set(chave, JSON.stringify(login))
    const nuvem = await abrirPagina()
    await nuvem.usuario()
    expect(await nuvem.consultar(p)).toEqual({ tipo: 'sem-login' })
  })

  describe('duas abas', () => {
    const prazos = { leitura: 600, escrita: 600 }
    const emailsDe = (nuvem: Nuvem): (string | null)[] => {
      const vistos: (string | null)[] = []
      nuvem.quandoMudar((q) => vistos.push(q && q.email))
      return vistos
    }
    const pausa = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms))
    /** Outra aba, presa num servidor parado só dela. */
    async function abrirPresa(): Promise<{ nuvem: Nuvem; vistos: (string | null)[]; soltar(): Promise<void> }> {
      const dela = await servidorParado()
      rede.auth = `http://127.0.0.1:${dela.porta}`
      const nuvem = await abrirPagina({ prazos })
      const vistos = emailsDe(nuvem)
      expect(await nuvem.usuario()).toEqual(p)
      rede.auth = null
      return { nuvem, vistos, soltar: () => dela.cair() }
    }

    it.each([
      ['com o evento storage', true],
      ['sem o evento storage', false]
    ])('A sai e fecha com a rede parada: B, ao voltar a rede, não ressuscita a pessoa (%s)', async (_caso, comEvento) => {
      const a = await abrirPresa()
      const deA = [...abas]
      const b = await abrirPresa()
      if (!comEvento) abas.clear()
      await a.nuvem.sair()
      deA.forEach((fn) => abas.delete(fn)) // A fechou, e o SDK dela nunca termina
      await b.soltar()
      await vi.waitFor(() => expect(LoginGuardado.dados.size).toBe(0))
      await vi.waitFor(() => expect(guardados.size).toBe(0))
      expect(b.vistos).toEqual([null])
      expect(await b.nuvem.usuario()).toBeNull()
      expect(await (await abrirPagina({ prazos })).usuario()).toBeNull()
      await a.soltar()
    })

    it('A, com a rede boa, sai com B presa: não sobra marca, e B também não ressuscita a pessoa', async () => {
      const b = await abrirPresa()
      abas.clear()
      LoginGuardado.ouvintes.clear() // nenhum aviso chega a B
      const a = await abrirPagina({ prazos })
      await a.usuario()
      await a.sair()
      expect(guardados.size).toBe(0)
      await b.soltar()
      await vi.waitFor(() => expect(b.vistos).toEqual([null]))
      expect(await b.nuvem.usuario()).toBeNull()
      expect(guardados.size).toBe(0)
      expect(LoginGuardado.dados.size).toBe(0)
    })

    it('o SDK e a cópia que nunca concordam terminam sem ninguém, em 3 segundos', async () => {
      guardados.set('delogocon/login', JSON.stringify({ uid: 'outra', nome: 'Outra', email: 'outra@exemplo.com' }))
      const nuvem = await abrirPagina({ prazos })
      const vistos = emailsDe(nuvem)
      await vi.waitFor(() => expect(vistos).toEqual([null]), { timeout: 4_000 })
      expect(await nuvem.usuario()).toBeNull()
      await vi.waitFor(() => expect(LoginGuardado.dados.size + guardados.size).toBe(0))
    }, 10_000)

    it('A sai enquanto B ainda espera o login guardado: usuario() de B já responde null', async () => {
      const a = await abrirPresa()
      const dela = await servidorParado()
      rede.auth = `http://127.0.0.1:${dela.porta}`
      const b = await abrirPagina({ prazos })
      abas.clear() // nem o evento chegou
      const quem = b.usuario()
      await pausa(50)
      await a.nuvem.sair()
      expect(await quem).toBeNull()
      await a.soltar()
      await dela.cair()
    })

    it('B já aberta sai na hora quando A sai com a rede parada', async () => {
      const b = await abrirPagina({ prazos })
      const vistos = emailsDe(b)
      expect(await b.usuario()).toEqual(p)
      const a = await abrirPresa()
      await a.nuvem.sair()
      await vi.waitFor(() => expect(vistos).toEqual([bruno.email, null]), { timeout: 500 })
      expect(await b.usuario()).toBeNull()
      expect(await b.consultar(p)).toEqual({ tipo: 'sem-login' })
      // B está com a rede boa: termina a saída por A
      await vi.waitFor(() => expect(LoginGuardado.dados.size).toBe(0))
      await a.soltar()
    })

    it.each([
      ['A pronta', false],
      ['A também com a rede parada', true]
    ])('A sai e entra como Carla com B presa em Bruno: B termina como Carla (%s)', async (_caso, presa) => {
      const a = presa ? await abrirPresa() : { nuvem: await abrirPagina({ prazos }), vistos: [], soltar: async () => undefined }
      await a.nuvem.usuario()
      const b = await abrirPresa()
      await a.nuvem.sair()
      const entrando = a.nuvem.entrar(carla)
      await pausa(100)
      await a.soltar()
      const c = await entrando
      await b.soltar()
      await vi.waitFor(() => expect(b.vistos.at(-1)).toBe(carla.email))
      await pausa(150)
      expect(b.vistos).not.toContain(bruno.email)
      expect(await b.nuvem.usuario()).toEqual(c)
      expect(await b.nuvem.consultar(c)).toMatchObject({ tipo: 'resposta' })
      // e a saída que B viu não derruba o login novo de A
      expect(await a.nuvem.usuario()).toEqual(c)
      expect(LoginGuardado.dados.size).toBe(1)
      expect(await (await abrirPagina({ prazos })).usuario()).toEqual(c)
    })

    it('A sai e volta a entrar com a mesma conta: B continua com ela', async () => {
      const a = await abrirPagina({ prazos })
      const b = await abrirPagina({ prazos })
      await a.usuario()
      await b.usuario()
      await a.sair()
      await a.entrar(bruno)
      await pausa(150)
      expect(await b.usuario()).toEqual(p)
      expect(await a.usuario()).toEqual(p)
    })
  })

  it('sem login no Firebase, a cópia da pessoa não vale e some', async () => {
    expect(guardados.size).toBe(1)
    LoginGuardado.dados.clear()
    expect(await (await abrirPagina()).usuario()).toBeNull()
    expect(guardados.size).toBe(0)
  })
})

// SPEC 6.29, no projeto de verdade só muda a janela do Google
describe('apagar os próprios dados', () => {
  type Completa = Awaited<ReturnType<typeof nuvemDoFirebase>>
  const aparelho = { id: 'casa', nome: 'Chrome no Windows' }
  const parte = { concurso: 'pf-agente', conjunto: 'a' as const, n: 0 }
  const abrir = (opcoes: Opcoes = {}) => nova(opcoes) as Promise<Completa>
  let daAna: Completa
  beforeAll(async () => {
    daAna = await abrir()
    await daAna.entrar(ana)
  })

  /** Alguém liberado, com registros na nuvem. */
  async function comRegistros(sub: string): Promise<{ nuvem: Completa; pessoa: Pessoa }> {
    const nuvem = await abrir()
    const pessoa = await nuvem.entrar(avulsa(sub))
    await nuvem.pedirAcesso(pessoa)
    await daAna.decidir(pessoa.uid, 'liberada')
    await nuvem.registros.tomarVez(pessoa.uid, aparelho, null)
    await nuvem.registros.gravarParte(pessoa.uid, aparelho.id, parte, new Uint8Array([1, 2, 3]))
    return { nuvem, pessoa }
  }

  it('apagar tudo: registro, partes, cadastro e login somem, e a marca fica', async () => {
    const { nuvem, pessoa } = await comRegistros('dora')
    expect(await nuvem.marca(pessoa.uid)).toBeNull()
    await nuvem.confirmarConta()
    await nuvem.marcar(pessoa.uid, 'sai')
    expect(await nuvem.registros.ler(pessoa.uid).catch((e: ErroDaNuvem) => e.codigo)).toBe('recusado') // já não está liberada
    expect(await nuvem.consultar(pessoa)).toMatchObject({ tipo: 'resposta', situacao: null })
    await nuvem.limparPartes(pessoa.uid, ['pf-agente', 'prf'])
    await nuvem.limparPartes(pessoa.uid, ['pf-agente', 'prf']) // repetir não faz mal
    await nuvem.apagarLogin(pessoa.uid)
    expect(await nuvem.usuario()).toBeNull()
    expect(guardados.has('delogocon/login')).toBe(false)
    expect(await (await abrir()).marca(pessoa.uid)).toEqual({ em: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/), login: 'sai' })
    const sobra = await fetch(`${FIRESTORE}/v1/projects/demo-delogocon/databases/(default)/documents/registros/${pessoa.uid}/partes`, { headers: dona })
    expect(await sobra.json()).toEqual({})
  })

  it('EX-198', async () => {
    const { nuvem, pessoa } = await comRegistros('nara')
    for (const [concurso, n] of [['meu-1', 0], ['meu-5', 19]] as const) await nuvem.registros.gravarParte(pessoa.uid, aparelho.id, { concurso, conjunto: 'a', n }, new Uint8Array([5]))
    await nuvem.marcar(pessoa.uid, 'fica')
    await nuvem.limparPartes(pessoa.uid, CONCURSOS)
    const sobra = await fetch(`${FIRESTORE}/v1/projects/demo-delogocon/databases/(default)/documents/registros/${pessoa.uid}/partes`, { headers: dona })
    expect(await sobra.json()).toEqual({})
  })

  it('quem entra de novo com a mesma conta Google é outra pessoa', async () => {
    const { nuvem, pessoa } = await comRegistros('eva')
    await nuvem.marcar(pessoa.uid, 'sai')
    await nuvem.apagarLogin(pessoa.uid)
    const volta = await nuvem.entrar(avulsa('eva'))
    expect(volta.uid).not.toBe(pessoa.uid)
    expect(await nuvem.consultar(volta)).toMatchObject({ tipo: 'resposta', situacao: null })
    expect(await nuvem.marca(volta.uid)).toBeNull()
    await nuvem.pedirAcesso(volta)
  })

  it('o outro aparelho lê a marca mesmo com o login dele recusado, e apagar o login já apagado dá certo', async () => {
    const { nuvem, pessoa } = await comRegistros('fabio')
    const outro = await abrir()
    await outro.entrar(avulsa('fabio'))
    await nuvem.marcar(pessoa.uid, 'sai')
    await nuvem.apagarLogin(pessoa.uid)
    await comCredencialVencida(async () => {
      expect(await outro.marca(pessoa.uid)).toMatchObject({ login: 'sai' })
      await outro.apagarLogin(pessoa.uid)
      expect(await outro.consultar(pessoa)).toEqual({ tipo: 'sem-login' })
    })
    expect(await outro.usuario()).toBeNull()
    expect(guardados.has('delogocon/login')).toBe(false)
  })

  it('o pedido que passou do prazo ainda está a caminho: marcar só avisa que assentou quando ele termina', async () => {
    const parado = await servidorParado()
    const nuvem = await abrir({ portaDoFirestore: parado.porta, prazos: { leitura: 300, escrita: 300 } })
    const aoAssentar = vi.fn()
    await expect(nuvem.marcar('alguem', 'fica', aoAssentar)).rejects.toMatchObject({ codigo: 'prazo-esgotado' })
    expect(aoAssentar).not.toHaveBeenCalled()
    await parado.cair()
    await vi.waitFor(() => expect(aoAssentar).toHaveBeenCalledOnce())
  })

  it('sem servidor, ler a marca rejeita em vez de dizer null', async () => {
    const parado = await servidorParado()
    const nuvem = await abrir({ portaDoFirestore: parado.porta, prazos: { leitura: 300, escrita: 300 } })
    await expect(nuvem.marca('alguem')).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'prazo-esgotado' })
    await parado.cair()
    await expect(nuvem.marca('alguem')).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'sem-resposta' })
  })

  it('bloqueada: "sai" é recusado sem mudar nada; "fica" mantém o cadastro e o login', async () => {
    const { nuvem, pessoa } = await comRegistros('gil')
    await daAna.decidir(pessoa.uid, 'bloqueada')
    await expect(nuvem.marcar(pessoa.uid, 'sai')).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'recusado' })
    expect(await nuvem.marca(pessoa.uid)).toBeNull()
    await nuvem.marcar(pessoa.uid, 'fica')
    await nuvem.limparPartes(pessoa.uid, ['pf-agente'])
    expect(await nuvem.marca(pessoa.uid)).toMatchObject({ login: 'fica' })
    expect(await nuvem.consultar(pessoa)).toMatchObject({ situacao: 'bloqueada', decididoEm: expect.any(String) })
  })

  // é por esta recusa que um aparelho atrasado sabe que não há o que limpar (SPEC 6.29)
  it.each([['o registro de um concurso', ['pf-agente']], ['todos os concursos', ['pf-agente', 'prf', 'pcpr-delegado', 'pmpr-cadete']]])(
    'com registros feitos depois de apagar, limpar as partes é recusado e não toca nelas: %s',
    async (quantos, concursos) => {
      const { nuvem, pessoa } = await comRegistros(`noel${concursos.length}`)
      await daAna.decidir(pessoa.uid, 'bloqueada')
      await nuvem.marcar(pessoa.uid, 'fica')
      await daAna.decidir(pessoa.uid, 'liberada')
      const { em } = (await nuvem.marca(pessoa.uid))!
      await nuvem.registros.tomarVez(pessoa.uid, aparelho, em)
      await nuvem.registros.gravarParte(pessoa.uid, aparelho.id, parte, new Uint8Array([4]))
      await expect(nuvem.limparPartes(pessoa.uid, concursos), quantos).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'recusado', detalhe: 'permission-denied' })
      expect(await nuvem.registros.lerParte(pessoa.uid, parte)).toEqual(new Uint8Array([4]))
    }
  )

  it('confirmar com outra conta é recusado, e quem estava logado continua', async () => {
    const nuvem = await abrir()
    const pessoa = await nuvem.entrar(avulsa('hugo'))
    await expect(nuvem.confirmarConta(avulsa('iris'))).rejects.toMatchObject({ name: 'ErroDeLogin', codigo: 'auth/user-mismatch' })
    expect(await nuvem.usuario()).toEqual(pessoa)
    expect(await nuvem.consultar(pessoa)).toMatchObject({ tipo: 'resposta' })
    await nuvem.confirmarConta(avulsa('hugo'))
    expect(await nuvem.usuario()).toEqual(pessoa)
  })

  it('só apaga o login pedido: nem o de quem entrou no lugar, nem dá por apagado o de quem saiu', async () => {
    const nuvem = await abrir()
    const joao = await nuvem.entrar(avulsa('joao'))
    const lara = await nuvem.entrar(avulsa('lara'))
    await expect(nuvem.apagarLogin(joao.uid)).rejects.toMatchObject({ name: 'ErroDeLogin', codigo: 'auth/user-mismatch' })
    expect(await nuvem.consultar(lara)).toMatchObject({ tipo: 'resposta' })
    await nuvem.sair()
    await expect(nuvem.apagarLogin(lara.uid)).rejects.toMatchObject({ name: 'ErroDeLogin', codigo: 'auth/no-current-user' })
    expect(await nuvem.entrar(avulsa('lara'))).toEqual(lara)
  })

  it('a chave da agenda: a mesma pessoa continua logada; janela fechada e outra conta são recusadas (SPEC 6.32)', async () => {
    const mentira = await abrirAgendaDeMentira()
    try {
      const nuvem = await abrir()
      const pessoa = await nuvem.entrar(avulsa('olga'))
      expect(await nuvem.chaveDaAgenda()).toBe(CHAVE_DE_TESTE)
      await expect(nuvem.chaveDaAgenda(avulsa('iris'))).rejects.toMatchObject({ name: 'ErroDeLogin', codigo: 'auth/user-mismatch' })
      mentira.mandar({ janela: 'auth/popup-closed-by-user' })
      await expect(nuvem.chaveDaAgenda()).rejects.toMatchObject({ name: 'ErroDeLogin', codigo: 'auth/popup-closed-by-user' })
      expect(await nuvem.usuario()).toEqual(pessoa)
    } finally {
      await mentira.fechar()
    }
  })

  it('confirmar sem ninguém logado é recusado', async () => {
    await expect((await abrir()).confirmarConta()).rejects.toMatchObject({ name: 'ErroDeLogin' })
  })
})
