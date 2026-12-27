import { describe, expect, it } from 'vitest'
import { dataPorExtenso, duracaoEmTexto, resumirConcurso, separarFonte, tempoPorItem, type Dossie, type EditalDoConcurso, type PerfilDoConcurso } from '../src'

// SPEC 6.22 — página Concurso: o resumo vem só do perfil.json, do edital.json e do concurso.json; nada é inventado.

const perfilPf: PerfilDoConcurso = {
  instituicao: 'Polícia Federal',
  sigla: 'PF',
  cargo: 'Agente',
  cargoCompleto: 'Agente',
  titulo: 'Agente de Polícia Federal',
  banca: 'Cebraspe',
  formato: 'ce'
}

const topico = (id: string, disciplina: string, incidencia?: 'alta' | 'media' | 'baixa', fonte?: string) => ({
  id,
  disciplina,
  titulo: `Tópico ${id}`,
  ...(incidencia ? { incidencia } : {}),
  ...(fonte ? { incidenciaFonte: fonte } : {})
})

const editalPf: EditalDoConcurso = {
  itensProva: 120,
  duracaoMin: 270,
  blocos: [
    { id: 'I', itens: 60 },
    { id: 'II', itens: 36 },
    { id: 'III', itens: 24 }
  ],
  disciplinas: [
    { id: 'portugues', nome: 'Português', bloco: 'I', itensEstimados: 8 },
    { id: 'dir-adm', nome: 'Direito Administrativo', bloco: 'I', itensEstimados: 7 },
    { id: 'informatica', nome: 'Informática', bloco: 'II', itensEstimados: 36 },
    { id: 'contabilidade', nome: 'Contabilidade', bloco: 'III', itensEstimados: 24 }
  ],
  topicos: [
    topico('p1', 'portugues', 'alta', 'Dossiê Exemplo A, p. 1: Leitura (Textos)'),
    topico('p2', 'portugues', 'alta', 'Dossiê Exemplo A, p. 1: Leitura (Textos)'),
    topico('p3', 'portugues', 'alta', 'Dossiê Exemplo A, p. 1: Escrita'),
    topico('p4', 'portugues', 'media', 'Dossiê Exemplo A, p. 1: Sinais'),
    topico('p5', 'portugues'),
    topico('a1', 'dir-adm'),
    topico('i1', 'informatica', 'alta', 'Dossiê Exemplo B, p. 1: Tema menor'),
    topico('i2', 'informatica', 'alta', 'Dossiê Exemplo B, p. 1: Tema maior (Um/Dois)'),
    topico('i3', 'informatica', 'alta', 'Dossiê Exemplo B, p. 1: Tema maior (Um/Dois)'),
    topico('c1', 'contabilidade', 'alta', 'Dossiê Exemplo C, p. 1: Tema único')
  ]
}

describe('tempo da prova', () => {
  it('escreve a duração em horas e minutos', () => {
    expect(duracaoEmTexto(270)).toBe('4h30')
    expect(duracaoEmTexto(240)).toBe('4h')
    expect(duracaoEmTexto(185)).toBe('3h05')
    expect(duracaoEmTexto(45)).toBe('45 min')
  })

  it('escreve o tempo por item em minutos e segundos', () => {
    expect(tempoPorItem(270, 120)).toBe('2 min e 15 s')
    expect(tempoPorItem(240, 120)).toBe('2 min')
    expect(tempoPorItem(60, 120)).toBe('30 s')
    expect(tempoPorItem(270, 0)).toBeNull()
  })
})

describe('datas e fontes', () => {
  it('escreve a data do calendário sem passar por fuso', () => {
    expect(dataPorExtenso('2026-03-09')).toBe('9 de março de 2026')
    expect(dataPorExtenso('2025-12-01')).toBe('1 de dezembro de 2025')
  })

  it('separa documento, página e tema da fonte de uma incidência', () => {
    expect(separarFonte('Dossiê Exemplo B, p. 1: Tema maior (Um/Dois)')).toEqual({ documento: 'Dossiê Exemplo B, p. 1', tema: 'Tema maior (Um/Dois)' })
    expect(separarFonte('Dossiê Exemplo D, p. 3')).toEqual({ documento: 'Dossiê Exemplo D, p. 3', tema: null })
  })
})

