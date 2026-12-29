// SPEC 6.25 — os desafios novos: quando cada um aparece e o que pede.
import { describe, expect, it } from 'vitest'
import { candidatosDaVaga, candidatosDesafio, emDescanso, type Candidato, type Desafio, type EntradaDesafios, type EntradaNovos, type TipoDesafio } from '../src/desafios'
import type { NivelMentor } from '../src/mentor'

const NADA: EntradaNovos = {
  retorno: { diasParado: 0, estudouAntes: 0 },
  quedas: [],
  ritmo: { semana: 0, media: 0, diasDeUso: 0 },
  blocos: null,
  errosPorAssunto: [],
  tempo14: { total: 0, questoes: 0 },
  paradas: [],
  revisoes: { atrasadas: 0, ateOFim: 0 },
  cards14: { respondidos: 0, certos: 0 },
  simulado: { diasSem: 0, editalVisto: 0 },
  paginas: { semana: 0, anterior: 0 },
  abertos: []
}
/** sem nada que faça um dos 7 antigos aparecer */
const base = (novos: Partial<EntradaNovos>, nivel: NivelMentor = 'medio'): EntradaDesafios => ({ nivel, materias: [], descuidos: [], diasTarde: 0, diasMedidos: 0, reforcosAbertos: 0, diasEstudados14: 14, arenaVencidos: 0, topicosNovos: 0, novos: { ...NADA, ...novos } })
const tipos = (novos: Partial<EntradaNovos>) => candidatosDesafio(base(novos)).map((c) => c.desafio.tipo)
const um = (tipo: TipoDesafio, novos: Partial<EntradaNovos>, nivel: NivelMentor = 'medio'): Desafio => candidatosDesafio(base(novos, nivel)).find((c) => c.desafio.tipo === tipo)!.desafio

