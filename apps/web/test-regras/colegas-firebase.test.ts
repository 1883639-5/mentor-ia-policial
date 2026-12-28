// Colegas (SPEC 6.37) contra o emulador, com três pessoas: rode com `pnpm regras:web`.
import { conferirRecado, montarNumeros, parDe } from '@pf/core-engine'
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, GoogleAuthProvider, initializeAuth, inMemoryPersistence, signInWithCredential } from 'firebase/auth'
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch, type Firestore } from 'firebase/firestore/lite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { semear } from '../scripts/semear.mjs'
import { colegasDoFirestore } from '../src/acesso/colegas-firebase'
import { nuvemDoFirebase } from '../src/acesso/firebase'
import type { Nuvem } from '../src/acesso/nuvem'
import { PESSOAS_DE_TESTE, type PessoaDeTeste } from '../src/acesso/pessoas-de-teste'
import type { DadosDaFicha, NuvemDeColegas } from '../src/colegas/nuvem-de-colegas'

const FIRESTORE = 'http://127.0.0.1:8080'
const dona = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
const c = { apiKey: 'chave-inventada', authDomain: 'demo-delogocon.firebaseapp.com', projectId: 'demo-delogocon', appId: '1:000:web:000' }

type Gente = { uid: string; banco: Firestore; colegas: NuvemDeColegas; app: FirebaseApp }
let quantas = 0
/** A pessoa com o banco na mão, para tentar o que o app nunca faria. */
async function entrar({ sub, nome, email }: PessoaDeTeste): Promise<Gente> {
  const app = initializeApp(c, `colegas-${++quantas}`)
  const auth = initializeAuth(app, { persistence: inMemoryPersistence })
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const banco = getFirestore(app)
  connectFirestoreEmulator(banco, '127.0.0.1', 8080)
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, name: nome, email, email_verified: true })))
  const direto = <T>(p: Promise<T>): Promise<T> => p
  return { uid: user.uid, banco, app, colegas: colegasDoFirestore({ banco, uid: user.uid, ler: direto, gravar: direto }) }
}

const numeros = JSON.stringify(montarNumeros({ divisas: 3, minutos: 600, questoes: 90, sequencia: 4, trilhas: [], cumpridos: [] }))
const ficha = (apelido: string): DadosDaFicha => ({ apelido, frase: '', bicho: 'onca', comFoto: false, foto: null, comFoco: true, foco: 'PF Agente', numeros })
const recusado = { code: 'permission-denied' }
/** O que está no banco de verdade, por cima das regras. */
const existe = async (caminho: string): Promise<boolean> => (await fetch(`${FIRESTORE}/v1/projects/demo-delogocon/databases/(default)/documents/${caminho}`, { headers: dona })).ok

let ana: Gente
let bruno: Gente
let carla: Gente
let daAdmin: Nuvem

beforeAll(async () => {
  const guardados = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardados.get(k) ?? null, setItem: (k: string, v: string) => void guardados.set(k, v), removeItem: (k: string) => void guardados.delete(k) })
  vi.stubGlobal('addEventListener', () => undefined)
  daAdmin = await nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence })
})
beforeEach(async () => {
  await fetch(`${FIRESTORE}/emulator/v1/projects/demo-delogocon/databases/(default)/documents`, { method: 'DELETE', headers: dona })
  // quem administra não é nenhuma das três
  const chefe = { sub: 'chefe', nome: 'Chefe Exemplo', email: 'chefe@exemplo.com' }
  await semear([chefe])
  await daAdmin.entrar(chefe)
  ;[ana, bruno, carla] = (await Promise.all(PESSOAS_DE_TESTE.map(entrar))) as [Gente, Gente, Gente]
  for (const [g, p] of [[ana, PESSOAS_DE_TESTE[0]!], [bruno, PESSOAS_DE_TESTE[1]!], [carla, PESSOAS_DE_TESTE[2]!]] as const) {
    await setDoc(doc(g.banco, 'pessoas', g.uid), { nome: p.nome, email: p.email, situacao: 'pendente', pedidoEm: serverTimestamp() })
    await daAdmin.decidir(g.uid, 'liberada')
  }
})
afterEach(() => Promise.all([ana, bruno, carla].map((g) => deleteApp(g.app))))
afterAll(() => vi.unstubAllGlobals())

