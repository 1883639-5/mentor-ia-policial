import { describe, expect, it } from 'vitest'
import { abrirDossieGuardado, aplicarDossie, compararDossies, fonteDoTopico, lerDossie, LIMITE_DOSSIE, listaParaDossie, type Dossie, type EditalDoDossie, type TopicoDoDossie } from '../src'

// SPEC 6.26 — o dossiê é um arquivo que a pessoa importa. Tudo aqui é inventado.

const edital: EditalDoDossie = {
  versao: 'v1',
  itensProva: 16,
  duracaoMin: 60,
  blocos: [
    { id: 'I', itens: 10 },
    { id: 'II', itens: 6 }
  ],
  disciplinas: [
    { id: 'mat-a', nome: 'Matéria A', bloco: 'I', itensEstimados: 5 },
    { id: 'mat-b', nome: 'Matéria B', bloco: 'I', itensEstimados: 5 },
    { id: 'mat-c', nome: 'Matéria C', bloco: 'II', itensEstimados: 6 }
  ],
  topicos: [
    { id: 'a1', disciplina: 'mat-a', titulo: 'Tópico A1' },
    { id: 'a2', disciplina: 'mat-a', titulo: 'Tópico A2' },
    { id: 'b1', disciplina: 'mat-b', titulo: 'Tópico B1' },
    { id: 'c1', disciplina: 'mat-c', titulo: 'Tópico C1' }
  ]
}

const base = (): Dossie => ({
  formato: 'delogocon-dossie/1',
  concurso: 'conc-x',
  editalVersao: 'v1',
  topicos: [
    { id: 'a1', incidencia: 'alta', documento: 'Dossiê Exemplo', pagina: '1', tema: 'Tema exemplo' },
    { id: 'b1', incidencia: 'media', documento: 'Dossiê Exemplo' }
  ]
})
const t = (id: string, incidencia: TopicoDoDossie['incidencia'], documento = 'D'): TopicoDoDossie => ({ id, incidencia, documento })

const ler = (d: unknown) => lerDossie(typeof d === 'string' ? d : JSON.stringify(d), 'conc-x', edital)
const erros = (d: unknown) => {
  const r = ler(d)
  return r.ok ? [] : r.erros
}