describe('resumirConcurso', () => {
  it('EX-48: PF — cabeçalho, cartões e contagens vêm do perfil e do edital', () => {
    const r = resumirConcurso({ perfil: perfilPf, edital: editalPf })
    expect(r.titulo).toBe('Agente de Polícia Federal')
    expect(r.instituicao).toBe('Polícia Federal')
    expect(r.banca).toEqual({ nome: 'Cebraspe', correcao: 'Certo ou Errado · erro anula acerto' })
    expect(r.prova).toEqual({ itens: 120, itensPorBloco: 'em 3 blocos', rotulo: 'itens' })
    expect(r.duracao).toEqual({ texto: '4h30', porItem: '2 min e 15 s por item' })
    expect(r.conteudo).toEqual({ materias: 4, topicos: 10 })
    expect(r.temEdital).toBe(true)
  })

  it('EX-49: o peso mostra as matérias de cada bloco, com a barra proporcional à maior matéria da prova', () => {
    const r = resumirConcurso({ perfil: perfilPf, edital: editalPf })
    expect(r.blocos.map((b) => [b.id, b.itens, b.materias.map((m) => m.nome)])).toEqual([
      ['I', 60, ['Português', 'Direito Administrativo']],
      ['II', 36, ['Informática']],
      ['III', 24, ['Contabilidade']]
    ])
    const barras = Object.fromEntries(r.blocos.flatMap((b) => b.materias).map((m) => [m.id, m.largura]))
    expect(barras.informatica).toBe(1)
    expect(barras.contabilidade).toBeCloseTo(24 / 36, 10)
    expect(barras.portugues).toBeCloseTo(8 / 36, 10)
  })

  it('EX-50: o que mais cai agrupa os tópicos de incidência alta pelo tema do dossiê, na ordem das matérias de mais itens', () => {
    const r = resumirConcurso({ perfil: perfilPf, edital: editalPf })
    expect(r.incidencias.map((i) => i.nome)).toEqual(['Informática', 'Contabilidade', 'Português'])
    const info = r.incidencias[0]!
    // "Tema maior" tem 2 tópicos altos e "Tema menor" 1: o mais frequente vem primeiro
    expect(info.temas).toEqual([
      { tema: 'Tema maior (Um/Dois)', topicos: 2, fonte: 'Dossiê Exemplo B, p. 1' },
      { tema: 'Tema menor', topicos: 1, fonte: 'Dossiê Exemplo B, p. 1' }
    ])
    // incidência média não entra
    expect(r.incidencias[2]!.temas.map((t) => t.tema)).toEqual(['Leitura (Textos)', 'Escrita'])
  })

  it('EX-51: matéria sem incidência alta aparece à parte, sem inventar tema', () => {
    const r = resumirConcurso({ perfil: perfilPf, edital: editalPf })
    expect(r.semIncidencia).toEqual(['Direito Administrativo'])
  })

  it('EX-52: o PF real não tem datas, etapas nem observações; a página não cria nenhuma', () => {
    const r = resumirConcurso({ perfil: perfilPf, edital: editalPf })
    expect(r.etapas).toEqual([])
    expect(r.datas).toEqual([])
    expect(r.observacoes).toEqual([])
  })

  it('EX-53: perfil sem edital mostra só o que o perfil tem, sem números nem matérias', () => {
    const r = resumirConcurso({
      perfil: { instituicao: 'Polícia Rodoviária Federal', sigla: 'PRF', cargo: 'Policial', cargoCompleto: 'Policial Rodoviário Federal', banca: 'Cebraspe', formato: 'ce' },
      edital: null
    })
    expect(r.titulo).toBe('Policial Rodoviário Federal')
    expect(r.banca).toEqual({ nome: 'Cebraspe', correcao: 'Certo ou Errado · erro anula acerto' })
    expect(r.prova).toBeNull()
    expect(r.duracao).toBeNull()
    expect(r.conteudo).toBeNull()
    expect(r.blocos).toEqual([])
    expect(r.incidencias).toEqual([])
    expect(r.semIncidencia).toEqual([])
    expect(r.temEdital).toBe(false)
  })

  it('EX-54: perfil sem banca definida não mostra o cartão da banca', () => {
    const r = resumirConcurso({
      perfil: { instituicao: 'Polícia Civil do Paraná', sigla: 'PC-PR', cargo: 'Delegado', cargoCompleto: 'Delegado de Polícia', banca: null, formato: 'me' },
      edital: null
    })
    expect(r.banca).toBeNull()
  })

  it('EX-55: múltipla escolha fala em questões e em acerto sem desconto', () => {
    const r = resumirConcurso({
      perfil: { ...perfilPf, banca: 'Outra', formato: 'me' },
      edital: { ...editalPf, itensProva: 100, blocos: [{ id: 'I', itens: 100 }] }
    })
    expect(r.banca?.correcao).toBe('Múltipla escolha · sem desconto por erro')
    expect(r.prova).toEqual({ itens: 100, itensPorBloco: 'em 1 bloco', rotulo: 'questões' })
    expect(r.duracao?.porItem).toBe('2 min e 42 s por questão')
  })

  it('EX-56: etapas, datas e observações trazem a fonte; as datas saem em ordem cronológica', () => {
    const r = resumirConcurso({
      perfil: perfilPf,
      edital: editalPf,
      complemento: {
        etapas: [{ nome: 'Prova objetiva', descricao: 'Eliminatória e classificatória', fonte: 'Edital, p. 2' }],
        datas: [
          { rotulo: 'Prova objetiva', data: '2026-05-10', fonte: 'Edital, p. 4' },
          { rotulo: 'Inscrições abertas', data: '2026-03-02', fonte: 'Edital, p. 3' }
        ],
        observacoes: [{ texto: 'Candidato com nota zero em um bloco é eliminado.', fonte: 'Edital, p. 7' }]
      }
    })
    expect(r.etapas).toEqual([{ nome: 'Prova objetiva', descricao: 'Eliminatória e classificatória', fonte: 'Edital, p. 2' }])
    expect(r.datas).toEqual([
      { rotulo: 'Inscrições abertas', data: '2026-03-02', texto: '2 de março de 2026', fonte: 'Edital, p. 3' },
      { rotulo: 'Prova objetiva', data: '2026-05-10', texto: '10 de maio de 2026', fonte: 'Edital, p. 4' }
    ])
    expect(r.observacoes).toEqual([{ texto: 'Candidato com nota zero em um bloco é eliminado.', fonte: 'Edital, p. 7' }])
  })

  it('EX-57: o complemento vale mesmo sem edital, e o título cai para o cargo completo quando o perfil não tem título', () => {
    const r = resumirConcurso({
      perfil: { instituicao: 'Polícia Civil do Paraná', sigla: 'PC-PR', cargo: 'Delegado', cargoCompleto: 'Delegado de Polícia', banca: null, formato: 'me' },
      edital: null,
      complemento: { observacoes: [{ texto: 'Só provas objetivas entram no app.', fonte: 'Edital, p. 9' }] }
    })
    expect(r.titulo).toBe('Delegado de Polícia')
    expect(r.observacoes).toHaveLength(1)
  })

  it('EX-58: tópico alto sem fonte do dossiê entra com o próprio título e sem fonte, sem texto inventado', () => {
    const r = resumirConcurso({
      perfil: perfilPf,
      edital: { ...editalPf, topicos: [topico('x', 'portugues', 'alta')] }
    })
    expect(r.incidencias[0]!.temas).toEqual([{ tema: 'Tópico x', topicos: 1, fonte: null }])
  })
})

