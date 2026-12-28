// Quem lê e escreve no Firestore (desenho da etapa 2, 3 e 6.1), no emulador: rode com `pnpm regras:web`.
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

/** em bytes (UTF-8), como o app mede */
const LIMITE = 921_600

let ambiente: RulesTestEnvironment

beforeAll(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-delogocon',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') }
  })
})

afterAll(() => ambiente.cleanup())

/** O banco visto por quem entrou com Google, salvo se o teste disser outra coisa. */
function como(uid: string, { verificado = true, provedor = 'google.com' as 'google.com' | 'password' } = {}): Firestore {
  const login = { email: `${uid}@exemplo.com`, email_verified: verificado, firebase: { sign_in_provider: provedor, identities: {} } }
  return ambiente.authenticatedContext(uid, login).firestore() as unknown as Firestore
}
const semLogin = (): Firestore => ambiente.unauthenticatedContext().firestore() as unknown as Firestore

const pedido = (uid: string) => ({ nome: `Pessoa ${uid}`, email: `${uid}@exemplo.com`, situacao: 'pendente', pedidoEm: serverTimestamp() })
const decisao = (situacao: string) => ({ situacao, decididoEm: serverTimestamp() })
const dossie = (arquivo: unknown = '{"versao":1}') => ({ arquivo, publicadoEm: serverTimestamp() })

const ler = (banco: Firestore, caminho: string) => getDoc(doc(banco, caminho))
const listar = (banco: Firestore, colecao: string) => getDocs(collection(banco, colecao))
const gravar = (banco: Firestore, caminho: string, dados: object) => setDoc(doc(banco, caminho), dados)
const mudar = (banco: Firestore, caminho: string, dados: object) => updateDoc(doc(banco, caminho), dados)
const apagar = (banco: Firestore, caminho: string) => deleteDoc(doc(banco, caminho))

// ana administra e não tem cadastro; nina entrou e ainda não pediu.
beforeEach(async () => {
  await ambiente.clearFirestore()
  await ambiente.withSecurityRulesDisabled(async (livre) => {
    const banco = livre.firestore() as unknown as Firestore
    await gravar(banco, 'administradores/ana', {})
    await gravar(banco, 'pessoas/lia', { ...pedido('lia'), ...decisao('liberada') })
    await gravar(banco, 'pessoas/beto', { ...pedido('beto'), ...decisao('bloqueada') })
    await gravar(banco, 'pessoas/pia', pedido('pia'))
    await gravar(banco, 'dossies/pf-agente', dossie())
  })
})

describe('sem login', () => {
  it.each(['pessoas/lia', 'administradores/ana', 'dossies/pf-agente'])('não lê %s', (caminho) => assertFails(ler(semLogin(), caminho)))
})

describe('nina, sem cadastro', () => {
  it('pode ler o próprio cadastro, que não existe', async () => {
    expect((await assertSucceeds(ler(como('nina'), 'pessoas/nina'))).exists()).toBe(false)
  })
  it('pode conferir se é administradora', async () => {
    expect((await assertSucceeds(ler(como('nina'), 'administradores/nina'))).exists()).toBe(false)
  })
  it('pode criar o próprio pedido, pendente', () => assertSucceeds(gravar(como('nina'), 'pessoas/nina', pedido('nina'))))
  it('pode usar um nome de 100 letras', () => assertSucceeds(gravar(como('nina'), 'pessoas/nina', { ...pedido('nina'), nome: 'n'.repeat(100) })))

  it.each<[string, object]>([
    ['já liberada', { situacao: 'liberada' }],
    ['com e-mail de outra pessoa', { email: 'lia@exemplo.com' }],
    ['com campo a mais', { apelido: 'Nina' }],
    ['com nome vazio', { nome: '' }],
    ['com nome de 101 letras', { nome: 'n'.repeat(101) }],
    ['com nome que não é texto', { nome: ['Nina'] }],
    ['com a data do próprio relógio', { pedidoEm: Timestamp.now() }]
  ])('não se cria %s', (_caso, troca) => assertFails(gravar(como('nina'), 'pessoas/nina', { ...pedido('nina'), ...troca })))

  it('não se cria sem nome', () => {
    const { nome: _, ...semNome } = pedido('nina')
    return assertFails(gravar(como('nina'), 'pessoas/nina', semNome))
  })
  it('não cria o cadastro de outra pessoa', async () => {
    await ambiente.withSecurityRulesDisabled((livre) => apagar(livre.firestore() as unknown as Firestore, 'pessoas/lia'))
    // com o e-mail da própria nina: só o endereço do documento está errado
    await assertFails(gravar(como('nina'), 'pessoas/lia', pedido('nina')))
  })
  it('não se torna administradora', () => assertFails(gravar(como('nina'), 'administradores/nina', {})))
  it('não lê dossiê', () => assertFails(ler(como('nina'), 'dossies/pf-agente')))
})

