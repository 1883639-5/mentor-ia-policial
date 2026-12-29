// SPEC 6.23 a 6.25 — níveis de mentoria, conquistas e desafios.
import { describe, expect, it } from 'vitest'
import {
  avaliarDesafio,
  avaliarReforco,
  blocosDoDesafio,
  candidatosDesafio,
  TIPOS_ANTIGOS,
  classificarAtraso,
  divisasNovas,
  falaDoDesafio,
  falaDoDia,
  fundirReforco,
  gerarMeta,
  PARAMETROS_PADRAO,
  regrasDoReforco,
  resumoConquistas,
  sortearDesafio,
  type EntradaDesafios,
  type NivelMentor,
  type Totais,
  comentarioDaBateria
} from '../src/index'

const P = (mentor: NivelMentor) => ({ ...PARAMETROS_PADRAO, mentor })
const TOTAIS: Totais = { constancia: 11, horas: 64, questoes: 1430, pontaria: 14, edital: 22, reforcos: 9, arena: 420, simulados: 0 }

describe('6.23 níveis de mentoria', () => {
  it('EX-59 gatilho do reforço por nível', () => {
    const abre = (mentor: NivelMentor, AL: number, w = 0.05) => avaliarReforco({ N: 20, AL, w }, P(mentor))?.nivel ?? null
    expect([abre('facil', 0.55), abre('medio', 0.55), abre('dificil', 0.55)]).toEqual([null, 'leve', 'leve'])
    expect(abre('facil', 0.48)).toBe('leve')
    expect(abre('facil', 0.5)).toBe('leve')
    expect([abre('facil', 0.62), abre('medio', 0.62), abre('dificil', 0.62)]).toEqual([null, null, 'leve'])
    expect(abre('dificil', 0.62, 0.3)).toBe('leve')
    expect(abre('dificil', 0.65)).toBeNull()
  })

  it('EX-60 questões, duração e prazo por nível', () => {
    const r = (n: NivelMentor) => regrasDoReforco(n).intenso
    expect([r('facil').questoes, r('facil').duracaoMin, r('facil').horas]).toEqual([15, 30, 72])
    expect([r('medio').questoes, r('medio').duracaoMin, r('medio').horas]).toEqual([20, 30, 48])
    expect([r('dificil').questoes, r('dificil').duracaoMin, r('dificil').horas]).toEqual([30, 40, 36])
    expect(fundirReforco(null, 'intenso', '2026-12-14T13:00:00.000Z', 'dificil')).toEqual({ nivel: 'intenso', duracaoMin: 40, expiresAt: '2026-12-16T01:00:00.000Z' })
  })

  it('EX-61 tempo do mentor soma até o teto, o mais urgente primeiro', () => {
    const ref = (id: string, duracaoMin: number, dia: number) => ({ id, disciplinaId: 'd', topicoId: null, nivel: 'leve' as const, duracaoMin, expiresAt: `2026-12-${dia}T23:00:00.000Z` })
    const gerar = (extraMin: number) =>
      gerarMeta({ semanaInicio: '2026-12-14', aPartirDe: '2026-12-14', disponibilidade: [75, 75, 75, 75, 75, 0, 0], disciplinas: [{ id: 'd', w: 0.2, nivel: 3 }], reforcos: [ref('c', 20, 18), ref('a', 30, 16), ref('b', 30, 17)], topicos: [], semanasDeUso: 5, extraMin })
    const extras = (m: ReturnType<typeof gerarMeta>) => m.itens.filter((i) => i.extra).map((i) => i.reforcoId).sort()
    const medio = gerar(60)
    expect(extras(medio)).toEqual(['a', 'b'])
    expect(medio.n).toBe(4) // o terceiro tomou um bloco da semana
    expect(extras(gerar(0))).toEqual([])
    const dificil = gerar(120)
    expect(extras(dificil)).toEqual(['a', 'b', 'c'])
    expect(dificil.n).toBe(5) // nada saiu da semana da pessoa
    const dias = dificil.itens.filter((i) => i.extra).map((i) => i.data)
    expect(new Set(dias).size).toBe(3)
    expect(dias.every((d) => d! < '2026-12-19')).toBe(true) // só em dia com disponibilidade
  })

  it('EX-62 tempo do mentor não liga o Modo Atraso', () => {
    const item = (id: string, duracaoMin: number, extra = false) => ({ id, kind: 'activity' as const, activityType: 'teoria' as const, duracaoMin, w: 0.1, nivel: 3, data: '2026-12-14', extra })
    expect(classificarAtraso([item('a', 300), item('m', 60, true)], 300, P('medio')).ativo).toBe(false)
    expect(classificarAtraso([item('a', 310), item('m', 60, true)], 300, P('medio'))).toMatchObject({ ativo: true, pendente: 310 })
  })

  it('a fala muda com o nível e a situação', () => {
    const manha = (nivel: NivelMentor) => falaDoDia({ nivel, feitos: 0, total: 4, primeiro: 'Contabilidade' })
    expect(manha('facil').texto).not.toBe(manha('dificil').texto)
    expect(manha('medio').texto).toContain('Contabilidade')
    expect(falaDoDia({ nivel: 'medio', feitos: 4, total: 4, primeiro: null }).expressao).toBe('satisfeito')
  })
})

