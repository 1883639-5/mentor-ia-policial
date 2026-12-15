import { describe, expect, it } from 'vitest'
import { montarStatusCoruja, type DadosCoruja } from '../src/index'

const AGORA = '2026-12-14T17:30:00.000Z'
const base: DadosCoruja = {
  agora: AGORA,
  evento: { estado: 'auditing_metrics', em: '2026-12-14T17:29:40.000Z' },
  metricas: { notaProjetada: 54.6, sequenciaDias: 12, minutosHoje: 95, metaSemanaPct: 42, cardsDevidos: 0 },
  reforcos: [],
  alertas: [],
  modoAtraso: false
}

// SPEC 9.6 e 6.19 — contrato do coruja-status.json (schemaVersion 2: avaliação e compromissos)
describe('9.6 Status do Coruja', () => {
  it('monta o contrato com o dia de estudo em São Paulo', () => {
    const s = montarStatusCoruja(base)
    expect(s).toMatchObject({ schemaVersion: 2, avaliacao: null, compromissos: null, geradoEm: AGORA, diaDeEstudo: '2026-12-14', modoAtraso: false, metricas: base.metricas })
    expect(s.fala.origem).toBe('regra')
  })

  it('reforço com menos de 24 h vira a fala principal e o estado de alerta', () => {
    const s = montarStatusCoruja({
      ...base,
      reforcos: [
        { id: 'r2', disciplina: 'Português', nivel: 'leve', expiraEm: '2026-12-17T13:00:00.000Z' },
        { id: 'r1', disciplina: 'Contabilidade', nivel: 'intenso', expiraEm: '2026-12-15T07:30:00.000Z' }
      ]
    })
    expect(s.fala.texto).toBe('Reforço Intenso de Contabilidade expira em 14 h. Prioridade máxima.')
    expect(s.evento.estado).toBe('alert_reinforcement')
    expect(s.reforcos.map((r) => r.id)).toEqual(['r1', 'r2'])
  })

  it('avaliação não lida vira a fala, com o tom e a primeira orientação; lida, não', () => {
    const avaliacao = { id: 'v1', periodo: { inicio: '2026-11-30', fim: '2026-12-13' }, tom: 'ajuste' as const, orientacao: 'Questões de Informática', lida: false }
    const s = montarStatusCoruja({ ...base, avaliacao })
    expect(s.fala.texto).toBe('Avaliação da quinzena pronta, tom Ajuste. Primeiro: Questões de Informática.')
    expect(s.avaliacao).toEqual(avaliacao)
    expect(montarStatusCoruja({ ...base, avaliacao: { ...avaliacao, lida: true } }).fala.texto).toBe('Dia contado. Sequência de 12 dias.')
  })

  it('infração sem ciência também deixa o Coruja em alerta', () => {
    const s = montarStatusCoruja({ ...base, alertas: [{ id: 'a1', tipo: 'infracao', texto: 'Reforço de Português expirou.', criadoEm: AGORA }] })
    expect(s.evento.estado).toBe('alert_reinforcement')
    expect(s.fala.texto).toBe('Reforço de Português expirou.')
  })

  it('Modo Atraso aparece na fala quando não há alerta', () => {
    const s = montarStatusCoruja({ ...base, modoAtraso: true })
    expect(s.fala.texto).toMatch(/Modo Atraso/)
    expect(s.evento.estado).toBe('auditing_metrics')
  })
})
