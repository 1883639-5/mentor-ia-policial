// A página com o app de uma conta: a ordem de abrir, de perder a vez e de sair, com ponte e sincronizador falsos.
import type { EstadoLocal } from '@pf/core-engine'
import type { EstadoDaNuvem } from '@pf/servicos/canais'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarAppAberto, type AppAberto, type TelaDoApp } from '../src/nuvem/app-aberto'
import type { EnvioDoBaralho } from '../src/nuvem/envio-do-baralho'
import { PerdeuAVez } from '../src/nuvem/registros'
import type { Abertura, OpcoesDoSincronizador, Sincronizador } from '../src/nuvem/sincronizador'
import type { Aviso, NuvemDaPagina, Ponte } from '../src/ponte'
import type { EstadoInicial } from '../src/worker/sessao'

const UID = 'uid-1'
const SALVO: EstadoDaNuvem = { fase: 'salvo', salvoEm: '2026-12-22T17:32:00.000Z', guardada: null }
const VEZ = { aparelho: 'note', nome: 'Edge no Windows', desde: '2026-12-22T17:00:00.000Z', vistoEm: '2026-12-22T17:00:00.000Z' }
const LADO = { alteradoEm: null, so: { estudos: [], flashcards: 0, erros: 0, bizus: [], revisoes: 0, extras: 0, extrasExcluidas: 0, assuntosDeExtras: 0, marcas: 0, assuntosAcrescentados: 0, assuntosExcluidos: 0 } }
const LIMPO: EstadoLocal = { base: 1, sujo: false, alteradoEm: null, mudancas: 0, guardarAnterior: false, enviando: null }

/** tudo o que importa a ordem, na ordem */
let passos: string[]
let telas: TelaDoApp[]
let aba: 'minha' | 'outra-aba'
let ativo: string
let disponiveis: { id: string; cargo: string; daPessoa?: boolean }[]
let naNuvem: string[]
let abertura: () => Promise<Abertura>
let inicial: EstadoInicial
let locais: Record<string, EstadoLocal>
let naoGrava: string[]
let enviarTudo: () => Promise<boolean>
let tudoNaNuvem: boolean
let salvoNaNuvem: string | null
let conferir: () => Promise<'segue' | 'reabrir'>
let escolher: () => Promise<void>
let encerrar: () => Promise<void>
let duvidar: () => Promise<void>
let liberar: () => Promise<void>
let estadoDoSinc: EstadoDaNuvem
/** o que o controlador de acesso descobre quando os registros somem da nuvem */
let conferirAcesso: () => Promise<void>
let memoria: Map<string, string>
let sair: ReturnType<typeof vi.fn<(mesmoAssim: boolean) => Promise<boolean>>>
let avisos: Partial<Record<Aviso['aviso'], () => void>>
let doSinc: Pick<OpcoesDoSincronizador, 'aoMudar' | 'aoPerderAVez' | 'aoReabrir'>
let nuvem: NuvemDaPagina
let app: AppAberto
/** em partes, o que falta de baralho na conta */
let porEnviar: () => Promise<{ feitas: number; total: number } | null>
const envio = { acertar: vi.fn(async () => undefined), parar: vi.fn(), porEnviar: () => porEnviar() }

const anotar = (p: string): void => void passos.push(p)
const tela = (): TelaDoApp => telas.at(-1)!
/** Deixa andar tudo o que não depende de relógio. */
const assentar = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0)

