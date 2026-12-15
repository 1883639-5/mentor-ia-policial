import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  excluirNotaCorte,
  listarFavoritas,
  listarNotasCorte,
  marcarFavorita,
  definirEtiquetas,
  migrar,
  painelBenchmark,
  painelDesempenho,
  painelErros,
  painelJornada,
  registrarBateria,
  registrarTempo,
  salvarNotaCorte,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const HOJE = '2026-12-14T15:00:00.000Z' // segunda-feira, 12:00 em São Paulo

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
})
afterEach(() => b.fechar())

const bateria = (disciplinaId: string, certas: number, erradas: number, brancos: number, instante: string, causas: Record<string, number> = {}) =>
  registrarBateria(b, { disciplinaId, certas, erradas, brancos, revisouAntes: true, gabarito: 'ao_final', causas: erradas ? (Object.keys(causas).length ? causas : { desconhecimento: erradas }) : {}, duracaoMin: 30 }, instante)

describe('notas de corte (6.12)', () => {
  it('você cadastra e a de maior ano vira a referência; o app não inventa nenhuma', async () => {
    expect((await painelBenchmark(b, HOJE)).corte).toBeNull()
    await salvarNotaCorte(b, { ano: 2018, cargo: 'Agente', notaLiquida: 64.5 }, HOJE)
    await salvarNotaCorte(b, { ano: 2021, cargo: 'Agente', notaLiquida: 70, obs: 'ampla concorrência' }, HOJE)
    const lista = await listarNotasCorte(b)
    expect(lista.map((x) => x.ano)).toEqual([2021, 2018])
    expect((await painelBenchmark(b, HOJE)).corte).toMatchObject({ ano: 2021, notaLiquida: 70 })
    await excluirNotaCorte(b, lista[0]!.id)
    expect((await painelBenchmark(b, HOJE)).corte).toMatchObject({ ano: 2018 })
  })
  it('recusa nota negativa ou acima do total de itens e ano absurdo', async () => {
    await expect(salvarNotaCorte(b, { ano: 2021, cargo: 'Agente', notaLiquida: -1 }, HOJE)).rejects.toThrow(/nota/i)
    await expect(salvarNotaCorte(b, { ano: 2021, cargo: 'Agente', notaLiquida: 121 }, HOJE)).rejects.toThrow(/nota/i)
    await expect(salvarNotaCorte(b, { ano: 1900, cargo: 'Agente', notaLiquida: 60 }, HOJE)).rejects.toThrow(/ano/i)
  })
})

describe('Benchmark e Prontidão (6.12)', () => {
  it('sem baterias não há projeção nem prontidão', async () => {
    const p = await painelBenchmark(b, HOJE)
    expect(p.projecao.completa).toBe(false)
    expect(p.prontidao.total).toBeNull()
  })
  it('EX-17 pelo banco: AL de 55%, 40% e 30% dão 54,6 com a janela de 28 dias', async () => {
    await bateria('portugues', 77, 22, 1, '2026-12-10T15:00:00.000Z') // I: (78−23)/100 = 55%
    await bateria('informatica', 70, 30, 0, '2026-12-10T16:00:00.000Z') // II: 40%
    await bateria('contabilidade', 65, 35, 0, '2026-12-10T17:00:00.000Z') // III: 30%
    const p = await painelBenchmark(b, HOJE)
    expect(p.projecao.completa).toBe(true)
    expect(p.projecao.total).toBeCloseTo(0.55 * 60 + 0.4 * 36 + 0.3 * 24, 5)
  })
  it('bloco sem dados nos 28 dias usa a última janela e fica marcado como dado antigo', async () => {
    await bateria('contabilidade', 65, 35, 0, '2026-10-20T15:00:00.000Z')
    const p = await painelBenchmark(b, HOJE)
    const iii = p.projecao.porBloco.find((x) => x.id === 'III')!
    expect(iii.antigo).toBe(true)
    expect(iii.AL).toBeCloseTo(0.3, 5)
    expect(p.projecao.porBloco.find((x) => x.id === 'I')!.AL).toBeNull()
  })
  it('EX-18 pelo banco: sem corte cadastrado a prontidão fica vazia; com corte, usa a fórmula', async () => {
    await bateria('portugues', 77, 22, 1, '2026-12-10T15:00:00.000Z')
    await bateria('informatica', 70, 30, 0, '2026-12-10T16:00:00.000Z')
    await bateria('contabilidade', 65, 35, 0, '2026-12-10T17:00:00.000Z')
    expect((await painelBenchmark(b, HOJE)).prontidao.total).toBeNull()
    await salvarNotaCorte(b, { ano: 2021, cargo: 'Agente', notaLiquida: 70 }, HOJE)
    const pr = (await painelBenchmark(b, HOJE)).prontidao
    expect(pr.desempenho).toBeCloseTo(54.6 / 70, 5)
    expect(pr.cobertura).toBe(0) // o edital de teste não tem tópicos
    expect(pr.total).toBeCloseTo(0.4 * 0 + 0.4 * (54.6 / 70) + 0.2 * (pr.diasEstudados / 56), 5)
  })
})