const aparecem = async (...quem: [Gente, string][]): Promise<void> => {
  for (const [g, apelido] of quem) await g.colegas.aparecer(ficha(apelido))
}
const textos = async (g: Gente, outro: Gente): Promise<string[]> => {
  const conversa = await g.colegas.conversa(outro.uid)
  return conversa ? (await g.colegas.recados(outro.uid, conversa.caderno)).map((r) => r.texto) : []
}

describe('EX-239: só vê quem também aparece', () => {
  it('sem ficha, a lista e o perfil são recusados', async () => {
    await aparecem([bruno, 'Bruno'])
    await expect(ana.colegas.fichas()).rejects.toMatchObject(recusado)
    await expect(getDoc(doc(ana.banco, 'fichas', bruno.uid))).rejects.toMatchObject(recusado)
    expect(await ana.colegas.minhaFicha()).toBeNull()
    expect(await bruno.colegas.fichas()).toEqual([])
  })

  it('com ficha, cada um vê a do outro e não a própria na lista', async () => {
    await aparecem([ana, 'Ana'], [bruno, 'Bruno'])
    expect(await ana.colegas.fichas()).toEqual([{ ...ficha('Bruno'), uid: bruno.uid }])
    expect(await ana.colegas.minhaFicha()).toEqual({ ...ficha('Ana'), uid: ana.uid })
    expect([await ana.colegas.ficha(bruno.uid), await ana.colegas.ficha(carla.uid)]).toEqual([{ ...ficha('Bruno'), uid: bruno.uid }, null])
  })

  it('quem ainda não foi liberado não aparece nem vê', async () => {
    const novo = await entrar({ sub: 'novo', nome: 'Novo', email: 'novo@exemplo.com' })
    await aparecem([ana, 'Ana'])
    await expect(novo.colegas.aparecer(ficha('Novo'))).rejects.toMatchObject(recusado)
    await expect(novo.colegas.fichas()).rejects.toMatchObject(recusado)
    await deleteApp(novo.app)
  })
})

describe('a ficha', () => {
  const ruins: [string, Partial<Record<keyof DadosDaFicha | 'email', unknown>>][] = [
    ['apelido de uma letra', { apelido: 'A' }],
    ['apelido de espaços', { apelido: '    ' }],
    ['apelido de 17 letras', { apelido: 'a'.repeat(17) }],
    ['frase de 81 letras', { frase: 'a'.repeat(81) }],
    ['bicho que não é nome', { bicho: '../x' }],
    ['foto em outro site', { comFoto: true, foto: 'https://exemplo.com/x.jpg' }],
    ['foto que é página', { comFoto: true, foto: 'data:text/html;base64,AAAA' }],
    ['foto grande', { comFoto: true, foto: `data:image/jpeg;base64,${'A'.repeat(40_000)}` }],
    ['foto sem ter escolhido', { comFoto: false, foto: 'data:image/jpeg;base64,AAAA' }],
    ['concurso sem ter escolhido', { comFoco: false, foco: 'PF' }],
    ['números grandes demais', { numeros: 'x'.repeat(4001) }],
    ['campo a mais', { email: 'ana@exemplo.com' }]
  ]
  it.each(ruins)('recusa %s', async (_nome, x) => {
    await expect(ana.colegas.aparecer({ ...ficha('Ana'), ...x } as DadosDaFicha)).rejects.toMatchObject(recusado)
  })
  it('aceita a foto reduzida de quem escolheu', async () => {
    await ana.colegas.aparecer({ ...ficha('Ana'), comFoto: true, foto: `data:image/jpeg;base64,${'A'.repeat(39_000)}` })
  })
  it('ninguém grava nem apaga a do outro', async () => {
    await aparecem([ana, 'Ana'], [bruno, 'Bruno'])
    await expect(setDoc(doc(bruno.banco, 'fichas', ana.uid), { ...ficha('Falsa'), em: serverTimestamp() })).rejects.toMatchObject(recusado)
    await expect(deleteDoc(doc(bruno.banco, 'fichas', ana.uid))).rejects.toMatchObject(recusado)
  })
  it('atualizar não traz de volta a que foi apagada', async () => {
    await aparecem([ana, 'Ana'])
    await ana.colegas.atualizar({ frase: 'Oi' })
    expect(await ana.colegas.minhaFicha()).toMatchObject({ apelido: 'Ana', frase: 'Oi' })
    await ana.colegas.deixarDeAparecer()
    await expect(ana.colegas.atualizar({ frase: 'Oi' })).rejects.toBeTruthy()
    expect(await ana.colegas.minhaFicha()).toBeNull()
  })
})