// o uid certo, mas sem ser um login do Google com e-mail verificado: nem quem administra passa
describe.each([
  ['e-mail não verificado', { verificado: false }],
  ['provedor password', { provedor: 'password' as const }]
])('com %s', (_caso, login) => {
  it('nina não cria o próprio cadastro', () => assertFails(gravar(como('nina', login), 'pessoas/nina', pedido('nina'))))
  it('nina não lê o próprio cadastro', () => assertFails(ler(como('nina', login), 'pessoas/nina')))
  it('nina não confere se é administradora', () => assertFails(ler(como('nina', login), 'administradores/nina')))
  it('lia não lê dossiê', () => assertFails(ler(como('lia', login), 'dossies/pf-agente')))
  it('ana não lista as pessoas', () => assertFails(listar(como('ana', login), 'pessoas')))
  it('ana não libera', () => assertFails(mudar(como('ana', login), 'pessoas/pia', decisao('liberada'))))
})

describe('pia, pendente', () => {
  it('pode ler o próprio cadastro', () => assertSucceeds(ler(como('pia'), 'pessoas/pia')))
  it('não lê dossiê', () => assertFails(ler(como('pia'), 'dossies/pf-agente')))
  it('não muda a própria situação', () => assertFails(mudar(como('pia'), 'pessoas/pia', decisao('liberada'))))
  it('não apaga o próprio cadastro', () => assertFails(apagar(como('pia'), 'pessoas/pia')))
  it('não lista as pessoas', () => assertFails(listar(como('pia'), 'pessoas')))
})

describe('beto, bloqueado', () => {
  it('pode ler o próprio cadastro', () => assertSucceeds(ler(como('beto'), 'pessoas/beto')))
  it('não lê dossiê', () => assertFails(ler(como('beto'), 'dossies/pf-agente')))
  it('não pede de novo por cima', () => assertFails(gravar(como('beto'), 'pessoas/beto', pedido('beto'))))
  it('não apaga o próprio cadastro', () => assertFails(apagar(como('beto'), 'pessoas/beto')))
})

describe('lia, liberada', () => {
  it('pode ler o próprio cadastro', () => assertSucceeds(ler(como('lia'), 'pessoas/lia')))
  it('pode ler um dossiê', () => assertSucceeds(ler(como('lia'), 'dossies/pf-agente')))
  it('não lê o cadastro de outra pessoa', () => assertFails(ler(como('lia'), 'pessoas/pia')))
  it.each(['pessoas', 'administradores', 'dossies'])('não lista %s', (colecao) => assertFails(listar(como('lia'), colecao)))
  it('não publica dossiê novo', () => assertFails(gravar(como('lia'), 'dossies/prf', dossie())))
  it('não troca dossiê', () => assertFails(gravar(como('lia'), 'dossies/pf-agente', dossie())))
  it('não apaga dossiê', () => assertFails(apagar(como('lia'), 'dossies/pf-agente')))
  it('não confere se outra pessoa é administradora', () => assertFails(ler(como('lia'), 'administradores/ana')))
})