const materias = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${i + 1}`, nome: ['Estatística', 'Raciocínio Lógico', 'Arquivologia', 'Informática', 'Português'][i]! }))
const assunto = (erros: number, formato: 'ce' | 'me' = 'ce') => [{ topicoId: 'constitucional.controle', disciplinaId: 'constitucional', titulo: 'Controle de constitucionalidade', erros, formato }]
const queda = (antes: number, agora: number) => [{ id: 'contabilidade', nome: 'Contabilidade', formato: 'ce' as const, antes, agora }]

describe('6.25 os 12 desafios novos', () => {
  it('EX-323 Rota de volta só para quem vinha estudando', () => {
    expect(tipos({ retorno: { diasParado: 5, estudouAntes: 6 } })).toContain('retorno')
    expect(tipos({ retorno: { diasParado: 3, estudouAntes: 6 } })).not.toContain('retorno')
    expect(tipos({ retorno: { diasParado: 30, estudouAntes: 3 } })).not.toContain('retorno')
    expect(um('retorno', { retorno: { diasParado: 5, estudouAntes: 4 } })).toMatchObject({ alvo: 3, unidade: 'dias', prazoDias: 7, chave: 'retorno', texto: '3 dias seguidos com 30 min, em até 7 dias', porque: 'Você ficou 5 dias parado. Não precisa compensar nada: só voltar.' })
  })

  it('EX-324 Zerar a mira pede o acerto de antes', () => {
    const d = um('mira', { quedas: queda(0.71, 0.58) })
    expect(d).toMatchObject({ alvo: 45, prazoDias: 7, acerto: 0.71, chave: 'mira:contabilidade', disciplinaId: 'contabilidade', extraMin: 0, texto: '45 questões de Contabilidade em 7 dias, de volta a 71%', porque: 'Contabilidade foi de 71% para 58%. Hora de ajustar a pontaria.' })
    expect(um('mira', { quedas: queda(0.71, 0.58) }, 'facil')).toMatchObject({ alvo: 30, prazoDias: 7, acerto: 0.66, texto: '30 questões de Contabilidade em 7 dias, a até 5 pontos de 71%' })
    expect(um('mira', { quedas: queda(0.71, 0.58) }, 'dificil')).toMatchObject({ alvo: 60, prazoDias: 6, acerto: 0.76, texto: '60 questões de Contabilidade em 6 dias, com 76%' })
    expect(um('mira', { quedas: queda(0.93, 0.6) }, 'dificil').acerto).toBe(0.95)
    expect(tipos({ quedas: queda(0.6, 0.51) })).not.toContain('mira')
    expect(tipos({ quedas: queda(0.71, 0.61) })).toContain('mira')
    // vale a maior queda
    expect(um('mira', { quedas: [...queda(0.71, 0.58), { id: 'penal', nome: 'Direito Penal', formato: 'ce', antes: 0.9, agora: 0.6 }] }).chave).toBe('mira:penal')
  })

  it('EX-325 Marcha forçada arredonda a média a meia hora', () => {
    expect(um('marcha', { ritmo: { semana: 510, media: 845, diasDeUso: 40 } })).toMatchObject({ alvo: 840, unidade: 'min', texto: '14h de estudo em 7 dias', porque: 'Sua média era 14h05 por semana; a última teve 8h30.' })
    expect(um('marcha', { ritmo: { semana: 0, media: 840, diasDeUso: 40 } }, 'dificil').alvo).toBe(960)
    expect(tipos({ ritmo: { semana: 600, media: 845, diasDeUso: 40 } })).not.toContain('marcha')
    expect(tipos({ ritmo: { semana: 0, media: 845, diasDeUso: 34 } })).not.toContain('marcha')
    expect(tipos({ ritmo: { semana: 0, media: 119, diasDeUso: 40 } })).not.toContain('marcha')
  })

  it('EX-326 Ordem de serviço não existe no Ciclo', () => {
    expect(um('ordem', { blocos: { atrasados: 4, proximos: 11 } })).toMatchObject({ alvo: 9, unidade: 'blocos', pct: 0.75, texto: 'Cumprir 75% dos blocos dos próximos 7 dias', porque: '4 blocos ficaram para trás na semana. O plano só funciona cumprido.' })
    expect(tipos({ blocos: null })).not.toContain('ordem')
    expect(tipos({ blocos: { atrasados: 2, proximos: 11 } })).not.toContain('ordem')
    expect(tipos({ blocos: { atrasados: 4, proximos: 2 } })).not.toContain('ordem')
  })

  it('EX-327 cada dificuldade aparece no limite e não antes', () => {
    expect(um('pontocego', { errosPorAssunto: assunto(3) })).toMatchObject({ alvo: 20, prazoDias: 6, acerto: 0.6, chave: 'pontocego:constitucional.controle', topicoId: 'constitucional.controle', disciplinaId: 'constitucional', texto: '20 questões de Controle de constitucionalidade em 6 dias, com 60% líquido' })
    expect(um('pontocego', { errosPorAssunto: assunto(3, 'me') }).texto).toBe('20 questões de Controle de constitucionalidade em 6 dias, com 70% de acerto')
    expect(tipos({ errosPorAssunto: assunto(2) })).not.toContain('pontocego')

    expect(um('volume', { tempo14: { total: 300, questoes: 42 } })).toMatchObject({ alvo: 150, prazoDias: 10, porque: 'Só 14% do seu tempo foi em questões. A prova cobra o resto.' })
    expect(tipos({ tempo14: { total: 299, questoes: 0 } })).not.toContain('volume')
    expect(tipos({ tempo14: { total: 300, questoes: 75 } })).not.toContain('volume')

    expect(um('varredura', { paradas: materias(3) })).toMatchObject({ alvo: 3, unidade: 'matérias', porItemMin: 30, ids: ['m1', 'm2', 'm3'], porque: 'Estatística, Raciocínio Lógico e Arquivologia estão paradas há 14 dias ou mais.' })
    expect(tipos({ paradas: materias(2) })).not.toContain('varredura')

    expect(um('ronda', { revisoes: { atrasadas: 3, ateOFim: 9 } })).toMatchObject({ alvo: 5, unidade: 'revisões', prazoDias: 7 })
    expect(tipos({ revisoes: { atrasadas: 2, ateOFim: 9 } })).not.toContain('ronda')

    expect(um('memoria', { cards14: { respondidos: 30, certos: 20 } })).toMatchObject({ alvo: 100, unidade: 'cards', acerto: 0.8, texto: '100 cards revistos em 7 dias, com 80% de acerto', porque: 'Você acertou 66% dos cards nas últimas duas semanas.' })
    expect(tipos({ cards14: { respondidos: 29, certos: 0 } })).not.toContain('memoria')
    expect(tipos({ cards14: { respondidos: 30, certos: 21 } })).not.toContain('memoria')

    expect(um('prova', { simulado: { diasSem: 30, editalVisto: 0.2 } })).toMatchObject({ alvo: 1, unidade: 'simulado', prazoDias: 10, texto: '1 simulado lançado em até 10 dias', porque: 'Faz 30 dias do seu último simulado.' })
    expect(um('prova', { simulado: { diasSem: 34, editalVisto: 0.5, semNenhum: true } }).porque).toBe('Você estuda há 34 dias e ainda não lançou um simulado.')
    expect(tipos({ simulado: { diasSem: 29, editalVisto: 0.9 } })).not.toContain('prova')
    expect(tipos({ simulado: { diasSem: 90, editalVisto: 0.19 } })).not.toContain('prova')

    expect(um('leitura', { paginas: { semana: 21, anterior: 30 } })).toMatchObject({ alvo: 120, unidade: 'páginas', porque: 'Foram 21 páginas nesta semana, contra 30 na anterior.' })
    expect(tipos({ paginas: { semana: 22, anterior: 30 } })).not.toContain('leitura')
    expect(tipos({ paginas: { semana: 0, anterior: 29 } })).not.toContain('leitura')

    expect(um('bandeira', { abertos: ['a', 'b', 'c'] })).toMatchObject({ alvo: 2, unidade: 'assuntos', prazoDias: 10, ids: ['a', 'b', 'c'], texto: 'Finalizar 2 assuntos iniciados em 10 dias' })
    expect(um('bandeira', { abertos: ['a', 'b', 'c'] }, 'facil')).toMatchObject({ alvo: 1, unidade: 'assunto', texto: 'Finalizar 1 assunto iniciado em 10 dias' })
    expect(tipos({ abertos: ['a', 'b'] })).not.toContain('bandeira')
  })

  it('EX-328 nunca pede mais do que existe', () => {
    expect(um('varredura', { paradas: materias(3) }, 'dificil').alvo).toBe(3)
    expect(um('bandeira', { abertos: ['a', 'b', 'c'] }, 'dificil').alvo).toBe(3)
    expect(um('ronda', { revisoes: { atrasadas: 3, ateOFim: 4 } }).alvo).toBe(4)
  })

  it('nenhum dos novos soma tempo do mentor, e todos guardam a dificuldade', () => {
    const tudo: EntradaNovos = { retorno: { diasParado: 5, estudouAntes: 6 }, quedas: queda(0.71, 0.58), ritmo: { semana: 0, media: 800, diasDeUso: 40 }, blocos: { atrasados: 4, proximos: 8 }, errosPorAssunto: assunto(4), tempo14: { total: 600, questoes: 0 }, paradas: materias(4), revisoes: { atrasadas: 6, ateOFim: 8 }, cards14: { respondidos: 100, certos: 50 }, simulado: { diasSem: 40, editalVisto: 0.5 }, paginas: { semana: 0, anterior: 100 }, abertos: ['a', 'b', 'c', 'd'] }
    for (const [nivel, estrelas] of [['facil', 1], ['medio', 2], ['dificil', 3]] as const) {
      const lista = candidatosDesafio(base(tudo, nivel)).map((c) => c.desafio)
      expect(lista.map((d) => d.tipo).sort()).toEqual(['bandeira', 'leitura', 'marcha', 'memoria', 'mira', 'ordem', 'pontocego', 'prova', 'retorno', 'ronda', 'varredura', 'volume'])
      expect(lista.every((d) => d.extraMin === 0 && d.dificuldade === estrelas)).toBe(true)
    }
  })
})

const cand = (tipo: TipoDesafio): Candidato => ({ peso: 2, desafio: { chave: tipo, tipo, nome: tipo, texto: '', porque: '', dificuldade: 2, alvo: 1, unidade: 'x', acerto: null, formato: 'ce', hora: null, prazoDias: 7, extraMin: 0, disciplinaId: null } })

describe('6.25 descanso e vagas', () => {
  it('EX-329 o desafio volta na quarta semana', () => {
    const o = [{ chave: 'semana', semana: '2027-01-03' }]
    expect(emDescanso(o, '2027-01-10').has('semana')).toBe(true)
    expect(emDescanso(o, '2027-01-24').has('semana')).toBe(true)
    expect(emDescanso(o, '2027-01-31').has('semana')).toBe(false)
    // a da própria semana não é descanso: quem a tira do sorteio é o banco
    expect(emDescanso(o, '2027-01-03').has('semana')).toBe(false)
  })

  it('EX-330 a vaga da queda, e o Modo Atraso', () => {
    const todos = [cand('questoes'), cand('retorno'), cand('mira'), cand('volume')]
    const t = (v: 'semana' | 'queda', modoAtraso: boolean, fora: string[] = []) => candidatosDaVaga(todos, v, { modoAtraso, fora: new Set(fora) }).map((c) => c.desafio.tipo)
    expect(t('queda', false)).toEqual(['retorno', 'mira'])
    expect(t('queda', true)).toEqual(['retorno'])
    expect(t('queda', false, ['retorno'])).toEqual(['mira'])
    expect(t('semana', true)).toEqual([])
    expect(t('semana', false, ['mira'])).toEqual(['questoes', 'retorno', 'volume'])
  })

  it('na vaga da queda, Rota de volta pesa mais', () => {
    const quedas = [cand('retorno'), cand('mira'), cand('marcha'), cand('ordem')]
    expect(candidatosDaVaga(quedas, 'queda', { modoAtraso: false, fora: new Set() }).map((c) => c.peso)).toEqual([4, 3, 2, 2])
    expect(candidatosDaVaga(quedas, 'semana', { modoAtraso: false, fora: new Set() }).map((c) => c.peso)).toEqual([2, 2, 2, 2])
  })
})