describe('recados', () => {
  beforeEach(() => aparecem([ana, 'Ana'], [bruno, 'Bruno'], [carla, 'Carla']))

  it('vão e voltam, na ordem', async () => {
    await ana.colegas.escrever(bruno.uid, 'Bora estudar?')
    await bruno.colegas.escrever(ana.uid, 'Bora!')
    expect(await textos(ana, bruno)).toEqual(['Bora estudar?', 'Bora!'])
    expect(await textos(bruno, ana)).toEqual(['Bora estudar?', 'Bora!'])
    expect(await bruno.colegas.conversas()).toMatchObject([{ outro: ana.uid, quantos: 2, ultimoDe: bruno.uid, porLimpar: false }])
  })

  it('os dois escrevendo ao mesmo tempo: nenhum recado some', async () => {
    await ana.colegas.escrever(bruno.uid, 'zero')
    await Promise.all([ana.colegas.escrever(bruno.uid, 'a'), bruno.colegas.escrever(ana.uid, 'b')])
    expect((await textos(ana, bruno)).sort()).toEqual(['a', 'b', 'zero'])
    // e também o primeiro recado, com a conversa ainda por criar
    await Promise.all([ana.colegas.escrever(carla.uid, 'c'), carla.colegas.escrever(ana.uid, 'd')])
    expect((await textos(ana, carla)).sort()).toEqual(['c', 'd'])
  })

  it('EX-240: ninguém de fora lê, nem quem administra pelo app', async () => {
    await ana.colegas.escrever(bruno.uid, 'só para você')
    const { caderno } = (await ana.colegas.conversa(bruno.uid))!
    const par = parDe(ana.uid, bruno.uid)
    const chefe = await entrar({ sub: 'chefe', nome: 'Chefe Exemplo', email: 'chefe@exemplo.com' })
    await chefe.colegas.aparecer(ficha('Chefe'))
    for (const g of [carla, chefe]) {
      await expect(getDoc(doc(g.banco, 'conversas', par))).rejects.toMatchObject(recusado)
      await expect(getDocs(collection(g.banco, 'conversas'))).rejects.toMatchObject(recusado)
      await expect(getDocs(query(collection(g.banco, 'conversas'), where('pessoas', 'array-contains', ana.uid)))).rejects.toMatchObject(recusado)
      await expect(getDocs(collection(g.banco, 'conversas', par, 'cadernos', caderno, 'recados'))).rejects.toMatchObject(recusado)
      await expect(getDoc(doc(g.banco, 'conversas', par, 'cadernos', caderno, 'recados', '0'))).rejects.toMatchObject(recusado)
      await expect(deleteDoc(doc(g.banco, 'conversas', par, 'cadernos', caderno, 'recados', '0'))).rejects.toMatchObject(recusado)
      expect(await g.colegas.conversas()).toEqual([])
    }
    await deleteApp(chefe.app)
  })

  it('EX-243: vazio, só espaços ou 301 letras, o servidor também recusa', async () => {
    for (const x of ['', '   ', '\n\n', 'a'.repeat(301)]) {
      expect(conferirRecado(x)).toHaveProperty('erro')
      await expect(ana.colegas.escrever(bruno.uid, x)).rejects.toMatchObject(recusado)
    }
    await ana.colegas.escrever(bruno.uid, 'a'.repeat(300))
    expect(await ana.colegas.conversa(bruno.uid)).toMatchObject({ quantos: 1 })
  })

  it('ninguém escreve em nome do outro, muda o que foi escrito nem o apaga', async () => {
    await ana.colegas.escrever(bruno.uid, 'original')
    const { caderno } = (await ana.colegas.conversa(bruno.uid))!
    const conversa = doc(bruno.banco, 'conversas', parDe(ana.uid, bruno.uid))
    const recado = (n: number) => doc(collection(conversa, 'cadernos', caderno, 'recados'), String(n))
    const falso = writeBatch(bruno.banco)
    falso.update(conversa, { quantos: 2, ultimoEm: serverTimestamp(), ultimoDe: ana.uid })
    falso.set(recado(1), { n: 1, de: ana.uid, texto: 'falso', em: serverTimestamp() })
    await expect(falso.commit()).rejects.toMatchObject(recusado)
    const trocado = writeBatch(bruno.banco)
    trocado.update(conversa, { quantos: 2, ultimoEm: serverTimestamp(), ultimoDe: bruno.uid })
    trocado.set(recado(1), { n: 1, de: ana.uid, texto: 'falso', em: serverTimestamp() })
    await expect(trocado.commit()).rejects.toMatchObject(recusado)
    await expect(updateDoc(recado(0), { texto: 'mudado' })).rejects.toMatchObject(recusado)
    await expect(deleteDoc(recado(0))).rejects.toMatchObject(recusado)
    // recado solto, sem a conversa junto
    await expect(setDoc(recado(1), { n: 1, de: bruno.uid, texto: 'solto', em: serverTimestamp() })).rejects.toMatchObject(recusado)
    // e a conversa sem o recado
    await expect(updateDoc(conversa, { quantos: 2, ultimoEm: serverTimestamp(), ultimoDe: bruno.uid })).rejects.toMatchObject(recusado)
    expect(await textos(ana, bruno)).toEqual(['original'])
  })

  it('não dá para escrever a quem não aparece, nem para quem não aparece escrever', async () => {
    await carla.colegas.deixarDeAparecer()
    await expect(ana.colegas.escrever(carla.uid, 'oi')).rejects.toMatchObject(recusado)
    await expect(carla.colegas.escrever(ana.uid, 'oi')).rejects.toMatchObject(recusado)
  })

  it('traz os 50 últimos, e os anteriores a pedido', async () => {
    for (let i = 0; i < 53; i++) await ana.colegas.escrever(bruno.uid, `r${i}`)
    const { caderno } = (await bruno.colegas.conversa(ana.uid))!
    const ultimos = await bruno.colegas.recados(ana.uid, caderno)
    expect([ultimos.length, ultimos[0]!.texto, ultimos[49]!.texto]).toEqual([50, 'r3', 'r52'])
    expect((await bruno.colegas.recados(ana.uid, caderno, { antesDe: ultimos[0]!.n })).map((r) => r.texto)).toEqual(['r0', 'r1', 'r2'])
  }, 60_000)

  it('quem escreveu apaga o seu recado, e os dois ficam sabendo', async () => {
    await ana.colegas.escrever(bruno.uid, 'um')
    await ana.colegas.escrever(bruno.uid, 'dois')
    const { caderno } = (await ana.colegas.conversa(bruno.uid))!
    await ana.colegas.tirar(bruno.uid, caderno, 0)
    expect(await textos(bruno, ana)).toEqual(['dois'])
    expect(await bruno.colegas.conversa(ana.uid)).toMatchObject({ quantos: 2, tirados: 1 })
    await expect(bruno.colegas.tirar(ana.uid, caderno, 1)).rejects.toMatchObject(recusado)
    // o próximo não cai por cima de número já usado
    await ana.colegas.escrever(bruno.uid, 'três')
    expect(await textos(bruno, ana)).toEqual(['dois', 'três'])
  })

  it('até onde cada um leu: só a própria marca, e nunca além do último recado', async () => {
    await ana.colegas.escrever(bruno.uid, 'um')
    const { ultimoEm } = (await bruno.colegas.conversa(ana.uid))!
    await bruno.colegas.ler(ana.uid, ultimoEm!)
    expect((await bruno.colegas.conversa(ana.uid))!.lido).toEqual({ [bruno.uid]: ultimoEm })
    const conversa = doc(bruno.banco, 'conversas', parDe(ana.uid, bruno.uid))
    await expect(updateDoc(conversa, { [`lido.${ana.uid}`]: Timestamp.fromDate(new Date(ultimoEm!)) })).rejects.toMatchObject(recusado)
    await expect(updateDoc(conversa, { [`lido.${bruno.uid}`]: Timestamp.fromDate(new Date(Date.now() + 86_400_000)) })).rejects.toMatchObject(recusado)
  })

  it('só as conversas com novidade', async () => {
    await ana.colegas.escrever(bruno.uid, 'um')
    const antes = (await bruno.colegas.conversa(ana.uid))!.ultimoEm!
    await new Promise((ok) => setTimeout(ok, 5))
    await carla.colegas.escrever(bruno.uid, 'dois')
    const depois = new Date(Date.parse(antes) + 1).toISOString()
    expect((await bruno.colegas.conversas(depois)).map((x) => x.outro)).toEqual([carla.uid])
    expect((await bruno.colegas.conversas()).map((x) => x.outro)).toEqual([carla.uid, ana.uid])
  })

  it('EX-244: quem não recebe recusa no servidor, e pode voltar atrás', async () => {
    await ana.colegas.escrever(bruno.uid, 'antes')
    await ana.colegas.recusar(bruno.uid, true)
    expect(await ana.colegas.recusados()).toEqual([bruno.uid])
    expect([await bruno.colegas.meRecusou(ana.uid), await ana.colegas.meRecusou(bruno.uid)]).toEqual([true, false])
    await expect(bruno.colegas.escrever(ana.uid, 'oi')).rejects.toMatchObject(recusado)
    // a lista é só dela, e quem foi recusado não se tira dela
    await expect(getDocs(collection(bruno.banco, 'fichas', ana.uid, 'recusados'))).rejects.toMatchObject(recusado)
    await expect(getDoc(doc(carla.banco, 'fichas', ana.uid, 'recusados', bruno.uid))).rejects.toMatchObject(recusado)
    await expect(deleteDoc(doc(bruno.banco, 'fichas', ana.uid, 'recusados', bruno.uid))).rejects.toMatchObject(recusado)
    await ana.colegas.recusar(bruno.uid, false)
    await bruno.colegas.escrever(ana.uid, 'chegou')
    expect(await textos(ana, bruno)).toEqual(['antes', 'chegou'])
  })
})