describe('ana, administradora', () => {
  it('pode conferir que é administradora', async () => {
    expect((await assertSucceeds(ler(como('ana'), 'administradores/ana'))).exists()).toBe(true)
  })
  it('pode listar as pessoas', async () => {
    expect((await assertSucceeds(listar(como('ana'), 'pessoas'))).size).toBe(3)
  })
  it('pode ler o cadastro de alguém', () => assertSucceeds(ler(como('ana'), 'pessoas/pia')))
  it('pode liberar', () => assertSucceeds(mudar(como('ana'), 'pessoas/pia', decisao('liberada'))))
  it('pode bloquear', () => assertSucceeds(mudar(como('ana'), 'pessoas/pia', decisao('bloqueada'))))
  it('pode remover', () => assertSucceeds(apagar(como('ana'), 'pessoas/pia')))

  it('pode ler dossiê, mesmo sem cadastro', () => assertSucceeds(ler(como('ana'), 'dossies/pf-agente')))
  it('pode publicar dossiê novo', () => assertSucceeds(gravar(como('ana'), 'dossies/prf', dossie())))
  it('pode trocar dossiê', () => assertSucceeds(gravar(como('ana'), 'dossies/pf-agente', dossie('{"versao":2}'))))
  it('pode apagar dossiê', () => assertSucceeds(apagar(como('ana'), 'dossies/pf-agente')))
  it('pode publicar um arquivo do tamanho do limite', () => assertSucceeds(gravar(como('ana'), 'dossies/prf', dossie('x'.repeat(LIMITE)))))
  it('pode publicar um arquivo acentuado do tamanho do limite', () => assertSucceeds(gravar(como('ana'), 'dossies/prf', dossie('ã'.repeat(LIMITE / 2)))))

  describe('com cadastro próprio', () => {
    beforeEach(() =>
      ambiente.withSecurityRulesDisabled((livre) => gravar(livre.firestore() as unknown as Firestore, 'pessoas/ana', { ...pedido('ana'), ...decisao('liberada') }))
    )
    it('não bloqueia a si mesma', () => assertFails(mudar(como('ana'), 'pessoas/ana', decisao('bloqueada'))))
    it('não remove a si mesma', () => assertFails(apagar(como('ana'), 'pessoas/ana')))
  })

  it.each<[string, object]>([
    ['o e-mail de alguém', { email: 'outra@exemplo.com' }],
    ['o nome de alguém', { nome: 'Outra pessoa' }],
    ['a situação para pendente', { situacao: 'pendente' }],
    ['a situação para um valor desconhecido', { situacao: 'outra' }],
    ['a situação com a data do próprio relógio', { decididoEm: Timestamp.now() }]
  ])('não muda %s', (_caso, troca) => assertFails(mudar(como('ana'), 'pessoas/pia', { ...decisao('liberada'), ...troca })))

  it('não cria administrador', () => assertFails(gravar(como('ana'), 'administradores/pia', {})))

  it.each<[string, object]>([
    ['com campo a mais', { ...dossie(), autor: 'ana' }],
    ['sem a data', { arquivo: '{}' }],
    ['com a data do próprio relógio', { ...dossie(), publicadoEm: Timestamp.now() }],
    ['com arquivo que não é texto', dossie({ versao: 1 })],
    ['com arquivo acima do limite', dossie('x'.repeat(LIMITE + 1))],
    // cada "ã" ocupa 2 bytes: menos letras que o limite, mais bytes que ele
    ['com arquivo acentuado acima do limite', dossie('ã'.repeat(LIMITE / 2 + 1))]
  ])('não publica dossiê %s', (_caso, dados) => assertFails(gravar(como('ana'), 'dossies/prf', dados)))
  it('não publica dossiê com nome de concurso fora do padrão', () => assertFails(gravar(como('ana'), 'dossies/PRF 2026', dossie())))
})

// Etapa 3 (SPEC 6.28): os registros de cada pessoa. `casa` é o computador que está com a vez.
const registro = (vez: unknown = { aparelho: 'casa', nome: 'Chrome no Windows', desde: serverTimestamp(), vistoEm: serverTimestamp() }) => ({ vez, ultimo: 'pf-agente', concursos: {} })
const parte = (bytes = 10, aparelho = 'casa') => ({ dados: Bytes.fromUint8Array(new Uint8Array(bytes).fill(7)), aparelho })
/** Escreve sem passar pelas regras, como se já estivesse lá. */
const semRegras = (caminho: string, dados: object) => ambiente.withSecurityRulesDisabled((livre) => gravar(livre.firestore() as unknown as Firestore, caminho, dados))

describe('registros: quem não foi liberado', () => {
  it.each<[string, string, () => Firestore]>([
    ['sem login', 'lia', semLogin],
    ['nina', 'nina', () => como('nina')],
    ['pia', 'pia', () => como('pia')],
    ['beto', 'beto', () => como('beto')],
    ['lia com e-mail não verificado', 'lia', () => como('lia', { verificado: false })],
    ['lia com provedor password', 'lia', () => como('lia', { provedor: 'password' })]
  ])('%s não lê, não cria e não grava parte', async (_quem, uid, banco) => {
    await assertFails(ler(banco(), `registros/${uid}`))
    await assertFails(gravar(banco(), `registros/${uid}`, registro()))
    await semRegras(`registros/${uid}`, registro())
    await semRegras(`registros/${uid}/partes/pf-agente-a-0`, parte())
    await assertFails(ler(banco(), `registros/${uid}`))
    await assertFails(ler(banco(), `registros/${uid}/partes/pf-agente-a-0`))
    await assertFails(gravar(banco(), `registros/${uid}/partes/pf-agente-a-0`, parte()))
  })
})

