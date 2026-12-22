// O controlador de acesso (desenho da etapa 2, seção 3), com nuvem, memória e relógio falsos.
import type { Consulta, SituacaoDaPessoa } from '@pf/core-engine'
import { beforeEach, describe, expect, it } from 'vitest'
import { criarControle, type Controle, type TelaDeAcesso } from '../src/acesso/controle'
import { ErroDeLogin, type Nuvem, type Pessoa } from '../src/acesso/nuvem'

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
let controle: Controle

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
  aoEntrar = async () => bruno
  aoPedir = async (p) => void (servidor[p.uid] = resposta('pendente'))
  const ouvintes = new Set<(p: Pessoa | null) => void>()
  avisarMudanca = (p) => {
    logada = p
    for (const fn of ouvintes) fn(p)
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
    }
  } as unknown as Nuvem
  controle = criarControle({
    nuvem,
    memoria: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => void guardado.set(k, v), removeItem: (k) => void guardado.delete(k) },
    agora: () => relogio,
    abrir: async (c, confirmado) => void passos.push(`abrir ${c.nome}${c.administrador ? ' (adm)' : ''} ${confirmado}`),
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
  })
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
    expect(tela()).toEqual({ tela: 'bloqueado', pessoa: bruno, naoSalvos: ['texto do Bizu'] })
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