describe('Desempenho (4.9)', () => {
  it('série semanal por bloco e tabela por disciplina com variação contra os 28 dias anteriores', async () => {
    await bateria('portugues', 60, 20, 20, '2026-12-08T15:00:00.000Z') // semana de 07/12, 40%
    await bateria('portugues', 70, 10, 20, '2026-11-02T15:00:00.000Z') // há mais de 28 dias: 60%
    const d = await painelDesempenho(b, HOJE)
    expect(d.semanas).toHaveLength(8)
    expect(d.semanas[6]!.inicio).toBe('2026-12-07')
    expect(d.semanas[6]!.blocos.I).toBeCloseTo(0.4, 5)
    const pt = d.disciplinas.find((x) => x.id === 'portugues')!
    expect(pt).toMatchObject({ bloco: 'I', n: 100 })
    expect(pt.al).toBeCloseTo(0.4, 5)
    expect(pt.variacaoPP).toBe(-20)
    expect(d.disciplinas.find((x) => x.id === 'informatica')!.al).toBeNull()
  })
})

describe('Padrão de Erros (4.9)', () => {
  it('quadro de causas por disciplina na janela de 28 dias, com os destaques', async () => {
    await bateria('informatica', 10, 8, 2, '2026-12-10T15:00:00.000Z', { desconhecimento: 6, esquecimento: 2 })
    await bateria('portugues', 10, 5, 5, '2026-12-11T15:00:00.000Z', { interpretacao: 5 })
    await bateria('portugues', 10, 6, 4, '2026-10-01T15:00:00.000Z', { interpretacao: 6 }) // fora da janela
    const e = await painelErros(b, HOJE)
    expect(e.total).toBe(13)
    const info = e.linhas.find((l) => l.id === 'informatica')!
    expect(info.causas).toEqual({ desconhecimento: 6, esquecimento: 2 })
    expect(e.linhas.find((l) => l.id === 'contabilidade')).toBeUndefined()
    expect(e.destaques.causaPrincipal?.causa).toBe('desconhecimento')
    expect(e.destaques.concentracao).toMatchObject({ disciplina: 'Português', causa: 'interpretacao', n: 5 })
  })
})

describe('Jornada (6.13)', () => {
  it('EX-16 pelo banco: minutos por dia, sequência e maior sequência', async () => {
    const t = (min: number, dia: string) => registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: min, iniciadaEm: `${dia}T15:00:00.000Z` }, `${dia}T16:00:00.000Z`)
    await t(45, '2026-12-10')
    await t(35, '2026-12-12')
    await t(60, '2026-12-13')
    const j = await painelJornada(b, HOJE)
    expect(j.sequencia).toBe(2)
    expect(j.maiorSequencia.dias).toBe(2)
    expect(j.diasEstudados).toBe(3)
    expect(j.horas).toBeCloseTo((45 + 35 + 60) / 60, 5)
    const dia = j.dias.find((d) => d.dia === '2026-12-13')!
    expect(dia).toMatchObject({ minutos: 60, calor: 2 })
    expect(j.dias.at(-1)!.dia).toBe('2026-12-14')
    expect(j.dias[0]!.dia <= '2025-12-15').toBe(true)
    expect(new Date(j.dias[0]!.dia + 'T12:00:00Z').getUTCDay()).toBe(1) // começa numa segunda
  })
})

describe('Favoritas (4.9)', () => {
  it('marca um bloco, define etiquetas e filtra', async () => {
    const id = 'bloco-1'
    b.raw.prepare("insert into weekly_metas (id, week_start, gerada_em, modo_atraso) values ('m1', '2026-12-14', '2026-12-14T10:00:00Z', 0)").run()
    b.raw
      .prepare(
        "insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, scheduled_date, day_order, status, created_at, bizu_md) values (?, 'm1', 'activity', 'teoria', 'informatica', 60, '2026-12-14', 0, 'pendente', '2026-12-14T10:00:00Z', 'WHERE × HAVING')"
      )
      .run(id)
    await marcarFavorita(b, id, true)
    await definirEtiquetas(b, id, ['vespera', ' Pegadinha ', 'vespera'])
    const todas = await listarFavoritas(b)
    expect(todas).toHaveLength(1)
    expect(todas[0]).toMatchObject({ id, disciplina: 'Informática', bizu: 'WHERE × HAVING', etiquetas: ['vespera', 'pegadinha'] })
    expect(await listarFavoritas(b, 'vespera')).toHaveLength(1)
    expect(await listarFavoritas(b, 'decoreba')).toHaveLength(0)
    await marcarFavorita(b, id, false)
    expect(await listarFavoritas(b)).toHaveLength(0)
  })
  it('bloco que não existe dá erro', async () => {
    await expect(marcarFavorita(b, 'nao-existe', true)).rejects.toThrow(/bloco/i)
  })
})
