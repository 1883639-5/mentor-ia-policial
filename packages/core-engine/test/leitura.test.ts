// Subir edital (desenho de 2026-12-27, seções 5 e 6): a leitura da IA conferida com o texto do PDF.
// Os editais daqui são inventados.
import { describe, expect, it } from 'vitest'
import {
  citaNorma,
  conferirLeitura,
  juntarRepescagem,
  paginasDoCargo,
  paraRepescar,
  pendencias,
  semRepetidas,
  trocarMaterias,
  type AssuntoLido,
  type CargoLido,
  type EditalDaPessoa,
  type LeituraDoEdital,
  type MateriaLida,
  type NumeroLido
} from '../src/index'

const a = (titulo: string, pagina = 12, grupo = '', numero = ''): AssuntoLido => ({ numero, grupo, titulo, pagina })
const m = (nome: string, assuntos: AssuntoLido[], questoes: NumeroLido = null): MateriaLida => ({ nome, pagina: assuntos[0]?.pagina ?? 12, questoes, assuntos })
const leitura = (materias: MateriaLida[], mais: Partial<LeituraDoEdital> = {}): LeituraDoEdital => ({
  totalDeQuestoes: null,
  formato: 'Múltipla escolha',
  pesosDiferentes: null,
  blocos: [{ nome: '', questoes: null, materias }],
  ...mais
})
/** as páginas começam na 12, a não ser que o teste diga outra */
const conferir = (l: LeituraDoEdital, textos: string[], mais: { primeira?: number; digitalizado?: boolean } = {}) =>
  conferirLeitura(l, {
    cargo: 'CARGO 3: PERITO CRIMINAL',
    instituicao: 'Polícia Científica',
    banca: '',
    paginas: textos.map((texto, i) => ({ numero: (mais.primeira ?? 12) + i, texto })),
    digitalizado: mais.digitalizado ?? false
  })
const materias = (e: EditalDaPessoa) => e.blocos.flatMap((b) => b.materias)
const assuntos = (e: EditalDaPessoa, i = 0) => materias(e)[i]!.assuntos
const sobras = (e: EditalDaPessoa, i = 0) => materias(e)[i]!.sobras.map((s) => s.texto)

