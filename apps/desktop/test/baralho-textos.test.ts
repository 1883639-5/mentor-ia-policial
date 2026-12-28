// SPEC 6.36 — o que as telas do baralho do Anki dizem e como separam os assuntos.
import { describe, expect, it } from 'vitest'
import type { AssuntoNaConferencia, AssuntoVisao, Conferencia } from '../src/shared/canais'
import { agruparSemMateria, espacoUsado, linhasDaLeitura, naFila, novosPorAssunto, resumoDoBaralho, semAssuntoNaFila, separarAssuntos, situacaoDoBaralho } from '../src/renderer/src/baralho-textos'

describe('espaço da conta', () => {
  it('diz o usado em MB inteiros, sem arredondar um baralho pequeno para zero', () => {
    expect(espacoUsado(51_000_000, 60_000_000)).toBe('51 de 60 MB usados')
    expect(espacoUsado(40_000, 60_000_000)).toBe('1 de 60 MB usados')
  })
})

describe('situação do baralho', () => {
  const b = { feitas: 23, total: 57 }
  it('diz onde o baralho está', () => {
    expect(situacaoDoBaralho({ fase: 'guardado', feitas: 57, total: 57 })).toBe('Na sua conta')
    expect(situacaoDoBaralho({ fase: 'enviando', ...b })).toBe('Enviando 23 de 57')
    expect(situacaoDoBaralho({ fase: 'chegando', ...b })).toBe('Chegando de outro aparelho')
    expect(situacaoDoBaralho({ fase: 'parado', ...b })).toBe('Esperando a internet')
  })
  it('com a economia de dados, avisa que as imagens vêm depois', () => {
    expect(situacaoDoBaralho({ fase: 'guardado', ...b })).toBe('Na sua conta. As imagens chegam quando aparecerem.')
  })
  it('sem espaço e estragado dizem o que aconteceu', () => {
    expect(situacaoDoBaralho({ fase: 'sem-espaco', ...b })).toBe('Não coube na sua conta: está só neste aparelho')
    expect(situacaoDoBaralho({ fase: 'estragado', ...b })).toBe('Uma parte não abre. Importe o arquivo de novo.')
  })
})

const assunto = (caminho: string, extra: Partial<AssuntoNaConferencia> = {}): AssuntoNaConferencia => ({ caminho, nome: caminho.split(' > ').at(-1)!, cards: 10, disciplinaId: 'penal', topicos: ['t1'], certeza: 'boa', ...extra })

describe('assuntos sem matéria', () => {
  it('agrupa pelo nível de cima, e o baralho sem divisão vira um grupo só', () => {
    const r = agruparSemMateria([assunto('Outros > Lei A', { disciplinaId: null }), assunto('Outros > Lei B', { disciplinaId: null }), assunto('Extra', { disciplinaId: null }), assunto('Penal > Prova')])
    expect(r).toEqual([
      { grupo: 'Outros', caminhos: ['Outros > Lei A', 'Outros > Lei B'], cards: 20 },
      { grupo: 'Extra', caminhos: ['Extra'], cards: 10 }
    ])
  })
})

describe('conferir os assuntos', () => {
  it('os sem par e em dúvida vão para conferir; os bons ficam como sugeridos', () => {
    const itens = [assunto('a', { certeza: 'nenhuma', topicos: [] }), assunto('b', { certeza: 'duvida' }), assunto('c')]
    const r = separarAssuntos(itens)
    expect(r.paraConferir.map((a) => a.caminho)).toEqual(['a', 'b'])
    expect(r.sugeridos.map((a) => a.caminho)).toEqual(['c'])
  })
})

describe('na fila', () => {
  const a: AssuntoVisao = { id: '1', nome: 'x', disciplinaId: 'd', topicos: [], total: 10, vistos: 0, liberadoEm: null, estudadoEm: null }
  const hoje = '2026-12-28'
  it('EX-226: sem estudo com assunto nem liberação, não está', () => {
    expect(naFila(a, hoje)).toEqual({ sim: false, texto: 'Ainda não estudado' })
  })
  it('estudado hoje, estudado antes e liberado', () => {
    expect(naFila({ ...a, estudadoEm: '2026-12-28T15:00:00.000Z' }, hoje).texto).toBe('Sim, estudado hoje')
    expect(naFila({ ...a, estudadoEm: '2026-12-12T15:00:00.000Z' }, hoje).texto).toBe('Sim, estudado em 12/12')
    expect(naFila({ ...a, liberadoEm: '2026-12-28T15:00:00.000Z' }, hoje).texto).toBe('Sim, liberado por você')
  })
  it('sem matéria não entra, mesmo estudado', () => {
    expect(naFila({ ...a, disciplinaId: null, liberadoEm: '2026-12-28T15:00:00.000Z' }, hoje)).toEqual({ sim: false, texto: 'Sem matéria: não entra na fila' })
  })
})

