// Subir edital (desenho de 2026-12-27, seção 6): as contas da prova e a montagem do concurso da pessoa.
import { describe, expect, it } from 'vitest'
import {
  contasDoEdital as contas,
  LIMITES_EDITAL,
  montarConcurso,
  novoId,
  pendencias,
  type EditalDaPessoa,
  type MateriaDaPessoa,
  type Numero
} from '../src/index'

const num = (valor: number | null): Numero => ({ valor, pagina: valor === null ? null : 1, situacao: 'confere' })

/** Um edital inteiro já conferido, a partir dos números: total da prova e, por bloco, o total dele e o de cada matéria. */
function prova(total: number | null, blocos: [number | null, (number | null)[]][]): EditalDaPessoa {
  let m = 0
  let proximo = 1000
  return {
    cargo: 'Perito Criminal',
    instituicao: 'Polícia Científica',
    banca: null,
    formato: 'me',
    total: num(total),
    pesos: null,
    blocos: blocos.map(([questoes, materias], i) => ({
      id: ['I', 'II', 'III', 'IV'][i]!,
      nome: '',
      questoes: num(questoes),
      materias: materias.map((q): MateriaDaPessoa => {
        m++
        return {
          id: `m${m}`,
          nome: `Matéria ${m}`,
          questoes: num(q),
          situacao: 'confere',
          assuntos: [{ id: `a${proximo++}`, titulo: 'Assunto', pagina: 2, leiSeca: false, situacao: 'confere' }],
          sobras: []
        }
      })
    })),
    proximo
  }
}

const materia = (e: EditalDaPessoa, i = 0) => e.blocos.flatMap((b) => b.materias)[i]!