function criar(comServidor = true, aviso?: string): AppAberto {
  const ponte = {
    api: { perfisLer: async () => ({ ok: true, valor: { ativo, disponiveis } }) },
    pegar: async (tomar: boolean) => (anotar(`pegar aba${tomar ? ' tomando' : ''}`), aba),
    iniciar: async () => (anotar('iniciar'), inicial),
    acordar: async () => anotar('acordar'),
    ociosa: async () => undefined,
    duvidarDaAgenda: async () => (anotar('duvidar da agenda'), duvidar()),
    encerrar: async () => (anotar('fechar banco'), encerrar()),
    estados: async () => locais,
    esquecer: async () => anotar('esquecer'),
    quando: (aviso: Aviso['aviso'], fn: () => void) => ((avisos[aviso] = fn), () => undefined)
  } as unknown as Ponte
  const sincronizador: Sincronizador = {
    preparar: async (o) => (anotar(`preparar${o.comServidor ? '' : ' sem servidor'}${o.tomar ? ' tomando' : ''}`), abertura()),
    escolher: async (c, lado) => (anotar(`escolher ${c} ${lado}`), escolher()),
    comecar: (c) => anotar(`comecar ${c}`),
    mudou: () => anotar('mudou'),
    enviarJa: async () => anotar('enviarJa'),
    conferir: async () => (anotar('conferir'), conferir()),
    enviarTudo: async () => (anotar('enviarTudo'), enviarTudo()),
    tudoNaNuvem: async () => tudoNaNuvem,
    voltarCopia: async (c) => anotar(`voltarCopia ${c}`),
    parar: async (o) => (o.liberar ? (anotar('liberar a vez'), liberar()) : undefined),
    estado: () => estadoDoSinc,
    salvoNaNuvem: () => salvoNaNuvem,
    naNuvem: () => naNuvem,
    guardadas: () => ({})
  }
  return criarAppAberto({
    uid: UID,
    comServidor,
    aviso,
    conferirAcesso: async () => (anotar('conferir acesso'), conferirAcesso()),
    criarPonte: (n) => ((nuvem = n), ponte),
    criarSincronizador: (o) => ((doSinc = o), sincronizador),
    criarEnvio: () => envio as unknown as EnvioDoBaralho,
    sincronizarDossie: async () => anotar('dossiê'),
    gravarPendencias: async () => (anotar('gravar pendências'), naoGrava),
    memoria: { get length() { return memoria.size }, key: (i) => [...memoria.keys()][i] ?? null, getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => void memoria.set(k, v), removeItem: (k) => void memoria.delete(k) },
    mostrar: (t) => {
      telas.push(t)
      anotar(`mostrar ${t.tela === 'nuvem' ? t.t.tela : t.tela}`)
    },
    sair,
    encerrarWorker: () => anotar('encerrar Worker')
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  passos = []
  telas = []
  aba = 'minha'
  ativo = 'pf'
  disponiveis = []
  naNuvem = []
  abertura = async () => ({ tipo: 'abrir' })
  inicial = { fase: 'pronto' }
  locais = { pf: LIMPO }
  naoGrava = []
  enviarTudo = async () => true
  tudoNaNuvem = true
  salvoNaNuvem = null
  conferir = async () => 'segue'
  escolher = async () => undefined
  encerrar = async () => undefined
  duvidar = async () => undefined
  liberar = async () => undefined
  conferirAcesso = async () => undefined
  estadoDoSinc = SALVO
  memoria = new Map()
  sair = vi.fn(async () => true)
  avisos = {}
  porEnviar = async () => null
  envio.acertar.mockReset().mockResolvedValue(undefined)
  envio.parar.mockReset()
  app = criar()
})
afterEach(() => vi.useRealTimers())

async function aberto(): Promise<void> {
  await app.abrir()
  expect(tela().tela).toBe('app')
  passos = []
}
/** Os botões da página da nuvem que está na tela. */
function acoes() {
  const t = tela()
  if (t.tela !== 'nuvem') throw new Error(t.tela)
  return t.acoes
}

describe('carregar um backup (SPEC 6.35)', () => {
  it('EX-218: guarda antes o que falta; sem o servidor, ou com envio que falhou, diz que não guardou', async () => {
    await aberto()
    expect(await nuvem.guardarTudo()).toBe(true)
    expect(passos).toEqual(['gravar pendências', 'conferir', 'enviarTudo'])
    for (const fase of ['offline', 'recusado'] as const) {
      estadoDoSinc = { ...SALVO, fase }
      expect(await nuvem.guardarTudo()).toBe(false)
    }
    estadoDoSinc = SALVO
    tudoNaNuvem = false
    expect(await nuvem.guardarTudo()).toBe(false)
    enviarTudo = () => new Promise(() => undefined)
    const semFim = nuvem.guardarTudo()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await semFim).toBe(false)
  })
  it('o que não deu para gravar na tela, ou a nuvem mais nova: não segue', async () => {
    await aberto()
    naoGrava = ['um texto']
    await expect(nuvem.guardarTudo()).rejects.toThrow('Nada foi trocado')
    naoGrava = []
    conferir = async () => 'reabrir'
    await expect(nuvem.guardarTudo()).rejects.toThrow('Escolha o arquivo outra vez')
    await assentar()
    expect(passos).toContain('iniciar')
    expect(passos).not.toContain('enviarTudo')
    expect(tela()).toMatchObject({ tela: 'app', aviso: expect.stringContaining('Escolha o arquivo outra vez') })
  })
  it('trocado, o app abre de novo, avisa uma vez, mesmo antes de subir, e envia logo', async () => {
    await aberto()
    tudoNaNuvem = false
    nuvem.reabrirCom('Backup carregado.')
    await assentar()
    expect(tela()).toEqual({ tela: 'app', aviso: 'Backup carregado.' })
    expect(passos.filter((p) => p === 'enviarJa')).toHaveLength(1)
    conferir = async () => 'reabrir'
    await app.voltou()
    expect(tela()).toEqual({ tela: 'app' })
  })
})

