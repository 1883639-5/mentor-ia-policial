// Os registros no Firestore (SPEC 6.28), com dois computadores da mesma pessoa: rode com `pnpm regras:web`.
import { publicar, type ConcursoNaNuvem, type CopiaNaNuvem } from '@pf/core-engine'
import { inMemoryPersistence } from 'firebase/auth'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { semear } from '../scripts/semear.mjs'
import { nuvemDoFirebase } from '../src/acesso/firebase'
import { ErroDaNuvem } from '../src/acesso/nuvem'
import { PESSOAS_DE_TESTE } from '../src/acesso/pessoas-de-teste'
import { PerdeuAVez, type Registros } from '../src/nuvem/registros'
import { servidorForaDoAr, servidorParado, servidorQueAtrasa } from './apoio'

const c = { apiKey: 'chave-inventada', authDomain: 'demo-delogocon.firebaseapp.com', projectId: 'demo-delogocon', appId: '1:000:web:000' }
const ana = PESSOAS_DE_TESTE[0]!
const casa = { id: 'casa', nome: 'Chrome no Windows' }
const note = { id: 'note', nome: 'Edge no Windows' }
const ISO = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
const agora = '2026-12-22T17:30:00.000Z'

type Opcoes = NonNullable<Parameters<typeof nuvemDoFirebase>[1]>
async function abrir(opcoes: Opcoes = {}): Promise<{ registros: Registros; uid: string }> {
  const nuvem = await nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence, ...opcoes })
  const { uid } = await nuvem.entrar(ana)
  return { registros: nuvem.registros, uid }
}

let emCasa: Registros
let noNote: Registros
let uid: string
const zerar = () =>
  fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-delogocon/databases/(default)/documents', { method: 'DELETE', headers: { Authorization: 'Bearer owner' } })

beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => undefined)
  ;({ registros: emCasa, uid } = await abrir())
  ;({ registros: noNote } = await abrir())
})
beforeEach(async () => {
  await zerar()
  await semear()
})
afterAll(() => vi.unstubAllGlobals())

const copia: Omit<CopiaNaNuvem, 'versao'> = { conjunto: 'a', partes: 1, sha256: 'abc', migracao: '0015_x', alteradoEm: agora, salvoEm: '', nome: casa.nome }
const primeira = (x: ConcursoNaNuvem | null) => publicar(x, copia, { base: null, guardarAnterior: false, agora })

describe('a vez', () => {
  it('sem registros, ler dá null; tomar cria o documento e devolve o que está lá', async () => {
    expect(await emCasa.ler(uid)).toBeNull()
    const esperado = { vez: { aparelho: 'casa', nome: 'Chrome no Windows', desde: ISO, vistoEm: ISO }, ultimo: '', concursos: {} }
    expect(await emCasa.tomarVez(uid, casa, null)).toEqual(esperado)
    expect(await noNote.ler(uid)).toEqual(esperado)
  })

  it('renovar mexe só no sinal; quem a perdeu descobre com quem ela está', async () => {
    await emCasa.tomarVez(uid, casa, null)
    const antes = (await emCasa.ler(uid))!.vez!
    await emCasa.renovarVez(uid, 'casa')
    const depois = (await emCasa.ler(uid))!.vez!
    expect(depois.desde).toBe(antes.desde)
    expect(depois.vistoEm > antes.vistoEm).toBe(true)

    await noNote.tomarVez(uid, note, null)
    const erro = await emCasa.renovarVez(uid, 'casa').catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(PerdeuAVez)
    expect(erro).toMatchObject({ vez: { aparelho: 'note', nome: 'Edge no Windows', vistoEm: ISO } })
  })

  it('tomar de novo no mesmo computador continua a contar de quando ele abriu', async () => {
    await emCasa.tomarVez(uid, casa, null)
    const { desde } = (await emCasa.ler(uid))!.vez!
    await emCasa.tomarVez(uid, casa, null)
    expect((await emCasa.ler(uid))!.vez!.desde).toBe(desde)
  })

  it('liberar solta a própria vez, e não tira a do outro', async () => {
    await emCasa.liberarVez(uid, 'casa') // sem documento, não cria
    expect(await emCasa.ler(uid)).toBeNull()
    await noNote.tomarVez(uid, note, null)
    await emCasa.liberarVez(uid, 'casa')
    expect((await emCasa.ler(uid))!.vez).toMatchObject({ aparelho: 'note' })
    await noNote.liberarVez(uid, 'note')
    expect((await emCasa.ler(uid))!.vez).toBeNull()
  })
})

