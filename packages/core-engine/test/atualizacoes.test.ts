import { describe, expect, it } from 'vitest'
import {
  compararVersoes,
  ESTADO_INICIAL,
  juntarNovidades,
  lerNovidades,
  notasDaVersao,
  podeProcurar,
  prepararLancamento,
  proximoEstado,
  type EstadoAtualizacao,
  type EventoAtualizacao,
  type VersaoApp
} from '../src/atualizacoes'

const v = (versao: string, data: string | null = '2027-01-05'): VersaoApp => ({ versao, data, itens: [{ tipo: 'novidade', texto: `Entrega ${versao}` }] })

describe('compararVersoes', () => {
  it('compara número a número, não como texto', () => {
    expect(compararVersoes('0.10.0', '0.9.9')).toBeGreaterThan(0)
    expect(compararVersoes('0.2.0', '0.2.1')).toBeLessThan(0)
    expect(compararVersoes('1.0.0', '1.0.0')).toBe(0)
  })
})

describe('lerNovidades', () => {
  it('devolve da versão mais nova para a mais antiga e aceita versão ainda sem data', () => {
    const lidas = lerNovidades([v('0.1.0'), v('0.2.0', null)])
    expect(lidas.map((x) => x.versao)).toEqual(['0.2.0', '0.1.0'])
    expect(lidas[0]!.data).toBeNull()
  })

  it.each([
    ['não é uma lista', { versao: '0.1.0' }],
    ['versão fora do formato', [{ ...v('0.1.0'), versao: '0.1' }]],
    ['versão repetida', [v('0.1.0'), v('0.1.0')]],
    ['versão sem itens', [{ ...v('0.1.0'), itens: [] }]],
    ['tipo desconhecido', [{ ...v('0.1.0'), itens: [{ tipo: 'outro', texto: 'x' }] }]],
    ['texto vazio', [{ ...v('0.1.0'), itens: [{ tipo: 'melhoria', texto: '  ' }] }]],
    ['data fora do formato', [v('0.1.0', '05/01/2027')]]
  ])('recusa quando %s', (_caso, dados) => {
    expect(() => lerNovidades(dados)).toThrow(/novidades/i)
  })
})

describe('juntarNovidades', () => {
  it('marca como nova só a versão baixada maior que a instalada, sem repetir as que o app já tem', () => {
    const lista = juntarNovidades([v('0.2.0'), v('0.1.0')], [v('0.2.1'), v('0.2.0'), v('0.1.0')], '0.2.0')
    expect(lista.map((x) => [x.versao, x.nova])).toEqual([
      ['0.2.1', true],
      ['0.2.0', false],
      ['0.1.0', false]
    ])
  })

  it('esconde a versão que o app traz escrita mas ainda não foi lançada', () => {
    expect(juntarNovidades([v('0.1.0', null)], [], '0.0.1')).toEqual([])
  })
})

describe('prepararLancamento', () => {
  it('pega a versão do topo, põe a data de hoje e mantém as datas antigas', () => {
    const r = prepararLancamento([v('0.2.0', null), v('0.1.0', '2026-12-20')], '0.1.0', '2027-01-05')
    expect(r.versao).toEqual({ ...v('0.2.0'), data: '2027-01-05' })
    expect(r.todas.map((x) => x.data)).toEqual(['2027-01-05', '2026-12-20'])
  })

  it('recusa quando a versão do topo não é maior que a atual', () => {
    expect(() => prepararLancamento([v('0.1.0')], '0.1.0', '2027-01-05')).toThrow(/maior que 0\.1\.0/)
  })

  it('recusa uma lista vazia', () => {
    expect(() => prepararLancamento([], '0.0.1', '2027-01-05')).toThrow(/novidades/i)
  })
})

describe('notasDaVersao', () => {
  it('agrupa em Novidades, Melhorias e Correções, nesta ordem, e omite o grupo vazio', () => {
    const texto = notasDaVersao({
      versao: '0.2.0',
      data: '2027-01-05',
      itens: [
        { tipo: 'correcao', texto: 'Corrige o bloco' },
        { tipo: 'novidade', texto: 'Perfil PRF' }
      ]
    })
    expect(texto).toBe('## Novidades\n- Perfil PRF\n\n## Correções\n- Corrige o bloco\n')
  })
})

describe('estado da atualização', () => {
  const aplicar = (...eventos: EventoAtualizacao[]): EstadoAtualizacao => eventos.reduce(proximoEstado, ESTADO_INICIAL)
  const quando = '2027-01-05T17:32:00.000Z'

  it('sem versão nova fica em dia e guarda quando procurou', () => {
    expect(aplicar({ tipo: 'procurando' }, { tipo: 'em-dia', quando })).toEqual({ fase: 'em-dia', procuradoEm: quando })
  })

  it('com versão nova baixa, mostra o percentual inteiro e termina pronta', () => {
    const baixando = aplicar({ tipo: 'procurando' }, { tipo: 'disponivel', versao: '0.2.1', quando }, { tipo: 'progresso', percentual: 41.7 })
    expect(baixando).toEqual({ fase: 'baixando', versao: '0.2.1', percentual: 41, procuradoEm: quando })
    expect(proximoEstado(baixando, { tipo: 'baixada', versao: '0.2.1' })).toEqual({ fase: 'pronta', versao: '0.2.1', procuradoEm: quando })
  })

  it('depois de pronta, um erro ou outra procura não apagam o download', () => {
    const pronta = aplicar({ tipo: 'disponivel', versao: '0.2.1', quando }, { tipo: 'baixada', versao: '0.2.1' })
    expect(proximoEstado(pronta, { tipo: 'erro', mensagem: 'x' })).toEqual(pronta)
    expect(proximoEstado(pronta, { tipo: 'procurando' })).toEqual(pronta)
  })

  it.each([
    ['net::ERR_INTERNET_DISCONNECTED', /internet/],
    ['Error: No published versions on GitHub', /Nenhuma versão publicada/],
    ['sha512 checksum mismatch', /Não foi possível atualizar/]
  ])('traduz o erro %s', (mensagem, esperado) => {
    const e = aplicar({ tipo: 'procurando' }, { tipo: 'erro', mensagem })
    expect(e.fase === 'erro' && e.mensagem).toMatch(esperado)
  })

  it('não procura de novo enquanto procura, baixa, já tem a versão pronta ou está indisponível', () => {
    expect(podeProcurar(ESTADO_INICIAL)).toBe(true)
    expect(podeProcurar(aplicar({ tipo: 'procurando' }))).toBe(false)
    expect(podeProcurar(aplicar({ tipo: 'disponivel', versao: '0.2.1', quando }))).toBe(false)
    expect(podeProcurar(aplicar({ tipo: 'baixada', versao: '0.2.1' }))).toBe(false)
    expect(podeProcurar({ fase: 'indisponivel', procuradoEm: null })).toBe(false)
    expect(podeProcurar(aplicar({ tipo: 'erro', mensagem: 'x' }))).toBe(true)
  })
})
