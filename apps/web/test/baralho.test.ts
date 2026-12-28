// A página no baralho do Anki (SPEC 6.36), com Worker, envio e seletor de mentira.
import { BARALHO } from '@pf/core-engine'
import type { Conferencia } from '@pf/servicos/canais'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { criarBaralhoAnki, type OpcoesDoBaralhoAnki } from '../src/baralho'
import type { EnvioDoBaralho } from '../src/nuvem/envio-do-baralho'

const LIDO: Conferencia = { nome: 'Meu', jaExiste: 'b1', cards: 3, porTipo: { cebraspe: 3, multipla_escolha: 0, pergunta_resposta: 0 }, semGabarito: 0, imagensQueFaltam: 0, fora: [], assuntos: [], bytes: 30e6 }
const ITEM = { id: 'b1', concurso: 'prf', nome: 'Meu', bytes: 30e6, partesDeTexto: 1, partes: [], pronto: false, em: '' }
const SEM_INTERNET = 'Conecte-se à internet para importar um baralho.'

function pecas() {
  return {
    local: {
      conferirApkg: vi.fn<OpcoesDoBaralhoAnki['local']['conferirApkg']>(async () => LIDO),
      descartarApkg: vi.fn<OpcoesDoBaralhoAnki['local']['descartarApkg']>(async () => undefined),
      importarApkg: vi.fn<OpcoesDoBaralhoAnki['local']['importarApkg']>(async () => ITEM),
      imagem: vi.fn<OpcoesDoBaralhoAnki['local']['imagem']>(async () => ({ dados: new Uint8Array([1, 2, 255]), mime: 'image/png' }))
    },
    envio: {
      acertar: vi.fn(async () => undefined),
      buscar: vi.fn<EnvioDoBaralho['buscar']>(async () => undefined),
      remover: vi.fn(async () => undefined),
      ocupacao: vi.fn<EnvioDoBaralho['ocupacao']>(async () => ({ usado: 10e6, vagas: [0, 1], em: '2026-12-28T13:00:00.000Z' })),
      porEnviar: vi.fn<EnvioDoBaralho['porEnviar']>(async () => null),
      situacao: vi.fn(() => ({ lida: true, usado: 0, limite: 60e6, baralhos: [] })),
      aoMudar: vi.fn(() => () => undefined),
      parar: vi.fn()
    },
    escolher: vi.fn<NonNullable<OpcoesDoBaralhoAnki['escolher']>>(async () => [new File([new Uint8Array([1, 2])], 'Meu.apkg')])
  }
}
let p: ReturnType<typeof pecas>
let b: ReturnType<typeof criarBaralhoAnki>
beforeEach(() => {
  p = pecas()
  b = criarBaralhoAnki({ local: p.local, envio: () => p.envio, escolher: p.escolher })
})

describe('escolher', () => {
  it('abre o seletor dentro do clique, antes de qualquer espera', () => {
    void b.escolher()
    expect(p.escolher).toHaveBeenCalledOnce()
  })
  it('confere e diz se cabe, sem contar o baralho que será atualizado', async () => {
    expect(await b.escolher()).toEqual({ ok: true, valor: { ...LIDO, cabe: true, faltamMb: 0 } })
    expect(p.local.conferirApkg).toHaveBeenCalledWith(new Uint8Array([1, 2]), 'Meu.apkg')
    expect(p.envio.ocupacao).toHaveBeenLastCalledWith('b1')
    p.envio.ocupacao.mockResolvedValue({ usado: 40e6, vagas: Array.from({ length: 44 }, (_, i) => i), em: null })
    expect(await b.escolher()).toMatchObject({ ok: true, valor: { cabe: false, faltamMb: 10 } })
  })
  it('desistir não faz nada', async () => {
    p.escolher.mockResolvedValueOnce([])
    expect(await b.escolher()).toEqual({ ok: true, valor: null })
    expect(p.envio.ocupacao).not.toHaveBeenCalled()
  })
  it('acima de 200 MB é recusado sem ler', async () => {
    const arquivo = new File([], 'x.apkg')
    Object.defineProperty(arquivo, 'size', { value: BARALHO.arquivoMax + 1 })
    const ler = vi.spyOn(arquivo, 'arrayBuffer')
    p.escolher.mockResolvedValueOnce([arquivo])
    expect(await b.escolher()).toEqual({ ok: false, erro: 'Este arquivo tem mais de 200 MB. Escolha um baralho menor.' })
    expect(ler).not.toHaveBeenCalled()
  })
  it('sem internet, diz antes de ler o arquivo', async () => {
    p.envio.ocupacao.mockRejectedValueOnce(new Error(SEM_INTERNET))
    expect(await b.escolher()).toEqual({ ok: false, erro: SEM_INTERNET })
    expect(p.local.conferirApkg).not.toHaveBeenCalled()
  })
})

