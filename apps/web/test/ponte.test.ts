// A ponte entre a página e o Worker, com uma porta falsa no lugar dele.
import { CANAIS, INTERNOS, type EstadoDaNuvem } from '@pf/servicos/canais'
import type { Colegas } from '@pf/servicos/canais'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import novidades from '../novidades.json'
import { criarPonte } from '../src/ponte'

type Pedido = { id: number; tipo: string; canal?: string; args?: unknown[] }

let pedidos: Pedido[]
let ouvintes: Record<string, (e: unknown) => void>
let recarregar: ReturnType<typeof vi.fn<() => void>>
let sair: ReturnType<typeof vi.fn<(mesmoAssim: boolean) => Promise<boolean>>>
const SALVO: EstadoDaNuvem = { fase: 'salvo', salvoEm: '2026-12-22T17:32:00.000Z', guardada: null }
const nuvem = { ler: vi.fn(() => SALVO), aoMudar: vi.fn(() => () => undefined), enviar: vi.fn(async () => undefined), voltarCopia: vi.fn(async () => undefined), antesDeCriar: vi.fn(async () => [] as string[]), soNaNuvem: vi.fn(async () => []), guardadas: vi.fn(() => ({})), guardarTudo: vi.fn(async () => true), reabrirCom: vi.fn(), avisoDaSaida: vi.fn(async () => null as string | null), envio: vi.fn() }
const instalacao = { ler: vi.fn(() => ({ fase: 'oferecida', plataforma: 'computador' }) as const), aoMudar: vi.fn(() => () => undefined), instalar: vi.fn(async () => undefined) }
const agenda = { pedirChave: vi.fn(async () => 'chave'), google: vi.fn(), endereco: 'https://exemplo.test' }
let ponte: ReturnType<typeof criarPonte>

const conta = { uid: 'uid-1', nome: 'Bruno Exemplo', email: 'bruno@exemplo.com', administrador: false }
const nova = (administrador = false) =>
  criarPonte(
    { postMessage: (m: Pedido) => void pedidos.push(m), addEventListener: (tipo: string, fn: (e: never) => void) => void (ouvintes[tipo] = fn as (e: unknown) => void) } as never,
    { conta: { ...conta, administrador }, sair, nuvem, instalacao, agenda, leitura: null, colegas: {} as Colegas, recarregar }
  )

beforeEach(() => {
  pedidos = []
  ouvintes = {}
  recarregar = vi.fn()
  sair = vi.fn(async () => true)
  vi.clearAllMocks()
  ponte = nova()
})

const chegar = (data: unknown): void => ouvintes['message']!({ data })
const responder = (p: Pedido, valor: unknown): void => chegar({ id: p.id, valor })

