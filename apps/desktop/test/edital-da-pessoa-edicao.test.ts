// Subir edital: o que a pessoa muda na tela de conferir. Cada função devolve um edital novo.
import { LIMITES_EDITAL, pendencias, type AssuntoDaPessoa, type EditalDaPessoa, type Numero } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import * as ed from '../src/renderer/src/componentes/edital-da-pessoa/edicao'

const num = (valor: number | null, situacao: Numero['situacao'] = 'confere'): Numero => ({ valor, pagina: valor === null ? null : 14, situacao })
const a = (id: string, titulo: string, pagina = 38, mais: Partial<AssuntoDaPessoa> = {}): AssuntoDaPessoa => ({ id, titulo, pagina, leiSeca: false, situacao: 'confere', ...mais })

const PAGINAS = [
  { numero: 38, texto: 'DIREITO PENAL: 1 Crimes contra a pes-\nsoa. 2 Crimes contra o patrimônio. 3 Crimes contra a fé pública. 4 Imputabilidade.' },
  { numero: 39, texto: '5 Lei nº 11.343/2006.\nCRIMINALÍSTICA: 1 Local de crime.' }
]
const edital = (): EditalDaPessoa => ({
  cargo: 'Perito',
  instituicao: 'Polícia Científica',
  banca: null,
  formato: 'me',
  total: num(60),
  pesos: null,
  blocos: [
    {
      id: 'I',
      nome: 'Básicos',
      questoes: num(20),
      materias: [
        {
          id: 'm1',
          nome: 'Direito Penal',
          questoes: num(20, 'conferir'),
          situacao: 'conferir',
          assuntos: [a('a2', 'Crimes contra a pessoa'), a('a3', 'Crimes contra a fé', 38, { situacao: 'conferir', motivo: 'cortado' }), a('a4', 'Lei nº 11.343/2006', 39, { leiSeca: true })],
          sobras: [
            { texto: '2 Crimes contra o patrimônio.', pagina: 38, ignorada: false },
            { texto: '4 Imputabilidade', pagina: 38, ignorada: false }
          ]
        }
      ]
    },
    {
      id: 'II',
      nome: 'Específicos',
      questoes: num(40),
      materias: [{ id: 'm5', nome: 'Criminalística', questoes: num(40), situacao: 'confere', assuntos: [a('a6', 'Local de crime', 39)], sobras: [{ texto: 'Outra sobra da matéria', pagina: 39, ignorada: false }] }]
    }
  ],
  proximo: 7
})
const m1 = (e: EditalDaPessoa) => e.blocos[0]!.materias[0]!
const m5 = (e: EditalDaPessoa) => e.blocos[1]!.materias[0]!

describe('assuntos', () => {
  it('confirmar tira a dúvida e não muda o texto', () => {
    const x = m1(ed.confirmarAssunto(edital(), 'a3')).assuntos[1]!
    expect(x).toEqual(a('a3', 'Crimes contra a fé', 38, { situacao: 'pessoa' }))
  })
  it('corrigir marca como da pessoa e mantém o código', () => {
    const e = edital()
    const depois = ed.corrigirAssunto(e, 'a3', '  Crimes contra a fé pública ')
    expect(m1(depois).assuntos[1]).toEqual(a('a3', 'Crimes contra a fé pública', 38, { situacao: 'pessoa' }))
    expect(e).toEqual(edital())
    expect(depois.proximo).toBe(7)
  })
  it('corrigir refaz a marca de lei seca, menos quando a pessoa já a mudou', () => {
    expect(m1(ed.corrigirAssunto(edital(), 'a2', 'Lei nº 8.112/1990')).assuntos[0]!.leiSeca).toBe(true)
    const desmarcada = ed.mudarLeiSeca(edital(), 'a4', false)
    expect(m1(desmarcada).assuntos[2]!.leiSeca).toBe(false)
    expect(m1(ed.corrigirAssunto(desmarcada, 'a4', 'Lei nº 11.343/2006 (drogas)')).assuntos[2]!.leiSeca).toBe(false)
  })
  it('assunto sem texto é recusado', () => {
    expect(() => ed.corrigirAssunto(edital(), 'a3', '  ')).toThrow('Escreva o assunto.')
    expect(() => ed.acrescentarAssunto(edital(), 'm1', '')).toThrow('Escreva o assunto.')
  })
  it('texto acima do limite é recusado', () => {
    expect(() => ed.corrigirAssunto(edital(), 'a3', 'x'.repeat(LIMITES_EDITAL.assunto + 1))).toThrow('600')
  })
  it('tirar não devolve o código', () => {
    const e = ed.acrescentarAssunto(ed.tirarAssunto(edital(), 'a4'), 'm1', 'Prescrição')
    expect(m1(e).assuntos.map((x) => x.id)).toEqual(['a2', 'a3', 'a7'])
    expect(m1(e).assuntos[2]).toEqual({ id: 'a7', titulo: 'Prescrição', pagina: null, leiSeca: false, situacao: 'pessoa' })
    expect(e.proximo).toBe(8)
  })
  it('acrescentar no limite de assuntos é recusado', () => {
    const e = edital()
    m1(e).assuntos = Array.from({ length: LIMITES_EDITAL.assuntos }, (_, i) => a(`a${i + 10}`, `Assunto ${i}`))
    expect(() => ed.acrescentarAssunto(e, 'm1', 'Mais um')).toThrow('300')
  })
})

