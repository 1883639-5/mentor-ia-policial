// O controlador de acesso (desenho da etapa 2, seção 3), com nuvem, memória e relógio falsos.
import type { Consulta, CopiaDaqui, Marca, SituacaoDaPessoa } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { criarControle, type Controle, type TelaDeAcesso } from '../src/acesso/controle'
import { ErroDaNuvem, ErroDeLogin, type Nuvem, type Pessoa } from '../src/acesso/nuvem'

const bruno: Pessoa = { uid: 'uid-bruno', nome: 'Bruno', email: 'bruno@exemplo.com' }
const carla: Pessoa = { uid: 'uid-carla', nome: 'Carla', email: 'carla@exemplo.com' }
const resposta = (situacao: SituacaoDaPessoa | null, administrador = false): Consulta => ({ tipo: 'resposta', administrador, situacao })
const semResposta: Consulta = { tipo: 'sem-resposta' }

const INICIO = '2026-12-21T12:00:00.000Z'
let relogio: string
const passar = (ms: number): void => void (relogio = new Date(Date.parse(relogio) + ms).toISOString())
const HORA = 3_600_000
const DIA = 24 * HORA

/** tudo o que importa a ordem, na ordem */
let passos: string[]
let telas: TelaDeAcesso[]
let guardado: Map<string, string>
let logada: Pessoa | null
/** o que o servidor responde a cada pessoa */
let servidor: Record<string, Consulta>
let aoEntrar: () => Promise<Pessoa>
let aoPedir: (p: Pessoa) => Promise<void>
let naoGravou: string[]
/** o que `prepararSaida` responde: a nuvem confirmou tudo? */
let enviouTudo: boolean
let avisarMudanca: (p: Pessoa | null) => void
/** a marca de dados apagados de cada um (SPEC 6.29); 'fora' é o servidor sem responder */
let marcas: Record<string, Marca | 'fora'>
/** os bancos de cada um neste navegador */
let daqui: Record<string, CopiaDaqui>
/** o que cada passo de apagar faz de diferente: rejeitar, ou mudar o servidor antes */
let ao: Partial<Record<'confirmarConta' | 'marcar' | 'limparPartes' | 'colegas.apagarTudo' | 'copia.ler' | 'copia.apagar' | 'apagarLogin', () => void>>
/** o pedido de marcar passou do prazo e ainda está a caminho; chamar é ele terminar */
let aCaminho: (() => void) | null
let prender: boolean
/** com que marca e com que aviso o app abriu */
let aberturas: { marca: string | null; aviso?: string }[]
let controle: Controle
let criar: () => Controle

const guardarAcesso = (p: Pessoa, em = INICIO, administrador = false): void => void guardado.set(`${p.uid}/acesso`, JSON.stringify({ em, administrador }))
const consultas = (): number => passos.filter((p) => p.startsWith('consultar')).length
const tela = (): TelaDeAcesso | undefined => telas.at(-1)