describe('concurso da pessoa', () => {
  it('voltar à cópia guardada diz o nome dele', async () => {
    ativo = 'meu-1'
    disponiveis = [{ id: 'meu-1', cargo: 'Perito Criminal', daPessoa: true }]
    await aberto()
    await nuvem.voltarCopia()
    await assentar()
    expect(tela()).toEqual({ tela: 'app', aviso: 'Perito Criminal voltou à cópia guardada.' })
  })
  it('antes de criar, confere a nuvem e diz as vagas de lá que não estão aqui', async () => {
    naNuvem = ['pf', 'meu-1', 'meu-2']
    locais = { pf: LIMPO, 'meu-2': LIMPO }
    await aberto()
    expect(await nuvem.antesDeCriar()).toEqual(['meu-1'])
    expect(passos).toEqual(['conferir'])
  })
  it('se a nuvem mudou, o app reabre e não cria nada por enquanto', async () => {
    await aberto()
    conferir = async () => 'reabrir'
    await expect(nuvem.antesDeCriar()).rejects.toThrow('Os seus registros mudaram em outro aparelho. O app vai abrir de novo, e o edital continua guardado.')
    await assentar()
    expect(passos.slice(-1)).toEqual(['mostrar app'])
  })
})

describe('a agenda do Google depois de trocar os registros por outra cópia (SPEC 6.32)', () => {
  const vezes = () => passos.filter((p) => p === 'duvidar da agenda').length
  it('voltar à cópia guardada: duvida do envio uma vez, antes de mostrar o app', async () => {
    await aberto()
    await nuvem.voltarCopia()
    await assentar()
    expect(passos.slice(-2)).toEqual(['duvidar da agenda', 'mostrar app'])
    app = criar()
    await app.abrir()
    expect(vezes()).toBe(1)
  })
  it.each(['aqui', 'nuvem'] as const)('escolher "%s" também', async (lado) => {
    abertura = async () => ({ tipo: 'escolher', concurso: 'pf', aqui: LADO, nuvem: LADO }) as unknown as Abertura
    await app.abrir()
    abertura = async () => ({ tipo: 'abrir' })
    await acoes().escolher(lado)
    expect(vezes()).toBe(1)
  })
  it('a cópia de outro concurso espera ele ser aberto, mesmo recarregando', async () => {
    abertura = async () => ({ tipo: 'escolher', concurso: 'prf', aqui: LADO, nuvem: LADO }) as unknown as Abertura
    await app.abrir()
    abertura = async () => ({ tipo: 'abrir' })
    await acoes().escolher('nuvem')
    expect(vezes()).toBe(0)
    ativo = 'prf'
    app = criar()
    await app.abrir()
    expect(vezes()).toBe(1)
  })
  it('se a cópia ainda não desceu, espera; se não deu para gravar, o app abre e tenta na próxima', async () => {
    await aberto()
    tudoNaNuvem = false
    await nuvem.voltarCopia()
    await assentar()
    expect(vezes()).toBe(0)
    tudoNaNuvem = true
    duvidar = async () => {
      throw new Error('não gravou')
    }
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined)
    for (let i = 0; i < 2; i++) {
      app = criar()
      await app.abrir()
      expect(tela().tela).toBe('app')
      duvidar = async () => undefined
    }
    expect(vezes()).toBe(2)
  })
  it('trocar de aparelho sem conflito não duvida', async () => {
    await app.abrir()
    expect(vezes()).toBe(0)
  })
})