describe('o que sobrou no edital', () => {
  it('vira assunto no lugar dela na ordem do edital, sem o número', () => {
    const e = ed.sobraViraAssunto(edital(), 'm1', 0, PAGINAS)
    expect(m1(e).assuntos.map((x) => x.titulo)).toEqual(['Crimes contra a pessoa', 'Crimes contra o patrimônio', 'Crimes contra a fé', 'Lei nº 11.343/2006'])
    expect(m1(e).assuntos[1]).toEqual({ id: 'a7', titulo: 'Crimes contra o patrimônio', pagina: 38, leiSeca: false, situacao: 'pessoa' })
    expect(m1(e).sobras.map((s) => s.texto)).toEqual(['4 Imputabilidade'])
    const depois = ed.sobraViraAssunto(e, 'm1', 0, PAGINAS)
    expect(m1(depois).assuntos.map((x) => x.id)).toEqual(['a2', 'a7', 'a3', 'a8', 'a4'])
  })
  it('sem o texto da página, vai para o fim dos assuntos daquela página', () => {
    expect(m1(ed.sobraViraAssunto(edital(), 'm1', 0, [])).assuntos.map((x) => x.id)).toEqual(['a2', 'a3', 'a7', 'a4'])
  })
  it('o número de uma lei não é numeração', () => {
    const e = edital()
    m1(e).sobras = [{ texto: '10.826/2003 e suas alterações', pagina: 39, ignorada: false }]
    expect(m1(ed.sobraViraAssunto(e, 'm1', 0, PAGINAS)).assuntos.at(-1)!.titulo).toBe('10.826/2003 e suas alterações')
  })
  it('ignorar uma, e ignorar todas só na matéria', () => {
    expect(m1(ed.ignorarSobra(edital(), 'm1', 1)).sobras.map((s) => s.ignorada)).toEqual([false, true])
    const e = ed.ignorarSobras(edital(), 'm1')
    expect(m1(e).sobras.every((s) => s.ignorada)).toBe(true)
    expect(m5(e).sobras[0]!.ignorada).toBe(false)
  })
})

describe('números', () => {
  it('confirmar mantém o número e a página', () => {
    expect(m1(ed.confirmarQuestoes(edital(), 'm1')).questoes).toEqual({ valor: 20, pagina: 14, situacao: 'pessoa' })
  })
  it('mudar: o número da pessoa não tem página', () => {
    expect(m1(ed.mudarQuestoes(edital(), 'm1', 15)).questoes).toEqual({ valor: 15, pagina: null, situacao: 'pessoa' })
    expect(ed.mudarQuestoes(edital(), 'I', 25).blocos[0]!.questoes.valor).toBe(25)
    expect(ed.mudarQuestoes(edital(), 'prova', 70).total.valor).toBe(70)
  })
  it('"não informado" volta ao apagar o número', () => {
    expect(m1(ed.mudarQuestoes(edital(), 'm1', null)).questoes).toEqual({ valor: null, pagina: null, situacao: 'pessoa' })
  })
  it('o que a pessoa digita: número, vazio ou recusado', () => {
    expect(ed.lerQuestoes(' 20 ')).toBe(20)
    expect(ed.lerQuestoes('')).toBeNull()
    for (const s of ['0', '-3', '2,5', 'vinte', '12345']) expect(() => ed.lerQuestoes(s)).toThrow()
  })
})