describe('chamadas', () => {
  it('cobre todos os canais', () => {
    for (const nome of Object.keys(CANAIS)) expect(ponte.api[nome as keyof typeof CANAIS]).toBeTypeOf('function')
  })

  it('respostas fora de ordem chegam a quem pediu', async () => {
    const a = ponte.api.configLer()
    const b = ponte.api.cardExcluir('c1')
    expect(pedidos.map(({ tipo, canal, args }) => ({ tipo, canal, args }))).toEqual([
      { tipo: 'chamar', canal: 'config:ler', args: [] },
      { tipo: 'chamar', canal: 'cards:excluir', args: ['c1'] }
    ])
    responder(pedidos[1]!, { ok: true, valor: 'b' })
    responder(pedidos[0]!, { ok: true, valor: 'a' })
    expect(await a).toEqual({ ok: true, valor: 'a' })
    expect(await b).toEqual({ ok: true, valor: 'b' })
  })

  it('erro do Worker num canal vira resposta de erro', async () => {
    const r = ponte.api.configLer()
    chegar({ id: pedidos[0]!.id, erro: 'quebrou' })
    expect(await r).toEqual({ ok: false, erro: 'quebrou' })
  })

  it('o baralho do Anki vai direto ao Worker, fora dos canais', async () => {
    const r = ponte.baralhoLocal.parteLocal('b1', 2, 'em')
    expect(pedidos[0]).toMatchObject({ tipo: 'parteLocal', args: ['b1', 2, 'em'] })
    responder(pedidos[0]!, new Uint8Array([7]))
    expect(await r).toEqual(new Uint8Array([7]))
    const imagem = ponte.api.baralhoAnki!.imagem('b1', 4)
    expect(pedidos[1]).toMatchObject({ tipo: 'imagem', args: ['b1', 4] })
    responder(pedidos[1]!, { dados: new Uint8Array([1, 2, 255]), mime: 'image/png' })
    expect(await imagem).toBe('data:image/png;base64,AQL/')
  })

  it('entregarDossie devolve o que mudou e rejeita com a mensagem se não gravar', async () => {
    const publicado = { arquivo: '{}', publicadoEm: '2026-12-10T12:00:00.000Z' }
    const a = ponte.entregarDossie('prf', publicado)
    expect(pedidos[0]).toMatchObject({ tipo: 'chamar', canal: INTERNOS.dossie, args: ['prf', publicado] })
    responder(pedidos[0]!, { ok: true, valor: { mudou: true } })
    expect(await a).toEqual({ mudou: true })
    const b = ponte.entregarDossie('prf', null)
    responder(pedidos[1]!, { ok: false, erro: 'o espaço acabou' })
    await expect(b).rejects.toThrow('o espaço acabou')
  })

  it('atualizacaoLer responde na página, com a versão do topo das novidades', async () => {
    const r = await ponte.api.atualizacaoLer()
    expect(pedidos).toHaveLength(0)
    expect(r).toMatchObject({ ok: true, valor: { versaoAtual: novidades[0]!.versao, estado: { fase: 'em-dia', procuradoEm: null } } })
    expect(r.ok && r.valor.versoes.map((v) => v.versao)).toEqual(novidades.map((v) => v.versao))
    expect(novidades.at(-1)!.versao).toBe('1.0.0') // a lista da web começa a própria contagem
  })

  it('diz o que a web não tem, e de quem é a conta', () => {
    expect(ponte.api.recursos).toEqual({
      materiais: false,
      pastas: false,
      abrirArquivo: false,
      atualizacao: false,
      fechaJanela: false,
      importarDossie: false,
      nuvem: true,
      agenda: true,
      extras: true,
      assuntos: true,
      detalhesCronograma: true,
      mural: true,
      bizuCheia: true,
      outroConcurso: false,
      backupEmArquivo: true,
      baralhoAnki: true,
      colegas: true,
      conta: { nome: 'Bruno Exemplo', email: 'bruno@exemplo.com' },
      administracao: false,
      prefixoLocal: 'uid-1/'
    })
    expect(nova(true).api.recursos.administracao).toBe(true)
  })

  it('contaSair sai sem passar pelo Worker', async () => {
    expect(await ponte.api.contaSair()).toEqual({ ok: true, valor: { saiu: true } })
    expect(sair).toHaveBeenCalledWith(false)
    sair.mockResolvedValueOnce(false)
    expect(await ponte.api.contaSair()).toEqual({ ok: true, valor: { saiu: false } })
    sair.mockResolvedValueOnce(false)
    nuvem.avisoDaSaida.mockResolvedValueOnce('O baralho ainda está indo.')
    expect(await ponte.api.contaSair()).toEqual({ ok: true, valor: { saiu: false, aviso: 'O baralho ainda está indo.' } })
    await ponte.api.contaSair(true)
    expect(sair).toHaveBeenLastCalledWith(true)
    expect(pedidos).toHaveLength(0)
    sair.mockRejectedValueOnce(new Error('não deu'))
    expect(await ponte.api.contaSair()).toEqual({ ok: false, erro: 'não deu' })
  })
})

describe('nuvem', () => {
  it('as telas leem e acompanham o estado, sem passar pelo Worker', () => {
    const fn = (): void => undefined
    expect(ponte.api.nuvemLer()).toEqual(SALVO)
    ponte.api.aoMudarNuvem(fn)
    expect(nuvem.aoMudar).toHaveBeenCalledWith(fn)
    expect(pedidos).toHaveLength(0)
  })

  it('enviar e voltar à cópia respondem como os canais, com a mensagem do erro', async () => {
    expect(await ponte.api.nuvemEnviar()).toEqual({ ok: true, valor: null })
    expect(await ponte.api.nuvemVoltarCopia()).toEqual({ ok: true, valor: null })
    nuvem.voltarCopia.mockRejectedValueOnce(new Error('sem rede'))
    expect(await ponte.api.nuvemVoltarCopia()).toEqual({ ok: false, erro: 'sem rede' })
  })
})

