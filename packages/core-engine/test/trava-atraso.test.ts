import { describe, expect, it } from 'vitest'
import { verificarTrava, capacidadeRestante, classificarAtraso, ordenarBriefing, PARAMETROS_PADRAO, type ItemAgendado } from '../src/index'

const P = PARAMETROS_PADRAO

// SPEC 6.5 — Trava didática
describe('6.5 Trava didática', () => {
  const nomes = { escrituracao: 'Escrituração', dre: 'DRE' }
  const prereqs = { dre: ['escrituracao'] }
  const escrituracaoQuarta: ItemAgendado = { id: 'e', topicoId: 'escrituracao', activityType: 'teoria', data: '2026-12-16', ordem: 1 }

  it('EX-13: DRE para a terça, antes de Escrituração na quarta → bloqueado', () => {
    const r = verificarTrava({ id: 'd', topicoId: 'dre', activityType: 'teoria', data: '2026-12-15', ordem: 1 }, [escrituracaoQuarta], { prereqs, concluidos: [], nomes })
    expect(r).toEqual({ ok: false, mensagem: 'Trava didática: DRE exige Escrituração antes. Escrituração está na quarta, 16/12.' })
  })

  it('6.16: pré-requisito fora do cronograma é avisado como tal', () => {
    const r = verificarTrava({ id: 'd', topicoId: 'dre', activityType: 'teoria', data: '2026-12-15', ordem: 1 }, [], { prereqs, concluidos: [], nomes })
    expect(r).toEqual({ ok: false, mensagem: 'Trava didática: DRE exige Escrituração antes. Escrituração não está agendado neste cronograma.' })
  })

  it('EX-13: DRE para a quinta → permitido', () => {
    expect(verificarTrava({ id: 'd', topicoId: 'dre', activityType: 'teoria', data: '2026-12-17', ordem: 1 }, [escrituracaoQuarta], { prereqs, concluidos: [], nomes })).toEqual({ ok: true })
  })

  it('EX-13: mesmo dia, depois de Escrituração → permitido; antes → bloqueado', () => {
    const ctx = { prereqs, concluidos: [], nomes }
    expect(verificarTrava({ id: 'd', topicoId: 'dre', activityType: 'questoes', data: '2026-12-16', ordem: 2 }, [escrituracaoQuarta], ctx).ok).toBe(true)
    expect(verificarTrava({ id: 'd', topicoId: 'dre', activityType: 'questoes', data: '2026-12-16', ordem: 0 }, [escrituracaoQuarta], ctx).ok).toBe(false)
  })

  it('EX-13: Escrituração para a sexta com DRE na quinta → bloqueado', () => {
    const dreQuinta: ItemAgendado = { id: 'd', topicoId: 'dre', activityType: 'teoria', data: '2026-12-17', ordem: 1 }
    const r = verificarTrava({ ...escrituracaoQuarta, data: '2026-12-18' }, [escrituracaoQuarta, dreQuinta], { prereqs, concluidos: [], nomes })
    expect(r).toEqual({ ok: false, mensagem: 'Trava didática: DRE depende de Escrituração e está na quinta, 17/12. Escrituração precisa vir antes.' })
  })

  it('EX-13: Escrituração concluída na semana anterior → DRE vai para qualquer dia', () => {
    expect(verificarTrava({ id: 'd', topicoId: 'dre', activityType: 'teoria', data: '2026-12-14', ordem: 0 }, [], { prereqs, concluidos: ['escrituracao'], nomes }).ok).toBe(true)
  })

  it('itens sem tópico e reforços nunca são travados', () => {
    expect(verificarTrava({ id: 'x', topicoId: null, activityType: 'questoes', data: '2026-12-14', ordem: 0 }, [], { prereqs, concluidos: [], nomes }).ok).toBe(true)
  })
})