// ana administra e não tem cadastro: para os próprios registros, vale o mesmo que para quem foi liberado
describe.each(['lia', 'ana'])('registros de %s', (uid) => {
  const outra = uid === 'lia' ? 'ana' : 'lia'
  const meu = `registros/${uid}`
  const dela = `registros/${outra}`
  const banco = () => como(uid)

  it('pode ler o próprio, que ainda não existe', async () => {
    expect((await assertSucceeds(ler(banco(), meu))).exists()).toBe(false)
  })
  it('pode criar e atualizar o próprio', async () => {
    await assertSucceeds(gravar(banco(), meu, registro()))
    await assertSucceeds(gravar(banco(), meu, registro(null)))
    await assertSucceeds(mudar(banco(), meu, { ultimo: 'prf' }))
  })
  it.each(['pf-agente-a-0', 'prf-c-19', 'meu-1-a-0'])('com a vez, pode gravar, ler e reescrever a parte %s do tamanho do limite', async (nome) => {
    await semRegras(meu, registro())
    await assertSucceeds(gravar(banco(), `${meu}/partes/${nome}`, parte(LIMITE)))
    await assertSucceeds(ler(banco(), `${meu}/partes/${nome}`))
    await assertSucceeds(gravar(banco(), `${meu}/partes/${nome}`, parte(LIMITE)))
  })

  it('não lê, não cria e não grava nada no de outra pessoa', async () => {
    await assertFails(ler(banco(), dela))
    await assertFails(gravar(banco(), dela, registro()))
    await semRegras(dela, registro())
    await semRegras(`${dela}/partes/pf-agente-a-0`, parte())
    await assertFails(ler(banco(), dela))
    await assertFails(gravar(banco(), dela, registro()))
    await assertFails(ler(banco(), `${dela}/partes/pf-agente-a-0`))
    await assertFails(gravar(banco(), `${dela}/partes/pf-agente-a-0`, parte()))
  })
  it('não apaga nem lista', async () => {
    await semRegras(meu, registro())
    await semRegras(`${meu}/partes/pf-agente-a-0`, parte())
    await assertFails(apagar(banco(), meu))
    await assertFails(apagar(banco(), `${meu}/partes/pf-agente-a-0`))
    await assertFails(listar(banco(), `${meu}/partes`))
    await assertFails(listar(banco(), 'registros'))
  })
  it.each(['vez', 'ultimo', 'concursos'])('não grava o principal sem %s', async (campo) => {
    const { [campo as 'vez']: _, ...resto } = registro()
    await assertFails(gravar(banco(), meu, resto))
  })
  it('não grava o principal com campo a mais', () => assertFails(gravar(banco(), meu, { ...registro(), nota: 'x' })))

  it.each<[string, object]>([
    ['com um byte acima do limite', parte(LIMITE + 1)],
    ['com os dados em texto', { ...parte(), dados: 'texto' }],
    ['com campo a mais', { ...parte(), nota: 'x' }],
    ['sem os dados', { aparelho: 'casa' }],
    ['de um computador que não está com a vez', parte(10, 'note')]
  ])('não grava parte %s', async (_caso, dados) => {
    await semRegras(meu, registro())
    await assertFails(gravar(banco(), `${meu}/partes/pf-agente-a-0`, dados))
  })
  it('não grava parte sem ninguém com a vez, nem antes de criar o principal', async () => {
    await assertFails(gravar(banco(), `${meu}/partes/pf-agente-a-0`, parte()))
    await semRegras(meu, registro(null))
    await assertFails(gravar(banco(), `${meu}/partes/pf-agente-a-0`, parte()))
  })
  it('não grava por cima da cópia atual nem da guardada; no conjunto livre e em outro concurso, sim', async () => {
    const copia = (conjunto: string) => ({ conjunto })
    await semRegras(meu, { ...registro(), concursos: { 'pf-agente': { atual: copia('a'), guardada: copia('b') }, prf: { atual: copia('c'), guardada: null } } })
    await assertFails(gravar(banco(), `${meu}/partes/pf-agente-a-0`, parte()))
    await assertFails(gravar(banco(), `${meu}/partes/pf-agente-b-12`, parte()))
    await assertFails(gravar(banco(), `${meu}/partes/prf-c-0`, parte()))
    await assertSucceeds(gravar(banco(), `${meu}/partes/pf-agente-c-0`, parte()))
    await assertSucceeds(gravar(banco(), `${meu}/partes/prf-a-0`, parte()))
    await assertSucceeds(gravar(banco(), `${meu}/partes/pcpr-delegado-a-0`, parte()))
  })
  it.each(['pf-agente-d-0', 'pf-agente-a-20', 'pf-agente-a-01', 'pf-agente-a', 'PRF-a-0'])('não grava parte com o nome %s', async (nome) => {
    await semRegras(meu, registro())
    await assertFails(gravar(banco(), `${meu}/partes/${nome}`, parte()))
  })
})