describe('SPEC 6.26 — ler o arquivo', () => {
  it('EX-75: aceita o dossiê válido', () => {
    expect(ler(base())).toEqual({ ok: true, dossie: base(), semCorrespondencia: [], editalDiferente: false })
  })

  it('aceita cerca de código e BOM', () => {
    expect(ler('\uFEFF' + JSON.stringify(base())).ok).toBe(true)
    expect(ler('```json\n' + JSON.stringify(base()) + '\n```\n').ok).toBe(true)
    expect(ler('```\r\n' + JSON.stringify(base()) + '\r\n```').ok).toBe(true)
  })

  it('aceita a resposta copiada inteira, com texto antes e depois da cerca', () => {
    const cerca = '```json\n' + JSON.stringify(base(), null, 2) + '\n```'
    expect(ler(`Aqui está o arquivo:\n\n${cerca}`).ok).toBe(true)
    expect(ler(`${cerca}\n\nQuer que eu ajuste algo?`).ok).toBe(true)
    expect(ler(`Pronto.\r\n\r\n${cerca.replace('\n', '\n\uFEFF')}\r\nFim.`).ok).toBe(true)
    expect(ler('Aqui está o arquivo:\n```json\n{\n```')).toEqual({ ok: false, erros: ['O arquivo não é um JSON válido.'] })
  })

  it('normaliza acento, maiúsculas e página numérica', () => {
    const r = ler({ ...base(), topicos: [{ id: 'a1', incidencia: 'Média', documento: ' Dossiê Exemplo ', pagina: 3 }] })
    expect(r.ok && r.dossie.topicos).toEqual([{ id: 'a1', incidencia: 'media', documento: 'Dossiê Exemplo', pagina: '3' }])
  })

  it('EX-76: recusa o arquivo de outro concurso', () => {
    expect(erros({ ...base(), concurso: 'conc-y' })).toEqual(['Este dossiê é do concurso "conc-y", e o aberto é "conc-x".'])
  })

  it('recusa o que não é um objeto JSON', () => {
    for (const x of ['oi', 'null', '[]', '3']) expect(erros(x), x).toEqual(['O arquivo não é um JSON válido.'])
  })

  it('recusa formato desconhecido', () => {
    expect(erros({ ...base(), formato: 'x/9' })).toEqual(['Formato desconhecido: "x/9". O esperado é "delogocon-dossie/1".'])
  })

  it('recusa arquivo grande, contando bytes e não letras', () => {
    expect(erros(' '.repeat(LIMITE_DOSSIE + 1))).toEqual(['O arquivo passa de 900 KB.'])
    expect(erros('é'.repeat(LIMITE_DOSSIE / 2 + 1))).toEqual(['O arquivo passa de 900 KB.'])
  })

  it('recusa sem a lista de tópicos', () => {
    expect(erros({ ...base(), topicos: undefined })).toEqual(['O arquivo precisa ter a lista "topicos".'])
  })

  it('junta os erros de cada tópico', () => {
    expect(
      erros({
        ...base(),
        topicos: [
          { id: 'a1', incidencia: 'altíssima', documento: 'D' },
          { id: 'a2', incidencia: 'alta' },
          { id: 'b1', incidencia: 'alta', documento: 'D: x' },
          { id: 'c1', incidencia: 'alta', documento: 'D' },
          { id: 'c1', incidencia: 'baixa', documento: 'D' }
        ]
      })
    ).toEqual([
      'Tópico "a1": incidência "altíssima" não existe. Use alta, media ou baixa.',
      'Tópico "a2": falta o documento.',
      'Tópico "b1": o documento não pode ter dois-pontos seguidos de espaço.',
      'Tópico "c1" aparece mais de uma vez.'
    ])
  })

  it('aponta tópico sem id e página com dois-pontos', () => {
    expect(erros({ ...base(), topicos: [{ incidencia: 'alta', documento: 'D' }, null, { ...t('a1', 'alta'), pagina: '1: x' }] })).toEqual([
      'O tópico número 1 da lista não tem "id".',
      'O tópico número 2 da lista não tem "id".',
      'Tópico "a1": a página não pode ter dois-pontos seguidos de espaço.'
    ])
  })

  it('EX-77: descarta e lista o tópico que não existe no edital', () => {
    const r = ler({ ...base(), topicos: [...base().topicos, t('zz', 'alta')] })
    expect(r).toMatchObject({ ok: true, semCorrespondencia: ['zz'] })
    expect(r.ok && r.dossie.topicos.map((x) => x.id)).toEqual(['a1', 'b1'])
  })

  it('avisa quando a versão do edital é outra', () => {
    expect(ler({ ...base(), editalVersao: 'v0' })).toMatchObject({ ok: true, editalDiferente: true })
  })

  it('EX-78: itens por matéria precisam fechar com os blocos', () => {
    const com = (itens: object, nota = 'Nota.') => erros({ ...base(), itensPorMateria: itens, notaDoPeso: nota })
    expect(com({ 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 })).toEqual([])
    expect(com({ 'mat-a': 7, 'mat-b': 4, 'mat-c': 6 })).toEqual(['Bloco I: os itens somam 11, e o edital tem 10.'])
    expect(com({ 'mat-a': 7, 'mat-c': 6 })).toEqual(['Falta a quantidade de itens da matéria "mat-b".'])
    expect(com({ 'mat-a': -1, 'mat-b': 3.5, 'mat-c': 6 })).toEqual([
      'Itens da matéria "mat-a" precisam ser um número inteiro, de 0 em diante.',
      'Itens da matéria "mat-b" precisam ser um número inteiro, de 0 em diante.'
    ])
    expect(com({ 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 }, '')).toEqual(['Falta "notaDoPeso", que diz de onde vêm os itens por matéria.'])
  })
})