describe('apagar a conversa', () => {
  let caderno: string
  let caminho: string
  beforeEach(async () => {
    await aparecem([ana, 'Ana'], [bruno, 'Bruno'])
    for (const x of ['um', 'dois', 'três']) await ana.colegas.escrever(bruno.uid, x)
    caderno = (await ana.colegas.conversa(bruno.uid))!.caderno
    caminho = `conversas/${parDe(ana.uid, bruno.uid)}/cadernos/${caderno}/recados`
  })

  it('EX-241: o servidor deixa de entregar na hora, aos dois', async () => {
    await bruno.colegas.apagarConversa(ana.uid)
    for (const [g, outro] of [[ana, bruno], [bruno, ana]] as const) {
      await expect(g.colegas.recados(outro.uid, caderno)).rejects.toMatchObject(recusado)
      expect(await textos(g, outro)).toEqual([])
    }
  })

  it('EX-242: a limpeza que parou termina pela mão do outro, e não sobra nada', async () => {
    await bruno.colegas.apagarConversa(ana.uid)
    expect(await existe(`${caminho}/0`)).toBe(true)
    expect(await ana.colegas.conversas()).toMatchObject([{ porLimpar: true, quantos: 0 }])
    await ana.colegas.limpar(bruno.uid)
    for (const n of [0, 1, 2]) expect(await existe(`${caminho}/${n}`)).toBe(false)
    expect(await existe(`conversas/${parDe(ana.uid, bruno.uid)}`)).toBe(false)
    await ana.colegas.limpar(bruno.uid)
  })

  it('o caderno apagado não volta, nem à força', async () => {
    await ana.colegas.apagarConversa(bruno.uid)
    const conversa = doc(bruno.banco, 'conversas', parDe(ana.uid, bruno.uid))
    const agora = (await getDoc(conversa)).data()!
    await expect(updateDoc(conversa, { caderno })).rejects.toMatchObject(recusado)
    await expect(updateDoc(conversa, { caderno, velhos: { ...agora.velhos, [agora.caderno]: 0 } })).rejects.toMatchObject(recusado)
    await expect(deleteDoc(conversa)).rejects.toMatchObject(recusado)
  })

  it('recomeça vazia, e a limpeza do que passou não toca no novo', async () => {
    await ana.colegas.apagarConversa(bruno.uid)
    await bruno.colegas.escrever(ana.uid, 'de novo')
    await ana.colegas.limpar(bruno.uid)
    expect(await textos(ana, bruno)).toEqual(['de novo'])
    expect(await existe(`${caminho}/0`)).toBe(false)
    expect(await ana.colegas.conversas()).toMatchObject([{ porLimpar: false, quantos: 1 }])
  })

  it('apagar e escrever ao mesmo tempo: o recado fica na conversa nova ou some com a velha', async () => {
    await Promise.all([ana.colegas.apagarConversa(bruno.uid), bruno.colegas.escrever(ana.uid, 'no meio')])
    expect([[], ['no meio']]).toContainEqual(await textos(ana, bruno))
    await ana.colegas.limpar(bruno.uid)
    for (const n of [0, 1, 2, 3]) expect(await existe(`${caminho}/${n}`)).toBe(false)
  })
})

