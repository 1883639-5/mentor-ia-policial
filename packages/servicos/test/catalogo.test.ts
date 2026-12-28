// O catálogo de matérias (desenho de 2026-12-26, seção 4): só nomes; os assuntos vêm dos editais do app.
import { chaveDoNome } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import catalogo from '../../../data/catalogo-materias.json'
import { assuntosDaFonte, lerCatalogo } from '../src/catalogo'
import { EDITAIS } from '../src/perfis'

const materias: { nome: string; disciplina?: string }[] = catalogo.areas.flatMap((a) => a.materias)
const nasTelas = (perfil: string) => new Map(lerCatalogo(EDITAIS[perfil]!).flatMap((a) => a.materias).map((m) => [m.nome, m]))

describe('o arquivo', () => {
  it('tem as 71 matérias do anexo, 25 com assuntos, nas áreas na ordem', () => {
    expect(catalogo.areas.map((a) => [a.nome, a.materias.length])).toEqual([
      ['Básicas', 17],
      ['Direito', 20],
      ['Segurança pública', 9],
      ['Gestão e controle', 12],
      ['Contabilidade', 4],
      ['Tecnologia', 6],
      ['Saúde e educação', 3]
    ])
    expect(materias.filter((m) => m.disciplina)).toHaveLength(25)
  })

  it('não repete nome, sem contar acento e maiúscula', () => {
    const chaves = materias.map((m) => chaveDoNome(m.nome))
    expect(chaves.filter((c, i) => chaves.indexOf(c) !== i)).toEqual([])
  })

  it('toda `disciplina` existe em algum edital, com assuntos', () => {
    const comAssuntos = new Set(Object.values(EDITAIS).flatMap((e) => e.topicos.map((t) => t.disciplina)))
    expect(materias.filter((m) => m.disciplina && !comAssuntos.has(m.disciplina))).toEqual([])
  })

  it('toda matéria dos quatro editais está no catálogo', () => {
    const noCatalogo = new Set(materias.map((m) => m.disciplina))
    expect(Object.keys(EDITAIS)).toHaveLength(4)
    expect(Object.values(EDITAIS).flatMap((e) => e.disciplinas.filter((d) => !noCatalogo.has(d.id)).map((d) => d.nome))).toEqual([])
  })
})

describe('lerCatalogo', () => {
  it('na PF, Informática já está no edital e Direito Processual Penal não', () => {
    const c = nasTelas('pf-agente')
    expect(c.get('Informática')!.noEdital).toBe(true)
    // a PF tem "Direito Penal e Processual Penal": o id é o de Direito Penal
    expect(c.get('Direito Penal')!.noEdital).toBe(true)
    expect(c.get('Direito Processual Penal')).toEqual({
      nome: 'Direito Processual Penal',
      noEdital: false,
      fontes: [
        { perfil: 'prf', sigla: 'PRF', assuntos: 16 },
        { perfil: 'pcpr-delegado', sigla: 'PC-PR', assuntos: 57 },
        { perfil: 'pmpr-cadete', sigla: 'PM-PR', assuntos: 28 }
      ]
    })
    expect(c.get('Física')!.fontes).toEqual([{ perfil: 'prf', sigla: 'PRF', assuntos: 9 }])
    expect(c.get('Economia')).toEqual({ nome: 'Economia', noEdital: false, fontes: [] })
  })

  it('na PRF, Direito Processual Penal já está no edital', () => {
    expect(nasTelas('prf').get('Direito Processual Penal')!.noEdital).toBe(true)
  })

  it('mantém as áreas e a ordem do arquivo', () => {
    expect(lerCatalogo(EDITAIS['pf-agente']!).map((a) => [a.nome, a.materias.map((m) => m.nome)])).toEqual(catalogo.areas.map((a) => [a.nome, a.materias.map((m) => m.nome)]))
  })
})

describe('assuntosDaFonte', () => {
  it('copia título e lei seca do edital escolhido, na ordem, e nada mais', () => {
    const doEdital = EDITAIS.prf!.topicos.filter((t) => t.disciplina === 'etica')
    const assuntos = assuntosDaFonte('Ética e Cidadania', 'prf')
    expect(assuntos).toStrictEqual(doEdital.map((t) => ({ titulo: t.titulo, leiSeca: t.leiSeca ?? false })))
    expect(assuntos.some((a) => a.leiSeca)).toBe(true)
  })

  it('recusa edital que não tem a matéria, matéria sem assuntos e nome fora do catálogo', () => {
    for (const [nome, perfil] of [
      ['Física', 'pf-agente'],
      ['Física', 'nao-existe'],
      ['Economia', 'prf'],
      ['Astrologia', 'prf']
    ] as const) {
      expect(() => assuntosDaFonte(nome, perfil)).toThrow(`Não há assuntos prontos de ${nome} nesse edital.`)
    }
  })
})