describe('conferência de cada assunto', () => {
  it('EX-191', () => {
    const e = conferir(leitura([m('Direito Administrativo', [a('conceito', 12, 'Agentes públicos')])]), ['DIREITO ADMINISTRATIVO: 1 AGENTES PUBLI-\nCOS. 1.1 Conceito.'])
    expect(assuntos(e)).toMatchObject([{ titulo: 'Agentes públicos: conceito', situacao: 'confere', pagina: 12 }])
    expect(sobras(e)).toEqual([])
  })
  it('EX-192', () => {
    const e = conferir(leitura([m('Direito Penal', [a('Crimes contra a pessoa'), a('Crimes contra a fé pública')])]), ['DIREITO PENAL: 1 Crimes contra a pessoa.'])
    expect(assuntos(e)[0]!.situacao).toBe('confere')
    expect(assuntos(e)[1]).toMatchObject({ situacao: 'conferir', motivo: 'nao-achei' })
    expect(pendencias(e).textos).toContain('Direito Penal: 1 assunto para conferir.')
  })
  it('EX-193', () => {
    const e = conferir(leitura([m('Criminalística', [a('Balística forense', 12, '', '7.3'), a('Documentoscopia', 12, '', '7.5')])]), [
      'CRIMINALÍSTICA: 7.3 Balística forense. 7.4 Perícia em local de crime. 7.5 Documentoscopia.'
    ])
    expect(materias(e)[0]!.sobras).toEqual([{ texto: '7.4 Perícia em local de crime.', pagina: 12, ignorada: false }])
  })
  it('EX-201', () => {
    const e = conferir(leitura([m('Legislação', [a('Lei nº 13.060 - Disciplina o uso dos instrumentos de', 12, '', '1'), a('Estatuto', 13, '', '2')])]), [
      'LEGISLAÇÃO: 1 Lei nº 13.060 - Disciplina o uso dos instrumentos de',
      'menor potencial ofensivo. 2 Estatuto.'
    ])
    expect(assuntos(e)[0]).toMatchObject({ situacao: 'conferir', motivo: 'cortado', leiSeca: true })
    expect(sobras(e)).toEqual(['menor potencial ofensivo.'])
  })
  it('EX-202', () => {
    const e = conferir(leitura([m('Direito Penal', [a('Aplicação da lei penal', 12, '', '1.2'), a('Lei penal no tempo', 12, '', '1.2.1')])]), [
      'DIREITO PENAL: 1.2 Aplicação da lei penal. 1.2.1 Lei penal no tempo.'
    ])
    expect(assuntos(e).map((x) => x.titulo)).toEqual(['Aplicação da lei penal: Lei penal no tempo'])
    expect(sobras(e)).toEqual([])
  })

  it('procura também na página anterior e na seguinte, mas não além', () => {
    const l = leitura([m('Física', [a('Óptica', 13), a('Acústica', 13), a('Dinâmica', 13)])])
    const e = conferir(l, ['Óptica.', 'FÍSICA: Outro.', 'Acústica.', 'Dinâmica.'])
    expect(assuntos(e).map((x) => x.situacao)).toEqual(['confere', 'confere', 'conferir'])
  })
  it('o grupo pode estar uma página antes do assunto', () => {
    const e = conferir(leitura([m('Física', [a('Lentes', 14, 'Óptica geométrica')])]), ['FÍSICA: 1 Óptica geométrica.', 'espelhos', '1.9 Lentes.'])
    expect(assuntos(e)[0]!.situacao).toBe('confere')
  })
  it('o assunto que atravessa a virada da página confere', () => {
    const e = conferir(leitura([m('Física', [a('Leis da óptica geométrica')])]), ['FÍSICA: 1 Leis da óptica', 'geométrica.'])
    expect(assuntos(e)[0]!.situacao).toBe('confere')
    expect(sobras(e)).toEqual([])
  })
  it('texto que continua no começo do próximo item não é corte', () => {
    const e = conferir(leitura([m('Física', [a('Óptica'), a('Acústica')]), m('Química', [a('Átomos')])]), ['FÍSICA\nÓptica\nAcústica\nQUÍMICA\nÁtomos'])
    expect(materias(e).flatMap((x) => x.assuntos.map((y) => y.situacao))).toEqual(['confere', 'confere', 'confere'])
  })
  it('título já terminado em ponto não é corte, e perde o ponto final', () => {
    const e = conferir(leitura([m('Física', [a('Óptica.')])]), ['FÍSICA: 1 Óptica. Bibliografia sugerida'])
    expect(assuntos(e)[0]).toMatchObject({ titulo: 'Óptica', situacao: 'confere' })
  })
  it('o mesmo item repetido pela IA entra uma vez', () => {
    const e = conferir(leitura([m('Física', [a('Óptica', 12, '', '1'), a('Óptica', 12, '', '1')])]), ['FÍSICA: 1 Óptica.'])
    expect(assuntos(e)).toHaveLength(1)
  })
  it('numeração que veio junto do título ou do grupo sai', () => {
    const e = conferir(leitura([m('Física', [a('1.1 Lentes', 12, '1 Óptica', '1.1')])]), ['FÍSICA: 1 Óptica. 1.1 Lentes.'])
    expect(assuntos(e)[0]).toMatchObject({ titulo: 'Óptica: Lentes', situacao: 'confere' })
  })
})

