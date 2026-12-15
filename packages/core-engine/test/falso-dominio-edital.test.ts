import { describe, expect, it } from 'vitest'
import { avaliarFalsoDominio, lugarDoMapeamento, classificarAtraso, conclusaoTopico, conclusaoDisciplina, PARAMETROS_PADRAO, type BateriaFD } from '../src/index'

const P = PARAMETROS_PADRAO
/** Baterias da mais recente para a mais antiga. */
const bat = (id: string, N: number, certas: number, erradas: number, reviseiAntes = false): BateriaFD => ({ id, N, certas, erradas, reviseiAntes })

// SPEC 6.3 — Detector de Falso Domínio
describe('6.3 Detector de Falso Domínio', () => {
  it('EX-08: Direito Constitucional 4/4, duas baterias sem revisão (45% e 60%) → efetivo 3', () => {
    const d = avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 4, baterias: [bat('b2', 15, 11, 2), bat('b1', 20, 13, 4)] }, P)
    expect(d).toMatchObject({ tipo: 'rebaixar', de: 4, para: 3, sessoes: ['b2', 'b1'] })
    expect(d!.motivo).toBe('Falso domínio: duas baterias seguidas abaixo de 70% sem revisar antes (60% e 45%).')
  })

  it('EX-09: a bateria 2 teve "revisei antes = sim" → não dispara', () => {
    expect(avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 4, baterias: [bat('b2', 15, 11, 2, true), bat('b1', 20, 13, 4)] }, P)).toBeNull()
  })

  it('EX-10: efetivo 3, declarado 4, últimas três com 72%, 80% e 70% → volta para 4', () => {
    const d = avaliarFalsoDominio(
      { nivelDeclarado: 4, nivelEfetivo: 3, baterias: [bat('c3', 25, 21, 3), bat('c2', 20, 17, 1), bat('c1', 20, 15, 1)] },
      P
    )
    expect(d).toMatchObject({ tipo: 'recuperar', de: 3, para: 4, sessoes: ['c3', 'c2', 'c1'] })
    expect(d!.motivo).toBe('Recuperação: três baterias seguidas com 70% ou mais (72%, 80% e 70%).')
  })

  it('só vale para nível declarado 3 ou 4', () => {
    expect(avaliarFalsoDominio({ nivelDeclarado: 2, nivelEfetivo: 2, baterias: [bat('b2', 15, 5, 5), bat('b1', 20, 5, 10)] }, P)).toBeNull()
  })

  it('ignora baterias com N abaixo do mínimo e usa as duas válidas mais recentes', () => {
    const d = avaliarFalsoDominio({ nivelDeclarado: 3, nivelEfetivo: 3, baterias: [bat('curta', 5, 1, 4), bat('b2', 15, 11, 2), bat('b1', 20, 13, 4)] }, P)
    expect(d).toMatchObject({ tipo: 'rebaixar', para: 2, sessoes: ['b2', 'b1'] })
  })

  it('não dispara de novo para as mesmas duas baterias', () => {
    const e = { nivelDeclarado: 4, nivelEfetivo: 3, baterias: [bat('b2', 15, 11, 2), bat('b1', 20, 13, 4)] }
    expect(avaliarFalsoDominio({ ...e, ultimoGatilho: ['b1', 'b2'] }, P)).toBeNull()
  })

  it('o nível efetivo nunca fica abaixo de 1', () => {
    const d = avaliarFalsoDominio({ nivelDeclarado: 3, nivelEfetivo: 1, baterias: [bat('b2', 15, 5, 5), bat('b1', 20, 5, 10)] }, P)
    expect(d).toBeNull()
  })

  it('recuperação não passa do declarado e precisa de três baterias válidas', () => {
    expect(avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 4, baterias: [bat('c3', 20, 18, 0), bat('c2', 20, 18, 0), bat('c1', 20, 18, 0)] }, P)).toBeNull()
    expect(avaliarFalsoDominio({ nivelDeclarado: 4, nivelEfetivo: 3, baterias: [bat('c2', 20, 18, 0), bat('c1', 20, 18, 0)] }, P)).toBeNull()
  })
})