describe('agenda do Google (SPEC 6.32)', () => {
  /** Liga com a janela do Google ainda aberta, faz algo, e só então a chave chega. */
  async function comJanelaAberta(fazer: () => void): Promise<void> {
    let entregar!: (c: string) => void
    agenda.pedirChave.mockReturnValueOnce(new Promise((ok) => (entregar = ok)))
    const r = ponte.api.agenda!.ligar({ cor: null, lembrete: 10, arena: true, revisoes: true })
    fazer()
    entregar('chave')
    expect((await r).ok).toBe(false)
    expect(agenda.google).not.toHaveBeenCalled()
  }
  it('sem ninguém olhando, uma mudança não custa leitura; com a tela aberta, relê', () => {
    chegar({ aviso: 'mudou' })
    chegar({ aviso: 'motor' })
    expect(pedidos).toHaveLength(0)
    ponte.api.agenda!.aoMudar(() => undefined)
    expect(pedidos.map((p) => p.canal)).toEqual(['agenda:ler'])
    expect(pedidos[0]!.args).toEqual(['https://exemplo.test'])
  })
  it('fechar o banco, trocar de concurso e perder a vez interrompem', async () => {
    await comJanelaAberta(() => void ponte.encerrar())
    await comJanelaAberta(() => void ponte.api.perfilTrocar('prf'))
    await comJanelaAberta(() => chegar({ aviso: 'perdeu' }))
    await comJanelaAberta(() => chegar({ aviso: 'pediram' }))
  })
})

describe('instalação', () => {
  it('as telas leem, acompanham e instalam, sem passar pelo Worker', async () => {
    expect(ponte.api.instalacaoLer()).toEqual({ fase: 'oferecida', plataforma: 'computador' })
    const fn = vi.fn()
    ponte.api.aoMudarInstalacao(fn)
    expect(instalacao.aoMudar).toHaveBeenCalledWith(fn)
    expect(await ponte.api.instalar()).toEqual({ ok: true, valor: null })
    instalacao.instalar.mockRejectedValueOnce(new Error('o navegador não ofereceu'))
    expect(await ponte.api.instalar()).toEqual({ ok: false, erro: 'o navegador não ofereceu' })
    expect(pedidos).toHaveLength(0)
  })

  it('instalar chama o navegador já dentro do clique', () => {
    void ponte.api.instalar()
    expect(instalacao.instalar).toHaveBeenCalledTimes(1)
  })
})

describe('perfilTrocar', () => {
  it('recarrega a página quando dá certo', async () => {
    const r = ponte.api.perfilTrocar('prf')
    expect(recarregar).not.toHaveBeenCalled()
    responder(pedidos[0]!, { ok: true, valor: null })
    expect(await r).toEqual({ ok: true, valor: null })
    expect(recarregar).toHaveBeenCalledTimes(1)
  })

  it('não recarrega quando falha', async () => {
    const r = ponte.api.perfilTrocar('prf')
    responder(pedidos[0]!, { ok: false, erro: 'sem espaço' })
    expect(await r).toEqual({ ok: false, erro: 'sem espaço' })
    expect(recarregar).not.toHaveBeenCalled()
  })
})

