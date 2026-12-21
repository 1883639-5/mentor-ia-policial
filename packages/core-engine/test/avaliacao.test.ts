import { describe, expect, it } from 'vitest'
import {
  montarAvaliacao,
  alvoProporcional,
  comparacaoPorDia,
  periodoAAvaliar,
  resultadoCompromisso,
  type DisciplinaAvaliada,
  type EntradaAvaliacao
} from '../src/index'

const disc = (p: Partial<DisciplinaAvaliada> & { id: string }): DisciplinaAvaliada => ({
  nome: p.id,
  questoes: 0,
  al: null,
  piorTopico: null,
  erradas: 0,
  causas: {},
  repetidos: [],
  ...p
})

/** A primeira quinzena do texto do Guruja: 14 dias, 13 estudados, 28 atividades, 45,6 h. */
const base = (p: Partial<EntradaAvaliacao> = {}): EntradaAvaliacao => ({
  periodo: { inicio: '2026-11-30', fim: '2026-12-13' },
  dias: 14,
  planoMin: 48 * 60,
  minutos: 2736,
  diasEstudados: 13,
  diasComDisponibilidade: 14,
  sequencia: 14,
  atividades: { concluidas: 28, previstas: 32, ignoradas: 0 },
  questoes: { total: 214, al: 70.6, alAnterior: 67.5 },
  disciplinas: [],
  tempoPorTipo: [],
  reforcos: { pendentes: 0, vencidos: 0 },
  metas: { emDia: 2, comAtraso: 0, diasAtraso: 0 },
  ritmo: { vistosPorSemana: [6, 6, 6, 6], faltam: 120, hoje: '2026-12-15', fimPrimeiraPassada: '2027-12-31' },
  anteriores: [],
  tonsAnteriores: [],
  contexto: '',
  proximoDias: 14,
  proximoDiasComDisponibilidade: 14,
  proximoPlanoMin: 48 * 60,
  ...p
})

describe('SPEC 6.19 — período da avaliação', () => {
  const crono = (inicio: string, fim: string, legado = false) => ({ inicio, fim, legado })

  it('EX-73: um cronograma de 20 dias avalia exatamente os 20', () => {
    expect(periodoAAvaliar({ fechado: crono('2026-12-20', '2027-01-08'), ultimaFim: '2026-12-19', primeiroDia: '2026-11-01' })).toEqual({ inicio: '2026-12-20', fim: '2027-01-08' })
  })

  it('cronograma de menos de 7 dias, já avaliado ou nenhum fechado → nenhuma', () => {
    expect(periodoAAvaliar({ fechado: crono('2026-12-20', '2026-12-25'), ultimaFim: null, primeiroDia: '2026-12-20' })).toBeNull()
    expect(periodoAAvaliar({ fechado: crono('2026-12-20', '2026-12-26'), ultimaFim: '2026-12-26', primeiroDia: '2026-12-20' })).toBeNull()
    expect(periodoAAvaliar({ fechado: null, ultimaFim: null, primeiroDia: '2026-12-20' })).toBeNull()
    expect(periodoAAvaliar({ fechado: crono('2026-12-20', '2026-12-26'), ultimaFim: null, primeiroDia: null })).toEqual({ inicio: '2026-12-20', fim: '2026-12-26' })
  })

  it('legado: do dia seguinte à última avaliação até o fim dele', () => {
    expect(periodoAAvaliar({ fechado: crono('2026-12-21', '2026-12-27', true), ultimaFim: '2026-12-13', primeiroDia: '2026-11-30' })).toEqual({ inicio: '2026-12-14', fim: '2026-12-27' })
    // sobram 4 dias: nenhuma
    expect(periodoAAvaliar({ fechado: crono('2026-12-21', '2026-12-27', true), ultimaFim: '2026-12-23', primeiroDia: '2026-11-30' })).toBeNull()
    // sem avaliação, do primeiro dia de estudo, no máximo os últimos 30
    expect(periodoAAvaliar({ fechado: crono('2026-12-21', '2026-12-27', true), ultimaFim: null, primeiroDia: '2026-12-10' })).toEqual({ inicio: '2026-12-10', fim: '2026-12-27' })
    expect(periodoAAvaliar({ fechado: crono('2026-12-21', '2026-12-27', true), ultimaFim: null, primeiroDia: '2026-06-01' })).toEqual({ inicio: '2026-11-28', fim: '2026-12-27' })
  })
})