describe('notaDoPeso (web, tarefa 9)', () => {
  it('é a do perfil, para a tela dizer de onde vem o peso das matérias', () => {
    const r = resumirConcurso({ perfil: { ...perfilPf, notaDoPeso: 'Questões por matéria do edital de 2026, item 9.5.' }, edital: editalPf })
    expect(r.notaDoPeso).toBe('Questões por matéria do edital de 2026, item 9.5.')
  })
  it('é null quando o perfil não tem', () => {
    expect(resumirConcurso({ perfil: perfilPf, edital: editalPf }).notaDoPeso).toBeNull()
    expect(resumirConcurso({ perfil: perfilPf, edital: null }).notaDoPeso).toBeNull()
  })
})

describe('edital enviado pela pessoa', () => {
  it('não mostra duração nem total que o edital não informa', () => {
    const r = resumirConcurso({ perfil: perfilPf, edital: { ...editalPf, duracaoMin: 0, prova: { total: true } } })
    expect(r).toMatchObject({ duracao: null, prova: { itens: 120 } })
    expect(resumirConcurso({ perfil: perfilPf, edital: { ...editalPf, prova: { total: false } } }).prova).toBeNull()
  })
})

describe('SPEC 6.26 — resumo com dossiê importado', () => {
  const semDados: EditalDoConcurso = {
    ...editalPf,
    blocos: [{ id: 'I', itens: 15 }, ...editalPf.blocos.slice(1)],
    topicos: editalPf.topicos.map(({ id, disciplina, titulo }) => ({ id, disciplina, titulo }))
  }
  const perfil = { ...perfilPf, notaDoPeso: 'Nota do perfil.' }
  const dossie: Dossie = {
    formato: 'delogocon-dossie/1',
    concurso: 'pf-agente',
    editalVersao: 'v1',
    topicos: [
      { id: 'i1', incidencia: 'alta', documento: 'Dossiê Novo', pagina: '4', tema: 'Tema novo' },
      { id: 'p1', incidencia: 'media', documento: 'Dossiê Novo' },
      { id: 'sumiu', incidencia: 'alta', documento: 'Dossiê Novo' }
    ]
  }

  it('a incidência vem do dossiê, e só contam os tópicos do edital', () => {
    const r = resumirConcurso({ perfil, edital: semDados, dossie })
    expect(r.dossie).toEqual({ topicos: 2 })
    expect(r.incidencias.map((i) => [i.nome, i.temas])).toEqual([['Informática', [{ tema: 'Tema novo', topicos: 1, fonte: 'Dossiê Novo, p. 4' }]]])
    expect(r.notaDoPeso).toBe('Nota do perfil.')
  })

  it('com itens por matéria, o peso e a nota são os do dossiê', () => {
    const itensPorMateria = { portugues: 11, 'dir-adm': 4, informatica: 36, contabilidade: 24 }
    const r = resumirConcurso({ perfil, edital: semDados, dossie: { ...dossie, itensPorMateria, notaDoPeso: 'Nota do dossiê.' } })
    expect(r.blocos[0]!.materias.map((m) => m.itens)).toEqual([11, 4])
    expect(r.notaDoPeso).toBe('Nota do dossiê.')
  })

  it('itens que não fecham mais não valem, nem a nota deles', () => {
    const itensPorMateria = { portugues: 1, 'dir-adm': 1, informatica: 36, contabilidade: 24 }
    const r = resumirConcurso({ perfil, edital: semDados, dossie: { ...dossie, itensPorMateria, notaDoPeso: 'Nota do dossiê.' } })
    expect(r.blocos[0]!.materias.map((m) => m.itens)).toEqual([8, 7])
    expect(r.notaDoPeso).toBe('Nota do perfil.')
  })

  it('sem dossiê, diz que não há nenhum', () => {
    expect(resumirConcurso({ perfil, edital: semDados }).dossie).toBeNull()
    expect(resumirConcurso({ perfil, edital: null, dossie }).dossie).toBeNull()
  })
})