// SPEC 6.6 — Modo Atraso
describe('6.6 Modo Atraso', () => {
  it('capacidade = Σ(disp − Arena) de hoje ao último dia − minutos já estudados hoje', () => {
    // 135 + 135 + 255 + 165 − 90
    expect(capacidadeRestante([150, 150, 270, 180], 90, P)).toBe(600)
    expect(capacidadeRestante([10], 30, P)).toBe(0)
    expect(capacidadeRestante([60, 60], 20, P)).toBe(70)
  })

  it('EX-14: 360 min pendentes e 300 de capacidade → ativa e classifica', () => {
    const pend = [
      { id: 'reforco', kind: 'reinforcement' as const, activityType: null, duracaoMin: 30, w: 0.2, nivel: 1, data: '2026-12-17' },
      { id: 'redes', kind: 'activity' as const, activityType: 'teoria' as const, duracaoMin: 60, w: 0.3, nivel: 2, data: '2026-12-17', prereqDePendente: true },
      { id: 'teoria-dir', kind: 'activity' as const, activityType: 'teoria' as const, duracaoMin: 60, w: 0.35, nivel: 3, data: '2026-12-17' },
      { id: 'quest-cont', kind: 'activity' as const, activityType: 'questoes' as const, duracaoMin: 60, w: 0.2, nivel: 1, data: '2026-12-18' },
      { id: 'rev-dir', kind: 'activity' as const, activityType: 'revisao' as const, duracaoMin: 60, w: 0.35, nivel: 3, data: '2026-12-18' },
      { id: 'quest-port', kind: 'activity' as const, activityType: 'questoes' as const, duracaoMin: 60, w: 0.15, nivel: 3, data: '2026-12-19' },
      { id: 'aprof', kind: 'deepening' as const, activityType: null, duracaoMin: 30, w: 0, nivel: 3, data: '2026-12-19' }
    ]
    const r = classificarAtraso(pend, 300, P)
    expect(r.ativo).toBe(true)
    expect(r.pendente).toBe(360)
    expect(r.prioridade).toEqual({
      reforco: 'indispensavel',
      redes: 'indispensavel',
      'teoria-dir': 'indispensavel',
      'quest-cont': 'indispensavel',
      'rev-dir': 'indispensavel',
      'quest-port': 'desejavel',
      aprof: 'dispensavel'
    })
  })

  it('pendente ≤ capacidade → modo desligado e nada é classificado', () => {
    const r = classificarAtraso([{ id: 'a', kind: 'activity', activityType: 'teoria', duracaoMin: 60, w: 0.3, nivel: 2, data: '2026-12-17' }], 60, P)
    expect(r).toEqual({ ativo: false, pendente: 60, capacidade: 60, prioridade: {} })
  })
})

// SPEC 6.11 — ordem do Briefing
describe('6.11 Briefing', () => {
  it('reforços por prazo, depois Indispensáveis por P, depois o resto; sem aprofundamentos; 3 itens', () => {
    const itens = [
      { id: 'aprof', kind: 'deepening' as const, activityType: null, w: 0, nivel: 3, prioridade: null, expiresAt: null },
      { id: 'port', kind: 'activity' as const, activityType: 'questoes' as const, w: 0.15, nivel: 3, prioridade: null, expiresAt: null },
      { id: 'dir', kind: 'activity' as const, activityType: 'teoria' as const, w: 0.35, nivel: 3, prioridade: 'indispensavel' as const, expiresAt: null },
      { id: 'r2', kind: 'reinforcement' as const, activityType: null, w: 0.15, nivel: 3, prioridade: null, expiresAt: '2026-12-18T13:00:00Z' },
      { id: 'r1', kind: 'reinforcement' as const, activityType: null, w: 0.2, nivel: 1, prioridade: null, expiresAt: '2026-12-15T03:00:00Z' },
      { id: 'inf', kind: 'activity' as const, activityType: 'teoria' as const, w: 0.3, nivel: 2, prioridade: null, expiresAt: null }
    ]
    expect(ordenarBriefing(itens, P).map((i) => i.id)).toEqual(['r1', 'r2', 'dir'])
    expect(ordenarBriefing(itens, P, 10).map((i) => i.id)).toEqual(['r1', 'r2', 'dir', 'inf', 'port'])
  })
})