beforeEach(() => {
  relogio = INICIO
  passos = []
  telas = []
  guardado = new Map()
  logada = null
  servidor = {}
  naoGravou = []
  enviouTudo = true
  marcas = {}
  daqui = {}
  ao = {}
  aCaminho = null
  prender = false
  aberturas = []
  aoEntrar = async () => bruno
  aoPedir = async (p) => void (servidor[p.uid] = resposta('pendente'))
  const ouvintes = new Set<(p: Pessoa | null) => void>()
  avisarMudanca = (p) => {
    logada = p
    for (const fn of ouvintes) fn(p)
  }
  const passo = (nome: keyof typeof ao, texto: string = nome): void => {
    passos.push(texto)
    ao[nome]?.()
  }
  const nuvem = {
    usuario: async () => logada,
    quandoMudar: (fn: (p: Pessoa | null) => void) => {
      ouvintes.add(fn)
      return () => void ouvintes.delete(fn)
    },
    entrar: async () => {
      const p = await aoEntrar()
      avisarMudanca(p) // como a nuvem de verdade: avisa antes de devolver
      return p
    },
    sair: async () => {
      passos.push('nuvem.sair')
      avisarMudanca(null)
    },
    consultar: async (p: Pessoa) => {
      passos.push(`consultar ${p.nome}`)
      return servidor[p.uid] ?? resposta(null)
    },
    pedirAcesso: async (p: Pessoa) => {
      passos.push(`pedir ${p.nome}`)
      await aoPedir(p)
    },
    marca: async (uid: string) => {
      const m = marcas[uid] ?? null
      if (m === 'fora') throw new ErroDaNuvem('sem-resposta')
      return m
    },
    confirmarConta: async () => passo('confirmarConta'),
    chaveDaAgenda: async () => 'chave',
    marcar: async (uid: string, login: Marca['login'], aoAssentar: () => void) => {
      if (prender) aCaminho = aoAssentar
      else aoAssentar()
      passo('marcar', `marcar ${login}`)
      marcas[uid] = { em: relogio, login }
      if (login === 'sai') servidor[uid] = resposta(null)
    },
    limparPartes: async () => passo('limparPartes'),
    colegas: () => ({ apagarTudo: async () => passo('colegas.apagarTudo') }),
    leitura: null,
    apagarLogin: async () => {
      passo('apagarLogin')
      avisarMudanca(null)
    }
  } as unknown as Nuvem
  criar = () =>
    (controle = criarControle({
    nuvem,
    memoria: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => void guardado.set(k, v), removeItem: (k) => void guardado.delete(k) },
    agora: () => relogio,
    concursos: ['pf-agente', 'prf'],
    copia: {
      contas: async () => Object.keys(daqui).filter((uid) => daqui[uid]!.temRegistros),
      ler: async (uid) => (ao['copia.ler']?.(), daqui[uid] ?? { conhecida: null, temRegistros: false }),
      apagar: async (uid, em) => {
        passo('copia.apagar', `copia.apagar ${uid}`)
        daqui[uid] = { conhecida: em ?? daqui[uid]?.conhecida ?? null, temRegistros: false }
        for (const k of [...guardado.keys()]) if (k.startsWith(`${uid}/`)) guardado.delete(k)
      }
    },
    abrir: async (c, confirmado, aviso) => {
      passos.push(`abrir ${c.nome}${c.administrador ? ' (adm)' : ''} ${confirmado}`)
      aberturas.push({ marca: c.marca, aviso })
    },
    prepararSaida: async () => {
      passos.push('preparar saída')
      return enviouTudo
    },
    fechar: async (o) => {
      passos.push(o?.sair ? 'fechar e apagar' : 'fechar')
      return naoGravou
    },
    mostrar: (t) => {
      telas.push(t)
      passos.push(`mostrar ${t.tela}`)
    },
    confirmado: () => void passos.push('confirmado')
  }))
  criar()
})

/** Abre a página com a pessoa já liberada e esquece os passos da abertura. */
async function aberto(p = bruno): Promise<void> {
  logada = p
  servidor[p.uid] = resposta('liberada')
  await controle.comecar()
  expect(passos).toContain(`abrir ${p.nome} true`)
  passos = []
}
/** Espera o que os avisos puseram na fila. */
const assentar = (): Promise<void> => new Promise((ok) => setTimeout(ok))

describe('ao abrir a página', () => {
  it('sem login mostra Entrar, sem consultar', async () => {
    await controle.comecar()
    expect(passos).toEqual(['mostrar entrar'])
    expect(tela()).toEqual({ tela: 'entrar', erro: null, naoSalvos: [] })
  })

  it('login guardado e liberada abre o app e guarda a conferência', async () => {
    logada = bruno
    servidor[bruno.uid] = resposta('liberada')
    await controle.comecar()
    expect(passos).toEqual(['consultar Bruno', 'abrir Bruno true'])
    expect(JSON.parse(guardado.get('uid-bruno/acesso')!)).toEqual({ em: INICIO, administrador: false })
  })

  it('login guardado sem cadastro sai da conta, e não pede acesso sozinho', async () => {
    logada = bruno
    await controle.comecar()
    expect(passos).toEqual(['consultar Bruno', 'nuvem.sair', 'mostrar entrar'])
  })

  it('sem resposta, com conferência recente, abre sem confirmar e com o papel guardado', async () => {
    logada = bruno
    servidor[bruno.uid] = semResposta
    guardarAcesso(bruno, INICIO, true)
    passar(6 * DIA)
    await controle.comecar()
    expect(passos).toEqual(['consultar Bruno', 'abrir Bruno (adm) false'])
  })

  it.each([
    ['nunca conferido', null, false],
    ['conferido há 8 dias', JSON.stringify({ em: '2026-12-13T11:00:00.000Z', administrador: false }), true],
    ['guardado ilegível', '{"em":', false],
    ['guardado com outro formato', '{"em":5}', false]
  ])('sem resposta e %s pede internet', async (_caso, valor, jaConferido) => {
    logada = bruno
    servidor[bruno.uid] = semResposta
    if (valor) guardado.set('uid-bruno/acesso', valor)
    await controle.comecar()
    expect(passos).toEqual(['consultar Bruno', 'mostrar precisa-de-internet'])
    expect(tela()).toMatchObject({ pessoa: bruno, jaConferido })
  })

  it('o login que muda durante a primeira consulta vale mais do que o que ela responde', async () => {
    logada = bruno
    servidor = { [bruno.uid]: resposta('liberada'), [carla.uid]: resposta('liberada') }
    const comecando = controle.comecar()
    avisarMudanca(carla)
    await comecando
    await assentar()
    expect(passos.filter((p) => p.startsWith('abrir'))).toEqual(['abrir Carla true'])
  })
})