describe('abrir', () => {
  it('aba, nuvem, banco, relógios, dossiê e app, nesta ordem', async () => {
    await app.abrir()
    expect(passos).toEqual(['pegar aba', 'preparar', 'iniciar', 'comecar pf', 'dossiê', 'mostrar app'])
  })

  it('sem servidor, não espera o dossiê', async () => {
    app = criar(false)
    await app.abrir()
    expect(passos).toEqual(['pegar aba', 'preparar sem servidor', 'iniciar', 'comecar pf', 'mostrar app'])
  })

  it('outra aba vem antes de outro computador; "Usar aqui" toma a aba e segue', async () => {
    aba = 'outra-aba'
    abertura = async () => ({ tipo: 'outro-computador', nome: 'Edge no Windows', salvoEm: null })
    await app.abrir()
    expect(passos).toEqual(['pegar aba', 'mostrar outra-aba'])
    aba = 'minha'
    const t = tela()
    if (t.tela !== 'outra-aba') throw new Error(t.tela)
    await t.usar()
    expect(passos.slice(2)).toEqual(['pegar aba tomando', 'preparar', 'mostrar outro-computador'])
  })

  it('outro computador: "Usar aqui" toma a vez, "Conferir de novo" não', async () => {
    abertura = async () => ({ tipo: 'outro-computador', nome: 'Edge no Windows', salvoEm: SALVO.salvoEm })
    await app.abrir()
    expect(tela()).toMatchObject({ t: { tela: 'outro-computador', nome: 'Edge no Windows', salvoEm: SALVO.salvoEm } })
    passos = []
    await acoes().conferir()
    abertura = async () => ({ tipo: 'abrir' })
    await acoes().usarAqui()
    expect(passos.filter((p) => p.startsWith('preparar'))).toEqual(['preparar', 'preparar tomando'])
    expect(tela().tela).toBe('app')
  })

  it('"Buscando" só em navegador sem banco, e só depois de 400 ms', async () => {
    const demorar = (ms: number) => () => new Promise<Abertura>((ok) => setTimeout(() => ok({ tipo: 'abrir' }), ms))
    abertura = demorar(1000)
    let abrindo = app.abrir()
    await vi.advanceTimersByTimeAsync(1000)
    await abrindo
    expect(passos).not.toContain('mostrar buscando')

    locais = {}
    app = criar()
    abrindo = app.abrir()
    await vi.advanceTimersByTimeAsync(399)
    expect(passos).not.toContain('mostrar buscando')
    await vi.advanceTimersByTimeAsync(601)
    await abrindo
    expect(passos).toContain('mostrar buscando')
    expect(tela().tela).toBe('app')

    passos = []
    abertura = demorar(300)
    app = criar()
    abrindo = app.abrir()
    await vi.advanceTimersByTimeAsync(3000)
    await abrindo
    expect(passos).not.toContain('mostrar buscando')
  })

  it('sem registros e sem resposta: tentar de novo pergunta ao servidor, mesmo tendo aberto sem ele', async () => {
    abertura = async () => ({ tipo: 'sem-registros' })
    app = criar(false)
    await app.abrir()
    expect(tela()).toMatchObject({ t: { tela: 'sem-registros' } })
    passos = []
    await acoes().conferir()
    expect(passos).toEqual(['preparar', 'mostrar sem-registros'])
    // a internet voltou: nem precisa clicar
    passos = []
    abertura = async () => ({ tipo: 'abrir' })
    await app.confirmado()
    expect(passos).toEqual(['preparar', 'iniciar', 'comecar pf', 'dossiê', 'mostrar app'])
  })

  it('dados estragados dizem se a nuvem tem a cópia e se algo daqui ficou sem enviar', async () => {
    inicial = { fase: 'estragado', perfil: 'prf' }
    salvoNaNuvem = SALVO.salvoEm
    locais = { pf: LIMPO, prf: { ...LIMPO, sujo: true } }
    await app.abrir()
    expect(tela()).toEqual({ tela: 'estragado', perfil: 'prf', salvoEm: SALVO.salvoEm, faltaEnviar: true })
  })

  it('dados estragados de um concurso da pessoa levam o nome que o Worker guardou', async () => {
    inicial = { fase: 'estragado', perfil: 'meu-1', nome: 'Perito Criminal' }
    await app.abrir()
    expect(tela()).toEqual({ tela: 'estragado', perfil: 'meu-1', nome: 'Perito Criminal', salvoEm: null, faltaEnviar: false })
  })

  it('dados estragados e erro ao abrir têm as suas telas', async () => {
    inicial = { fase: 'estragado', perfil: 'prf' }
    await app.abrir()
    expect(tela()).toEqual({ tela: 'estragado', perfil: 'prf', salvoEm: null, faltaEnviar: false })
    abertura = async () => {
      throw new Error('O banco não abriu.')
    }
    app = criar()
    await app.abrir()
    expect(tela()).toEqual({ tela: 'erro', mensagem: 'O banco não abriu.' })
  })

  it('fechar durante a abertura: o que estava a caminho não abre mais nada', async () => {
    let responder = (_a: Abertura): void => undefined
    abertura = () => new Promise((ok) => (responder = ok))
    const abrindo = app.abrir()
    await assentar()
    await app.fechar()
    responder({ tipo: 'abrir' })
    await abrindo
    expect(passos).not.toContain('iniciar')
    expect(telas).toEqual([])
  })
})

describe('qual dos dois vale', () => {
  beforeEach(async () => {
    abertura = async () => ({ tipo: 'escolher', concurso: 'prf', aqui: LADO, nuvem: LADO })
    await app.abrir()
    passos = []
  })

  it('escolher salva a escolha e prepara de novo', async () => {
    abertura = async () => ({ tipo: 'abrir' })
    await acoes().escolher('nuvem')
    expect(passos.slice(0, 2)).toEqual(['escolher prf nuvem', 'preparar'])
    expect(tela().tela).toBe('app')
  })

  it('escolha que falhou rejeita, e a pergunta continua na tela', async () => {
    escolher = async () => {
      throw new Error('sem rede')
    }
    await expect(acoes().escolher('aqui')).rejects.toThrow('sem rede')
    expect(passos).toEqual(['escolher prf aqui'])
  })

  it('a vez passou para outro durante a pergunta: prepara de novo, e quem explica é a tela seguinte', async () => {
    escolher = async () => {
      throw new PerdeuAVez(VEZ)
    }
    abertura = async () => ({ tipo: 'outro-computador', nome: VEZ.nome, salvoEm: null })
    await acoes().escolher('aqui')
    expect(tela()).toMatchObject({ t: { tela: 'outro-computador' } })
  })
})