describe('matérias e blocos', () => {
  it('confirmar a matéria do PDF digitalizado confirma também o número dela', () => {
    const m = m1(ed.confirmarMateria(edital(), 'm1'))
    expect([m.situacao, m.questoes.situacao]).toEqual(['pessoa', 'pessoa'])
  })
  it('acrescentar entra no fim do bloco, sem número e sem assunto', () => {
    const e = ed.acrescentarMateria(edital(), 'I', ' Informática ')
    expect(e.blocos[0]!.materias[1]).toEqual({ id: 'm7', nome: 'Informática', questoes: num(null, 'pessoa'), situacao: 'pessoa', assuntos: [], sobras: [] })
  })
  it('acrescentar no limite de 40 é recusado', () => {
    const e = edital()
    e.blocos[0]!.materias = Array.from({ length: LIMITES_EDITAL.materias - 1 }, (_, i) => ({ ...m1(e), id: `m${i + 10}` }))
    expect(() => ed.acrescentarMateria(e, 'II', 'Mais uma')).toThrow('40')
  })
  it('mudar o nome e o bloco mantém o código e os assuntos', () => {
    const e = ed.mudarMateria(edital(), 'm1', { nome: 'Penal', bloco: 'II' })
    expect(e.blocos[0]!.materias).toEqual([])
    expect(e.blocos[1]!.materias.map((m) => [m.id, m.nome, m.assuntos.length])).toEqual([
      ['m5', 'Criminalística', 1],
      ['m1', 'Penal', 3]
    ])
    expect(ed.mudarMateria(edital(), 'm1', { nome: 'Penal', bloco: 'I' }).blocos[0]!.materias[0]!.nome).toBe('Penal')
  })
  it('nome vazio ou comprido demais é recusado', () => {
    expect(() => ed.acrescentarMateria(edital(), 'I', '')).toThrow('Escreva o nome.')
    expect(() => ed.mudarMateria(edital(), 'm1', { nome: 'x'.repeat(81), bloco: 'I' })).toThrow('80')
  })
  it('tirar a matéria', () => {
    expect(ed.tirarMateria(edital(), 'm5').blocos[1]!.materias).toEqual([])
  })
  it('bloco: nome, acrescentar com o próximo número livre, tirar só vazio', () => {
    expect(ed.mudarBloco(edital(), 'I', 'Gerais').blocos[0]!.nome).toBe('Gerais')
    const e = ed.acrescentarBloco(edital(), 'Extra')
    expect(e.blocos.map((b) => b.id)).toEqual(['I', 'II', 'III'])
    expect(e.blocos[2]).toEqual({ id: 'III', nome: 'Extra', questoes: num(null, 'pessoa'), materias: [] })
    expect(ed.tirarBloco(e, 'III').blocos.map((b) => b.id)).toEqual(['I', 'II'])
    expect(() => ed.tirarBloco(e, 'I')).toThrow('matéria')
  })
})

describe('dados do concurso', () => {
  it('nome, instituição, banca e formato; banca vazia é não informada', () => {
    const e = ed.mudarDados(edital(), { cargo: ' Perito Criminal ', instituicao: 'PCI', banca: ' ', formato: 'ce' })
    expect([e.cargo, e.instituicao, e.banca, e.formato]).toEqual(['Perito Criminal', 'PCI', null, 'ce'])
  })
  it('nome vazio é recusado', () => {
    expect(() => ed.mudarDados(edital(), { cargo: '', instituicao: 'x', banca: null, formato: null })).toThrow('Escreva o nome do concurso.')
  })
})

it('resolvido tudo, nada impede criar', () => {
  let e = edital()
  expect(pendencias(e).quantos).toBeGreaterThan(0)
  e = ed.ignorarSobras(ed.ignorarSobras(ed.confirmarAssunto(ed.confirmarMateria(e, 'm1'), 'a3'), 'm1'), 'm5')
  expect(pendencias(e)).toEqual({ quantos: 0, textos: [] })
})