describe('descartar', () => {
  it('desistir da conferência solta o arquivo, aqui e no Worker', async () => {
    await b.escolher()
    await b.descartar()
    expect(p.local.descartarApkg).toHaveBeenCalledOnce()
    expect(await b.importar([])).toEqual({ ok: false, erro: 'Escolha o arquivo de novo.' })
  })
})

describe('importar', () => {
  it('evita as vagas de agora, importa e começa a enviar sem esperar', async () => {
    await b.escolher()
    p.envio.acertar.mockReturnValueOnce(new Promise(() => undefined))
    expect(await b.importar([])).toEqual({ ok: true, valor: { id: 'b1' } })
    expect(p.local.importarApkg).toHaveBeenCalledWith([], [0, 1], '2026-12-28T13:00:00.000Z')
    expect(p.envio.ocupacao).toHaveBeenLastCalledWith('b1')
    expect(await b.importar([])).toEqual({ ok: false, erro: 'Escolha o arquivo de novo.' })
  })
  it('sem arquivo escolhido, sem espaço ou sem internet, não importa', async () => {
    expect(await b.importar([])).toEqual({ ok: false, erro: 'Escolha o arquivo de novo.' })
    await b.escolher()
    p.envio.ocupacao.mockResolvedValueOnce({ usado: 59e6, vagas: [], em: null })
    expect(await b.importar([])).toEqual({ ok: false, erro: 'Não há espaço para este baralho.' })
    p.envio.ocupacao.mockRejectedValueOnce(new Error(SEM_INTERNET))
    expect(await b.importar([])).toEqual({ ok: false, erro: SEM_INTERNET })
    expect(p.local.importarApkg).not.toHaveBeenCalled()
    expect(await b.importar([])).toMatchObject({ ok: true })
  })
})

describe('imagem', () => {
  it('vira endereço data:, mesmo grande', async () => {
    expect(await b.imagem('b1', 0)).toBe('data:image/png;base64,AQL/')
    const dados = new Uint8Array(300_000).map((_, i) => i % 256)
    p.local.imagem.mockResolvedValueOnce({ dados, mime: 'image/webp' })
    expect(await b.imagem('b1', 0)).toBe(`data:image/webp;base64,${Buffer.from(dados).toString('base64')}`)
  })
  it('a que não está aqui é buscada na frente: primeiro o texto, depois ela', async () => {
    p.local.imagem.mockResolvedValueOnce({ faltam: [0] }).mockResolvedValueOnce({ faltam: [3, 4] })
    expect(await b.imagem('b1', 7)).toBe('data:image/png;base64,AQL/')
    expect(p.envio.buscar.mock.calls).toEqual([['b1', [0]], ['b1', [3, 4]]])
  })
  it('se não der para trazer, null', async () => {
    p.local.imagem.mockResolvedValue({ faltam: [3] })
    p.envio.buscar.mockRejectedValueOnce(new Error('sem rede'))
    expect(await b.imagem('b1', 7)).toBeNull()
    expect(await b.imagem('b1', 7)).toBeNull() // e não insiste para sempre
    p.local.imagem.mockRejectedValueOnce(new Error('não é daqui'))
    expect(await b.imagem('b1', 7)).toBeNull()
  })
})

it('remover devolve a mensagem de quem não conseguiu', async () => {
  expect(await b.remover('b1')).toEqual({ ok: true, valor: null })
  p.envio.remover.mockRejectedValueOnce(new Error('Sem internet. O baralho não foi removido.'))
  expect(await b.remover('b1')).toEqual({ ok: false, erro: 'Sem internet. O baralho não foi removido.' })
})