describe('SPEC 6.19 — alvos proporcionais aos dias', () => {
  const horas = { tipo: 'horas' as const, titulo: 't', alvo: 20 * 60, sentido: 'min' as const, unidade: 'min' }

  it('EX-74: 10 h em 10 dias e o próximo de 20 → alvo de 24 h', () => {
    const r = montarAvaliacao(base({ dias: 10, minutos: 600, planoMin: 1000, proximoDias: 20, proximoPlanoMin: 4000 }))
    const o = r.orientacoes.find((x) => x.id === 'horas')!
    expect(o.compromisso).toMatchObject({ alvo: 24 * 60, dias: 20 })
    expect(o.titulo).toBe('24h no cronograma')
    // nunca acima do plano do próximo
    expect(montarAvaliacao(base({ dias: 10, minutos: 600, planoMin: 1000, proximoDias: 20, proximoPlanoMin: 1200 })).orientacoes.find((x) => x.id === 'horas')!.compromisso.alvo).toBe(1200)
  })

  it('compromisso de 20 h para 20 dias, medido num período de 10 → 10 h; sem dias, vale 14', () => {
    expect(alvoProporcional({ ...horas, dias: 20 }, 10)).toBe(600)
    expect(alvoProporcional({ ...horas, alvo: 14 * 60 }, 7)).toBe(420)
    expect(alvoProporcional({ tipo: 'dias', titulo: 'd', alvo: 12, sentido: 'min', unidade: 'dias' }, 7)).toBe(6)
    expect(alvoProporcional({ tipo: 'al_geral', titulo: 'a', alvo: 75, sentido: 'min', unidade: '%', dias: 20 }, 10)).toBe(75)
  })

  it('o alvo de dias acompanha a duração do próximo', () => {
    const r = montarAvaliacao(base({ diasEstudados: 9, proximoDias: 28, proximoDiasComDisponibilidade: 28 }))
    expect(r.orientacoes.find((x) => x.id === 'dias')!.compromisso).toMatchObject({ alvo: 20, dias: 28 })
    expect(montarAvaliacao(base({ proximoDias: 7, minutos: 3000 })).orientacoes.find((x) => x.id === 'dias')?.compromisso).toMatchObject({ alvo: 6, dias: 7 })
  })

  it('o alvo de dias nunca passa dos dias com disponibilidade do próximo', () => {
    // estudo só de segunda a sexta: o próximo, de 7 dias, prevê 5
    const manter = montarAvaliacao(base({ proximoDias: 7, proximoDiasComDisponibilidade: 5, minutos: 3000 }))
    expect(manter.orientacoes.find((x) => x.id === 'dias')!.compromisso.alvo).toBe(5)
    const pouco = montarAvaliacao(base({ diasEstudados: 2, diasComDisponibilidade: 3, proximoDias: 7, proximoDiasComDisponibilidade: 3 }))
    expect(pouco.orientacoes.find((x) => x.id === 'dias')!.compromisso.alvo).toBe(3)
  })

  it('a comparação de horas com a anterior é por dia', () => {
    expect(comparacaoPorDia({ minutos: 1900, dias: 10 }, { minutos: 2240, dias: 14 })).toBe('3h10 por dia, contra 2h40')
  })

  it('os textos falam em cronograma, e não em quinzena', () => {
    const r = montarAvaliacao(base({ minutos: 1800, tonsAnteriores: ['alerta', 'alerta'] }))
    expect(r.motivoTom).toMatch(/terceira avaliação seguida em alerta/)
    for (let k = 0; k < 20; k++) {
      const x = montarAvaliacao(base({ periodo: { inicio: `2026-0${1 + (k % 9)}-1${k % 10}`, fim: '2026-12-13' }, minutos: 1000 + k * 100, planoMin: 2000, questoes: { total: 100, al: 60 + k, alAnterior: 60 } }))
      expect(JSON.stringify(x)).not.toMatch(/uinzena/)
    }
  })
})