describe('com o app aberto', () => {
  beforeEach(aberto)

  it('cada mudança da pessoa chega ao sincronizador', () => {
    avisos.mudou!()
    expect(passos).toEqual(['mudou'])
  })

  it('esconder a aba grava o que está na tela e envia já', async () => {
    await app.escondeu()
    expect(passos).toEqual(['gravar pendências', 'enviarJa'])
  })

  it('voltar à aba confere a nuvem antes de acordar o motor', async () => {
    await app.voltou()
    expect(passos).toEqual(['conferir', 'acordar'])
  })

  it('a nuvem mudou: grava as pendências, fecha o banco e prepara de novo, sem acordar', async () => {
    conferir = async () => 'reabrir'
    await app.voltou()
    expect(passos).toEqual(['conferir', 'gravar pendências', 'mostrar nada', 'fechar banco', 'preparar', 'iniciar', 'comecar pf', 'dossiê', 'mostrar app'])
  })

  it('o sincronizador descobriu sozinho que a nuvem mudou: o mesmo', async () => {
    doSinc.aoReabrir()
    await assentar()
    expect(passos.slice(0, 4)).toEqual(['gravar pendências', 'mostrar nada', 'fechar banco', 'preparar'])
    expect(tela().tela).toBe('app')
  })

  it('perdeu a vez: grava antes de fechar, e o texto que não gravou aparece para copiar', async () => {
    naoGrava = ['texto do Bizu']
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    expect(passos).toEqual(['gravar pendências', 'mostrar nada', 'fechar banco', 'mostrar passou', 'conferir acesso'])
    expect(tela()).toMatchObject({ t: { tela: 'passou', vez: VEZ, faltaEnviar: false, salvoEm: SALVO.salvoEm }, naoSalvos: ['texto do Bizu'] })
    passos = []
    await acoes().usarAqui()
    expect(passos[0]).toBe('preparar tomando')
  })

  it('o que foi gravado só ao fechar também conta como faltando enviar', async () => {
    encerrar = async () => void (locais = { pf: { ...LIMPO, sujo: true } })
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    expect(tela()).toMatchObject({ t: { tela: 'passou', faltaEnviar: true } })
  })

  it('perdeu a vez com um baralho por subir: não diz que tudo está na nuvem', async () => {
    porEnviar = async () => ({ feitas: 3, total: 5 })
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    expect(tela()).toMatchObject({ t: { tela: 'passou', faltaEnviar: false, baralhoPorEnviar: true } })
  })

  it('outra aba pediu a vez: grava, fecha e avisa', async () => {
    naoGrava = ['texto do Bizu']
    avisos.pediram!()
    await assentar()
    expect(passos.slice(0, 3)).toEqual(['gravar pendências', 'mostrar nada', 'fechar banco'])
    expect(tela()).toMatchObject({ tela: 'outra-aba', naoSalvos: ['texto do Bizu'] })
  })

  it('outra aba tomou a vez sem esperar: não fecha o banco por aqui, só avisa', async () => {
    avisos.perdeu!()
    await assentar()
    expect(passos).toEqual(['gravar pendências', 'mostrar outra-aba'])
  })

  it('outra aba pede enquanto a página da nuvem está na tela: cede na hora', async () => {
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    passos = []
    avisos.pediram!()
    await assentar()
    expect(passos).toEqual(['fechar banco', 'mostrar outra-aba'])
  })

  it('perder a vez e a aba ao mesmo tempo termina no aviso da aba', async () => {
    doSinc.aoPerderAVez(VEZ, false)
    avisos.pediram!()
    await assentar()
    expect(tela().tela).toBe('outra-aba')
    expect(passos).not.toContain('mostrar passou')
  })

  it('perder a vez durante a reabertura termina em "passou", sem abrir de novo', async () => {
    doSinc.aoReabrir()
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    expect(tela()).toMatchObject({ t: { tela: 'passou' } })
    expect(passos).not.toContain('iniciar')
  })

  it('duas ordens de reabrir juntas abrem uma vez só', async () => {
    conferir = async () => 'reabrir'
    await Promise.all([app.voltou(), app.voltou()])
    expect(passos.filter((p) => p === 'iniciar')).toHaveLength(1)
    expect(tela().tela).toBe('app')
  })

  it('o servidor confirmou depois: busca o dossiê', async () => {
    await app.confirmado()
    expect(passos).toEqual(['dossiê'])
  })

  it('as telas acompanham o estado da nuvem até cancelar', () => {
    const vistos: string[] = []
    const cancelar = nuvem.aoMudar((e) => void vistos.push(e.fase))
    doSinc.aoMudar({ ...SALVO, fase: 'falta' })
    cancelar()
    doSinc.aoMudar(SALVO)
    expect(vistos).toEqual(['falta'])
    expect(nuvem.ler()).toEqual(SALVO)
  })

  it('voltar à cópia grava antes, troca e abre de novo', async () => {
    await nuvem.voltarCopia()
    await assentar()
    expect(passos.slice(0, 2)).toEqual(['gravar pendências', 'voltarCopia pf'])
    expect(passos).toContain('fechar banco')
    expect(tela().tela).toBe('app')
  })

  it('depois de voltar à cópia, o app que abre avisa uma vez', async () => {
    await nuvem.voltarCopia()
    await assentar()
    expect(tela()).toEqual({ tela: 'app', aviso: 'pf voltou à cópia guardada.' })
    doSinc.aoReabrir()
    await assentar()
    expect(tela()).toEqual({ tela: 'app' })
  })

  it('se a cópia não desceu, o aviso espera o app que já a tiver', async () => {
    tudoNaNuvem = false
    await nuvem.voltarCopia()
    await assentar()
    expect(tela()).toEqual({ tela: 'app' })
    tudoNaNuvem = true
    doSinc.aoReabrir()
    await assentar()
    expect(tela()).toEqual({ tela: 'app', aviso: 'pf voltou à cópia guardada.' })
  })

  it('voltar à cópia com texto que não grava rejeita, sem trocar', async () => {
    naoGrava = ['texto do Bizu']
    await expect(nuvem.voltarCopia()).rejects.toThrow('Bizu')
    expect(passos).toEqual(['gravar pendências'])
  })
})