describe('item que tem subitens', () => {
  it('grupo que é o nome da matéria não conta como grupo', () => {
    const e = conferir(leitura([m('Direito Penal', [a('Princípios do Direito Penal.', 12, 'DIREITO PENAL', '1.1'), a('Legalidade.', 12, 'DIREITO PENAL', '1.1.1'), a('Pena.', 12, 'DIREITO PENAL', '1.2')])]), [
      '1. DIREITO PENAL: 1.1 Princípios do Direito Penal. 1.1.1 Legalidade. 1.2 Pena.'
    ])
    expect(assuntos(e).map((x) => x.titulo)).toEqual(['Princípios do Direito Penal: Legalidade', 'Pena'])
    expect(sobras(e)).toEqual([])
  })
  it('item-pai com lista própria continua', () => {
    const e = conferir(leitura([m('Direito', [a('Atos: conceito; requisitos', 12, '', '1'), a('Vícios', 12, 'Atos: conceito; requisitos', '1.1')])]), [
      'DIREITO: 1 Atos: conceito; requisitos. 1.1 Vícios.'
    ])
    expect(assuntos(e)).toHaveLength(2)
    expect(assuntos(e)[0]!.titulo).toBe('Atos: conceito; requisitos')
  })
  it('numeração que recomeça não faz pai de quem está em outra lista', () => {
    const e = conferir(
      leitura([m('Direito', [a('Fontes', 12, 'Parte A', '1'), a('Costumes', 12, 'Parte A', '2'), a('Atos', 12, 'Parte B', '1'), a('Vícios', 12, '', '1.1')])]),
      ['DIREITO: Parte A 1 Fontes. 2 Costumes. Parte B 1 Atos. 1.1 Vícios.']
    )
    expect(assuntos(e).map((x) => x.titulo)).toEqual(['Parte A: Fontes', 'Parte A: Costumes', 'Atos: Vícios'])
  })
  it('pai de quem veio com outro grupo não some', () => {
    const e = conferir(leitura([m('Direito', [a('Fontes', 12, '', '1'), a('Costumes', 12, 'Teoria geral', '1.1')])]), ['DIREITO: Teoria geral. 1 Fontes. 1.1 Costumes.'])
    expect(assuntos(e).map((x) => x.titulo)).toEqual(['Fontes', 'Teoria geral: Costumes'])
  })
})