describe('4.14 comentário do Coruja sobre a bateria', () => {
  const base = { nivel: 'medio', disciplina: 'Direito Penal', regua: 0.6, reforco: false, rebaixou: false } as const

  it('sem reforço, comenta acima e abaixo da régua', () => {
    expect(comentarioDaBateria({ ...base, desempenho: 0.7 })).toEqual({ expressao: 'satisfeito', texto: '70% em Direito Penal. Na régua.' })
    expect(comentarioDaBateria({ ...base, desempenho: 0.5 })).toEqual({ expressao: 'cobrando', texto: '50% em Direito Penal. Abaixo da régua.' })
  })

  it('cala quando o aviso de reforço ou de falso domínio já está na tela', () => {
    expect(comentarioDaBateria({ ...base, desempenho: 0.5, reforco: true })).toBeNull()
    expect(comentarioDaBateria({ ...base, desempenho: 0.5, rebaixou: true })).toBeNull()
  })

  it('abaixo da régua nunca mostra o percentual arredondado até ela', () => {
    expect(comentarioDaBateria({ ...base, desempenho: 28 / 47 })?.texto).toBe('59% em Direito Penal. Abaixo da régua.')
  })
})

describe('6.24 conquistas', () => {
  it('EX-63 divisas, patente e a mais perto', () => {
    const r = resumoConquistas(TOTAIS, [])
    expect(r.divisas).toBe(10)
    expect(r.patente).toEqual({ indice: 2, nome: 'Sentinela', proxima: 'Batedor', faltam: 1 })
    expect(r.maisPerto).toMatchObject({ id: 'questoes', proximo: 1500, falta: 70 })
    expect(r.trilhas.find((t) => t.id === 'simulados')).toMatchObject({ nivel: 0, proximo: 1, falta: 1 })
  })

  it('EX-64 divisa nova e divisa que não se perde', () => {
    const tem = ['questoes:1', 'questoes:2']
    expect(divisasNovas({ ...TOTAIS, constancia: 0, horas: 0, pontaria: 0, edital: 0, reforcos: 0, arena: 0, questoes: 1600 }, tem)).toEqual(['questoes:3'])
    const zerado = resumoConquistas({ constancia: 0, horas: 0, questoes: 0, pontaria: 0, edital: 0, reforcos: 0, arena: 0, simulados: 0 }, tem)
    expect(zerado.divisas).toBe(2)
    expect(zerado.trilhas.find((t) => t.id === 'questoes')).toMatchObject({ nivel: 2, proximo: 1500 })
  })

  it('tudo completo: Guardião, sem próxima', () => {
    const t = Object.fromEntries(Object.keys(TOTAIS).map((k) => [k, 99999])) as Totais
    const r = resumoConquistas(t, [])
    expect(r.divisas).toBe(40)
    expect(r.patente).toEqual({ indice: 6, nome: 'Guardião', proxima: null, faltam: 0 })
    expect(r.maisPerto).toBeNull()
  })
})

const VAZIO: EntradaDesafios = { nivel: 'medio', materias: [], descuidos: [], diasTarde: 0, diasMedidos: 0, reforcosAbertos: 0, diasEstudados14: 14, arenaVencidos: 0, topicosNovos: 100 }

