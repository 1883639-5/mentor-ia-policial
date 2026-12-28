// Subir edital (seção 8): o concurso da pessoa em dois aparelhos. Sessões e bancos de verdade; só a nuvem e o relógio são de mentira.
import { carregarSqlite, MIGRACOES } from '@pf/database/web'
import { CANAIS, INTERNOS, type PerfisVisao, type Resposta } from '@pf/servicos'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { criarSincronizador, type Abertura, type Sincronizador } from '../src/nuvem/sincronizador'
import { criarSessao, type Sessao } from '../src/worker/sessao'
import { armazemFalso } from './apoio/armazem-falso'
import { editalDaPessoa, rascunhoPronto } from './apoio/edital-da-pessoa'
import { nuvemFalsa, relogioFalso } from './apoio/nuvem-falsa'

const motor = await carregarSqlite()
let relogio: ReturnType<typeof relogioFalso>
let nuvem: ReturnType<typeof nuvemFalsa>
let fechar: (() => Promise<void>)[]

beforeEach(() => {
  relogio = relogioFalso()
  nuvem = nuvemFalsa(relogio.agora)
  fechar = []
})
afterEach(async () => {
  for (const f of fechar) await f().catch(() => undefined)
})

async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}

function aparelho(id: string) {
  const guardado = new Map<string, Uint8Array>()
  let sinc!: Sincronizador
  const s: Sessao = criarSessao({ conta: 'local', armazem: armazemFalso(guardado), motor, avisar: (e) => void (e === 'mudou' && sinc.mudou()), agora: relogio.agora })
  sinc = criarSincronizador({
    uid: 'uid-1',
    depois: null,
    aparelho: { id, nome: id },
    registros: nuvem.registros,
    worker: s,
    migracaoDoApp: MIGRACOES.at(-1)!.nome,
    agora: relogio.agora,
    esperar: relogio.esperar,
    aoMudar: () => undefined,
    aoPerderAVez: () => undefined,
    aoReabrir: () => undefined
  })
  const perfis = () => valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))
  const meus = async () => (await perfis()).disponiveis.filter((p) => p.daPessoa).map((p) => p.cargo)
  fechar.push(async () => {
    await sinc.parar({ liberar: false })
    await s.encerrar()
  })
  return {
    s,
    sinc,
    perfis,
    meus,
    async preparar(comServidor = true): Promise<Abertura> {
      await s.encerrar()
      return sinc.preparar({ comServidor, tomar: true })
    },
    /** Como a página faz: confere a nuvem com o banco fechado e abre. */
    async abrir(comServidor = true): Promise<void> {
      expect(await this.preparar(comServidor)).toEqual({ tipo: 'abrir' })
      expect(await s.iniciar()).toEqual({ fase: 'pronto' })
      sinc.comecar((await perfis()).ativo)
    },
    async criar(cargo: string, evitar: string[] = []): Promise<string> {
      await valor(s.chamar(INTERNOS.rascunhoGravar, [rascunhoPronto(cargo)]))
      return (await valor<{ id: string }>(s.chamar(INTERNOS.proprioCriar, [editalDaPessoa(cargo), evitar]))).id
    },
    trocar: (c: string) => valor(s.chamar(CANAIS.perfilTrocar, [c])),
    excluir: () => valor(s.chamar(INTERNOS.proprioExcluir, [])),
    estudar: () => valor(s.chamar(CANAIS.tempoRegistrar, [{ disciplinaId: 'm1', duracaoMin: 30, iniciadaEm: relogio.agora() }])),
    async enviar(): Promise<void> {
      expect(await sinc.enviarTudo()).toBe(true)
    }
  }
}

/** Os dois aparelhos em dia, com o concurso "A" aberto nos dois. */
async function comOMesmoConcurso() {
  const [casa, note] = [aparelho('casa'), aparelho('note')]
  await casa.abrir()
  await casa.trocar('prf')
  await casa.trocar(await casa.criar('A'))
  await casa.enviar()
  await note.abrir()
  await note.trocar('prf')
  await note.trocar('meu-1')
  expect(await note.meus()).toEqual(['A'])
  await note.enviar()
  return { casa, note }
}

describe('backup em arquivo (SPEC 6.35)', () => {
  it('carregado num aparelho, desce no outro; a cópia guardada desfaz em cada concurso', async () => {
    const casa = aparelho('casa')
    await casa.abrir()
    await casa.trocar('prf')
    await casa.trocar(await casa.criar('A'))
    await casa.estudar()
    const { arquivo } = await casa.s.montarBackup('1.11.0')
    const dias = async (a: typeof casa) => (await a.perfis()).disponiveis.filter((p) => ['prf', 'meu-1'].includes(p.id)).map((p) => p.diasDeEstudo)

    relogio.dormir(26 * 3600)
    await casa.estudar()
    await casa.trocar('prf')
    await valor(casa.s.chamar(CANAIS.tempoRegistrar, [{ disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: relogio.agora() }]))
    await casa.enviar()
    expect(await dias(casa)).toEqual([1, 2])

    expect(await casa.s.trocarPorBackup(arquivo, '1.11.0', [], ['prf', 'meu-1'])).toEqual({ trocados: 2, comCopia: 2 })
    await casa.abrir()
    expect(await dias(casa)).toEqual([0, 1])
    await casa.enviar()
    expect(Object.keys(casa.sinc.guardadas()).sort()).toEqual(['meu-1', 'prf'])

    const note = aparelho('note')
    await note.abrir()
    expect(await dias(note)).toEqual([0, 1])
    for (const [c, esperado] of [['prf', [1, 1]], ['meu-1', [1, 2]]] as const) {
      await note.sinc.voltarCopia(c)
      await note.abrir()
      expect(await dias(note)).toEqual(esperado)
    }
  })
})