describe('o que sobrou', () => {
  it('assunto curto não cobre outro lugar igual', () => {
    const e = conferir(leitura([m('Português', [a('Crase', 12, '', '1'), a('Regência verbal', 12, '', '2')])]), ['PORTUGUÊS: 1 Crase. 2 Regência verbal. 3 Crase. 4 Fim'])
    expect(sobras(e)).toEqual(['3 Crase.'])
  })
  it('o primeiro assunto que não veio sobra inteiro, mesmo repetindo o nome da matéria', () => {
    const e = conferir(leitura([m('Estatística', [a('Probabilidade', 12, '', '2')])]), ['ESTATÍSTICA: 1 Estatística descritiva. 2 Probabilidade.'])
    expect(sobras(e)).toEqual(['1 Estatística descritiva.'])
  })
  it('o mesmo assunto em duas matérias fica nas duas', () => {
    const e = conferir(leitura([m('Português', [a('Redação oficial')]), m('Arquivologia', [a('Redação oficial')])]), [
      'PORTUGUÊS: 1 Redação oficial. ARQUIVOLOGIA: 1 Redação oficial.'
    ])
    expect(materias(e).map((x) => x.assuntos.map((y) => [y.titulo, y.situacao]))).toEqual([[['Redação oficial', 'confere']], [['Redação oficial', 'confere']]])
    expect([sobras(e, 0), sobras(e, 1)]).toEqual([[], []])
  })
  it('o título do bloco seguinte não é sobra da matéria anterior', () => {
    const blocos = [
      { nome: 'Conhecimentos Básicos', questoes: null, materias: [m('Português', [a('Crase')])] },
      { nome: 'Conhecimentos Específicos', questoes: null, materias: [m('Criminalística', [a('Balística')])] }
    ]
    const e = conferir(leitura([], { blocos }), ['PORTUGUÊS: 1 Crase.\nCONHECIMENTOS ESPECÍFICOS\nCRIMINALÍSTICA: 1 Balística.'])
    expect([sobras(e, 0), sobras(e, 1)]).toEqual([[], []])
  })
  it('a mesma matéria em dois blocos: cada uma com o seu trecho', () => {
    const l = leitura([])
    l.blocos = [
      { nome: 'Básicos', questoes: null, materias: [m('Direito', [a('Fontes', 12, '', '1')])] },
      { nome: 'Específicos', questoes: null, materias: [m('Direito', [a('Atos', 13, '', '1')])] }
    ]
    const e = conferir(l, ['DIREITO: 1 Fontes. 2 Costumes do lugar.', 'DIREITO: 1 Atos. 2 Vícios. 3 Prazos'])
    expect(e.blocos.map((b) => [b.id, b.nome, b.materias[0]!.sobras.map((s) => s.texto)])).toEqual([
      ['I', 'Básicos', ['2 Costumes do lugar.']],
      ['II', 'Específicos', ['2 Vícios.', '3 Prazos']]
    ])
  })
  it('trecho numerado de 4 letras sobra; sem número, só a partir de 20', () => {
    const l = leitura([m('Direito', [a('Fontes'), a('Costumes')])])
    expect(sobras(conferir(l, ['DIREITO: 7.3 Fontes. 7.4 Dolo. 7.5 Costumes.']))).toEqual(['7.4 Dolo.'])
    expect(sobras(conferir(l, ['DIREITO: Fontes. Dolo. Costumes.']))).toEqual([])
    expect(sobras(conferir(l, ['DIREITO: Fontes. Dolo eventual e culpa grave. Costumes.']))).toEqual(['Dolo eventual e culpa grave.'])
  })
  it('itens numerados seguidos sobram um a um', () => {
    const e = conferir(leitura([m('Direito', [a('Fontes', 12, '', '1'), a('Costumes', 12, '', '5')])]), ['DIREITO: 1 Fontes. 2 Dolo. 3 Culpa. 4 Lei nº 8.112/1990. 5 Costumes.'])
    expect(sobras(e)).toEqual(['2 Dolo.', '3 Culpa.', '4 Lei nº 8.112/1990.'])
  })
  it('número de página não conta', () => {
    const e = conferir(leitura([m('Direito', [a('Fontes', 12), a('Costumes', 13)])]), ['DIREITO: 1 Fontes.\n3 de 60', '2 Costumes.'])
    expect(sobras(e)).toEqual([])
  })
  it('na última matéria, os itens que seguem a numeração também sobram; o que vem depois, não', () => {
    const e = conferir(leitura([m('Direito', [a('Fontes', 12, '', '1'), a('Costumes', 12, '', '2')])]), [
      'DIREITO: 1 Fontes. 2 Costumes. 3 Dolo eventual. 4 Culpa.',
      'ANEXO IV DECLARAÇÃO DE BENS. 1 Nome completo da pessoa.'
    ])
    expect(sobras(e)).toEqual(['3 Dolo eventual.', '4 Culpa.'])
  })
  it('páginas de outra parte do edital não viram sobra', () => {
    const l = leitura([m('Direito', [a('Fontes', 60, '', '1')]), m('Física', [a('Óptica', 60, '', '1')])])
    const e = conferirLeitura(l, {
      cargo: 'X',
      instituicao: 'Y',
      banca: 'Z',
      digitalizado: false,
      paginas: [
        { numero: 14, texto: 'As provas de DIREITO: e FÍSICA: terão 60 questões cada uma, no dia marcado.' },
        { numero: 60, texto: 'DIREITO: 1 Fontes. FÍSICA: 1 Óptica.' }
      ]
    })
    expect([sobras(e, 0), sobras(e, 1)]).toEqual([[], []])
  })
})