describe('entrar', () => {
  beforeEach(async () => {
    await controle.comecar()
    passos = []
  })

  it('sem cadastro pede acesso uma vez, consulta de novo e aguarda', async () => {
    await controle.entrar()
    await assentar()
    expect(passos).toEqual(['consultar Bruno', 'pedir Bruno', 'consultar Bruno', 'mostrar aguardando'])
    expect(tela()).toEqual({ tela: 'aguardando', pessoa: bruno, naoSalvos: [] })
  })

  it('administrador sem cadastro abre direto, sem pedir', async () => {
    servidor[bruno.uid] = resposta(null, true)
    await controle.entrar()
    expect(passos).toEqual(['consultar Bruno', 'abrir Bruno (adm) true'])
  })

  it('pedido recusado porque outra janela já criou o cadastro: vale a consulta seguinte', async () => {
    aoPedir = async (p) => {
      servidor[p.uid] = resposta('liberada')
      throw new Error('permission-denied')
    }
    await controle.entrar()
    expect(passos).toEqual(['consultar Bruno', 'pedir Bruno', 'consultar Bruno', 'abrir Bruno true'])
  })

  it('pedido que não deu certo volta para Entrar, com o aviso', async () => {
    aoPedir = async () => {
      throw new Error('fora do ar')
    }
    await controle.entrar()
    await assentar()
    expect(tela()).toEqual({ tela: 'entrar', erro: 'Não consegui entrar com o Google. Tente de novo.', naoSalvos: [] })
  })

  it.each([
    ['auth/popup-closed-by-user', null],
    ['auth/popup-blocked', 'O navegador bloqueou a janela do Google. Libere os pop-ups deste site e tente de novo.']
  ])('%s', async (codigo, erro) => {
    aoEntrar = async () => {
      throw new ErroDeLogin(codigo)
    }
    await controle.entrar()
    expect(passos).toEqual(['mostrar entrar'])
    expect(tela()).toEqual({ tela: 'entrar', erro, naoSalvos: [] })
  })
})