// SPEC 6.29: a marca, o registro principal e o cadastro mudam juntos ou não mudam
describe('apagar os próprios dados', () => {
  type Login = 'sai' | 'fica'
  const marca = (login: Login, em: unknown = serverTimestamp()) => ({ em, login })
  /** O lote do app. As exceções tiram ou trocam uma parte dele. */
  const lote = (uid: string, login: Login, troca: { marca?: object; registro?: boolean; cadastro?: boolean; semMarca?: boolean } = {}) => {
    const banco = como(uid)
    const l = writeBatch(banco)
    if (!troca.semMarca) l.set(doc(banco, `apagados/${uid}`), troca.marca ?? marca(login))
    if (troca.registro ?? true) l.delete(doc(banco, `registros/${uid}`))
    if (troca.cadastro ?? login === 'sai') l.delete(doc(banco, `pessoas/${uid}`))
    return l.commit()
  }
  /** O que está no banco de verdade, sem as regras. */
  const existe = async (caminho: string): Promise<boolean> => {
    let sim = false
    await ambiente.withSecurityRulesDisabled(async (livre) => void (sim = (await ler(livre.firestore() as unknown as Firestore, caminho)).exists()))
    return sim
  }
  const emDaMarca = async (uid: string): Promise<Timestamp> => (await ler(semLogin(), `apagados/${uid}`)).data()!.em as Timestamp

  it.each(['lia', 'pia'])('%s apaga os registros e o cadastro, e a marca fica', async (uid) => {
    await semRegras(`registros/${uid}`, registro())
    await assertSucceeds(lote(uid, 'sai'))
    expect(await existe(`registros/${uid}`)).toBe(false)
    expect(await existe(`pessoas/${uid}`)).toBe(false)
    expect(await existe(`apagados/${uid}`)).toBe(true)
  })
  it('quem não tem cadastro nem registros também consegue, e repetir não faz mal', async () => {
    await assertSucceeds(lote('nina', 'sai'))
    await assertSucceeds(lote('nina', 'sai'))
  })
  it('bloqueada: apaga os registros, mas não o cadastro', async () => {
    await semRegras('registros/beto', registro())
    await assertFails(lote('beto', 'sai'))
    await assertFails(apagar(como('beto'), 'pessoas/beto'))
    await assertFails(lote('beto', 'fica', { cadastro: true }))
    expect(await existe('registros/beto')).toBe(true)
    await assertSucceeds(lote('beto', 'fica'))
    expect(await existe('registros/beto')).toBe(false)
    expect((await ler(como('beto'), 'pessoas/beto')).data()?.situacao).toBe('bloqueada')
  })
  it('quem administra apaga só os registros', async () => {
    await semRegras('registros/ana', registro())
    await assertFails(lote('ana', 'sai'))
    await assertSucceeds(lote('ana', 'fica'))
    expect(await existe('administradores/ana')).toBe(true)
  })

  it.each<[string, Login, Parameters<typeof lote>[2]]>([
    ['marca sem apagar os registros', 'sai', { registro: false }],
    ['marca "sai" sem apagar o cadastro', 'sai', { cadastro: false }],
    ['registros e cadastro sem marca', 'sai', { semMarca: true }],
    ['marca com a data do próprio relógio', 'sai', { marca: marca('sai', Timestamp.now()) }],
    ['marca com campo a mais', 'sai', { marca: { ...marca('sai'), nota: 'x' } }],
    ['marca sem dizer o login', 'fica', { marca: { em: serverTimestamp() } }],
    ['marca com login inventado', 'fica', { marca: { em: serverTimestamp(), login: 'talvez' } }],
    ['cadastro com marca "fica"', 'fica', { cadastro: true }]
  ])('lote recusado: %s', async (_caso, login, troca) => {
    await semRegras('registros/lia', registro())
    await assertFails(lote('lia', login, troca))
    expect(await existe('registros/lia')).toBe(true)
    expect(await existe('pessoas/lia')).toBe(true)
  })
  it('marca antiga não serve para apagar de novo sem marcar', async () => {
    await assertSucceeds(lote('lia', 'fica'))
    await semRegras('registros/lia', registro())
    await assertFails(apagar(como('lia'), 'registros/lia'))
    await assertFails(apagar(como('lia'), 'pessoas/lia'))
  })
  it('ninguém apaga nem marca pelos outros', async () => {
    await semRegras('registros/ana', registro())
    await semRegras('registros/ana/partes/pf-agente-a-0', parte())
    for (const banco of [como('lia'), semLogin()]) {
      await assertFails(gravar(banco, 'apagados/ana', marca('fica')))
      await assertFails(apagar(banco, 'registros/ana'))
      await assertFails(apagar(banco, 'registros/ana/partes/pf-agente-a-0'))
    }
    await assertFails(gravar(como('ana'), 'apagados/lia', marca('fica')))
  })

  it('a marca se lê sem login, mas não se lista nem se apaga', async () => {
    expect((await assertSucceeds(ler(semLogin(), 'apagados/lia'))).exists()).toBe(false)
    await assertSucceeds(lote('lia', 'sai'))
    expect((await assertSucceeds(ler(semLogin(), 'apagados/lia'))).data()?.login).toBe('sai')
    for (const banco of [semLogin(), como('lia'), como('ana')]) {
      await assertFails(listar(banco, 'apagados'))
      await assertFails(apagar(banco, 'apagados/lia'))
    }
  })

  const vezDe = (aparelho: string, depois?: unknown) => ({ aparelho, nome: 'Chrome no Windows', desde: serverTimestamp(), vistoEm: serverTimestamp(), ...(depois !== undefined && { depois }) })
  it('depois da marca, só cria registros quem conhece a data dela', async () => {
    await assertSucceeds(lote('ana', 'fica'))
    await assertFails(gravar(como('ana'), 'registros/ana', registro()))
    await assertFails(gravar(como('ana'), 'registros/ana', registro(null)))
    await assertFails(gravar(como('ana'), 'registros/ana', registro(vezDe('casa', Timestamp.fromMillis(0)))))
    const depois = await emDaMarca('ana')
    await assertSucceeds(gravar(como('ana'), 'registros/ana', registro(vezDe('casa', depois))))
    await assertSucceeds(mudar(como('ana'), 'registros/ana', { ultimo: 'prf' }))
    await assertSucceeds(gravar(como('ana'), 'registros/ana/partes/pf-agente-a-0', parte()))
  })
  it('com os registros já recriados, um aparelho que não conhece a data não toma a vez', async () => {
    await assertSucceeds(lote('ana', 'fica'))
    const depois = await emDaMarca('ana')
    await assertSucceeds(gravar(como('ana'), 'registros/ana', registro(vezDe('casa', depois))))
    for (const vez of [vezDe('note'), vezDe('note', Timestamp.fromMillis(0))]) await assertFails(mudar(como('ana'), 'registros/ana', { vez }))
    await assertSucceeds(mudar(como('ana'), 'registros/ana', { vez: null })) // liberada, também não serve a quem não conhece
    await assertFails(mudar(como('ana'), 'registros/ana', { vez: vezDe('note') }))
    await assertSucceeds(mudar(como('ana'), 'registros/ana', { vez: vezDe('note', depois) }))
  })
  it('apagou de novo: a data antiga deixa de servir', async () => {
    await assertSucceeds(lote('ana', 'fica'))
    const antiga = await emDaMarca('ana')
    await assertSucceeds(lote('ana', 'fica'))
    await assertFails(gravar(como('ana'), 'registros/ana', registro(vezDe('casa', antiga))))
  })
  it('sem marca, `depois` é recusado', () => assertFails(gravar(como('lia'), 'registros/lia', registro(vezDe('casa', Timestamp.now())))))
  it('envio a caminho não grava parte depois da marca', async () => {
    await semRegras('registros/ana', registro())
    await assertSucceeds(lote('ana', 'fica'))
    await assertFails(gravar(como('ana'), 'registros/ana/partes/pf-agente-a-0', parte()))
  })

  const CONCURSOS = ['pf-agente', 'prf', 'pcpr-delegado', 'pmpr-cadete']
  const NOMES = CONCURSOS.flatMap((c) => ['a', 'b', 'c'].flatMap((k) => Array.from({ length: 20 }, (_, i) => `${c}-${k}-${i}`)))
  const apagarPartes = (uid: string, nomes: string[]) => {
    const banco = como(uid)
    const l = writeBatch(banco)
    for (const n of nomes) l.delete(doc(banco, `registros/${uid}/partes/${n}`))
    return l.commit()
  }
  it('as partes só se apagam depois da marca e do registro principal', async () => {
    await semRegras('registros/lia/partes/pf-agente-a-0', parte())
    await assertFails(apagarPartes('lia', ['pf-agente-a-0'])) // sem marca
    await assertSucceeds(lote('lia', 'fica'))
    await semRegras('registros/lia', registro())
    await assertFails(apagarPartes('lia', ['pf-agente-a-0'])) // já há registro novo
  })
  it.each<[string, Login]>([['lia', 'sai'], ['beto', 'fica'], ['ana', 'fica']])('%s apaga as 240 partes possíveis num lote só, existam ou não', async (uid, login) => {
    const minhas = ['pf-agente-a-0', 'prf-c-19', 'pmpr-cadete-b-7']
    for (const n of minhas) await semRegras(`registros/${uid}/partes/${n}`, parte())
    await assertSucceeds(lote(uid, login))
    expect(NOMES).toHaveLength(240)
    await assertSucceeds(apagarPartes(uid, NOMES))
    for (const n of minhas) expect(await existe(`registros/${uid}/partes/${n}`)).toBe(false)
  })

  it('com a marca "sai", o login antigo não pede acesso de novo', async () => {
    await assertSucceeds(lote('lia', 'sai'))
    await assertFails(gravar(como('lia'), 'pessoas/lia', pedido('lia')))
  })
})