describe('os números', () => {
  const n = (valor: number, trecho: string, pagina = 12) => ({ valor, trecho, pagina })
  const com = (q: NumeroLido, texto: string) => materias(conferir(leitura([m('Direito', [a('Fontes')], q)]), [texto + ' DIREITO: 1 Fontes.']))[0]!.questoes

  it('EX-194', () => {
    expect(com(n(40, 'Direito: 40 questões'), 'Direito: 40 questões.')).toEqual({ valor: 40, pagina: 12, situacao: 'confere' })
    expect(com(n(40, 'Direito: 40 questões'), 'Direito: 30 questões.')).toEqual({ valor: 40, pagina: 12, situacao: 'conferir' })
  })
  it('o valor precisa aparecer inteiro no trecho', () => {
    expect(com(n(20, 'são 120 questões'), 'são 120 questões').situacao).toBe('conferir')
    expect(com(n(200, 'são 1.200 vagas'), 'são 1.200 vagas').situacao).toBe('conferir')
    expect(com(n(5, 'Direito 05'), 'Direito 05').situacao).toBe('confere')
  })
  it('zero ou vazio é não informado', () => {
    expect(com(null, '')).toEqual({ valor: null, pagina: null, situacao: 'confere' })
    expect(com(n(0, 'Direito'), 'Direito')).toEqual({ valor: null, pagina: null, situacao: 'confere' })
  })
  it('total, blocos, formato, cargo e banca', () => {
    const l = leitura([m('Direito', [a('Fontes')])], { totalDeQuestoes: n(80, 'prova de 80 questões'), formato: 'Certo ou Errado' })
    l.blocos[0]!.questoes = n(60, 'bloco de 60')
    const e = conferir(l, ['prova de 80 questões. DIREITO: 1 Fontes.'])
    expect(e).toMatchObject({ cargo: 'PERITO CRIMINAL', instituicao: 'Polícia Científica', banca: null, formato: 'ce', total: { valor: 80, situacao: 'confere' } })
    expect(e.blocos[0]).toMatchObject({ id: 'I', nome: '', questoes: { valor: 60, situacao: 'conferir' } })
    expect(conferir(leitura([], { formato: '' }), ['']).formato).toBeNull()
  })
  it('pesos diferentes: só com o trecho achado no edital, e com a página dele', () => {
    const pesos = (trecho: string) => conferir(leitura([], { pesosDiferentes: { pagina: 40, trecho } }), ['nada', 'Direito vale 2,0 pontos']).pesos
    expect(pesos('Direito vale 2,0 pontos')).toEqual({ pagina: 13, trecho: 'Direito vale 2,0 pontos' })
    expect(pesos('Física vale 3,0 pontos')).toBeNull()
  })
})