describe('com o app aberto', () => {
  beforeEach(() => aberto())

  it('bloqueio fecha antes de trocar de tela, e o que não gravou aparece para copiar', async () => {
    servidor[bruno.uid] = resposta('bloqueada')
    naoGravou = ['texto do Bizu']
    await controle.conferirDeNovo()
    expect(passos).toEqual(['consultar Bruno', 'fechar', 'mostrar bloqueado'])
    expect(tela()).toEqual({ tela: 'bloqueado', pessoa: bruno, apagadoEm: null, naoSalvos: ['texto do Bizu'] })
    expect(guardado.has('uid-bruno/acesso')).toBe(false)
  })

  it('o texto que não gravou some quando a pessoa reabre o app, ou quando entra outra conta', async () => {
    servidor[bruno.uid] = resposta('bloqueada')
    naoGravou = ['texto do Bizu']
    await controle.conferirDeNovo()
    await controle.sair()
    expect(tela()).toMatchObject({ tela: 'entrar', naoSalvos: ['texto do Bizu'] })
    aoEntrar = async () => carla
    await controle.entrar()
    expect(tela()).toEqual({ tela: 'aguardando', pessoa: carla, naoSalvos: [] })
  })

  it('removida: fecha, sai da conta e mostra Entrar', async () => {
    servidor[bruno.uid] = resposta(null)
    await controle.conferirDeNovo()
    await assentar()
    expect(passos).toEqual(['consultar Bruno', 'fechar', 'nuvem.sair', 'mostrar entrar'])
  })

  it('login recusado pelo Firebase: fecha e mostra Entrar', async () => {
    servidor[bruno.uid] = { tipo: 'sem-login' }
    await controle.conferirDeNovo()
    await assentar()
    expect(passos).toEqual(['consultar Bruno', 'fechar', 'nuvem.sair', 'mostrar entrar'])
  })

  it('sem resposta: nada fecha em 7 dias, e no oitavo pede internet', async () => {
    servidor[bruno.uid] = semResposta
    passar(7 * DIA)
    await controle.tique()
    expect(passos).toEqual(['consultar Bruno'])
    passar(DIA)
    await controle.tique()
    expect(passos).toEqual(['consultar Bruno', 'consultar Bruno', 'fechar', 'mostrar precisa-de-internet'])
  })

  it('confirmação do servidor avisa o app, sem abrir de novo', async () => {
    await controle.voltouInternet()
    expect(passos).toEqual(['consultar Bruno', 'confirmado'])
  })

  it('bloqueado que foi liberado abre de novo', async () => {
    servidor[bruno.uid] = resposta('bloqueada')
    await controle.conferirDeNovo()
    servidor[bruno.uid] = resposta('liberada')
    passos = []
    await controle.conferirDeNovo()
    expect(passos).toEqual(['consultar Bruno', 'abrir Bruno true'])
  })

  it('tique confere uma vez por hora, mesmo sem resposta; a volta da internet confere sempre', async () => {
    passar(HORA - 1)
    await controle.tique()
    expect(consultas()).toBe(0)
    servidor[bruno.uid] = semResposta
    passar(1)
    await Promise.all([controle.tique(), controle.tique()])
    expect(consultas()).toBe(1)
    await controle.tique()
    expect(consultas()).toBe(1)
    await controle.voltouInternet()
    expect(consultas()).toBe(2)
  })

  it('sair: envia, fecha apagando os registros daqui, esquece a conferência, e só então sai da conta', async () => {
    expect(await controle.sair()).toBe(true)
    await assentar()
    expect(passos).toEqual(['preparar saída', 'fechar e apagar', 'nuvem.sair', 'mostrar entrar'])
    expect(guardado.size).toBe(0)
  })

  it('sair com algo por enviar: devolve false, e nada muda', async () => {
    enviouTudo = false
    expect(await controle.sair()).toBe(false)
    expect(passos).toEqual(['preparar saída'])
    expect(guardado.has('uid-bruno/acesso')).toBe(true)
    await controle.voltouInternet()
    expect(passos.at(-1)).toBe('confirmado') // o app continua aberto
  })

  it('sair mesmo assim: não espera o envio, e fecha sem apagar', async () => {
    enviouTudo = false
    expect(await controle.sair(true)).toBe(true)
    await assentar()
    expect(passos).toEqual(['fechar', 'nuvem.sair', 'mostrar entrar'])
  })

  it('tique, internet e sair ao mesmo tempo: um de cada vez, e nada reabre depois de sair', async () => {
    passar(HORA)
    await Promise.all([controle.tique(), controle.voltouInternet(), controle.sair(), controle.tique(), controle.voltouInternet(), controle.conferirDeNovo()])
    await assentar()
    expect(passos).toEqual(['consultar Bruno', 'confirmado', 'consultar Bruno', 'confirmado', 'preparar saída', 'fechar e apagar', 'nuvem.sair', 'mostrar entrar'])
  })
})

describe('login mudado em outra aba', () => {
  beforeEach(() => aberto())

  it('saiu: fecha e mostra Entrar', async () => {
    avisarMudanca(null)
    await assentar()
    expect(passos).toEqual(['fechar', 'mostrar entrar'])
  })

  it('entrou outra conta: fecha a de antes e abre a nova', async () => {
    servidor[carla.uid] = resposta('liberada')
    avisarMudanca(carla)
    await assentar()
    expect(passos).toEqual(['fechar', 'consultar Carla', 'abrir Carla true'])
  })

  it('conta nova sem cadastro: pede acesso em vez de derrubar o login que a outra aba acabou de fazer', async () => {
    avisarMudanca(carla)
    await assentar()
    expect(passos).toEqual(['fechar', 'consultar Carla', 'pedir Carla', 'consultar Carla', 'mostrar aguardando'])
  })

  it('o mesmo login avisado de novo não faz nada', async () => {
    avisarMudanca({ ...bruno })
    await assentar()
    expect(passos).toEqual([])
  })
})