describe('sair', () => {
  beforeEach(aberto)

  it('envia tudo, fecha, apaga daqui, libera a vez e encerra o Worker, nesta ordem', async () => {
    expect(await app.prepararSaida()).toBe(true)
    expect(passos).toEqual(['gravar pendências', 'enviarTudo'])
    await app.fechar({ sair: true })
    expect(passos.slice(2)).toEqual(['gravar pendências', 'mostrar nada', 'fechar banco', 'esquecer', 'liberar a vez', 'encerrar Worker'])
  })

  it('não conseguiu enviar: responde false, com o app na tela', async () => {
    enviarTudo = async () => false
    expect(await app.prepararSaida()).toBe(false)
    expect(tela().tela).toBe('app')
    enviarTudo = async () => {
      throw new Error('o Worker falhou')
    }
    expect(await app.prepararSaida()).toBe(false)
  })

  it('texto que não gravou segura a saída', async () => {
    naoGrava = ['texto do Bizu']
    expect(await app.prepararSaida()).toBe(false)
    expect(passos).not.toContain('enviarTudo')
  })

  it('espera o envio por até 30 segundos', async () => {
    enviarTudo = () => new Promise(() => undefined)
    let resposta: boolean | null = null
    void app.prepararSaida().then((r) => (resposta = r))
    await vi.advanceTimersByTimeAsync(29_999)
    expect(resposta).toBeNull()
    await vi.advanceTimersByTimeAsync(1)
    expect(resposta).toBe(false)
  })

  it('algo mudou entre o envio e o fechamento: sai sem apagar', async () => {
    await app.prepararSaida()
    tudoNaNuvem = false
    await app.fechar({ sair: true })
    expect(passos).not.toContain('esquecer')
  })

  it('bloqueio, remoção, troca de conta e "sair mesmo assim" fecham sem apagar', async () => {
    memoria.set(`${UID}/pf.cronograma-visao.pf`, 'mes')
    naoGrava = ['texto do Bizu']
    expect(await app.fechar()).toEqual(['texto do Bizu'])
    expect(passos).not.toContain('esquecer')
    expect(memoria.size).toBe(1)
    expect(passos.slice(-2)).toEqual(['liberar a vez', 'encerrar Worker'])
  })

  it('apagar limpa o que é da conta no navegador, menos cronômetro com tempo por registrar', async () => {
    const crono = (v: object): string => JSON.stringify({ disciplinaId: '', acumuladoMs: 0, correndoDesde: null, ...v })
    memoria = new Map([
      [`${UID}/pf.cronograma-visao.pf`, 'mes'],
      [`${UID}/pf.cronometro`, crono({ acumuladoMs: 60_000 })],
      [`${UID}/pf.cronometro.prf`, crono({ correndoDesde: 1 })],
      [`${UID}/pf.cronometro.pc-pr`, crono({})],
      [`${UID}/pf.cronometro.pm-pr`, '{'],
      ['uid-2/pf.cronograma-visao.pf', 'mes'],
      ['delogocon/aparelho', 'casa']
    ])
    await app.prepararSaida()
    await app.fechar({ sair: true })
    expect([...memoria.keys()]).toEqual([`${UID}/pf.cronometro`, `${UID}/pf.cronometro.prf`, 'uid-2/pf.cronograma-visao.pf', 'delogocon/aparelho'])
  })

  it('um Pomodoro no descanso fica, e as preferências do cronômetro saem', async () => {
    memoria = new Map([
      [`${UID}/pf.cronometro`, JSON.stringify({ acumuladoMs: 1_500_000, correndoDesde: null, descansoDesde: 1 })],
      [`${UID}/pf.mostrador`, '{"mostrador":"placas"}']
    ])
    await app.prepararSaida()
    await app.fechar({ sair: true })
    expect([...memoria.keys()]).toEqual([`${UID}/pf.cronometro`])
  })

  it('banco que não fecha direito não impede a saída', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await app.prepararSaida()
    encerrar = async () => {
      throw new Error('já fechou')
    }
    await app.fechar({ sair: true })
    expect(passos.at(-1)).toBe('encerrar Worker')
    erro.mockRestore()
  })

  it('a aba está com outra: fechar não apaga nem solta a vez, que é a mesma das duas', async () => {
    avisos.perdeu!()
    await assentar()
    passos = []
    await app.fechar({ sair: true })
    expect(passos).toEqual(['encerrar Worker'])
  })

  it('soltar a vez sem rede não prende a saída', async () => {
    liberar = () => new Promise(() => undefined)
    const fechando = app.fechar()
    await vi.advanceTimersByTimeAsync(3000)
    await fechando
    expect(passos.at(-1)).toBe('encerrar Worker')
  })

  it('pela página da nuvem: com tudo lá, apaga; faltando algo, sai do mesmo jeito, sem apagar', async () => {
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    await acoes().sair()
    expect(sair).toHaveBeenLastCalledWith(false)
    expect(await app.prepararSaida()).toBe(true)
    tudoNaNuvem = false
    await acoes().sair()
    expect(sair).toHaveBeenLastCalledWith(true)
    expect(await app.prepararSaida()).toBe(false)
    expect(passos).not.toContain('enviarTudo')
  })
})