describe('SPEC 6.19 — desempenho e tom', () => {
  it('EX-27: 13 de 14 dias → frequência 93%, e o tom depende das horas × plano', () => {
    const r = montarAvaliacao(base())
    expect(Math.round(r.desempenho.frequenciaPct)).toBe(93)
    expect(r.desempenho.horasPct).toBe(95)
    expect(r.tom).toBe('reconhecimento')
    expect(montarAvaliacao(base({ planoMin: 64 * 60 })).tom).toBe('ajuste')
  })

  it('horas abaixo de 70% do plano, queda de 5 pontos ou reforço vencido → Alerta', () => {
    expect(montarAvaliacao(base({ minutos: 1800 })).tom).toBe('alerta')
    expect(montarAvaliacao(base({ questoes: { total: 214, al: 62, alAnterior: 67.5 } })).tom).toBe('alerta')
    const v = montarAvaliacao(base({ reforcos: { pendentes: 1, vencidos: 1 } }))
    expect(v.tom).toBe('alerta')
    expect(v.motivoTom).toMatch(/reforço/i)
  })

  it('EX-32: duas avaliações seguidas em Alerta → a terceira, ainda em Alerta, vira Bronca', () => {
    const ruim = base({ minutos: 1800, tonsAnteriores: ['alerta', 'alerta'] })
    expect(montarAvaliacao(ruim).tom).toBe('bronca')
    // quem se recuperou não leva bronca
    expect(montarAvaliacao(base({ tonsAnteriores: ['alerta', 'alerta'] })).tom).toBe('reconhecimento')
    // um Alerta só não basta
    expect(montarAvaliacao(base({ minutos: 1800, tonsAnteriores: ['ajuste', 'alerta'] })).tom).toBe('alerta')
  })

  it('frequência abaixo de 50% ou a maioria dos compromissos sem cumprir → Bronca', () => {
    expect(montarAvaliacao(base({ diasEstudados: 6 })).tom).toBe('bronca')
    const c = (real: number) => ({ tipo: 'horas' as const, titulo: 't', alvo: 100, sentido: 'min' as const, unidade: 'min', real })
    expect(montarAvaliacao(base({ anteriores: [c(10), c(20), c(100)] })).tom).toBe('bronca')
  })
})

describe('SPEC 6.19 — compromissos', () => {
  it('EX-31: 32 h com 27 h feitas → parcial (84%); com 18 h → não cumprido', () => {
    expect(resultadoCompromisso({ alvo: 32, sentido: 'min' }, 27)).toEqual({ resultado: 'parcial', pct: 84 })
    expect(resultadoCompromisso({ alvo: 32, sentido: 'min' }, 18).resultado).toBe('nao')
    expect(resultadoCompromisso({ alvo: 32, sentido: 'min' }, 33).resultado).toBe('cumprido')
  })

  it('compromisso de teto (mapeamento até 60 min) é cumprido abaixo do alvo', () => {
    expect(resultadoCompromisso({ alvo: 60, sentido: 'max' }, 55).resultado).toBe('cumprido')
    expect(resultadoCompromisso({ alvo: 60, sentido: 'max' }, 78).resultado).toBe('parcial')
    expect(resultadoCompromisso({ alvo: 60, sentido: 'max' }, 120).resultado).toBe('nao')
  })

  it('sem medida (real nulo) não conta como descumprido', () => {
    const r = montarAvaliacao(base({ anteriores: [{ tipo: 'al_geral', titulo: 'AL', alvo: 75, sentido: 'min', unidade: '%', real: null }] }))
    expect(r.compromissos[0]!.resultado).toBe('sem_medida')
    expect(r.tom).not.toBe('bronca')
  })
})