// SPEC 6.29
describe('apagar os próprios dados', () => {
  const ONTEM = '2026-12-20T12:00:00.000Z'
  const semRede = (): never => {
    throw new ErroDaNuvem('sem-resposta')
  }
  const recusar = (): never => {
    throw new ErroDaNuvem('recusado', 'permission-denied')
  }
  const erroDoGoogle = (codigo: string) => (): never => {
    throw new ErroDeLogin(`auth/${codigo}`)
  }
  const nuncaDisse = (texto: string): void => expect(JSON.stringify(telas)).not.toContain(texto)
  /** Fechou a página e abriu de novo: o servidor, o login e o que está guardado ficam. */
  const recarregar = async (): Promise<void> => {
    passos = []
    await criar().comecar()
    await assentar()
  }

  describe('quem apaga', () => {
    it('liberada: apaga tudo na ordem, com o login por último', async () => {
      await aberto()
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      expect(controle.quemSou()).toBe('comum')
      expect(await controle.apagar()).toEqual({ erro: null })
      await assentar()
      expect(passos.filter((x) => !x.startsWith('consultar'))).toEqual([
        'confirmarConta',
        'marcar sai',
        'fechar',
        'mostrar apagando',
        'limparPartes',
        'colegas.apagarTudo',
        'copia.apagar uid-bruno',
        'apagarLogin',
        'mostrar apagado'
      ])
      expect(tela()).toEqual({ tela: 'apagado', em: INICIO, outro: false, email: bruno.email, naoSalvos: [] })
      expect([...guardado.keys()]).toEqual([])
      controle.irParaEntrada()
      expect(tela()).toEqual({ tela: 'entrar', erro: null, naoSalvos: [] })
    })

    it('aguardando: também apaga', async () => {
      logada = bruno
      servidor[bruno.uid] = resposta('pendente')
      await controle.comecar()
      expect(await controle.apagar()).toEqual({ erro: null })
      expect(passos).toContain('marcar sai')
      expect(tela()).toMatchObject({ tela: 'apagado', outro: false })
    })

    it('bloqueada: o login fica, e a tela diz quando apagou', async () => {
      logada = bruno
      servidor[bruno.uid] = { ...resposta('bloqueada'), decididoEm: ONTEM } as Consulta
      await controle.comecar()
      expect(tela()).toMatchObject({ tela: 'bloqueado', apagadoEm: null })
      expect(controle.quemSou()).toBe('bloqueada')
      expect(await controle.apagar()).toEqual({ erro: null })
      expect(passos).toContain('marcar fica')
      expect(passos).toContain('limparPartes')
      expect(passos).toContain('colegas.apagarTudo')
      expect(passos).not.toContain('apagarLogin')
      expect(tela()).toMatchObject({ tela: 'bloqueado', pessoa: bruno, apagadoEm: INICIO })
    })

    it('com o login mantido, o outro aparelho limpa as partes e não toca em Colegas: a ficha pode ser de depois', async () => {
      logada = bruno
      servidor[bruno.uid] = resposta('liberada')
      marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      await controle.comecar()
      expect(passos).toContain('limparPartes')
      expect(passos).not.toContain('colegas.apagarTudo')
    })

    it('sem conseguir apagar as conversas, falta terminar, e o login não sai', async () => {
      await aberto()
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      ao['colegas.apagarTudo'] = () => {
        throw new ErroDaNuvem('sem-resposta')
      }
      await controle.apagar()
      await assentar()
      expect(passos).not.toContain('apagarLogin')
      expect(tela()).toMatchObject({ tela: 'falta-terminar' })
      delete ao['colegas.apagarTudo']
      await controle.terminarDeApagar()
      expect(passos.at(-1)).toBe('mostrar apagado')
    })

    it('administrador: o app reabre vazio, com a data nova e o aviso', async () => {
      logada = bruno
      servidor[bruno.uid] = resposta(null, true)
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      await controle.comecar()
      expect(controle.quemSou()).toBe('admin')
      expect(await controle.apagar()).toEqual({ erro: null })
      expect(passos).toContain('marcar fica')
      expect(passos).not.toContain('apagarLogin')
      expect(aberturas).toEqual([{ marca: null }, { marca: INICIO, aviso: 'Os seus registros foram apagados.' }])
    })

    it('dois cliques fazem uma limpeza só', async () => {
      await aberto()
      const [a, b] = await Promise.all([controle.apagar(), controle.apagar()])
      expect([a, b]).toEqual([{ erro: null }, { erro: null }])
      for (const x of ['confirmarConta', 'marcar sai', 'apagarLogin']) expect(passos.filter((y) => y === x)).toHaveLength(1)
    })

    it('a janela do Google abre no próprio clique, mesmo com uma conferência em curso', async () => {
      await aberto()
      void controle.conferirDeNovo()
      const apagando = controle.apagar()
      expect(passos).toEqual(['confirmarConta'])
      await apagando
    })

    it('o que estava por salvar no Bizu não aparece mais em tela nenhuma', async () => {
      await aberto()
      naoGravou = ['meu texto']
      await controle.apagar()
      controle.irParaEntrada()
      nuncaDisse('meu texto')
    })
  })

  describe('nada foi apagado', () => {
    afterEach(() => {
      for (const x of ['fechar', 'limparPartes', 'copia.apagar uid-bruno', 'apagarLogin']) expect(passos).not.toContain(x)
    })
    it.each([
      ['popup-closed-by-user', 'A janela do Google foi fechada antes de confirmar. Nada foi apagado.'],
      ['cancelled-popup-request', 'A janela do Google foi fechada antes de confirmar. Nada foi apagado.'],
      ['user-mismatch', 'Você escolheu outra conta do Google. Confirme com bruno@exemplo.com. Nada foi apagado.'],
      ['popup-blocked', 'O navegador bloqueou a janela do Google. Libere os pop-ups deste site e tente de novo. Nada foi apagado.'],
      ['network-request-failed', 'Sem internet. Confira a conexão e tente de novo. Nada foi apagado.'],
      ['internal-error', 'Não consegui confirmar a sua conta. Tente de novo. Nada foi apagado.']
    ])('o Google não confirmou (%s)', async (codigo, erro) => {
      await aberto()
      ao.confirmarConta = erroDoGoogle(codigo)
      expect(await controle.apagar()).toEqual({ erro })
      expect(passos).toEqual(['confirmarConta'])
    })
    it('sem internet para ler a marca de antes', async () => {
      await aberto()
      marcas[bruno.uid] = 'fora'
      expect(await controle.apagar()).toEqual({ erro: 'Sem internet. Confira a conexão e tente de novo. Nada foi apagado.' })
      expect(passos).not.toContain('marcar sai')
    })
    it('sem resposta para saber a situação da pessoa', async () => {
      await aberto()
      servidor[bruno.uid] = semResposta
      expect((await controle.apagar()).erro).toContain('Nada foi apagado.')
      expect(passos).not.toContain('marcar sai')
    })
    it('o servidor recusou', async () => {
      await aberto()
      ao.marcar = recusar
      expect(await controle.apagar()).toEqual({ erro: 'O servidor recusou o pedido. Nada foi apagado.' })
      expect([...guardado.keys()]).toEqual(['uid-bruno/acesso'])
    })
  })

  describe('o servidor não respondeu ao pedido de apagar', () => {
    it('mas a marca nova está lá: segue até o fim', async () => {
      await aberto()
      ao.marcar = () => {
        marcas[bruno.uid] = { em: INICIO, login: 'sai' }
        semRede()
      }
      expect(await controle.apagar()).toEqual({ erro: null })
      expect(tela()).toMatchObject({ tela: 'apagado', outro: false })
    })

    it.each<[string, Marca | undefined]>([['nenhuma', undefined], ['a de antes', { em: ONTEM, login: 'fica' }]])('e a marca é %s: não diz que apagou nem que não', async (_caso, antes) => {
      if (antes) marcas[bruno.uid] = antes
      daqui[bruno.uid] = { conhecida: antes?.em ?? null, temRegistros: true }
      await aberto()
      ao.marcar = semRede
      expect(await controle.apagar()).toEqual({ erro: null })
      expect(tela()).toMatchObject({ tela: 'nao-sei' })
      expect(passos).toContain('fechar')
      nuncaDisse('ada foi apagado')

      // o pedido atrasado chegou: termina, e foi aqui que ela apagou
      marcas[bruno.uid] = { em: INICIO, login: 'sai' }
      await controle.conferirDeNovo()
      expect(tela()).toMatchObject({ tela: 'apagado', outro: false })
    })

    it('ao conferir, o servidor diz que nada mudou: o app volta e avisa', async () => {
      await aberto()
      ao.marcar = semRede
      await controle.apagar()
      await controle.conferirDeNovo()
      expect(aberturas.at(-1)).toEqual({ marca: null, aviso: 'Nada foi apagado.' })
      expect([...guardado.keys()]).toEqual(['uid-bruno/acesso'])
    })

    it('com o pedido ainda a caminho, não ver a marca não prova nada: continua sem saber', async () => {
      await aberto()
      prender = true
      ao.marcar = semRede
      await controle.apagar()
      await controle.conferirDeNovo()
      expect(tela()).toMatchObject({ tela: 'nao-sei' })
      expect(aberturas).toHaveLength(1)
      nuncaDisse('ada foi apagado')

      marcas[bruno.uid] = { em: INICIO, login: 'sai' }
      aCaminho!()
      await controle.conferirDeNovo()
      expect(tela()).toMatchObject({ tela: 'apagado', outro: false })
    })

    it('fechou a página e abriu sem internet: continua sem saber, e não abre os registros', async () => {
      await aberto()
      ao.marcar = semRede
      await controle.apagar()
      marcas[bruno.uid] = 'fora'
      servidor[bruno.uid] = semResposta
      await recarregar()
      expect(tela()).toMatchObject({ tela: 'nao-sei' })
      expect(passos.some((x) => x.startsWith('abrir'))).toBe(false)
    })
  })

  describe('parou no meio', () => {
    it.each(['limparPartes', 'apagarLogin'] as const)('%s falhou: diz que falta terminar, e terminar repete até o fim', async (qual) => {
      await aberto()
      ao[qual] = qual === 'apagarLogin' ? erroDoGoogle('network-request-failed') : semRede
      expect(await controle.apagar()).toEqual({ erro: null })
      expect(tela()).toMatchObject({ tela: 'falta-terminar', erro: 'Não consegui falar com o servidor. Confira a internet e tente de novo.' })
      nuncaDisse('"apagado"')
      await controle.terminarDeApagar()
      expect(tela()).toMatchObject({ tela: 'falta-terminar' })
      ao = {}
      await controle.terminarDeApagar()
      expect(tela()).toMatchObject({ tela: 'apagado', outro: false })
    })

    it('a marca foi gravada e a rede caiu: falta terminar, e o app não reabre com os registros', async () => {
      await aberto()
      ao.marcar = () => queueMicrotask(() => (marcas[bruno.uid] = 'fora'))
      await controle.apagar()
      expect(tela()).toMatchObject({ tela: 'falta-terminar' })
      expect(passos.some((x) => x.startsWith('abrir'))).toBe(false)
    })

    it('login antigo: o clique em terminar confirma a conta antes', async () => {
      await aberto()
      ao.apagarLogin = erroDoGoogle('requires-recent-login')
      await controle.apagar()
      expect(tela()).toMatchObject({ tela: 'falta-terminar', erro: 'O Google precisa que você confirme a sua conta mais uma vez.' })
      ao = { confirmarConta: erroDoGoogle('popup-closed-by-user') }
      await controle.terminarDeApagar()
      expect(tela()).toMatchObject({ tela: 'falta-terminar', erro: 'A janela do Google foi fechada antes de confirmar.' })
      ao = {}
      passos = []
      const fim = controle.terminarDeApagar()
      expect(passos).toEqual(['confirmarConta'])
      await fim
      expect(tela()).toMatchObject({ tela: 'apagado' })
    })

    it('recarregar termina sozinho', async () => {
      await aberto()
      ao.apagarLogin = erroDoGoogle('network-request-failed')
      await controle.apagar()
      ao = {}
      await recarregar()
      expect(passos).toContain('apagarLogin')
      expect(passos.some((x) => x.startsWith('abrir') || x.startsWith('pedir'))).toBe(false)
      expect(tela()).toMatchObject({ tela: 'apagado', outro: false })
    })

    it('sem conseguir apagar a cópia daqui, o app não abre', async () => {
      logada = bruno
      servidor[bruno.uid] = resposta('liberada')
      marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      ao['copia.apagar'] = () => {
        throw new Error('sem espaço')
      }
      await controle.comecar()
      expect(tela()).toMatchObject({ tela: 'falta-terminar', erro: expect.stringContaining('deste navegador') })
      expect(aberturas).toEqual([])
    })
  })

  describe('saiu da conta com a limpeza no meio', () => {
    const CONTINUA = 'Falta terminar de apagar os seus dados. Entre de novo com a mesma conta para terminar.'
    it.each(['fica', 'sai'] as const)('login %s: apaga a cópia, não diz que terminou, e entrar de novo termina', async (login) => {
      marcas[bruno.uid] = { em: ONTEM, login }
      servidor[bruno.uid] = { ...resposta(login === 'fica' ? 'bloqueada' : null), decididoEm: '2026-12-01T12:00:00.000Z' } as Consulta
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      guardado.set('delogocon/apagando', bruno.uid)
      await controle.comecar()
      expect(passos).toContain('copia.apagar uid-bruno')
      expect(tela()).toEqual({ tela: 'entrar', erro: CONTINUA, naoSalvos: [] })
      nuncaDisse('"apagado"')

      await controle.entrar()
      expect(passos).toContain('limparPartes')
      expect(tela()).toMatchObject(login === 'fica' ? { tela: 'bloqueado', apagadoEm: ONTEM } : { tela: 'apagado', outro: false })
      expect(guardado.has('delogocon/apagando')).toBe(false)
    })
  })

  it('não conseguiu ler a cópia daqui: não apaga nada, e abre sem a data, que o servidor recusa se fizer falta', async () => {
    marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
    daqui[bruno.uid] = { conhecida: ONTEM, temRegistros: true }
    ao['copia.ler'] = () => {
      throw new Error('banco ocupado')
    }
    await aberto()
    expect(daqui[bruno.uid]).toEqual({ conhecida: ONTEM, temRegistros: true })
    expect(aberturas).toEqual([{ marca: null }])
  })

  describe('apagado em outro aparelho', () => {
    it('o login daqui já não vale: apaga a cópia e avisa', async () => {
      logada = bruno
      servidor[bruno.uid] = { tipo: 'sem-login' }
      marcas[bruno.uid] = { em: ONTEM, login: 'sai' }
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      await controle.comecar()
      await assentar()
      expect(passos).toContain('copia.apagar uid-bruno')
      expect(passos).not.toContain('limparPartes')
      expect(tela()).toEqual({ tela: 'apagado', em: ONTEM, outro: true, email: bruno.email, naoSalvos: [] })
      expect(logada).toBeNull()
    })

    it('o login daqui ainda vale: termina a limpeza e avisa', async () => {
      logada = bruno
      servidor[bruno.uid] = resposta(null)
      marcas[bruno.uid] = { em: ONTEM, login: 'sai' }
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      await controle.comecar()
      expect(tela()).toMatchObject({ tela: 'apagado', outro: true })
    })

    it('ninguém logado: apaga a cópia de quem apagou, e a da outra pessoa fica', async () => {
      marcas[bruno.uid] = { em: ONTEM, login: 'sai' }
      daqui = { [bruno.uid]: { conhecida: null, temRegistros: true }, [carla.uid]: { conhecida: null, temRegistros: true } }
      await controle.comecar()
      expect(telas.map((t) => t.tela)).toEqual(['entrar', 'apagado'])
      expect(tela()).toEqual({ tela: 'apagado', em: ONTEM, outro: true, email: null, naoSalvos: [] })
      expect(passos.filter((x) => x.startsWith('copia.apagar'))).toEqual(['copia.apagar uid-bruno'])
      expect(daqui[carla.uid]!.temRegistros).toBe(true)
    })

    it('ninguém logado: conferir as cópias não segura o clique em Entrar', async () => {
      marcas[bruno.uid] = { em: ONTEM, login: 'sai' }
      daqui = { [bruno.uid]: { conhecida: null, temRegistros: true } }
      aoEntrar = async () => carla
      servidor[carla.uid] = resposta('liberada')
      const comecando = controle.comecar()
      const entrando = controle.entrar()
      await Promise.all([comecando, entrando])
      expect(passos).toContain('abrir Carla true')
      expect(passos).toContain('copia.apagar uid-bruno')
      expect(telas.map((t) => t.tela)).not.toContain('apagado')
    })

    it('com o app aberto e o login mantido: fecha, apaga a cópia e reabre vazio com o aviso', async () => {
      await aberto()
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
      await controle.conferirDeNovo()
      expect(passos.filter((x) => !x.startsWith('consultar'))).toEqual(['fechar', 'mostrar apagando', 'limparPartes', 'copia.apagar uid-bruno', 'abrir Bruno true'])
      expect(aberturas.at(-1)).toEqual({ marca: ONTEM, aviso: 'Os seus registros foram apagados em outro aparelho.' })
    })

    it('já há registros novos na nuvem: as partes não se apagam, e isso não impede de abrir', async () => {
      logada = bruno
      servidor[bruno.uid] = resposta('liberada')
      marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
      daqui[bruno.uid] = { conhecida: null, temRegistros: true }
      ao.limparPartes = recusar
      await controle.comecar()
      expect(aberturas).toHaveLength(1)
    })
  })

  it('marca já atendida: os registros feitos depois nunca são apagados, nem ao recarregar', async () => {
    marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
    daqui[bruno.uid] = { conhecida: ONTEM, temRegistros: true }
    await aberto()
    await controle.conferirDeNovo()
    await recarregar()
    expect(daqui[bruno.uid]).toEqual({ conhecida: ONTEM, temRegistros: true })
    expect(aberturas).toEqual([{ marca: ONTEM }, { marca: ONTEM }])
  })

  it('sem resposta sobre a marca, abre como sempre, com a data que já conhecia', async () => {
    marcas[bruno.uid] = 'fora'
    daqui[bruno.uid] = { conhecida: ONTEM, temRegistros: true }
    await aberto()
    expect(aberturas).toEqual([{ marca: ONTEM }])
    expect(daqui[bruno.uid]!.temRegistros).toBe(true)
  })

  it('aparelho novo de quem já apagou: aprende a data sem aviso nenhum', async () => {
    marcas[bruno.uid] = { em: ONTEM, login: 'fica' }
    await aberto()
    expect(aberturas).toEqual([{ marca: ONTEM }])
    expect(daqui[bruno.uid]).toEqual({ conhecida: ONTEM, temRegistros: false })
  })
})