describe('contas do edital da pessoa', () => {
  it('EX-185', () => {
    const c = contas(prova(100, [[null, [40, 30, null]]]))
    expect(c.plano.m3).toBe(30)
    expect(c.problemas).toEqual([])
  })
  it('EX-186', () => expect(Object.values(contas(prova(60, [[60, Array(8).fill(null)]])).plano)).toEqual([8, 8, 8, 8, 7, 7, 7, 7]))
  it('EX-187', () => expect(contas(prova(100, [[null, [40, 30, 35]]])).problemas).toEqual(['As matérias somam 105 questões, e a prova tem 100.']))
  it('EX-188', () => {
    const c = contas(prova(80, [[null, [null, null, null, null]]]))
    expect(Object.values(c.plano)).toEqual([20, 20, 20, 20])
    expect(c.porBloco).toBe(true)
    expect(c.itensDoBloco).toEqual({ I: 80 })
  })
  it('EX-189', () => {
    const c = contas(prova(120, [[null, [null, null]], [null, [null, null]]]))
    expect(Object.values(c.plano)).toEqual([30, 30, 30, 30])
    expect(c.porBloco).toBe(false)
    expect(c.itensDoBloco).toEqual({ I: 60, II: 60 })
  })
  it('EX-190', () => {
    const e = prova(null, [[null, Array(5).fill(null)]])
    expect(contas(e)).toMatchObject({ total: null, porBloco: false })
    const { edital } = montarConcurso(e, 'v1')
    expect(edital.itensProva).toBe(5) // 1 cada: peso 0,2, sem dividir por zero
    expect(edital.disciplinas.map((d) => d.itensEstimados)).toEqual([1, 1, 1, 1, 1])
    expect(edital.prova).toEqual({ total: false, porBloco: false })
  })

  it('prova sem total: a matéria com número também pesa igual às outras', () =>
    expect(Object.values(contas(prova(null, [[null, [40, null, null]]])).plano)).toEqual([1, 1, 1]))

  it('matéria sem número quando não resta questão', () => {
    expect(contas(prova(70, [[null, [40, 30, null]]])).problemas).toEqual(['Não resta questão para Matéria 3: as outras matérias já somam 70.'])
    expect(contas(prova(71, [[null, [40, 30, null, null]]])).problemas).toEqual(['Resta 1 questão para 2 matérias sem número.'])
  })
  it('todas informadas somando menos que o bloco', () =>
    expect(contas(prova(100, [[60, [20, 30]], [40, [40]]])).problemas).toEqual(['As matérias do Bloco I somam 50 questões, e o bloco tem 60.']))
  it('matérias informadas passam do bloco, com outra sem número', () =>
    expect(contas(prova(100, [[60, [50, 20, null]], [40, [null]]])).problemas).toEqual(['As matérias do Bloco I somam 70 questões, e o bloco tem 60.']))
  it('blocos com soma diferente da prova', () => {
    expect(contas(prova(120, [[60, [null]], [50, [null]]])).problemas).toEqual(['Os blocos somam 110 questões, e a prova tem 120.'])
    expect(contas(prova(100, [[80, [null]]])).problemas).toEqual(['O bloco tem 80 questões, e a prova tem 100.'])
  })
  it('um bloco com total e outro sem: o resto da prova vai para o que não tem', () => {
    const c = contas(prova(100, [[60, [null, null]], [null, [10, null, null]]]))
    expect(c).toEqual({ total: 100, porBloco: false, itensDoBloco: { I: 60, II: 40 }, plano: { m1: 30, m2: 30, m3: 10, m4: 15, m5: 15 }, problemas: [] })
  })
  it('um bloco com total e outro sem: não sobra questão para o segundo', () =>
    expect(contas(prova(100, [[100, [null]], [null, [null]]])).problemas).toEqual(['Não resta questão para Matéria 2: o resto da prova já soma 100.']))
  it('blocos e matérias informadas passam da prova', () =>
    expect(contas(prova(100, [[90, [null]], [null, [20, null]]])).problemas).toEqual(['Os blocos e as matérias informadas somam 110 questões, e a prova tem 100.']))

  it('total que vem da soma dos blocos', () =>
    expect(contas(prova(null, [[60, [null, null]], [40, [null]]]))).toMatchObject({ total: 100, porBloco: true, plano: { m1: 30, m2: 30, m3: 40 }, problemas: [] }))
  it('total que vem da soma das matérias, mesmo com blocos sem número', () =>
    expect(contas(prova(null, [[null, [10, 20]], [null, [30]]]))).toMatchObject({ total: 60, porBloco: true, itensDoBloco: { I: 30, II: 30 }, problemas: [] }))
  it('soma que não fecha num bloco aparece mesmo sem o total da prova', () =>
    expect(contas(prova(null, [[60, [50, 20]], [null, [null]]])).problemas).toEqual(['As matérias do Bloco I somam 70 questões, e o bloco tem 60.']))
  it('número que não é inteiro a partir de 1', () =>
    expect(contas(prova(100, [[null, [0, 100]]])).problemas).toEqual(['O número de questões de Matéria 1 precisa ser inteiro, a partir de 1.']))

  it('a mesma matéria em dois blocos: ids e contas separados', () => {
    const e = prova(100, [[60, [40, 20]], [40, [30, 10]]])
    materia(e, 0).nome = materia(e, 2).nome = 'Língua Portuguesa'
    expect(contas(e).plano).toEqual({ m1: 40, m2: 20, m3: 30, m4: 10 })
    const { edital } = montarConcurso(e, 'v1')
    expect(edital.disciplinas.filter((d) => d.nome === 'Língua Portuguesa').map((d) => [d.id, d.bloco, d.itensEstimados])).toEqual([
      ['m1', 'I', 40],
      ['m3', 'II', 30]
    ])
  })
})