describe('SPEC 6.26 — abrir o guardado ou publicado', () => {
  it('normaliza os tópicos e devolve igual o que já estava certo', () => {
    expect(abrirDossieGuardado(JSON.stringify(base()))).toEqual(base())
    const cru = { ...base(), topicos: [{ id: 'a1', incidencia: 'Média', documento: ' D ', pagina: 3 }] }
    expect(abrirDossieGuardado(JSON.stringify(cru))?.topicos).toEqual([{ id: 'a1', incidencia: 'media', documento: 'D', pagina: '3' }])
  })
})

describe('SPEC 6.26 — aplicar no edital', () => {
  it('escreve a fonte com o que houver', () => {
    expect(fonteDoTopico({ documento: 'D' })).toBe('D')
    expect(fonteDoTopico({ documento: 'D', pagina: '2' })).toBe('D, p. 2')
    expect(fonteDoTopico({ documento: 'D', pagina: '2', tema: 'X' })).toBe('D, p. 2: X')
    expect(fonteDoTopico({ documento: 'D', tema: 'X' })).toBe('D: X')
  })

  it('EX-79: aplicar troca a incidência inteira e preserva o resto', () => {
    const antigo: EditalDoDossie = { ...edital, topicos: edital.topicos.map((x) => (x.id === 'a2' ? { ...x, incidencia: 'baixa' as const, incidenciaFonte: 'Velha' } : x)) }
    const copia = structuredClone(antigo)
    const r = aplicarDossie(antigo, base())
    expect(r.topicos.find((x) => x.id === 'a1')).toEqual({ id: 'a1', disciplina: 'mat-a', titulo: 'Tópico A1', incidencia: 'alta', incidenciaFonte: 'Dossiê Exemplo, p. 1: Tema exemplo' })
    expect(r.topicos.find((x) => x.id === 'a2')).toEqual({ id: 'a2', disciplina: 'mat-a', titulo: 'Tópico A2' })
    expect(r.disciplinas).toEqual(edital.disciplinas)
    expect(r.versao).toBe('v1')
    expect(antigo).toEqual(copia)
  })

  it('sem dossiê, o edital fica como está', () => {
    expect(aplicarDossie(edital, null)).toEqual(edital)
  })

  it('troca os itens por matéria quando eles fecham com os blocos', () => {
    const r = aplicarDossie(edital, { ...base(), itensPorMateria: { 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 }, notaDoPeso: 'N' })
    expect(r.disciplinas.map((d) => d.itensEstimados)).toEqual([7, 3, 6])
  })

  it('dossiê velho: ignora tópico que sumiu e itens que não fecham mais', () => {
    const velho: Dossie = { ...base(), topicos: [t('sumiu', 'alta')], itensPorMateria: { 'mat-a': 1, 'mat-b': 1, 'mat-c': 1 }, notaDoPeso: 'N' }
    expect(aplicarDossie(edital, velho)).toEqual(edital)
  })
})