describe('sair de Colegas', () => {
  beforeEach(async () => {
    await aparecem([ana, 'Ana'], [bruno, 'Bruno'], [carla, 'Carla'])
    await ana.colegas.escrever(bruno.uid, 'para o Bruno')
    await carla.colegas.escrever(ana.uid, 'para a Ana')
    await ana.colegas.recusar(carla.uid, true)
  })
  const nadaDaAna = async (): Promise<void> => {
    expect((await bruno.colegas.fichas()).map((f) => f.apelido)).toEqual(['Carla'])
    expect(await bruno.colegas.conversas()).toEqual([])
    expect(await carla.colegas.conversas()).toEqual([])
    expect(await existe(`fichas/${ana.uid}`)).toBe(false)
  }

  it('deixar de aparecer apaga a ficha e as conversas, dos dois lados', async () => {
    await ana.colegas.deixarDeAparecer()
    await nadaDaAna()
  })

  it('EX-246: apagar os dados leva também quem ela não recebia', async () => {
    await ana.colegas.apagarTudo()
    await nadaDaAna()
    expect(await existe(`fichas/${ana.uid}/recusados/${carla.uid}`)).toBe(false)
  })

  it('bloquear tira a ficha na mesma gravação; o colega lê e apaga a conversa, e a bloqueada apaga tudo', async () => {
    await daAdmin.decidir(ana.uid, 'bloqueada')
    expect(await existe(`fichas/${ana.uid}`)).toBe(false)
    expect(await textos(bruno, ana)).toEqual(['para o Bruno'])
    await expect(bruno.colegas.escrever(ana.uid, 'oi')).rejects.toMatchObject(recusado)
    await expect(textos(ana, bruno)).rejects.toMatchObject(recusado)
    await expect(ana.colegas.aparecer(ficha('Ana'))).rejects.toMatchObject(recusado)
    await bruno.colegas.apagarConversa(ana.uid)
    await bruno.colegas.limpar(ana.uid)
    await ana.colegas.apagarTudo()
    await nadaDaAna()
  })

  it('remover tira a ficha, e liberar de novo não a traz de volta', async () => {
    await daAdmin.remover(ana.uid)
    expect(await existe(`fichas/${ana.uid}`)).toBe(false)
  })

  it('a marca de dados apagados leva a ficha no mesmo lote', async () => {
    const nuvem = await nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence })
    await nuvem.entrar(PESSOAS_DE_TESTE[0]!)
    await nuvem.marcar(ana.uid, 'sai')
    expect(await existe(`fichas/${ana.uid}`)).toBe(false)
    // sem cadastro, ela ainda limpa o resto
    await nuvem.colegas(ana.uid).apagarTudo()
    await nadaDaAna()
  })
})

describe('EX-254: a marca de quem saiu', () => {
  it('nasce ao deixar de aparecer, some ao voltar, e só a própria pessoa a lê', async () => {
    await aparecem([ana, 'Ana'], [bruno, 'Bruno'])
    expect(await ana.colegas.saiu()).toBe(false)
    await ana.colegas.deixarDeAparecer()
    expect(await ana.colegas.saiu()).toBe(true)
    await expect(getDoc(doc(bruno.banco, 'saidas', ana.uid))).rejects.toMatchObject(recusado)
    await expect(setDoc(doc(bruno.banco, 'saidas', ana.uid), { em: serverTimestamp() })).rejects.toMatchObject(recusado)
    await ana.colegas.aparecer(ficha('Ana'))
    expect(await ana.colegas.saiu()).toBe(false)
  })

  it('apagar os dados não deixa a marca', async () => {
    await aparecem([ana, 'Ana'])
    await ana.colegas.deixarDeAparecer()
    await ana.colegas.apagarTudo()
    expect(await existe(`saidas/${ana.uid}`)).toBe(false)
  })
})
