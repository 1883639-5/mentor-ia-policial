// Os baralhos do Anki no Firestore (SPEC 6.36), com dois aparelhos da mesma pessoa: rode com `pnpm regras:web`.
import { inMemoryPersistence } from 'firebase/auth'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { semear } from '../scripts/semear.mjs'
import { nuvemDoFirebase } from '../src/acesso/firebase'
import { PESSOAS_DE_TESTE } from '../src/acesso/pessoas-de-teste'
import type { ItemDoBaralho } from '../src/worker/baralho-local'
import { servidorParado, servidorQueAtrasa } from './apoio'

const c = { apiKey: 'chave-inventada', authDomain: 'demo-delogocon.firebaseapp.com', projectId: 'demo-delogocon', appId: '1:000:web:000' }
const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-delogocon/databases/(default)/documents'
const dona = { Authorization: 'Bearer owner' }
type Opcoes = NonNullable<Parameters<typeof nuvemDoFirebase>[1]>
type Nuvem = Awaited<ReturnType<typeof nuvemDoFirebase>>

let uid: string
async function abrir(opcoes: Opcoes = {}): Promise<Nuvem> {
  const nuvem = await nuvemDoFirebase(c, { emulador: true, persistencia: inMemoryPersistence, ...opcoes })
  ;({ uid } = await nuvem.entrar(PESSOAS_DE_TESTE[0]!))
  return nuvem
}

let emCasa: Nuvem
let noNote: Nuvem
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => undefined)
  emCasa = await abrir()
  noNote = await abrir()
})
beforeEach(async () => {
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-delogocon/databases/(default)/documents', { method: 'DELETE', headers: dona })
  await semear()
})
afterAll(() => vi.unstubAllGlobals())

const item = (id: string, vagas: number[] = [0], em = '2026-12-28T13:00:00.000Z'): ItemDoBaralho => ({
  id,
  concurso: 'pf-agente',
  nome: 'Baralho inventado',
  bytes: 1234,
  partesDeTexto: 1,
  partes: vagas.map((vaga) => ({ vaga, sha256: `sha-${vaga}` })),
  pronto: false,
  em
})

describe('o índice', () => {
  it('sem baralhos, ler dá []; o que se grava volta igual no outro aparelho', async () => {
    expect(await emCasa.baralhos.ler(uid)).toEqual([])
    const lista = [item('01a2-b', [0, 5, 69]), item('01a2-a', [])]
    expect(await emCasa.baralhos.trocar(uid, null, () => lista)).toEqual(lista)
    const lidos = await noNote.baralhos.ler(uid)
    expect(lidos.sort((a, b) => b.id.localeCompare(a.id))).toEqual(lista)
    const cru = (await (await fetch(`${DOCUMENTOS}/baralhos/${uid}`, { headers: dona })).json()) as { fields: { itens: { mapValue: { fields: Record<string, { mapValue: { fields: object } }> } } } }
    expect(Object.keys(cru.fields.itens.mapValue.fields['01a2-b']!.mapValue.fields)).not.toContain('id')
  })

  it('`mudar` recebe o que está lá; null não grava e devolve o que já havia; [] esvazia', async () => {
    await emCasa.baralhos.trocar(uid, null, () => [item('um')])
    expect(await noNote.baralhos.trocar(uid, null, () => null)).toEqual([item('um')])
    expect(await noNote.baralhos.trocar(uid, null, (x) => [...x, item('dois', [1])])).toEqual([item('um'), item('dois', [1])])
    expect(await emCasa.baralhos.trocar(uid, null, () => [])).toEqual([])
    expect(await noNote.baralhos.ler(uid)).toEqual([])
  })

  it('dois aparelhos ao mesmo tempo: os dois baralhos ficam', async () => {
    await Promise.all([emCasa.baralhos.trocar(uid, null, (x) => [...x, item('um')]), noNote.baralhos.trocar(uid, null, (x) => [...x, item('dois')])])
    expect((await emCasa.baralhos.ler(uid)).map((i) => i.id).sort()).toEqual(['dois', 'um'])
  })
})