describe('SPEC 6.26 — comparar', () => {
  it('EX-80: separa novos, alterados, retirados e itens', () => {
    const antes: Dossie = { ...base(), topicos: [t('a1', 'alta'), t('a2', 'alta'), t('b1', 'media')] }
    const depois: Dossie = { ...base(), topicos: [t('a1', 'baixa'), t('b1', 'media'), t('c1', 'alta')], itensPorMateria: { 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 }, notaDoPeso: 'N' }
    const m = compararDossies(antes, depois, edital)
    expect(m.novos).toEqual([{ id: 'c1', titulo: 'Tópico C1', depois: 'Alta · D' }])
    expect(m.alterados).toEqual([{ id: 'a1', titulo: 'Tópico A1', antes: 'Alta · D', depois: 'Baixa · D' }])
    expect(m.retirados).toEqual([{ id: 'a2', titulo: 'Tópico A2', antes: 'Alta · D' }])
    expect(m.semMudanca).toBe(1)
    expect(m.itens).toEqual([
      { id: 'mat-a', nome: 'Matéria A', antes: 5, depois: 7 },
      { id: 'mat-b', nome: 'Matéria B', antes: 5, depois: 3 }
    ])
  })

  it('mudar só a fonte conta como alterado', () => {
    const m = compararDossies({ ...base(), topicos: [t('a1', 'alta')] }, { ...base(), topicos: [t('a1', 'alta', 'E')] }, edital)
    expect(m.alterados).toEqual([{ id: 'a1', titulo: 'Tópico A1', antes: 'Alta · D', depois: 'Alta · E' }])
    expect(m.semMudanca).toBe(0)
  })

  it('sem dossiê antes, tudo é novo; dossiê novo sem itens devolve os do edital', () => {
    expect(compararDossies(null, base(), edital).novos.map((x) => x.id)).toEqual(['a1', 'b1'])
    const comItens: Dossie = { ...base(), itensPorMateria: { 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 }, notaDoPeso: 'N' }
    expect(compararDossies(comItens, base(), edital).itens.map((i) => [i.antes, i.depois])).toEqual([[7, 5], [3, 5]])
  })
})

describe('SPEC 6.26 — lista de tópicos para preencher', () => {
  it('traz as matérias e um tópico por tópico do edital, na ordem, com os campos vazios', () => {
    const vazio = { incidencia: '', documento: '', pagina: '', tema: '' }
    // toEqual com o objeto inteiro: itensPorMateria e notaDoPeso não vêm na lista
    expect(listaParaDossie('conc-x', edital)).toEqual({
      formato: 'delogocon-dossie/1',
      concurso: 'conc-x',
      editalVersao: 'v1',
      instrucao:
        'Preencha incidencia (alta, media ou baixa) e documento em cada tópico que o material mostrar que cai; pagina e tema são opcionais. Não use dois-pontos seguidos de espaço em documento nem em pagina. Apague da lista os tópicos sem dado. Não mude id, formato, concurso nem editalVersao, e não invente tópicos. Se o material trouxer a quantidade de itens por matéria, acrescente itensPorMateria (um número por id de materias, fechando com a soma de cada bloco) e notaDoPeso, dizendo de onde veio. Responda só com o JSON.',
      materias: [
        { id: 'mat-a', nome: 'Matéria A', bloco: 'I', itens: 5 },
        { id: 'mat-b', nome: 'Matéria B', bloco: 'I', itens: 5 },
        { id: 'mat-c', nome: 'Matéria C', bloco: 'II', itens: 6 }
      ],
      topicos: [
        { id: 'a1', materia: 'Matéria A', titulo: 'Tópico A1', ...vazio },
        { id: 'a2', materia: 'Matéria A', titulo: 'Tópico A2', ...vazio },
        { id: 'b1', materia: 'Matéria B', titulo: 'Tópico B1', ...vazio },
        { id: 'c1', materia: 'Matéria C', titulo: 'Tópico C1', ...vazio }
      ]
    })
  })

  it('preenchida, sem os tópicos que ficaram sem dado, é aceita de volta', () => {
    const lista = listaParaDossie('conc-x', edital) as { topicos: { id: string }[] }
    const topicos = lista.topicos.filter((x) => x.id === 'a1').map((x) => ({ ...x, incidencia: 'alta', documento: 'Dossiê Exemplo' }))
    expect(ler({ ...lista, topicos })).toEqual({
      ok: true,
      dossie: { ...base(), topicos: [{ id: 'a1', incidencia: 'alta', documento: 'Dossiê Exemplo' }] },
      semCorrespondencia: [],
      editalDiferente: false
    })
  })
})