// SPEC 6.29: quem não sabe que os dados foram apagados não os traz de volta
describe('depois de apagar os registros', () => {
  it('só toma a vez quem leva a data da marca, que vai e volta sem perder os milissegundos', async () => {
    const nuvem = await nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence })
    await nuvem.entrar(ana)
    await emCasa.tomarVez(uid, casa, null)
    await nuvem.marcar(uid, 'fica')
    expect(await emCasa.ler(uid)).toBeNull()
    await expect(emCasa.renovarVez(uid, 'casa')).rejects.toBeInstanceOf(PerdeuAVez)
    for (const depois of [null, '2026-01-01T00:00:00.000Z']) await expect(emCasa.tomarVez(uid, casa, depois)).rejects.toMatchObject({ codigo: 'recusado' })
    const { em } = (await nuvem.marca(uid))!
    expect((await emCasa.tomarVez(uid, casa, em)).vez).toMatchObject({ aparelho: 'casa' })
    // e o que vem depois segue como sempre
    await emCasa.renovarVez(uid, 'casa')
    expect(await emCasa.trocar(uid, 'casa', 'prf', primeira)).not.toBeNull()
    // o outro aparelho, aberto desde antes, não traz de volta o que foi apagado, nem com a vez livre
    await expect(noNote.tomarVez(uid, note, null)).rejects.toMatchObject({ codigo: 'recusado' })
    await emCasa.liberarVez(uid, 'casa')
    await expect(noNote.tomarVez(uid, note, null)).rejects.toMatchObject({ codigo: 'recusado' })
    expect((await noNote.tomarVez(uid, note, em)).ultimo).toBe('prf')
    expect((await noNote.ler(uid))!.vez).toEqual({ aparelho: 'note', nome: 'Edge no Windows', desde: ISO, vistoEm: ISO })
  })
})

describe('partes', () => {
  const onde = { concurso: 'pf-agente', conjunto: 'a' as const, n: 0 }
  it('vai e volta idêntica, no tamanho do limite', async () => {
    await emCasa.tomarVez(uid, casa, null)
    const dados = new Uint8Array(921_600).map((_, i) => (i * 31) % 251)
    await emCasa.gravarParte(uid, 'casa', onde, dados)
    expect(Buffer.from(await noNote.lerParte(uid, onde)).equals(Buffer.from(dados))).toBe(true)
  })
  it('quem não está com a vez é recusado', async () => {
    await noNote.tomarVez(uid, note, null)
    await expect(emCasa.gravarParte(uid, 'casa', onde, new Uint8Array(3))).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'recusado' })
  })
  it('parte que não existe rejeita', async () => {
    await emCasa.tomarVez(uid, casa, null)
    await expect(emCasa.lerParte(uid, onde)).rejects.toBeInstanceOf(ErroDaNuvem)
  })
})

describe('trocar', () => {
  it('grava, marca o último concurso, renova a vez e devolve as datas em ISO', async () => {
    await emCasa.tomarVez(uid, casa, null)
    const antes = (await emCasa.ler(uid))!.vez!.vistoEm
    const esperado = { atual: { ...copia, versao: 1, salvoEm: ISO }, guardada: null, guardadaEm: null }
    expect(await emCasa.trocar(uid, 'casa', 'pf-agente', primeira)).toEqual(esperado)
    const r = (await noNote.ler(uid))!
    expect(r).toMatchObject({ ultimo: 'pf-agente', concursos: { 'pf-agente': esperado } })
    expect(r.vez!.vistoEm > antes).toBe(true)
    // o que já estava lá chega a `mudar`, volta igual e os outros concursos ficam
    await emCasa.trocar(uid, 'casa', 'prf', primeira)
    const salvoEm = r.concursos['pf-agente']!.atual.salvoEm
    await emCasa.trocar(uid, 'casa', 'pf-agente', (x) => publicar(x, { ...copia, conjunto: 'b' }, { base: 1, guardarAnterior: true, agora }))
    const { concursos } = (await noNote.ler(uid))!
    expect(Object.keys(concursos).sort()).toEqual(['pf-agente', 'prf'])
    expect(concursos['pf-agente']).toMatchObject({ atual: { versao: 2, conjunto: 'b' }, guardada: { versao: 1, conjunto: 'a', salvoEm }, guardadaEm: agora })
  })
  it('quem perdeu a vez não grava', async () => {
    await emCasa.tomarVez(uid, casa, null)
    await noNote.tomarVez(uid, note, null)
    await expect(emCasa.trocar(uid, 'casa', 'pf-agente', primeira)).rejects.toMatchObject({ name: 'PerdeuAVez', vez: { aparelho: 'note' } })
    expect((await noNote.ler(uid))!.concursos).toEqual({})
  })
  it('mudar que devolve null não grava nada', async () => {
    await emCasa.tomarVez(uid, casa, null)
    const antes = await emCasa.ler(uid)
    expect(await emCasa.trocar(uid, 'casa', 'pf-agente', () => null)).toBeNull()
    expect(await emCasa.ler(uid)).toEqual(antes)
  })
})