describe('as vagas', () => {
  it('vai e volta idêntica, no tamanho do limite; apagada, rejeita', async () => {
    await emCasa.baralhos.trocar(uid, null, () => [item('um')])
    const dados = new Uint8Array(921_600).map((_, i) => (i * 31) % 251)
    // só grava, e só apaga, o que o índice permite
    expect(await emCasa.baralhos.gravarVaga(uid, 69, dados, item('um'))).toBe(false)
    await emCasa.baralhos.trocar(uid, null, () => [item('um', [69])])
    expect(await emCasa.baralhos.gravarVaga(uid, 69, dados, item('um'))).toBe(true)
    expect(Buffer.from(await noNote.baralhos.lerVaga(uid, 69)).equals(Buffer.from(dados))).toBe(true)
    await emCasa.baralhos.apagarVagas(uid, [69])
    expect((await noNote.baralhos.lerVaga(uid, 69)).length).toBe(921_600)
    await emCasa.baralhos.trocar(uid, null, () => [])
    await emCasa.baralhos.apagarVagas(uid, [69, 3]) // a 3 nunca existiu
    await emCasa.baralhos.apagarVagas(uid, [])
    await expect(noNote.baralhos.lerVaga(uid, 69)).rejects.toMatchObject({ name: 'ErroDaNuvem', codigo: 'recusado' })
  })
  it('de um baralho removido, trocado ou já pronto, não grava: a vaga pode ser de outro', async () => {
    const gravar = (dono: ItemDoBaralho) => emCasa.baralhos.gravarVaga(uid, 0, new Uint8Array([9]), dono)
    expect(await gravar(item('um'))).toBe(false) // sem índice
    await noNote.baralhos.trocar(uid, null, () => [item('dois')])
    expect(await noNote.baralhos.gravarVaga(uid, 0, new Uint8Array([1]), item('dois'))).toBe(true)
    expect(await gravar(item('um'))).toBe(false)
    expect(await gravar(item('dois', [0], '2026-12-28T12:00:00.000Z'))).toBe(false)
    await noNote.baralhos.trocar(uid, null, () => [{ ...item('dois'), pronto: true }])
    expect(await gravar(item('dois'))).toBe(false)
    expect([...(await emCasa.baralhos.lerVaga(uid, 0))]).toEqual([1])
  })
  it('a gravação que passou do prazo e chega depois de o baralho sair não cai por cima de outro', async () => {
    await emCasa.baralhos.trocar(uid, null, () => [item('um')])
    const lento = await servidorQueAtrasa()
    const atrasado = await abrir({ portaDoFirestore: lento.porta, prazos: { leitura: 2000, escrita: 1500, vaga: 1500 } })
    await expect(atrasado.baralhos.gravarVaga(uid, 0, new Uint8Array([9]), item('um'))).rejects.toMatchObject({ codigo: 'prazo-esgotado' })
    await noNote.baralhos.trocar(uid, null, () => [item('dois')])
    await noNote.baralhos.gravarVaga(uid, 0, new Uint8Array([1]), item('dois'))
    lento.soltar()
    await new Promise((ok) => setTimeout(ok, 1500))
    expect([...(await emCasa.baralhos.lerVaga(uid, 0))]).toEqual([1])
    await lento.cair()
  })
  it('parte que demora não segura o envio dos registros', async () => {
    await emCasa.baralhos.trocar(uid, null, () => [item('um')])
    await emCasa.registros.tomarVez(uid, { id: 'casa', nome: 'Casa' }, null)
    const lento = await servidorQueAtrasa()
    const { baralhos, registros } = await abrir({ portaDoFirestore: lento.porta, prazos: { leitura: 2000, escrita: 1500, vaga: 60_000 } })
    const parte = baralhos.gravarVaga(uid, 0, new Uint8Array([9]), item('um'))
    await vi.waitFor(() => expect(lento.gravacoes()).toBe(1), { timeout: 5000 })
    await registros.gravarParte(uid, 'casa', { concurso: 'pf-agente', conjunto: 'a', n: 0 }, new Uint8Array([1]))
    lento.soltar()
    expect(await parte).toBe(true)
    await lento.cair()
  })
})

describe('apagar meus dados', () => {
  const sobrou = async (caminho: string): Promise<unknown> => (await fetch(`${DOCUMENTOS}/${caminho}`, { headers: dona })).json()

  it('leva o índice e as vagas, e quem não sabe da marca não os traz de volta', async () => {
    await emCasa.baralhos.trocar(uid, null, () => [item('um', [0, 69])])
    for (const v of [0, 69]) await emCasa.baralhos.gravarVaga(uid, v, new Uint8Array([1]), item('um', [0, 69]))
    await emCasa.marcar(uid, 'fica')
    expect(await noNote.baralhos.gravarVaga(uid, 0, new Uint8Array([2]), item('um', [0, 69]))).toBe(false)
    await emCasa.limparPartes(uid, ['pf-agente'])
    expect(await emCasa.baralhos.ler(uid)).toEqual([])
    expect(await sobrou(`baralhos/${uid}/vagas`)).toEqual({})

    for (const depois of [null, '2026-01-01T00:00:00.000Z']) await expect(noNote.baralhos.trocar(uid, depois, () => [item('um')])).rejects.toMatchObject({ codigo: 'recusado' })
    const { em } = (await emCasa.marca(uid))!
    expect(await noNote.baralhos.trocar(uid, em, () => [item('um')])).toEqual([item('um')])
  })
  it('sem baralho nenhum, nada falha', async () => {
    await emCasa.marcar(uid, 'fica')
    await emCasa.limparPartes(uid, ['pf-agente'])
  })
})

it('servidor que não responde: tudo rejeita no prazo, e ler nunca diz []', async () => {
  const parado = await servidorParado()
  const { baralhos } = await abrir({ portaDoFirestore: parado.porta, prazos: { leitura: 300, escrita: 300, vaga: 300 } })
  const pedidos = [baralhos.ler(uid), baralhos.lerVaga(uid, 0), baralhos.trocar(uid, null, () => []), baralhos.gravarVaga(uid, 0, new Uint8Array(3), item('um')), baralhos.apagarVagas(uid, [0])]
  for (const r of await Promise.allSettled(pedidos)) expect(r).toMatchObject({ status: 'rejected', reason: { name: 'ErroDaNuvem', codigo: 'prazo-esgotado' } })
  await parado.cair()
})