// SPEC 6.36: o baralho do Anki. O índice diz o que há em cada vaga; as vagas são da conta, e não de um concurso.
describe('baralhos', () => {
  const indice = (itens: unknown = {}) => ({ itens })
  const vaga = (bytes = 10) => ({ dados: Bytes.fromUint8Array(new Uint8Array(bytes).fill(7)) })
  const itens = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`b${i}`, { nome: 'Meu' }]))

  describe.each(['lia', 'ana'])('de %s', (uid) => {
    const outra = uid === 'lia' ? 'ana' : 'lia'
    const meu = `baralhos/${uid}`
    const dela = `baralhos/${outra}`
    const banco = () => como(uid)

    it('pode ler, criar e trocar o próprio índice, com até 20 baralhos', async () => {
      expect((await assertSucceeds(ler(banco(), meu))).exists()).toBe(false)
      await assertSucceeds(gravar(banco(), meu, indice()))
      await assertSucceeds(gravar(banco(), meu, indice(itens(20))))
      await assertFails(gravar(banco(), meu, indice(itens(21))))
    })
    it.each<[string, object]>([
      ['com campo a mais', { itens: {}, nota: 'x' }],
      ['sem os itens', {}],
      ['com os itens em lista', { itens: [] }],
      ['com `depois` sem haver marca', { itens: {}, depois: Timestamp.now() }]
    ])('não grava índice %s', (_caso, dados) => assertFails(gravar(banco(), meu, dados)))

    it.each(['0', '9', '10', '69'])('pode gravar, ler, reescrever e apagar a vaga %s, do tamanho do limite', async (n) => {
      await semRegras(meu, indice())
      await assertSucceeds(gravar(banco(), `${meu}/vagas/${n}`, vaga(LIMITE)))
      await assertSucceeds(ler(banco(), `${meu}/vagas/${n}`))
      await assertSucceeds(gravar(banco(), `${meu}/vagas/${n}`, vaga()))
      await assertSucceeds(apagar(banco(), `${meu}/vagas/${n}`))
    })
    it.each(['70', '-1', '01', 'x', '100'])('não grava a vaga %s', async (n) => {
      await semRegras(meu, indice())
      await assertFails(gravar(banco(), `${meu}/vagas/${n}`, vaga()))
    })
    it.each<[string, object]>([
      ['com um byte acima do limite', vaga(LIMITE + 1)],
      ['com os dados em texto', { dados: 'texto' }],
      ['com campo a mais', { ...vaga(), nota: 'x' }],
      ['sem os dados', {}]
    ])('não grava vaga %s', async (_caso, dados) => {
      await semRegras(meu, indice())
      await assertFails(gravar(banco(), `${meu}/vagas/0`, dados))
    })
    it('sem o índice, não grava vaga', () => assertFails(gravar(banco(), `${meu}/vagas/0`, vaga())))
    it('não apaga o índice sem a marca, nem lista', async () => {
      await semRegras(meu, indice())
      await assertFails(apagar(banco(), meu))
      await assertFails(listar(banco(), 'baralhos'))
      await assertFails(listar(banco(), `${meu}/vagas`))
    })

    it('EX-238', async () => {
      await assertFails(gravar(banco(), dela, indice()))
      await semRegras(dela, indice(itens(1)))
      await semRegras(`${dela}/vagas/0`, vaga())
      await assertFails(ler(banco(), dela))
      await assertFails(gravar(banco(), dela, indice()))
      await assertFails(ler(banco(), `${dela}/vagas/0`))
      await assertFails(gravar(banco(), `${dela}/vagas/0`, vaga()))
      await assertFails(apagar(banco(), `${dela}/vagas/0`))
    })
  })

  it.each<[string, string, () => Firestore]>([
    ['sem login', 'lia', semLogin],
    ['nina', 'nina', () => como('nina')],
    ['pia', 'pia', () => como('pia')],
    ['beto', 'beto', () => como('beto')],
    ['lia com e-mail não verificado', 'lia', () => como('lia', { verificado: false })],
    ['lia com provedor password', 'lia', () => como('lia', { provedor: 'password' })]
  ])('%s não lê, não grava e não apaga', async (_quem, uid, banco) => {
    await assertFails(gravar(banco(), `baralhos/${uid}`, indice()))
    await semRegras(`baralhos/${uid}`, indice())
    await semRegras(`baralhos/${uid}/vagas/0`, vaga())
    await assertFails(ler(banco(), `baralhos/${uid}`))
    await assertFails(ler(banco(), `baralhos/${uid}/vagas/0`))
    await assertFails(gravar(banco(), `baralhos/${uid}/vagas/0`, vaga()))
    await assertFails(apagar(banco(), `baralhos/${uid}/vagas/0`))
  })

  /** O lote de Apagar meus dados. */
  const apagarDados = (uid: string, login: 'sai' | 'fica', comMarca = true) => {
    const banco = como(uid)
    const l = writeBatch(banco)
    if (comMarca) l.set(doc(banco, `apagados/${uid}`), { em: serverTimestamp(), login })
    l.delete(doc(banco, `registros/${uid}`))
    l.delete(doc(banco, `baralhos/${uid}`))
    if (login === 'sai') l.delete(doc(banco, `pessoas/${uid}`))
    return l.commit()
  }
  const apagarVagas = (uid: string) => {
    const banco = como(uid)
    const l = writeBatch(banco)
    for (let n = 0; n < 70; n++) l.delete(doc(banco, `baralhos/${uid}/vagas/${n}`))
    return l.commit()
  }
  // lia sai e perde a liberação; beto está bloqueado: os dados são deles mesmo assim
  it.each<[string, 'sai' | 'fica']>([['lia', 'sai'], ['beto', 'fica'], ['ana', 'fica']])('%s apaga o índice junto com a marca e, depois, as 70 vagas num lote só', async (uid, login) => {
    await semRegras(`baralhos/${uid}`, indice(itens(1)))
    await semRegras(`baralhos/${uid}/vagas/3`, vaga())
    await assertFails(apagarDados(uid, 'fica', false))
    if (uid === 'beto') await assertFails(apagarVagas(uid)) // sem marca
    await assertSucceeds(apagarDados(uid, login))
    await assertSucceeds(apagarVagas(uid))
    await ambiente.withSecurityRulesDisabled(async (livre) => {
      const banco = livre.firestore() as unknown as Firestore
      expect((await ler(banco, `baralhos/${uid}`)).exists()).toBe(false)
      expect((await ler(banco, `baralhos/${uid}/vagas/3`)).exists()).toBe(false)
    })
  })
  it('depois da marca, só cria o índice quem conhece a data dela, e envio a caminho não grava vaga', async () => {
    await semRegras('baralhos/ana', indice())
    await assertSucceeds(apagarDados('ana', 'fica'))
    await assertFails(gravar(como('ana'), 'baralhos/ana/vagas/0', vaga()))
    await assertFails(gravar(como('ana'), 'baralhos/ana', indice()))
    await assertFails(gravar(como('ana'), 'baralhos/ana', { ...indice(), depois: Timestamp.fromMillis(0) }))
    const depois = (await ler(semLogin(), 'apagados/ana')).data()!.em as Timestamp
    await assertSucceeds(gravar(como('ana'), 'baralhos/ana', { ...indice(), depois }))
    await assertSucceeds(gravar(como('ana'), 'baralhos/ana/vagas/0', vaga()))
  })
})

describe('fora das coleções do app', () => {
  it.each<[string, () => Firestore]>([
    ['sem login', semLogin],
    ['nina', () => como('nina')],
    ['pia', () => como('pia')],
    ['beto', () => como('beto')],
    ['lia', () => como('lia')],
    ['ana', () => como('ana')]
  ])('%s não lê nem escreve', async (_quem, banco) => {
    await assertFails(ler(banco(), 'outra/coisa'))
    await assertFails(gravar(banco(), 'outra/coisa', { a: 1 }))
  })
})