// SPEC 6.29
describe('baralhos do Anki (SPEC 6.36)', () => {
  it('acerta com a conta quando o app aparece e quando a aba ou a internet volta', async () => {
    await app.abrir()
    expect(envio.acertar).toHaveBeenCalledTimes(1)
    await app.voltou()
    expect(envio.acertar).toHaveBeenCalledTimes(2)
  })
  it('para quando outra aba pede a vez, antes de fechar o banco, e não volta com o app fora da tela', async () => {
    await aberto()
    envio.parar.mockImplementation(() => anotar('parar baralho'))
    avisos.pediram!()
    await assentar()
    expect(passos.indexOf('parar baralho')).toBeGreaterThanOrEqual(0)
    expect(passos.indexOf('parar baralho')).toBeLessThan(passos.indexOf('fechar banco'))
    envio.acertar.mockClear()
    await app.voltou()
    expect(envio.acertar).not.toHaveBeenCalled()
  })
  it('com o envio pela metade, não sai, e diz quanto falta', async () => {
    await aberto()
    porEnviar = async () => ({ feitas: 23, total: 57 })
    expect(await app.prepararSaida()).toBe(false)
    expect(await nuvem.avisoDaSaida()).toBe('O baralho ainda está indo para a sua conta: 23 de 57 partes.')
    porEnviar = async () => null
    expect(await nuvem.avisoDaSaida()).toBeNull()
  })
  it('o baralho que não coube na conta não "está indo": a saída diz que ele só existe aqui', async () => {
    await aberto()
    porEnviar = async () => ({ feitas: 0, total: 0, semEspaco: 1 })
    expect(await app.prepararSaida()).toBe(false)
    expect(await nuvem.avisoDaSaida()).toBe('Um baralho não coube na sua conta e só existe neste aparelho.')
    porEnviar = async () => ({ feitas: 2, total: 5, semEspaco: 2 })
    expect(await nuvem.avisoDaSaida()).toBe('O baralho ainda está indo para a sua conta: 2 de 5 partes. 2 baralhos não couberam na sua conta e só existem neste aparelho.')
  })
  it('a última parte ainda pode chegar a tempo de sair; passou de 30 segundos, não', async () => {
    await aberto()
    porEnviar = async () => ({ feitas: 56, total: 57 })
    envio.acertar.mockImplementation(async () => void (porEnviar = async () => null))
    expect(await app.prepararSaida()).toBe(true)

    porEnviar = async () => ({ feitas: 0, total: 57 })
    envio.acertar.mockReturnValue(new Promise(() => undefined))
    const saiu = app.prepararSaida()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await saiu).toBe(false)
  })
  it('com baralho por enviar, ou sem saber, sair não apaga os registros daqui', async () => {
    for (const x of [async () => ({ feitas: 1, total: 2 }), () => Promise.reject(new Error('sem Worker'))]) {
      app = criar()
      await aberto()
      porEnviar = x
      await app.fechar({ sair: true })
      expect(passos).not.toContain('esquecer')
    }
  })
  it('pela página da nuvem: sai sem apagar, em vez de não fazer nada', async () => {
    await aberto()
    porEnviar = async () => ({ feitas: 1, total: 2 })
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    await acoes().sair()
    expect(sair).toHaveBeenLastCalledWith(true)
    porEnviar = async () => null
    await acoes().sair()
    expect(sair).toHaveBeenLastCalledWith(false)
  })
  it('ao sair, os registros vão primeiro; se eles não foram, não espera o baralho', async () => {
    await aberto()
    porEnviar = async () => ({ feitas: 1, total: 2 })
    envio.acertar.mockClear()
    envio.acertar.mockImplementation(async () => void anotar('enviar baralho'))
    await app.prepararSaida()
    expect(passos.indexOf('enviar baralho')).toBeGreaterThan(passos.indexOf('enviarTudo'))
    envio.acertar.mockClear()
    enviarTudo = async () => false
    expect(await app.prepararSaida()).toBe(false)
    expect(envio.acertar).not.toHaveBeenCalled()
  })
  it('sem o app na tela, vale o mesmo', async () => {
    abertura = async () => ({ tipo: 'sem-registros' })
    await app.abrir()
    expect(await app.prepararSaida()).toBe(true)
    porEnviar = async () => ({ feitas: 1, total: 2 })
    expect(await app.prepararSaida()).toBe(false)
  })
})