describe('6.25 desafios', () => {
  const conta = { id: 'contabilidade', nome: 'Contabilidade', N: 22, AL: 0.18, regua: 0.6, w: 0.2, formato: 'ce' as const }

  it('EX-65 a matéria mais fraca vira Acerto de contas', () => {
    const [c] = candidatosDesafio({ ...VAZIO, materias: [conta] })
    expect(c!.desafio).toMatchObject({ tipo: 'questoes', disciplinaId: 'contabilidade', alvo: 45, acerto: 0.6, prazoDias: 5, extraMin: 40, texto: '45 questões de Contabilidade em 5 dias, com 60% líquido' })
    expect(c!.desafio.porque).toContain('18%')
    const me = candidatosDesafio({ ...VAZIO, nivel: 'dificil', materias: [{ ...conta, formato: 'me' }] })[0]!.desafio
    expect(me.texto).toBe('60 questões de Contabilidade em 4 dias, com 75% de acerto')
  })

  it('EX-213 o desafio guarda a dificuldade de quando nasceu: as estrelas do brevê', () => {
    const tudo: EntradaDesafios = { ...VAZIO, materias: [conta], descuidos: [{ id: 'portugues', nome: 'Português', erros: 4, total: 9, formato: 'ce' }], diasTarde: 3, diasMedidos: 5, reforcosAbertos: 4, diasEstudados14: 6, arenaVencidos: 50 }
    for (const [nivel, estrelas] of [['facil', 1], ['medio', 2], ['dificil', 3]] as const) {
      const lista = candidatosDesafio({ ...tudo, nivel }).map((c) => c.desafio)
      expect(new Set(lista.map((d) => d.tipo))).toEqual(new Set(TIPOS_ANTIGOS))
      expect(lista.map((d) => d.dificuldade)).toEqual(lista.map(() => estrelas))
    }
  })

  it('só aparece o que ataca um ponto fraco; Terreno novo é a reserva', () => {
    const tipos = (e: Partial<EntradaDesafios>) => candidatosDesafio({ ...VAZIO, ...e }).map((c) => c.desafio.tipo)
    expect(tipos({})).toEqual(['terreno'])
    expect(tipos({ materias: [{ ...conta, AL: 0.7 }] })).toEqual(['terreno'])
    expect(tipos({ diasTarde: 3, diasMedidos: 5, reforcosAbertos: 2, diasEstudados14: 6, arenaVencidos: 50 }).sort()).toEqual(['arena', 'manha', 'reforcos', 'semana', 'terreno'])
    expect(candidatosDesafio({ ...VAZIO, topicosNovos: 0 })).toEqual([])
    expect(candidatosDesafio({ ...VAZIO, nivel: 'dificil', reforcosAbertos: 2 })[0]!.desafio.alvo).toBe(2)
  })

  it('EX-66 sorteio repetível; a troca nunca devolve o mesmo', () => {
    const cs = candidatosDesafio({ ...VAZIO, materias: [conta], diasEstudados14: 5, arenaVencidos: 90 })
    const a = sortearDesafio(cs, '2026-12-14:0', null)!
    expect(sortearDesafio(cs, '2026-12-14:0', null)).toEqual(a)
    for (let i = 0; i < 40; i++) expect(sortearDesafio(cs, `x${i}`, a.chave)!.chave).not.toBe(a.chave)
    expect(sortearDesafio(cs.slice(0, 1), 'x', cs[0]!.desafio.chave)).toEqual(cs[0]!.desafio) // sem outro, repete
    expect(sortearDesafio([], 'x', null)).toBeNull()
  })

  it('EX-67 total e acerto chegam juntos', () => {
    const d = candidatosDesafio({ ...VAZIO, materias: [conta] })[0]!.desafio
    expect(avaliarDesafio(d, { feito: 45, acerto: 0.58 })).toEqual({ feito: 45, alvo: 45, cumprido: false })
    expect(avaliarDesafio(d, { feito: 60, acerto: 0.6 }).cumprido).toBe(true)
    expect(avaliarDesafio(d, { feito: 44, acerto: 1 }).cumprido).toBe(false)
  })

  it('EX-68 blocos do mentor', () => {
    const b = (extraMin: number, restante: number) => blocosDoDesafio({ extraMin, restante, datas: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'], minutosPorDia: [60, 60, 60, 60] })
    expect(b(70, 120)).toEqual([
      { data: '2026-12-16', duracaoMin: 35 },
      { data: '2026-12-18', duracaoMin: 35 }
    ])
    expect(b(70, 20)).toEqual([{ data: '2026-12-16', duracaoMin: 20 }])
    expect(b(70, 10)).toEqual([])
    // dia sem disponibilidade não recebe bloco
    expect(blocosDoDesafio({ extraMin: 70, restante: 120, datas: ['2026-12-16', '2026-12-17'], minutosPorDia: [0, 60] })).toEqual([{ data: '2026-12-17', duracaoMin: 40 }])
  })
})

describe('6.25 as falas da queda e do lendário', () => {
  it('uma por nível', () => {
    expect(['facil', 'medio', 'dificil'].map((n) => falaDoDesafio(n as NivelMentor, 'queda'))).toEqual([
      { expressao: 'cobrando', texto: 'Vi uma queda. Que tal recuperar?' },
      { expressao: 'cobrando', texto: 'Percebi uma queda. Topa buscar de volta?' },
      { expressao: 'cobrando', texto: 'Você caiu. Recupere.' }
    ])
    expect(['facil', 'medio', 'dificil'].map((n) => falaDoDesafio(n as NivelMentor, 'lendario').texto)).toEqual(['Uma chance que não volta. Vamos juntos.', 'Lendário aberto. É agora ou nunca.', 'Lendário aberto. Perdeu, não volta.'])
  })
})