describe('repescagem', () => {
  const texto = ['DIREITO: 1 Fontes. FÍSICA: 1 Óptica. 2 Acústica. 3 Dinâmica. 4 Cinemática. 5 Estática. 6 Ondas. 7 Calor.']
  const fisica = (...t: string[]) => m('Física', t.map((x) => a(x)))
  const direito = m('Direito', [a('Fontes', 12, '', '1')], { valor: 7, pagina: 12, trecho: 'x' })

  it('EX-203', () => {
    const vazia = conferir(leitura([direito, m('Física', [])]), texto)
    const id = materias(vazia)[1]!.id
    expect(paraRepescar(vazia)).toEqual([id])
    const deNovo = juntarRepescagem(vazia, conferir(leitura([direito, m('Física', [])]), texto), [id])
    expect(materias(deNovo)[1]).toMatchObject({ id, assuntos: [] })
    expect(pendencias(deNovo).textos).toContain('Física está sem assunto.')
  })
  it('a matéria que veio vazia não pede mais nada depois que a pessoa escreve os assuntos dela', () => {
    const e = conferir(leitura([direito, m('Física', [])]), texto)
    const escrita = { ...e, blocos: e.blocos.map((b) => ({ ...b, materias: b.materias.map((x) => (x.nome === 'Física' ? { ...x, assuntos: [{ id: 'a99', titulo: 'Óptica', pagina: null, leiSeca: false, situacao: 'pessoa' as const }] } : x)) })) }
    expect(pendencias(escrita).textos.filter((t) => t.includes('Física'))).toEqual([])
  })
  it('a mesma matéria em dois blocos: pedir uma de novo não mexe na outra, nem no que sobrou dela', () => {
    const paginas = ['BLOCO I LÍNGUA PORTUGUESA: 1 Crase. 2 Regência. 3 Pontuação correta.\nBLOCO II LÍNGUA PORTUGUESA: 1 Fonologia. 2 Morfologia.']
    const lp = (...t: string[]) => m('Língua Portuguesa', t.map((x, i) => a(x, 12, '', String(i + 1))))
    const em = (um: MateriaLida, dois: MateriaLida[]) =>
      leitura([], { blocos: [{ nome: 'Bloco I', questoes: null, materias: [um] }, { nome: 'Bloco II', questoes: null, materias: dois }] })
    const lido = em(lp('Crase', 'Regência'), [lp()])
    const antes = conferir(lido, paginas)
    expect(sobras(antes, 0).join()).toContain('3 Pontuação correta.')
    const ids = paraRepescar(antes)
    expect(ids).toEqual([materias(antes)[1]!.id])
    const completa = em(lp('Crase', 'Regência', 'Pontuação correta'), [lp('Fonologia', 'Morfologia')])
    const so2 = leitura([lp('Fonologia', 'Morfologia')])
    for (const nova of [completa, so2]) {
      const junto = juntarRepescagem(antes, conferir(trocarMaterias(lido, nova, [1]), paginas), ids)
      expect(assuntos(junto, 0).map((x) => x.titulo)).toEqual(['Crase', 'Regência'])
      expect(sobras(junto, 0).join()).toContain('3 Pontuação correta.')
      expect(assuntos(junto, 1).map((x) => x.titulo)).toEqual(['Fonologia', 'Morfologia'])
    }
  })
  it('cinco trechos sobrando pedem de novo; quatro, não', () => {
    const e = (...t: string[]) => conferir(leitura([direito, fisica(...t)]), texto)
    expect(paraRepescar(e('Óptica', 'Calor'))).toHaveLength(1)
    expect(paraRepescar(e('Óptica', 'Acústica', 'Calor'))).toEqual([])
  })
  it('juntarRepescagem fica com a versão que deixa menos sobra', () => {
    const antes = conferir(leitura([direito, fisica('Óptica', 'Calor')]), texto)
    const boa = conferir(leitura([direito, fisica('Óptica', 'Acústica', 'Dinâmica', 'Cinemática', 'Estática', 'Ondas', 'Calor')]), texto)
    const ids = paraRepescar(antes)
    const junto = juntarRepescagem(antes, boa, ids)
    expect(assuntos(junto, 1)).toHaveLength(7)
    expect(materias(junto).map((x) => x.id)).toEqual(materias(antes).map((x) => x.id))
    expect(materias(junto)[0]).toEqual(materias(antes)[0])
    const codigos = materias(junto).flatMap((x) => [x.id, ...x.assuntos.map((y) => y.id)])
    expect(new Set(codigos).size).toBe(codigos.length)
    expect(junto.proximo).toBeGreaterThan(Math.max(...codigos.map((c) => Number(c.slice(1)))))
    // ao contrário: a segunda leitura foi pior, e fica a primeira
    expect(assuntos(juntarRepescagem(boa, antes, [materias(boa)[1]!.id]), 1)).toHaveLength(7)
  })
  it('trocarMaterias põe só as pedidas, pela posição, e não aceita versão vazia', () => {
    const l = leitura([direito, fisica('Óptica')])
    const nova = leitura([m('DIREITO', [a('Inventado')]), m('FISICA', [a('Óptica'), a('Acústica')])])
    const nomes = (x: LeituraDoEdital) => x.blocos[0]!.materias.map((y) => [y.nome, y.assuntos.length])
    expect(nomes(trocarMaterias(l, nova, [1]))).toEqual([['Direito', 1], ['Física', 2]])
    expect(nomes(trocarMaterias(l, leitura([m('Física', [])]), [1]))).toEqual([['Direito', 1], ['Física', 1]])
  })
})