describe('6.3 ações do gatilho', () => {
  const it60 = (id: string, data: string, kind: 'activity' | 'deepening', disciplinaId: string | null, duracaoMin = 60) => ({ id, data, kind, disciplinaId, status: 'pendente', duracaoMin })

  it('o Mapeamento vai para o primeiro dia de hoje em diante com 60 min livres', () => {
    const dias = [
      { data: '2026-12-14', disponivel: 135, agendado: 120 },
      { data: '2026-12-15', disponivel: 135, agendado: 120 },
      { data: '2026-12-16', disponivel: 135, agendado: 60 }
    ]
    expect(lugarDoMapeamento(dias, [], { hoje: '2026-12-15', disciplinaId: 'dc', duracaoMin: 60 })).toEqual({ data: '2026-12-16', liberar: [] })
  })

  it('aprofundamento pendente conta como espaço livre e vai para a bandeja', () => {
    const dias = [
      { data: '2026-12-14', disponivel: 135, agendado: 120 },
      { data: '2026-12-15', disponivel: 180, agendado: 150 }
    ]
    const itens = [it60('a1', '2026-12-15', 'activity', 'inf'), it60('a2', '2026-12-15', 'activity', 'inf'), it60('ap', '2026-12-15', 'deepening', null, 30)]
    expect(lugarDoMapeamento(dias, itens, { hoje: '2026-12-14', disciplinaId: 'dc', duracaoMin: 60 })).toEqual({ data: '2026-12-15', liberar: ['ap'] })
  })

  it('semana cheia: toma o lugar do primeiro bloco pendente da mesma disciplina', () => {
    const dias = [
      { data: '2026-12-14', disponivel: 135, agendado: 120 },
      { data: '2026-12-15', disponivel: 135, agendado: 120 }
    ]
    const itens = [it60('x', '2026-12-14', 'activity', 'inf'), it60('dc1', '2026-12-15', 'activity', 'dc')]
    expect(lugarDoMapeamento(dias, itens, { hoje: '2026-12-14', disciplinaId: 'dc', duracaoMin: 60 })).toEqual({ data: '2026-12-15', liberar: ['dc1'] })
    expect(lugarDoMapeamento(dias, itens, { hoje: '2026-12-14', disciplinaId: 'rlm', duracaoMin: 60 })).toBeNull()
  })

  it('no Modo Atraso, o Mapeamento do Falso Domínio é Indispensável', () => {
    const base = { kind: 'activity' as const, activityType: 'mapeamento' as const, duracaoMin: 60, nivel: 3, data: '2026-12-16' }
    const r = classificarAtraso([{ ...base, id: 'fd', w: 0.05, falsoDominio: true }, { ...base, id: 'x', w: 0.3 }], 30, P)
    expect(r.prioridade.fd).toBe('indispensavel')
    expect(r.prioridade.x).toBe('dispensavel')
  })
})

// SPEC 6.10 — Rastreamento do edital
describe('6.10 Rastreamento do edital', () => {
  it('pesos do tópico: 40% estudo, 40% bateria, 20% revisão', () => {
    expect(conclusaoTopico({ estudo: true, bateria: true, revisao: true })).toBe(1)
    expect(conclusaoTopico({ estudo: true, bateria: true, revisao: false })).toBeCloseTo(0.8)
    expect(conclusaoTopico({ estudo: false, bateria: false, revisao: true })).toBeCloseTo(0.2)
    expect(conclusaoTopico({ estudo: false, bateria: false, revisao: false })).toBe(0)
  })

  it('EX-15: disciplina com tópicos em 100%, 80%, 40%, 0% e 0% → 44%', () => {
    expect(conclusaoDisciplina([1, 0.8, 0.4, 0, 0])).toBeCloseTo(0.44)
  })

  it('disciplina sem tópicos não tem porcentagem', () => {
    expect(conclusaoDisciplina([])).toBeNull()
  })
})