describe('dados apagados', () => {
  it('o registro sumiu da nuvem: grava, fecha e pede para conferir o acesso; quem explica é o controlador', async () => {
    await aberto()
    conferirAcesso = async () => void (await app.fechar())
    doSinc.aoPerderAVez(null, false)
    await assentar()
    expect(passos).toEqual(expect.arrayContaining(['gravar pendências', 'fechar banco', 'conferir acesso', 'encerrar Worker']))
    expect(telas.at(-1)).toEqual({ tela: 'nada' })
  })

  it('sumiu sem marca (apagado à mão), ou não deu para conferir: mostra que a vez passou', async () => {
    await aberto()
    conferirAcesso = async () => Promise.reject(new Error('sem rede'))
    doSinc.aoPerderAVez(null, false)
    await assentar()
    expect(tela()).toMatchObject({ tela: 'nuvem', t: { tela: 'passou', vez: null } })
  })

  it('a nuvem passou a recusar (o cadastro também sumiu): confere o acesso na hora, uma vez por recusa', async () => {
    await aberto()
    const recusado: EstadoDaNuvem = { ...SALVO, fase: 'recusado' }
    doSinc.aoMudar(recusado)
    doSinc.aoMudar(recusado)
    await assentar()
    expect(passos.filter((p) => p === 'conferir acesso')).toHaveLength(1)
    doSinc.aoMudar(SALVO)
    doSinc.aoMudar(recusado)
    await assentar()
    expect(passos.filter((p) => p === 'conferir acesso')).toHaveLength(2)
  })

  it('sem internet não é recusa: não confere o acesso', async () => {
    await aberto()
    doSinc.aoMudar({ ...SALVO, fase: 'offline' })
    await assentar()
    expect(passos).not.toContain('conferir acesso')
  })

  it('a vez passou para outro computador: mostra já, e confere o acesso, porque lá os dados podem ter sido apagados', async () => {
    await aberto()
    conferirAcesso = () => new Promise(() => undefined)
    doSinc.aoPerderAVez(VEZ, false)
    await assentar()
    expect(passos.slice(-2)).toEqual(['mostrar passou', 'conferir acesso'])
    expect(tela()).toMatchObject({ tela: 'nuvem', t: { tela: 'passou', vez: VEZ } })
  })

  it('recusado ao abrir, sem registros aqui: confere o acesso, e não fica dando voltas', async () => {
    abertura = async () => ({ tipo: 'sem-registros' })
    estadoDoSinc = { ...SALVO, fase: 'recusado' }
    conferirAcesso = () => app.confirmado() // o controlador não achou nada de errado
    await app.abrir()
    await assentar()
    expect(passos.filter((p) => p === 'conferir acesso')).toHaveLength(1)
  })

  it('o aviso de abertura aparece uma vez, e não volta ao reabrir', async () => {
    tudoNaNuvem = false // o aviso não espera envio nenhum
    app = criar(true, 'Os seus registros foram apagados.')
    await app.abrir()
    expect(tela()).toEqual({ tela: 'app', aviso: 'Os seus registros foram apagados.' })
    doSinc.aoReabrir()
    await assentar()
    expect(tela()).toEqual({ tela: 'app' })
  })
})