describe('abertura', () => {
  it('pegar leva a conta e o pedido de tomar a aba; iniciar vem depois e devolve o estado', async () => {
    const vez = ponte.pegar(true)
    expect(pedidos[0]).toMatchObject({ tipo: 'pegar', args: ['uid-1', true] })
    responder(pedidos[0]!, 'outra-aba')
    expect(await vez).toBe('outra-aba')
    const r = ponte.iniciar()
    expect(pedidos[1]).toMatchObject({ tipo: 'iniciar', args: [] })
    responder(pedidos[1]!, { fase: 'pronto' })
    expect(await r).toEqual({ fase: 'pronto' })
  })

  it('iniciar rejeita com a mensagem do Worker', async () => {
    const r = ponte.iniciar()
    chegar({ id: pedidos[0]!.id, erro: 'Não consegui salvar neste navegador: o espaço acabou.' })
    await expect(r).rejects.toThrow('o espaço acabou')
  })

  it('Worker que não carrega rejeita pegar, em vez de esperar para sempre', async () => {
    const r = ponte.pegar(false)
    ouvintes['error']!({})
    await expect(r).rejects.toThrow('Não consegui carregar o app')
  })

  it('recomecar, abrirOutro, acordar e encerrar vão ao Worker', async () => {
    const todas = [ponte.recomecar('prf'), ponte.abrirOutro('prf'), ponte.acordar(), ponte.encerrar()]
    expect(pedidos.map((p) => [p.tipo, p.args])).toEqual([
      ['recomecar', ['prf']],
      ['abrirOutro', ['prf']],
      ['acordar', []],
      ['encerrar', []]
    ])
    for (const p of pedidos) chegar({ id: p.id })
    await Promise.all(todas)
  })
})

it('o que é da nuvem vai ao Worker com os argumentos na ordem, e a resposta volta', async () => {
  const partes = [new Uint8Array([1])]
  const copia = { sha256: 'abc', versao: 3 }
  const todas = [
    ponte.estados(),
    ponte.exportar('prf'),
    ponte.enviado('prf', 3, 7),
    ponte.receber('prf', partes, copia),
    ponte.comparar('prf', partes, 'abc'),
    ponte.trazerDeNovo('prf'),
    ponte.escolherUltimo('prf'),
    ponte.esquecer()
  ]
  expect(pedidos.map((p) => [p.tipo, p.args])).toEqual([
    ['estados', []],
    ['exportar', ['prf']],
    ['enviado', ['prf', 3, 7]],
    ['receber', ['prf', partes, copia]],
    ['comparar', ['prf', partes, 'abc']],
    ['trazerDeNovo', ['prf']],
    ['escolherUltimo', ['prf']],
    ['esquecer', []]
  ])
  pedidos.forEach((p, i) => responder(p, i))
  expect(await Promise.all(todas as Promise<unknown>[])).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
})

it('aoMudarMotor devolve a função que cancela', () => {
  const fn = vi.fn()
  const cancelar = ponte.api.aoMudarMotor(fn)
  chegar({ aviso: 'motor' })
  expect(fn).toHaveBeenCalledTimes(1)
  cancelar()
  chegar({ aviso: 'motor' })
  expect(fn).toHaveBeenCalledTimes(1)
})

it('pedido e perda da vez chegam à página, cada um a quem ouve', () => {
  const [pediram, perdeu, motor] = [vi.fn(), vi.fn(), vi.fn()]
  ponte.quando('pediram', pediram)
  ponte.quando('perdeu', perdeu)
  ponte.api.aoMudarMotor(motor)
  chegar({ aviso: 'pediram' })
  expect([pediram, perdeu, motor].map((f) => f.mock.calls.length)).toEqual([1, 0, 0])
  chegar({ aviso: 'perdeu' })
  expect([pediram, perdeu, motor].map((f) => f.mock.calls.length)).toEqual([1, 1, 0])
  const mudou = vi.fn()
  ponte.quando('mudou', mudou)
  chegar({ aviso: 'mudou' })
  expect(mudou).toHaveBeenCalledTimes(1)
})

it('ociosa só resolve sem chamadas pendentes por 50 ms', async () => {
  vi.useFakeTimers()
  try {
    let resolveu = false
    void ponte.api.configLer()
    void ponte.ociosa().then(() => (resolveu = true))
    await vi.advanceTimersByTimeAsync(500)
    expect(resolveu).toBe(false)
    responder(pedidos[0]!, { ok: true, valor: null })
    await vi.advanceTimersByTimeAsync(30)
    void ponte.api.configLer() // a tela pediu mais uma: recomeça a contar
    responder(pedidos[1]!, { ok: true, valor: null })
    await vi.advanceTimersByTimeAsync(40)
    expect(resolveu).toBe(false)
    await vi.advanceTimersByTimeAsync(20)
    expect(resolveu).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})