describe('SPEC 6.19 — semáforo e erros', () => {
  it('EX-28: Informática 50% em 24 → crítico com o pior tópico; Português 75% em 8 → amostra pequena', () => {
    const r = montarAvaliacao(
      base({
        disciplinas: [
          disc({ id: 'informatica', nome: 'Informática', questoes: 24, al: 50, piorTopico: { id: 't1', titulo: 'Noções de SO', al: 38 } }),
          disc({ id: 'portugues', nome: 'Português', questoes: 8, al: 75 }),
          disc({ id: 'dadm', nome: 'Direito Administrativo', questoes: 25, al: 84 }),
          disc({ id: 'dpenal', nome: 'Direito Penal', questoes: 23, al: 69.6 })
        ]
      })
    )
    expect(r.assuntos.revisar.map((a) => [a.disciplinaId, a.nivel])).toEqual([
      ['informatica', 'critico'],
      ['dpenal', 'atencao']
    ])
    expect(r.assuntos.revisar[0]!.piorTopico?.titulo).toBe('Noções de SO')
    expect(r.assuntos.destaques.map((a) => a.disciplinaId)).toEqual(['dadm'])
    expect(r.assuntos.amostraPequena.map((a) => a.disciplinaId)).toEqual(['portugues'])
  })

  it('EX-29: 7 de 12 erradas por falta de atenção → padrão com a contramedida de ler o comando', () => {
    const r = montarAvaliacao(
      base({ disciplinas: [disc({ id: 'ti', nome: 'TI', questoes: 30, al: 40, erradas: 12, causas: { falta_atencao: 7, desconhecimento: 5 } })] })
    )
    expect(r.padraoErros).toHaveLength(1)
    expect(r.padraoErros[0]).toMatchObject({ disciplinaId: 'ti', causa: 'falta_atencao', quantidade: 7, total: 12 })
    expect(r.padraoErros[0]!.contramedida).toMatch(/comando/i)
  })

  it('com menos de 5 erradas ou sem causa dominante não há padrão', () => {
    const r = montarAvaliacao(
      base({ disciplinas: [disc({ id: 'a', questoes: 20, al: 60, erradas: 4, causas: { falta_atencao: 4 } }), disc({ id: 'b', questoes: 20, al: 60, erradas: 10, causas: { falta_atencao: 4, desconhecimento: 3, interpretacao: 3 } })] })
    )
    expect(r.padraoErros).toHaveLength(0)
  })
})

describe('SPEC 6.19 — eficiência', () => {
  const tempos = [
    { tipo: 'teoria' as const, reaisMin: 103, previstoMin: 120, cards: 2 },
    { tipo: 'mapeamento' as const, reaisMin: 285, previstoMin: 180, cards: 3 },
    { tipo: 'revisao' as const, reaisMin: 109, previstoMin: 90, cards: 2 },
    { tipo: 'questoes' as const, reaisMin: 74, previstoMin: 120, cards: 2 }
  ]

  it('EX-30: mapeamento de 60 levando 95 → razão 1,6 e a orientação de parar em 60 min', () => {
    const r = montarAvaliacao(base({ tempoPorTipo: tempos }))
    const m = r.eficiencia.linhas.find((l) => l.tipo === 'mapeamento')!
    expect(m.razao).toBeCloseTo(1.58, 2)
    const o = r.orientacoes.find((x) => x.id === 'duracao:mapeamento')!
    expect(o.titulo).toMatch(/60 min/)
    expect(o.compromisso).toMatchObject({ tipo: 'duracao_tipo', alvo: 60, sentido: 'max', tipoAtividade: 'mapeamento' })
  })

  it('questões abaixo de 25% do tempo viram orientação de 30%', () => {
    const r = montarAvaliacao(base({ tempoPorTipo: tempos }))
    expect(Math.round(r.eficiencia.questoesPct!)).toBe(13)
    expect(r.orientacoes.find((x) => x.id === 'questoes_pct')!.compromisso.alvo).toBe(30)
  })
})