it('soltar a vez sem servidor é tentado uma vez só: uma tentativa atrasada soltaria a vez de quem entrou de novo', async () => {
  const fora = await servidorForaDoAr()
  const { registros } = await abrir({ portaDoFirestore: fora.porta, prazos: { leitura: 300, escrita: 6000 } })
  await expect(registros.liberarVez(uid, 'casa')).rejects.toMatchObject({ codigo: 'sem-resposta' })
  expect(fora.pedidos()).toBe(1)
  await fora.cair()
})

describe('servidor que aceita a conexão e não responde', () => {
  const prazos = { leitura: 300, escrita: 900 }
  const onde = { concurso: 'pf-agente', conjunto: 'a' as const, n: 0 }
  let parado: Awaited<ReturnType<typeof servidorParado>>
  let semResposta: Registros
  beforeAll(async () => {
    parado = await servidorParado()
    semResposta = (await abrir({ portaDoFirestore: parado.porta, prazos })).registros
    return () => parado.cair()
  })
  it.each<[string, 'leitura' | 'escrita', (r: Registros) => Promise<unknown>]>([
    ['ler', 'leitura', (r) => r.ler(uid)],
    ['tomarVez', 'escrita', (r) => r.tomarVez(uid, casa, null)],
    ['renovarVez', 'escrita', (r) => r.renovarVez(uid, 'casa')],
    ['liberarVez', 'escrita', (r) => r.liberarVez(uid, 'casa')],
    ['gravarParte', 'escrita', (r) => r.gravarParte(uid, 'casa', onde, new Uint8Array(3))],
    ['lerParte', 'escrita', (r) => r.lerParte(uid, onde)],
    ['trocar', 'escrita', (r) => r.trocar(uid, 'casa', 'pf-agente', primeira)]
  ])('%s rejeita no prazo, nunca responde vazio', async (_nome, tipo, fazer) => {
    const inicio = performance.now()
    const erro = await fazer(semResposta).catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ErroDaNuvem)
    expect(erro).toMatchObject({ codigo: 'prazo-esgotado' })
    expect(performance.now() - inicio).toBeGreaterThan(prazos[tipo] - 50)
    expect(performance.now() - inicio).toBeLessThan(prazos[tipo] + 300)
  })
})

describe('gravação que passou do prazo e ainda está a caminho', () => {
  const onde = { concurso: 'pf-agente', conjunto: 'a' as const, n: 0 }
  const velha = new Uint8Array([1])
  const nova = new Uint8Array([2])
  const umPouco = () => new Promise((ok) => setTimeout(ok, 500))
  let lento: Awaited<ReturnType<typeof servidorQueAtrasa>>
  let registros: Registros
  beforeEach(async () => {
    await emCasa.tomarVez(uid, casa, null)
    lento = await servidorQueAtrasa()
    registros = (await abrir({ portaDoFirestore: lento.porta, prazos: { leitura: 2000, escrita: 1500 } })).registros
    await expect(registros.gravarParte(uid, 'casa', onde, velha)).rejects.toMatchObject({ codigo: 'prazo-esgotado' })
    return () => lento.cair()
  })

  it('a tentativa seguinte espera por ela: a antiga nunca cai por cima da nova', async () => {
    setTimeout(lento.soltar, 300)
    await registros.gravarParte(uid, 'casa', onde, nova)
    await umPouco()
    expect(Array.from(await emCasa.lerParte(uid, onde))).toEqual([2])
  })
  it('a que desistiu enquanto esperava não sai depois', async () => {
    await expect(registros.gravarParte(uid, 'casa', onde, nova)).rejects.toMatchObject({ codigo: 'prazo-esgotado' })
    lento.soltar()
    await umPouco()
    expect(lento.gravacoes()).toBe(1)
    expect(Array.from(await emCasa.lerParte(uid, onde))).toEqual([1])
  })
})
