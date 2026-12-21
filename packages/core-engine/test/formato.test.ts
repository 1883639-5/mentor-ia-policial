import { describe, expect, it } from 'vitest'
import {
  PARAMETROS_PADRAO,
  avaliarFalsoDominio,
  avaliarReforco,
  calcularBateria,
  calcularSimulado,
  desempenho,
  montarAvaliacao,
  notaProjetada,
  pontos,
  reforcosDoSimulado,
  reguaDeDominio,
  reguaDoFormato,
  resumirHistorico,
  type BateriaFD,
  type DisciplinaAvaliada,
  type EntradaAvaliacao
} from '../src/index'

const P = PARAMETROS_PADRAO
const batME = (id: string, N: number, certas: number, erradas = 0, reviseiAntes = false): BateriaFD => ({ id, N, certas, erradas, reviseiAntes, formato: 'me' })

// SPEC 6.21 — Formato de questão
describe('6.21 Formato de questão', () => {
  it('desempenho: líquido no Certo ou Errado, acerto na múltipla escolha; réguas separadas', () => {
    expect(desempenho({ certas: 18, erradas: 6, brancos: 1 }, 'ce')).toBeCloseTo(12 / 25)
    expect(desempenho({ certas: 18, erradas: 6, brancos: 1 }, 'me')).toBeCloseTo(18 / 25)
    expect(pontos({ certas: 18, erradas: 6 }, 'ce')).toBe(12)
    expect(pontos({ certas: 18, erradas: 6 }, 'me')).toBe(18)
    expect(reguaDoFormato('ce', P)).toBe(0.6)
    expect(reguaDoFormato('me', P)).toBe(0.7)
    expect(reguaDeDominio('ce', P)).toBe(0.7)
    expect(reguaDeDominio('me', P)).toBeCloseTo(0.8)
  })

  it('EX-38: Direito Penal me, 18/6/1 → acerto 72%, sem reforço; o mesmo placar em ce gera Leve', () => {
    const me = calcularBateria({ certas: 18, erradas: 6, brancos: 1 }, undefined, 'me')
    expect(me).toMatchObject({ N: 25, formato: 'me', TA: null, IA: null, classificacao: null })
    expect(me.AL).toBeCloseTo(0.72)
    expect(avaliarReforco({ N: me.N, AL: me.AL, w: 0.15, formato: 'me' }, P)).toBeNull()

    const ce = calcularBateria({ certas: 18, erradas: 6, brancos: 1 })
    expect(ce.formato).toBe('ce')
    expect(ce.AL).toBeCloseTo(0.48)
    expect(avaliarReforco({ N: ce.N, AL: ce.AL, w: 0.15 }, P)).toMatchObject({ nivel: 'leve', gapPp: expect.closeTo(12, 6) })
  })

  it('EX-39: me 13/0/7 → acerto 65% (o em branco conta no total) → Leve', () => {
    const r = calcularBateria({ certas: 13, erradas: 0, brancos: 7 }, undefined, 'me')
    expect(r.AL).toBeCloseTo(0.65)
    expect(avaliarReforco({ N: r.N, AL: r.AL, w: 0.15, formato: 'me' }, P)).toMatchObject({ nivel: 'leve', gapPp: expect.closeTo(5, 6) })
  })

  it('EX-40: níveis pela distância até a régua da múltipla escolha (70%)', () => {
    const nivel = (C: number, w: number) => avaliarReforco({ N: 20, AL: C / 20, w, formato: 'me' }, P)?.nivel
    expect(nivel(11, 0.15)).toBe('leve')
    expect(nivel(9, 0.15)).toBe('medio')
    expect(nivel(9, 0.3)).toBe('intenso')
    expect(nivel(7, 0.15)).toBe('intenso')
  })

  it('EX-41: as réguas são separadas; mudar a da múltipla escolha não mexe no Certo ou Errado', () => {
    const p = { ...P, regua: 0.65, reguaMe: 0.75 }
    expect(avaliarReforco({ N: 25, AL: 0.72, w: 0.1, formato: 'me' }, p)).toMatchObject({ nivel: 'leve', gapPp: expect.closeTo(3, 6) })
    expect(avaliarReforco({ N: 25, AL: 0.62, w: 0.1, formato: 'ce' }, p)).toMatchObject({ nivel: 'leve', gapPp: expect.closeTo(3, 6) })
    expect(avaliarReforco({ N: 25, AL: 0.62, w: 0.1, formato: 'ce' }, { ...p, reguaMe: 0.9 })).toMatchObject({ nivel: 'leve', gapPp: expect.closeTo(3, 6) })
    expect(reguaDeDominio('ce', { ...p, reguaMe: 0.9 })).toBe(0.7)
  })

  it('EX-42: falso domínio me, 75% e 76% sem revisão (< 80%) → efetivo 3; em ce, 75% não dispararia', () => {
    const d = avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 4, baterias: [batME('b2', 25, 19, 6), batME('b1', 20, 15, 5)] }, P)
    expect(d).toMatchObject({ tipo: 'rebaixar', de: 4, para: 3, sessoes: ['b2', 'b1'] })
    expect(d!.motivo).toBe('Falso domínio: duas baterias seguidas abaixo de 80% sem revisar antes (76% e 75%).')
    // as mesmas baterias em ce (sem erradas): AL 76% e 75%, acima dos 70% → nada
    const ce = (x: BateriaFD): BateriaFD => ({ ...x, erradas: 0, formato: 'ce' })
    expect(avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 4, baterias: [ce(batME('b2', 25, 19)), ce(batME('b1', 20, 15))] }, P)).toBeNull()
  })

  it('EX-43: recuperação me com 80%, 85% e 82% → efetivo 4; com 78% numa delas → não recupera', () => {
    const d = avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 3, baterias: [batME('c3', 50, 41), batME('c2', 20, 17), batME('c1', 20, 16)] }, P)
    expect(d).toMatchObject({ tipo: 'recuperar', de: 3, para: 4, sessoes: ['c3', 'c2', 'c1'] })
    expect(d!.motivo).toBe('Recuperação: três baterias seguidas com 80% ou mais (82%, 85% e 80%).')
    expect(avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 3, baterias: [batME('c3', 50, 39), batME('c2', 20, 17), batME('c1', 20, 16)] }, P)).toBeNull()
  })

  it('EX-44: formatos misturados, cada bateria na régua de domínio do seu formato → dispara', () => {
    const ce: BateriaFD = { id: 'b1', N: 20, certas: 15, erradas: 2, reviseiAntes: false, formato: 'ce' } // AL 65%
    const d = avaliarFalsoDominio({ nivelDeclarado: 3, nivelEfetivo: 3, baterias: [batME('b2', 25, 19), ce] }, P)
    expect(d).toMatchObject({ tipo: 'rebaixar', de: 3, para: 2, sessoes: ['b2', 'b1'] })
  })

  it('EX-45: avaliação me com régua 70% → faixas 70, 80 e 90; alvo de Penal = 75%', () => {
    const disc = (id: string, al: number, questoes: number): DisciplinaAvaliada => ({ id, nome: id, questoes, al, piorTopico: null, erradas: 0, causas: {}, repetidos: [], formato: 'me', regua: 70 })
    const e: EntradaAvaliacao = {
      periodo: { inicio: '2026-11-30', fim: '2026-12-13' },
      dias: 14,
      planoMin: 48 * 60,
      minutos: 2736,
      diasEstudados: 13,
      diasComDisponibilidade: 14,
      sequencia: 14,
      atividades: { concluidas: 28, previstas: 32, ignoradas: 0 },
      questoes: { total: 76, al: 80, alAnterior: null, formato: 'me' },
      disciplinas: [disc('Penal', 65, 20), disc('Civil', 75, 20), disc('Processo Penal', 85, 12), disc('Constitucional', 92, 24)],
      tempoPorTipo: [],
      reforcos: { pendentes: 0, vencidos: 0 },
      metas: { emDia: 2, comAtraso: 0, diasAtraso: 0 },
      ritmo: { vistosPorSemana: [6, 6, 6, 6], faltam: 120, hoje: '2026-12-15', fimPrimeiraPassada: '2027-12-31' },
      anteriores: [],
      tonsAnteriores: [],
      contexto: '',
      proximoDias: 14,
      proximoDiasComDisponibilidade: 14,
      proximoPlanoMin: 2880
    }
    const r = montarAvaliacao(e)
    const nivel = Object.fromEntries([...r.assuntos.revisar, ...r.assuntos.destaques].map((a) => [a.nome, a.nivel]))
    expect(nivel).toEqual({ Penal: 'critico', Civil: 'atencao', 'Processo Penal': 'ajuste', Constitucional: 'destaque' })
    const penal = r.orientacoes.find((o) => o.id === 'al:Penal:me')!
    expect(penal.compromisso).toMatchObject({ tipo: 'al_disciplina', alvo: 75, formato: 'me', titulo: 'Acerto de Penal em 75% ou mais' })
    expect(r.orientacoes.find((o) => o.id === 'al_geral')!.compromisso).toMatchObject({ formato: 'me', titulo: 'Acerto geral em 85% ou mais' })

    // sem formato (Certo ou Errado), as faixas continuam 60, 70 e 80
    const ce = montarAvaliacao({ ...e, questoes: { ...e.questoes, formato: undefined }, disciplinas: e.disciplinas.map((d) => ({ ...d, formato: undefined, regua: undefined })) })
    const nivelCe = Object.fromEntries([...ce.assuntos.revisar, ...ce.assuntos.destaques].map((a) => [a.nome, a.nivel]))
    expect(nivelCe).toEqual({ Penal: 'atencao', Civil: 'ajuste', Constitucional: 'destaque' })
    expect(ce.orientacoes.find((o) => o.id === 'al_geral')!.compromisso.titulo).toBe('Acerto líquido geral em 85% ou mais')
  })

  it('EX-46: simulado me → acerto 61,5% no total; reforço só em Direito Penal (Médio)', () => {
    const linhas = [
      { disciplinaId: 'portugues', bloco: 'I', certas: 7, erradas: 2, brancos: 1 },
      { disciplinaId: 'penal', bloco: 'I', certas: 5, erradas: 4, brancos: 1 },
      { disciplinaId: 'constitucional', bloco: 'I', certas: 4, erradas: 1, brancos: 1 }
    ]
    const r = calcularSimulado(linhas, [{ id: 'I', itens: 80 }], 80, 'me')
    expect(r.total).toMatchObject({ certas: 16, N: 26, L: 16 })
    expect(r.total.AL).toBeCloseTo(16 / 26)
    const reforcos = reforcosDoSimulado(
      r.porDisciplina.map((d) => ({ disciplinaId: d.disciplinaId, N: d.N, AL: d.AL!, w: 0.1, formato: 'me' as const })),
      P
    )
    expect(reforcos).toEqual([{ disciplinaId: 'penal', nivel: 'medio' }])
    // em ce o mesmo placar fica no líquido, como antes
    expect(calcularSimulado(linhas, [{ id: 'I', itens: 80 }], 80).total).toMatchObject({ L: 9, AL: 9 / 26 })
  })

  it('painéis e Histórico: desempenho de cada formato em separado, sem somar acerto com líquido', () => {
    const r = resumirHistorico([
      { tipo: 'bateria', dia: '2026-12-14', certas: 14, erradas: 4, brancos: 2, duracaoMin: 40, formato: 'ce' },
      { tipo: 'bateria', dia: '2026-12-15', certas: 18, erradas: 6, brancos: 1, duracaoMin: 40, formato: 'me' },
      { tipo: 'tempo', dia: '2026-12-15', certas: null, erradas: null, brancos: null, duracaoMin: 60 }
    ])
    expect(r.al).toBeCloseTo(0.5)
    expect(r.porFormato).toEqual([
      { formato: 'ce', questoes: 20, valor: expect.closeTo(0.5, 6) },
      { formato: 'me', questoes: 25, valor: expect.closeTo(0.72, 6) }
    ])
  })

  it('EX-47: Benchmark me, bloco de 80 itens com acerto de 72% → 57,6 acertos', () => {
    const p = notaProjetada([{ id: 'I', itens: 80, liquida: pontos({ certas: 72, erradas: 20 }, 'me'), N: 100 }])
    expect(p.total).toBeCloseTo(57.6)
  })
})