describe('EX-197', () => {
  it('excluir num aparelho: o outro recebe, não envia de volta e abre o usado antes; a vaga aceita um novo nos dois', async () => {
    const { casa, note } = await comOMesmoConcurso()
    await casa.abrir()
    await casa.excluir()
    await casa.enviar()

    await note.abrir()
    expect(await note.perfis()).toMatchObject({ ativo: 'prf', disponiveis: { length: 4 } })
    expect((await note.s.estados())['meu-1']).toMatchObject({ sujo: false })
    const antes = nuvem.concurso('meu-1')!.atual.versao
    await note.enviar()
    expect(nuvem.concurso('meu-1')!.atual.versao).toBe(antes)

    expect(await note.criar('B')).toBe('meu-1')
    await note.enviar()
    await casa.abrir()
    expect(await casa.meus()).toEqual(['B'])
    await casa.trocar('meu-1')
    await casa.excluir()
    expect(await casa.criar('C')).toBe('meu-1')
    await casa.enviar()
    await note.abrir()
    expect(await note.meus()).toEqual(['C'])
  })

  it('aparelho novo não abre a vaga vazia que foi a última enviada', async () => {
    const casa = aparelho('casa')
    await casa.abrir()
    await casa.trocar('prf')
    await valor(casa.s.chamar(CANAIS.configSalvar, [{ nome: 'Fulano' }]))
    await casa.trocar(await casa.criar('A'))
    await casa.enviar()
    await casa.excluir()
    await casa.enviar()
    expect(nuvem.registro()!.ultimo).toBe('meu-1')
    const note = aparelho('note')
    await note.abrir()
    expect((await note.perfis()).ativo).toBe('prf')
  })
})

describe('choque entre os dois', () => {
  it('os dois criam na mesma vaga sem internet: a escolha diz os dois nomes, e o outro vira a cópia guardada', async () => {
    const [casa, note] = [aparelho('casa'), aparelho('note')]
    await note.abrir()
    await note.abrir(false)
    await note.criar('B')
    await casa.abrir()
    await casa.criar('A')
    await casa.enviar()
    expect(await note.preparar()).toMatchObject({ tipo: 'escolher', concurso: 'meu-1', aqui: { nome: 'B' }, nuvem: { nome: 'A' } })
    await note.sinc.escolher('meu-1', 'nuvem')
    expect(nuvem.concurso('meu-1')!.guardada).toMatchObject({ nome: 'note' })
    await note.abrir()
    expect(await note.meus()).toEqual(['A'])
  })

  it('um exclui e o outro estuda: a escolha diz qual lado foi excluído', async () => {
    const { casa, note } = await comOMesmoConcurso()
    await casa.abrir()
    await casa.excluir()
    await casa.enviar()
    await note.abrir(false)
    await note.estudar()
    expect(await note.preparar()).toMatchObject({ tipo: 'escolher', concurso: 'meu-1', aqui: { nome: 'A', so: { estudos: [{ minutos: 30 }] } }, nuvem: { nome: null } })
    await note.sinc.escolher('meu-1', 'aqui')
    await note.abrir()
    expect(await note.meus()).toEqual(['A'])
  })

  it('os dois excluem: não há o que escolher', async () => {
    const { casa, note } = await comOMesmoConcurso()
    await casa.abrir()
    await casa.excluir()
    await casa.enviar()
    await note.abrir(false)
    await note.excluir()
    await note.abrir()
    expect(await note.perfis()).toMatchObject({ ativo: 'prf', disponiveis: { length: 4 } })
  })

  it('concurso do app não leva nome: a página já o conhece', async () => {
    const [casa, note] = [aparelho('casa'), aparelho('note')]
    const registrar = (a: typeof casa) => valor(a.s.chamar(CANAIS.tempoRegistrar, [{ disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: relogio.agora() }]))
    await casa.abrir()
    await casa.enviar()
    await registrar(casa)
    await casa.enviar()
    await note.abrir()
    await note.abrir(false)
    await registrar(note)
    await casa.abrir()
    await registrar(casa)
    await casa.enviar()
    const a = await note.preparar()
    expect(a).toMatchObject({ tipo: 'escolher', concurso: 'pf-agente' })
    expect('nome' in (a as Extract<Abertura, { tipo: 'escolher' }>).aqui).toBe(false)
  })
})

it('vaga da nuvem que não desceu para este aparelho aparece em naNuvem, para não ser usada', async () => {
  const [casa, note] = [aparelho('casa'), aparelho('note')]
  await note.abrir()
  await note.enviar()
  expect(note.sinc.naNuvem()).toEqual([])
  await casa.abrir()
  await casa.criar('A')
  await casa.enviar()
  // o aparelho já estava aberto: a conferência descobre, e pede para reabrir
  await note.s.iniciar()
  expect(nuvem.registro()!.concursos).toHaveProperty('meu-1')
  nuvem.antes((op) => {
    if (op === 'lerParte') throw new Error('sem rede')
  })
  await note.preparar()
  expect(note.sinc.naNuvem()).toEqual(['meu-1'])
  expect(Object.keys(await note.s.estados())).not.toContain('meu-1')
  nuvem.normal()
})