describe('página que não existe', () => {
  it('vira a da matéria ou nenhuma, e o assunto continua sendo achado', () => {
    const texto = ['DIREITO: 1 Fontes. 2 Costumes.', 'Total de 60 questões']
    const e = conferir(
      leitura([{ ...m('Direito', [a('Fontes', 0, '', '1'), a('Costumes', 999, '', '2')]), pagina: 12 }], { totalDeQuestoes: { valor: 60, pagina: 0, trecho: '60 questões' } }),
      texto
    )
    expect(assuntos(e)).toMatchObject([{ pagina: 12, situacao: 'confere' }, { pagina: 12, situacao: 'confere' }])
    expect(e.total).toMatchObject({ valor: 60, pagina: null })
  })
  it('no digitalizado, sem a página da matéria também, fica sem página', () => {
    const e = conferir(leitura([{ ...m('Direito', [a('Fontes', 0)]), pagina: -1 }], { pesosDiferentes: { pagina: 0, trecho: 'peso 2' } }), ['', ''], { digitalizado: true })
    expect(assuntos(e)[0]!.pagina).toBeNull()
    expect(e.pesos === null || e.pesos.pagina >= 1).toBe(true)
  })
})

describe('PDF digitalizado', () => {
  it('digitalizado: toda matéria fica para conferir', () => {
    const e = conferir(leitura([m('Direito', [a('Fontes')], { valor: 5, pagina: 12, trecho: '5' }), m('Física', [a('Óptica')])]), ['', ''], { digitalizado: true })
    expect(materias(e).map((x) => [x.situacao, x.questoes.situacao, x.sobras.length])).toEqual([
      ['conferir', 'conferir', 0],
      ['conferir', 'confere', 0]
    ])
  })
})

describe('as páginas que vão para o segundo pedido', () => {
  const cargo = (mais: Partial<CargoLido>): CargoLido => ({ nome: 'AGENTE', paginasDoQuadroDeProvas: [], paginasDoConteudo: [], tituloDoConteudo: '', tituloSeguinte: '', ...mais })
  const paginas = Array.from({ length: 10 }, (_, i) => `texto ${i + 1}`)
  const numeros = (ps: { numero: number }[]) => ps.map((p) => p.numero)

  it('quadro e conteúdo, com uma página de folga', () => {
    expect(numeros(paginasDoCargo(paginas, cargo({ paginasDoQuadroDeProvas: [2], paginasDoConteudo: [6, 7] })))).toEqual([1, 2, 3, 5, 6, 7, 8])
    expect(numeros(paginasDoCargo(paginas, cargo({ paginasDoConteudo: [1, 10, 99] })))).toEqual([1, 2, 9, 10])
  })
  it('EX-204', () => {
    const p = [...paginas]
    p[5] = 'CARGO 15: ESCRIVÃO: 1 Arquivologia.\nCARGO 16: AGENTE\n1 Estatística.'
    p[7] = '9 Contabilidade.\nCARGO 17: PAPILOSCOPISTA\n1 Biologia.'
    const r = paginasDoCargo(p, cargo({ paginasDoConteudo: [6, 7, 8], tituloDoConteudo: 'Cargo 16: Agente', tituloSeguinte: 'Cargo 17: Papiloscopista' }))
    expect(numeros(r)).toEqual([6, 7, 8])
    expect(r[0]!.texto).toBe('CARGO 16: AGENTE\n1 Estatística.')
    expect(r[2]!.texto).toBe('9 Contabilidade.\n')
  })
  it('o cargo seguinte que abre a página de folga: ela não vai', () => {
    const p = [...paginas]
    p[7] = 'CARGO 17: PAPILOSCOPISTA\n1 Biologia.'
    expect(numeros(paginasDoCargo(p, cargo({ paginasDoConteudo: [6, 7], tituloSeguinte: 'Cargo 17: Papiloscopista' })))).toEqual([5, 6, 7])
  })
  it('página que é do quadro e do conteúdo vai inteira', () => {
    const p = [...paginas]
    p[5] = 'Direito 40 questões\nCARGO 16: AGENTE\n1 Estatística.'
    const r = paginasDoCargo(p, cargo({ paginasDoQuadroDeProvas: [6], paginasDoConteudo: [6, 7], tituloDoConteudo: 'CARGO 16: AGENTE' }))
    expect(r.find((x) => x.numero === 6)!.texto).toBe(p[5])
  })
  it('parte comum antes do título do cargo: as páginas que a IA listou ficam', () => {
    const p = [...paginas]
    p[5] = 'CONHECIMENTOS BÁSICOS: 1 Crase.'
    p[6] = 'fim da parte comum.\nCARGO 16: AGENTE\n1 Estatística.'
    const r = paginasDoCargo(p, cargo({ paginasDoConteudo: [6, 7, 8], tituloDoConteudo: 'CARGO 16: AGENTE' }))
    expect(numeros(r)).toEqual([5, 6, 7, 8, 9])
    expect(r[2]!.texto).toBe(p[6])
  })
  it('parte comum na mesma página do título do cargo: a página vai inteira', () => {
    const p = [...paginas]
    p[5] = 'CONHECIMENTOS BÁSICOS PARA TODOS OS CARGOS: 1 Crase.\nCARGO 16: AGENTE\n1 Estatística.'
    const r = paginasDoCargo(p, cargo({ paginasDoConteudo: [6], tituloDoConteudo: 'CARGO 16: AGENTE' }))
    expect(r.find((x) => x.numero === 6)!.texto).toBe(p[5])
  })
  it('título do cargo que não está no texto: nada é cortado', () => {
    const r = paginasDoCargo(paginas, cargo({ paginasDoConteudo: [6], tituloDoConteudo: 'CARGO 99: OUTRO', tituloSeguinte: 'CARGO 100: MAIS' }))
    expect(r).toEqual([5, 6, 7].map((numero) => ({ numero, texto: `texto ${numero}` })))
  })
})

