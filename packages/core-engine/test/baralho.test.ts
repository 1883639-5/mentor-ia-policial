import { describe, expect, it } from 'vitest'
import { BARALHO, assuntosDoBaralho, classificarCard, converterHtml, distribuirVagas, espacoDoBaralho, montarNota, sugerirMateria, sugerirTopicos, tirarRepetidos, type CardDoBaralho, type ModeloAnki } from '../src'

const r = (t: string) => converterHtml(t, () => null)
const ME = r('Qual?<br>A) um<br>B) dois<br>C) três<br>D) quatro')

describe('SPEC 6.36: tipo e gabarito', () => {
  it('Certo/Errado pelo começo do verso', () => {
    expect(classificarCard(r('A pena é de 2 anos.'), r('ERRADO. É de 3.'))).toEqual({ tipo: 'cebraspe', gabarito: 'E', letras: [], semGabarito: false })
    expect(classificarCard(r('x'), r('<b>Certo</b>'))).toMatchObject({ tipo: 'cebraspe', gabarito: 'C' })
    expect(classificarCard(r('x'), r('CERTO Conforme a lei'))).toMatchObject({ gabarito: 'C' })
    expect(classificarCard(r('x'), r('Gabarito: Errado'))).toMatchObject({ gabarito: 'E' })
    expect(classificarCard(r('x'), r('(Incorreta)<br>porque'))).toMatchObject({ gabarito: 'E' })
  })
  it('palavra parecida no começo da frase não é gabarito', () => {
    for (const v of ['Certamente não.', 'Certa vez, o STF decidiu.', 'É certo que sim.', 'Correto funcionamento do serviço.', 'Não: errado.'])
      expect(classificarCard(r('x'), r(v))).toEqual({ tipo: 'pergunta_resposta', gabarito: null, letras: [], semGabarito: false })
  })
  it('múltipla escolha', () => {
    expect(classificarCard(ME, r('LETRA B<br>porque'))).toEqual({ tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C', 'D'], semGabarito: false })
    expect(classificarCard(ME, r('Gabarito: letra D.'))).toMatchObject({ gabarito: 'D' })
    expect(classificarCard(ME, r('c) três'))).toMatchObject({ gabarito: 'C' })
    expect(classificarCard(ME, r('A'))).toMatchObject({ gabarito: 'A' })
    expect(classificarCard(r('Qual? (A) um (B) dois (C) três'), r('Letra C'))).toMatchObject({ gabarito: 'C', letras: ['A', 'B', 'C'] })
  })
  it('EX-233: verso sem gabarito reconhecível entra como pergunta e resposta e é contado', () => {
    for (const v of ['É a segunda.', 'Letra E', 'A alternativa correta é B', 'Alternativa a ser marcada: B', 'Letras B e C', 'Letra B ou C'])
      expect(classificarCard(ME, r(v))).toEqual({ tipo: 'pergunta_resposta', gabarito: null, letras: [], semGabarito: true })
  })
  it.each(['ERRADO', 'ERRADO. A lei exige dois.', 'ERRADO A lei exige dois.', 'Errado<br>A) um está certo', 'Gabarito: ERRADO'])('alternativas com verso Certo ou Errado continuam sendo Certo/Errado: %s', (v) =>
    expect(classificarCard(ME, r(v))).toMatchObject({ tipo: 'cebraspe', gabarito: 'E' }))
  it.each([['Correta: B', 'B'], ['CORRETA: LETRA B', 'B'], ['Resposta correta: C', 'C'], ['Alternativa correta: letra A', 'A'], ['Correta - d', 'D'], ['Letra A porque a lei exige', 'A'], ['Gabarito: b', 'B'], ['Gabarito: A<br>A lei exige', 'A'], ['Resposta: E.', null]])(
    'EX-233: a letra depois de "correta" é o gabarito: %s', (v, gabarito) =>
      expect(classificarCard(ME, r(v!))).toMatchObject(gabarito ? { tipo: 'multipla_escolha', gabarito } : { tipo: 'pergunta_resposta', semGabarito: true }))
  it.each([
    'Incorreta: C', 'Errada: letra D', 'Correto: B', 'Gabarito correto: C', 'Resposta correta B', 'Correta:<br>B e C', 'Incorreta<br>C', 'Correta: B e C',
    'Resposta: A prisão preventiva exige requisitos. Letra C.', 'Gabarito: A questão trata de pena. Letra C', 'Resposta: A Constituição exige. Letra C', 'ALTERNATIVA A SER MARCADA: B'
  ])('EX-233: na dúvida, pergunta e resposta, e conta: %s', (v) => expect(classificarCard(ME, r(v))).toEqual({ tipo: 'pergunta_resposta', gabarito: null, letras: [], semGabarito: true }))
  it('alternativas em minúscula', () => {
    const me = r('Qual?<br>a) um<br>b) dois<br>c) três')
    expect(classificarCard(me, r('Letra B'))).toEqual({ tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C'], semGabarito: false })
    expect(classificarCard(me, r('a segunda'))).toMatchObject({ tipo: 'pergunta_resposta', semGabarito: true })
    expect(classificarCard(me, r('CERTO'))).toMatchObject({ tipo: 'cebraspe', gabarito: 'C' })
  })
})

describe('SPEC 6.36: frente e verso de cada modelo', () => {
  const lacuna = (verso = '{{cloze:Texto}}'): ModeloAnki => ({ cloze: true, campos: ['Texto', 'Extra'], frente: '{{cloze:Texto}}', verso })
  it('EX-236: lacuna', () => expect(montarNota(lacuna(), ['A pena é de {{c1::2 a 8}} anos', ''], 0)).toEqual({ frente: 'A pena é de [...] anos', verso: '2 a 8' }))
  it('lacunas: só a da vez some, com a dica; o campo extra vai no verso', () => {
    expect(montarNota(lacuna('{{cloze:Texto}}<br>{{Extra}}'), ['{{c1::Ana}} e {{c2::Bia::nome}}', 'x'], 1)).toEqual({ frente: 'Ana e [nome]', verso: 'Bia<br>x' })
    expect(montarNota(lacuna(), ['{{c1::um}} e {{c1::dois}}', ''], 0)).toEqual({ frente: '[...] e [...]', verso: 'um; dois' })
  })
  it('mais de dois campos usa o modelo', () => {
    const m = { cloze: false, campos: ['P', 'R', 'Nota'], frente: '{{P}}', verso: '{{FrontSide}}<hr id=answer>{{R}}{{#Nota}}<br>{{Nota}}{{/Nota}}{{^Nota}}!{{/Nota}} {{Tags}}' }
    expect(montarNota(m, ['a?', 'b', ''], 0)).toEqual({ frente: 'a?', verso: '<hr id=answer>b! ' })
    expect(montarNota(m, ['a?', 'b', 'c'], 0)?.verso).toBe('<hr id=answer>b<br>c ')
    expect(montarNota({ ...m, verso: '{{FrontSide}}<hr>{{type:R}}' }, ['a?', '', ''], 0)).toBeNull()
  })
  it('dois campos: primeiro e segundo, sem olhar o modelo; o card de volta segue o modelo', () => {
    const m = { cloze: false, campos: ['F', 'V'], frente: '{{F}}{{V}}', verso: '' }
    expect(montarNota(m, ['f', 'v'], 0)).toEqual({ frente: 'f', verso: 'v' })
    expect(montarNota({ ...m, frente: '{{V}}', verso: '{{FrontSide}}{{F}}' }, ['f', 'v'], 1)).toEqual({ frente: 'v', verso: 'f' })
  })
  it('sem frente ou sem verso; imagem conta, som não', () => {
    const m = { cloze: false, campos: ['F', 'V'], frente: '', verso: '' }
    expect(montarNota(m, ['f', '<br>&nbsp;'], 0)).toBeNull()
    expect(montarNota(m, ['[sound:a.mp3]', 'v'], 0)).toBeNull()
    expect(montarNota(m, ['f [sound:a.mp3]', '<img src=a>'], 0)).toEqual({ frente: 'f ', verso: '<img src=a>' })
  })
})

describe('SPEC 6.36: assuntos', () => {
  it('comentário com vídeo é parte do assunto de cima', () => {
    const x = assuntosDoBaralho([['Curso', '02 PENAL', '08 CRIMES'], ['Curso', '02 PENAL', '08 CRIMES', 'COMENTÁRIO COM VÍDEO'], ['Curso', '02 PENAL', '08 CRIMES']])
    expect(x).toEqual({ assuntos: [{ caminho: 'Curso > 02 PENAL > 08 CRIMES', nome: 'CRIMES', niveis: ['Curso', '02 PENAL', '08 CRIMES'] }], de: [0, 0, 0] })
  })
  it('a numeração sai do nome; número de lei, não', () =>
    expect(assuntosDoBaralho([['04.2 Redes'], ['02 1234/01 Lei'], ['1234/01 Lei'], ['8']]).assuntos.map((a) => a.nome)).toEqual(['Redes', '1234/01 Lei', '1234/01 Lei', '8']))
  it('EX-235: baralho sem subdivisão vira um assunto só, sem matéria', () => {
    const x = assuntosDoBaralho([['Meus cards'], ['Meus cards']])
    expect(x.assuntos.map((a) => a.nome)).toEqual(['Meus cards'])
    expect(sugerirMateria(x.assuntos[0]!.niveis, [{ id: 'dp', nome: 'Direito Penal' }])).toBeNull()
  })
  it('matéria: o primeiro nível que serve, sem palpite quando há empate', () => {
    const ms = [{ id: 'da', nome: 'Direito Administrativo' }, { id: 'dp', nome: 'Direito Penal' }, { id: 'inf', nome: 'Informática' }]
    expect(sugerirMateria(['Curso', '04 DIREITO PENAL E PROCESSUAL PENAL', '01 Direito administrativo do inimigo'], ms)).toBe('dp')
    expect(sugerirMateria(['Curso', '08 INFORMÁTICA', 'Redes'], ms)).toBe('inf')
    expect(sugerirMateria(['Direito', 'x'], ms)).toBeNull()
  })
  it('tópicos sugeridos', () => {
    const t = [{ id: 'a', titulo: 'Atos administrativos' }, { id: 'b', titulo: 'Licitações e contratos' }, { id: 'c', titulo: 'Lei nº 1.234/2006 (exemplo de título bem mais comprido)' }]
    expect(sugerirTopicos('Atos Administrativos: atributos', t)).toEqual({ ids: ['a'], certeza: 'boa' })
    expect(sugerirTopicos('Contratos bancários especiais', t)).toEqual({ ids: ['b'], certeza: 'duvida' })
    expect(sugerirTopicos('9999/06 drogas', t)).toEqual({ ids: [], certeza: 'nenhuma' })
    expect(sugerirTopicos('1234/06', t)).toEqual({ ids: ['c'], certeza: 'boa' })
    expect(sugerirTopicos('Emenda de 2006', t)).toEqual({ ids: [], certeza: 'nenhuma' })
  })
  it('um assunto pode cobrir vários tópicos', () =>
    expect(sugerirTopicos('Prova', ['Prova', 'Prova: exame', 'Prova documental', 'Prisão'].map((titulo, i) => ({ id: String(i), titulo })))).toEqual({ ids: ['0', '1', '2'], certeza: 'boa' }))
})

describe('SPEC 6.36: repetidos e espaço', () => {
  const c = (codigo: string, v: string, m: number | null = 0): CardDoBaralho => ({ codigo, assunto: 0, tipo: 'cebraspe', gabarito: 'C', letras: [], frente: [...r('x'), { t: 'img', m }], verso: r(v) })
  it('só o repetido por inteiro é pulado', () => {
    const { cards, pulados } = tirarRepetidos([c('1', 'Certo'), c('2', 'Certo', 1), c('3', 'Certo, pela lei')], () => 'mesma')
    expect(cards.map((x) => x.codigo)).toEqual(['1', '3'])
    expect(pulados).toBe(1)
  })
  it('negrito, espaço e quebra de linha não fazem um card diferente', () => expect(tirarRepetidos([c('1', 'Certo, pela lei'), c('2', '<b>Certo</b>,<br>pela  lei')], () => 'mesma').pulados).toBe(1))
  it('imagem diferente ou que falta não é repetição', () => expect(tirarRepetidos([c('1', 'Certo'), c('2', 'Certo', 1), c('3', 'Certo', null), c('4', 'Certo', null)], String).pulados).toBe(0))
  it('EX-237: conta com 40 MB e arquivo de 30 MB', () => expect(espacoDoBaralho({ usado: 40e6, vagasUsadas: 44, bytes: 30e6 })).toEqual({ cabe: false, faltamMb: 10 }))
  it('cabe, e as vagas também contam', () => {
    expect(espacoDoBaralho({ usado: 0, vagasUsadas: 0, bytes: 51e6 })).toEqual({ cabe: true, faltamMb: 0 })
    expect(espacoDoBaralho({ usado: 10e6, vagasUsadas: 69, bytes: 1e6 })).toEqual({ cabe: false, faltamMb: 2 })
  })
})

describe('SPEC 6.36: vagas das partes na conta', () => {
  it('as primeiras livres', () => expect(distribuirVagas(['a', 'b', 'c'], [], [0, 2])).toEqual([{ vaga: 1, sha256: 'a' }, { vaga: 3, sha256: 'b' }, { vaga: 4, sha256: 'c' }]))
  it('a parte que não mudou fica onde estava', () =>
    expect(distribuirVagas(['novo', 'b', 'b'], [{ vaga: 0, sha256: 'a' }, { vaga: 5, sha256: 'b' }, { vaga: 1, sha256: 'b' }], [])).toEqual([{ vaga: 0, sha256: 'novo' }, { vaga: 5, sha256: 'b' }, { vaga: 1, sha256: 'b' }]))
  it('a vaga que outro baralho ocupou não serve mais', () => expect(distribuirVagas(['a'], [{ vaga: 0, sha256: 'a' }], [0])).toEqual([{ vaga: 1, sha256: 'a' }]))
  it('sem lugar para todas, nenhuma', () => {
    const cheia = Array.from({ length: BARALHO.vagas - 1 }, (_, i) => i)
    expect(distribuirVagas(['a'], [], cheia)).toEqual([{ vaga: BARALHO.vagas - 1, sha256: 'a' }])
    expect(distribuirVagas(['a', 'b'], [], cheia)).toBeNull()
  })
})