describe('resumo do baralho', () => {
  it('soma os cards e os vistos dos assuntos', () => {
    const a = { id: '1', nome: 'x', disciplinaId: 'd', topicos: [], total: 100, vistos: 7, liberadoEm: null, estudadoEm: null }
    expect(resumoDoBaralho({ id: 'b', nome: 'n', importadoEm: '', assuntos: [a, { ...a, id: '2', total: 50, vistos: 3 }] })).toEqual({ cards: 150, vistos: 10 })
  })
})

describe('sem card na fila', () => {
  const a: AssuntoVisao = { id: '1', nome: 'x', disciplinaId: 'd', topicos: [], total: 10, vistos: 0, liberadoEm: null, estudadoEm: null }
  const baralho = (assuntos: AssuntoVisao[]) => ({ id: 'b', nome: 'n', importadoEm: '', assuntos })
  it('EX-225: com baralho e nenhum assunto na fila, a tela diz o que fazer', () => {
    expect(semAssuntoNaFila([baralho([a, { ...a, disciplinaId: null, liberadoEm: 'x' }])], '2026-12-28')).toBe(true)
    expect(semAssuntoNaFila([baralho([a, { ...a, id: '2', liberadoEm: '2026-12-28T15:00:00.000Z' }])], '2026-12-28')).toBe(false)
    expect(semAssuntoNaFila([], '2026-12-28')).toBe(false)
  })
})

describe('de onde vêm os novos', () => {
  const assuntos = [
    { id: '1', nome: 'Prova', disciplinaId: 'd', topicos: [], total: 10, vistos: 0, liberadoEm: null, estudadoEm: '2026-12-28T15:00:00.000Z' },
    { id: '2', nome: 'Inquérito', disciplinaId: 'd', topicos: [], total: 10, vistos: 0, liberadoEm: '2026-12-20T15:00:00.000Z', estudadoEm: null }
  ]
  const card = (assunto: string, novo = true) => ({ novo, assunto, disciplinaId: 'd', rico: { baralhoId: 'b' } })
  it('conta os novos do baralho por assunto, na ordem da fila, e marca os estudados hoje', () => {
    const fila = [card('Prova', false), { novo: true, disciplinaId: 'd' }, card('Prova'), card('Inquérito'), card('Prova')]
    expect(novosPorAssunto(fila, [{ id: 'b', nome: 'n', importadoEm: '', assuntos }], '2026-12-28')).toEqual([
      { assunto: 'Prova', quantos: 2, hoje: true },
      { assunto: 'Inquérito', quantos: 1, hoje: false }
    ])
  })
})

describe('o que encontrei no arquivo', () => {
  const lido: Conferencia = { nome: 'n', jaExiste: null, cards: 100, porTipo: { cebraspe: 90, multipla_escolha: 5, pergunta_resposta: 5 }, semGabarito: 2, imagensQueFaltam: 1, fora: [{ motivo: 'repetido', quantos: 6 }, { motivo: 'imagem-tapada', quantos: 9 }, { motivo: 'sem-frente-ou-verso', quantos: 3 }], assuntos: [], bytes: 1 }
  it('EX-233: diz o que ficou de fora e o que virou pergunta e resposta', () => {
    expect(linhasDaLeitura(lido)).toEqual([
      ['Cards repetidos, iguais em tudo', '6 pulados'],
      ['Cards com imagem tapada, que a Arena não mostra', '9 fora'],
      ['Cards sem frente ou sem verso', '3 fora'],
      ['Gabarito não reconhecido, viram pergunta e resposta', '2'],
      ['Imagens que não vieram no arquivo', '1']
    ])
  })
  it('sem nada de fora, a lista fica vazia', () => {
    expect(linhasDaLeitura({ ...lido, semGabarito: 0, imagensQueFaltam: 0, fora: [] })).toEqual([])
  })
})