describe('cabeçalho e rodapé', () => {
  const cem = (f: (i: number) => string) => Array.from({ length: 100 }, (_, i) => f(i + 1))

  it('EX-205', () => {
    const lista = 'LÍNGUA PORTUGUESA: 1 Crase. 2 Regência.'
    const r = semRepetidas(cem((i) => (i <= 3 ? `${lista}\nCargo ${i}` : `Texto da folha ${i}`)))
    expect(r.slice(0, 3).every((t) => t.includes(lista))).toBe(true)
  })
  it('linha em mais da metade das páginas sai, mesmo com outra caixa', () => {
    const r = semRepetidas(cem((i) => `${i % 2 ? 'ESTADO DO PARANÁ' : 'Estado do Paraná'}\nTexto ${i}`))
    expect(r[4]).toBe('Texto 5')
  })
  it('número de página na borda sai; número solto no meio fica', () => {
    const r = semRepetidas(cem((i) => `${i}\n${i === 80 ? 'Quadro\n80\n' : ''}fim ${i}\nPágina ${i} de 100`))
    expect(r[79]).toBe('Quadro\n80\nfim 80')
  })
  it('edital de duas páginas não perde a linha que está nas duas', () => expect(semRepetidas(['Crase\nx', 'Crase\ny'])).toEqual(['Crase\nx', 'Crase\ny']))
})

it('citaNorma', () => {
  for (const s of ['Lei nº 8.112/1990', 'Constituição Federal: art. 5º', 'Decreto nº 1.171', 'Lei Complementar Estadual n.º 14/1982', 'Decreto-Lei nº 2.848/1940', 'CF/88', 'Leis 9.099/1995 e 10.259/2001'])
    expect(citaNorma(s), s).toBe(true)
  for (const s of ['Leis de Newton', 'Lei de Ohm', 'Controle de constitucionalidade', 'Lei penal no tempo', 'Constituição da célula']) expect(citaNorma(s), s).toBe(false)
})