describe('SPEC 6.19 — ritmo e previsão', () => {
  it('EX-33: 120 tópicos a 6 por semana fecham em maio/2027, dentro do prazo', () => {
    const r = montarAvaliacao(base())
    expect(r.ritmo).toMatchObject({ media: 6, fechaEm: 'mai/2027', dentroDoPrazo: true, precisaPorSemana: null })
  })

  it('a 2 por semana passa de dez/2027 e diz quanto precisa', () => {
    const r = montarAvaliacao(base({ ritmo: { vistosPorSemana: [2, 2, 2, 2], faltam: 120, hoje: '2026-12-15', fimPrimeiraPassada: '2027-12-31' } }))
    expect(r.ritmo.dentroDoPrazo).toBe(false)
    expect(r.ritmo.precisaPorSemana).toBe(2.3)
    expect(r.ritmo.tendencia).toBe('estavel')
  })

  it('sem tópico visto nas semanas, não há previsão', () => {
    const r = montarAvaliacao(base({ ritmo: { vistosPorSemana: [0, 0], faltam: 120, hoje: '2026-12-15', fimPrimeiraPassada: '2027-12-31' } }))
    expect(r.ritmo.fechaEm).toBeNull()
  })
})

describe('SPEC 6.19 — orientações e recado', () => {
  const cheia = base({
    planoMin: 64 * 60,
    reforcos: { pendentes: 3, vencidos: 0 },
    disciplinas: [
      disc({ id: 'informatica', nome: 'Informática', questoes: 24, al: 50, piorTopico: { id: 't1', titulo: 'Noções de SO', al: 38 }, erradas: 12, causas: { falta_atencao: 7, desconhecimento: 5 }, repetidos: [{ topicoId: 't1', topico: 'Noções de SO', causa: 'falta_atencao', vezes: 3 }] }),
      disc({ id: 'dpenal', nome: 'Direito Penal', questoes: 23, al: 65, piorTopico: { id: 't2', titulo: 'Princípios', al: 61 }, erradas: 8, causas: { desconhecimento: 6 } })
    ]
  })

  it('traz de 3 a 7 orientações, as disciplinas fracas primeiro, com card para a semana', () => {
    const r = montarAvaliacao(cheia)
    expect(r.orientacoes.length).toBeGreaterThanOrEqual(3)
    expect(r.orientacoes.length).toBeLessThanOrEqual(7)
    const [primeira, segunda] = r.orientacoes
    expect(primeira).toMatchObject({ id: 'al:informatica', card: { disciplinaId: 'informatica', topicoId: 't1', tipo: 'questoes' } })
    expect(primeira!.compromisso).toMatchObject({ tipo: 'al_disciplina', alvo: 60, disciplinaId: 'informatica' })
    expect(segunda).toMatchObject({ id: 'al:dpenal', card: { tipo: 'teoria' } })
    expect(r.orientacoes.some((o) => o.id === 'horas')).toBe(true)
  })

  it('o recado cita o número do problema, fecha com a data da conferência e não repete entre cronogramas', () => {
    const r = montarAvaliacao(cheia)
    expect(r.recado).toMatch(/Informática/)
    expect(r.recado).toMatch(/50%/)
    expect(r.recado).toMatch(/28\/12/)
    const outra = montarAvaliacao({ ...cheia, periodo: { inicio: '2026-12-14', fim: '2026-12-27' } })
    expect(outra.recado).not.toBe(r.recado)
  })

  it('a Bronca vem com o número e o caminho de saída; o contexto pessoal entra no tom calmo', () => {
    const b = montarAvaliacao({ ...cheia, minutos: 1200, diasEstudados: 6 })
    expect(b.tom).toBe('bronca')
    expect(b.recado).toMatch(/20h/)
    const calmo = montarAvaliacao(base({ contexto: 'Trabalho de dia e estudo à noite' }))
    expect(calmo.recado).toMatch(/trabalho de dia e estudo à noite/)
  })
})