describe('o que impede criar', () => {
  const pronto = () => prova(100, [[null, [40, 30, null]]])

  it('edital conferido: nada pendente', () => expect(pendencias(pronto())).toEqual({ quantos: 0, textos: [] }))
  it('soma que não fecha', () => expect(pendencias(prova(100, [[null, [40, 30, 35]]]))).toEqual({ quantos: 1, textos: ['As matérias somam 105 questões, e a prova tem 100.'] }))
  it('formato em branco pede a escolha', () => expect(pendencias({ ...pronto(), formato: null })).toEqual({ quantos: 1, textos: ['Escolha o formato da prova.'] }))
  it('matéria sem assunto conta uma vez, mesmo marcada para conferir', () => {
    const e = pronto()
    Object.assign(materia(e), { assuntos: [], situacao: 'conferir' })
    expect(pendencias(e)).toEqual({ quantos: 1, textos: ['Matéria 1 está sem assunto.'] })
  })
  it('números, matéria, assuntos e sobras para conferir', () => {
    const e = pronto()
    e.total.situacao = 'conferir'
    e.blocos[0]!.questoes.situacao = 'conferir'
    const m = materia(e)
    m.situacao = 'conferir'
    m.questoes.situacao = 'conferir'
    m.assuntos[0]!.situacao = 'conferir'
    m.sobras = [
      { texto: 'um', pagina: 2, ignorada: false },
      { texto: 'dois', pagina: 2, ignorada: false },
      { texto: 'três', pagina: 2, ignorada: true }
    ]
    expect(pendencias(e)).toEqual({
      quantos: 7,
      textos: [
        'Confira o total de questões da prova.',
        'Confira o total de questões do Bloco I.',
        'Confira a matéria Matéria 1.',
        'Confira as questões de Matéria 1.',
        'Matéria 1: 1 assunto para conferir.',
        'Matéria 1: 2 trechos que sobraram no edital.'
      ]
    })
  })
  it('limites de matérias, assuntos, letras e nomes', () => {
    const L = LIMITES_EDITAL
    expect(pendencias(prova(82, [[null, Array(41).fill(2)]])).textos).toEqual(['O edital tem 41 matérias; o limite é 40.'])
    const e = pronto()
    const m = materia(e)
    m.assuntos = Array.from({ length: L.assuntos + 1 }, (_, i) => ({ ...m.assuntos[0]!, id: `x${i}` }))
    materia(e, 1).assuntos[0]!.titulo = 'a'.repeat(L.assunto + 1)
    materia(e, 2).nome = 'b'.repeat(L.nome + 1)
    e.cargo = '  '
    const p = pendencias(e)
    expect(p.quantos).toBe(4)
    expect(p.textos[0]).toBe('Escreva o nome do concurso.')
    expect(p.textos[1]).toBe('Matéria 1 tem 301 assuntos; o limite é 300.')
    expect(p.textos[2]).toBe('Matéria 2: 1 assunto com mais de 600 letras.')
    expect(p.textos[3]).toMatch(/^O nome da matéria "b+…" passa de 80 letras\.$/)
  })
  it('assunto e matéria sem nome', () => {
    const e = pronto()
    materia(e).assuntos[0]!.titulo = ' '
    materia(e, 1).nome = ''
    expect(pendencias(e)).toEqual({ quantos: 2, textos: ['Matéria 1: 1 assunto sem texto.', 'Há uma matéria sem nome.'] })
  })
  it('edital ou bloco sem matéria', () => {
    expect(pendencias(prova(100, []))).toEqual({ quantos: 1, textos: ['O edital está sem matéria.'] })
    expect(pendencias(prova(100, [[60, [60]], [40, []]]))).toEqual({ quantos: 1, textos: ['O Bloco II está sem matéria.'] })
  })
})

describe('códigos e montagem', () => {
  it('novoId não repete código depois de tirar um assunto', () => {
    const e = prova(10, [[null, [10]]])
    const um = novoId(e, 'a')
    const depois: EditalDaPessoa = { ...e, proximo: um.proximo }
    materia(depois).assuntos = []
    const dois = novoId(depois, 'a')
    expect(um.id).toBe(`a${e.proximo}`)
    expect(dois.id).toBe(`a${e.proximo + 1}`)
    expect(novoId(depois, 'm').id).toBe(`m${depois.proximo}`)
  })

  it('montarConcurso leva perfil, blocos, matérias e assuntos', () => {
    const e = prova(100, [[60, [null, null]], [40, [40]]])
    e.banca = 'Banca X'
    e.blocos[0]!.nome = 'Conhecimentos básicos'
    materia(e).assuntos[0] = { id: 'a7', titulo: 'Lei nº 8.112/1990', pagina: 3, leiSeca: true, situacao: 'pessoa' }
    const { perfil, edital } = montarConcurso(e, 'v3')
    expect(perfil).toEqual({
      instituicao: 'Polícia Científica',
      sigla: 'Polícia Científica',
      cargo: 'Perito Criminal',
      cargoCompleto: 'Perito Criminal',
      banca: 'Banca X',
      formato: 'me',
      blocos: { I: 'Conhecimentos básicos' },
      notaDoEdital: 'Assuntos do edital que você enviou e conferiu.',
      notaDoPeso: 'Questões não informadas no edital foram divididas por igual para montar o plano.'
    })
    expect(edital).toMatchObject({ versao: 'v3', itensProva: 100, duracaoMin: 0, prova: { total: true, porBloco: true } })
    expect(edital.blocos.map((b) => [b.id, b.itens])).toEqual([['I', 60], ['II', 40]])
    expect(edital.topicos[0]).toEqual({ id: 'a7', disciplina: 'm1', titulo: 'Lei nº 8.112/1990', leiSeca: true })
  })
  it('sem divisão, a nota diz que os números são do edital', () =>
    expect(montarConcurso(prova(100, [[null, [60, 40]]]), 'v1').perfil.notaDoPeso).toBe('Questões de cada matéria conforme o edital.'))
  it('sem formato não monta', () => expect(() => montarConcurso({ ...prova(1, [[null, [1]]]), formato: null }, 'v1')).toThrow('Escolha o formato da prova.'))
})
