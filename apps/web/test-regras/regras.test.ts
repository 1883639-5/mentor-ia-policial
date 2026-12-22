// Quem lê e escreve no Firestore (desenho da etapa 2, 3 e 6.1), no emulador: rode com `pnpm regras:web`.
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, type Firestore } from 'firebase/firestore'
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
  it.each(['pf-agente-a-0', 'prf-c-19'])('com a vez, pode gravar, ler e reescrever a parte %s do tamanho do limite', async (nome) => {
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
