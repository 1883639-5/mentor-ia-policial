// SPEC 6.23 — trocar de mentor agora ou quando o planejamento atual terminar.
import { beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  criarPlanejamento,
  encerrarCronograma,
  gerarMetaSemanal,
  lerConfig,
  migrar,
  previaDaTroca,
  promoverNivel,
  reforcoDaBateria,
  registrarBateria,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  trocarMentor,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const mais = (h: number) => new Date(Date.parse(AGORA) + h * 3_600_000).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [120, 120, 120, 120, 120, 120, 120])
  await salvarConfig(b, { onboardingConcluido: true, inicioUso: '2026-12-14' })
})

const bateria = async (disciplinaId: string, certas: number, erradas: number, em = AGORA) => {
  const s = await registrarBateria(b, { disciplinaId, certas, erradas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 30, iniciadaEm: em }, em)
  await reforcoDaBateria(b, s.id, em)
  return s
}
type Card = { id: string; d: string; nivel: string; min: number; expira: string; extra: number; dia: string | null }
const reforcos = (): Card[] =>
  b.raw
    .prepare("select id, discipline_id as d, reinforcement_level as nivel, duration_min as min, expires_at as expira, extra, scheduled_date as dia from meta_items where kind = 'reinforcement' and status = 'pendente' order by d")
    .all() as Card[]

describe('6.23 trocar de mentor agora', () => {
  it('EX-385 de Fácil para Médio: a bateria de 55% que o Fácil deixou passar ganha reforço, com prazo de hoje', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await gerarMetaSemanal(b, AGORA)
    await bateria('portugues', 31, 9)
    expect(reforcos()).toHaveLength(0)
    const em = mais(24)
    await trocarMentor(b, 'medio', 'agora', em)
    expect((await lerConfig(b)).nivelMentor).toBe('medio')
    expect(reforcos()).toMatchObject([{ d: 'portugues', nivel: 'leve', min: 15, expira: mais(24 + 96), extra: 1 }])
  })

  it('EX-386 de Médio para Difícil: o reforço aberto muda de duração e o prazo conta de hoje; o começado fica', async () => {
    await gerarMetaSemanal(b, AGORA)
    await bateria('portugues', 31, 9)
    await bateria('informatica', 31, 9)
    const [info] = reforcos()
    b.raw.prepare('update meta_items set concluido_min = 5 where id = ?').run(info!.id)
    await trocarMentor(b, 'dificil', 'agora', mais(24))
    const [depois, port] = reforcos()
    expect(depois).toEqual(info)
    expect(port).toMatchObject({ nivel: 'leve', min: 25, expira: mais(24 + 72) })
  })

  it('EX-387 de Médio para Fácil: sai o reforço que o Fácil não abriria; o de 40% fica, com as regras dele', async () => {
    await gerarMetaSemanal(b, AGORA)
    await bateria('portugues', 31, 9) // 55%
    await bateria('informatica', 28, 12) // 40%
    await trocarMentor(b, 'facil', 'agora', AGORA)
    expect(reforcos().map((r) => r.d)).toEqual(['informatica'])
    expect(reforcos()[0]).toMatchObject({ extra: 0 })
  })

  it('EX-388 só conta a última bateria do assunto, e só as do planejamento atual', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await bateria('informatica', 31, 9, mais(-48))
    await gerarMetaSemanal(b, AGORA)
    await bateria('portugues', 31, 9)
    await bateria('portugues', 38, 2, mais(1))
    await trocarMentor(b, 'medio', 'agora', mais(2))
    expect(reforcos()).toHaveLength(0)
  })

  it('EX-389 a prévia diz o que vai mudar e não grava nada', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    const { id } = await gerarMetaSemanal(b, AGORA)
    await bateria('portugues', 31, 9)
    await bateria('informatica', 28, 12)
    const antes = reforcos()
    const p = await previaDaTroca(b, 'medio', AGORA)
    expect(id).toBeTruthy()
    expect(p.fim).toBe('2026-12-20')
    expect(p.novos).toMatchObject([{ disciplina: expect.stringMatching(/Portug/), desempenho: 0.55 }])
    expect(p.mudam).toHaveLength(1)
    expect(p.saem).toEqual([])
    expect(reforcos()).toEqual(antes)
    expect((await lerConfig(b)).nivelMentor).toBe('facil')
    await trocarMentor(b, 'medio', 'agora', AGORA)
    expect(reforcos()).toHaveLength(p.novos.length + p.mudam.length)
    expect(reforcos().find((r) => r.d === 'informatica')!.expira).toBe(p.mudam[0]!.expiraEm)
  })
})

describe('6.23 trocar de mentor no fim', () => {
  it('EX-390 vale no primeiro dia depois do fim; escolher o atual desfaz', async () => {
    await gerarMetaSemanal(b, AGORA) // 7 dias, até 20/12
    await trocarMentor(b, 'dificil', 'fim', AGORA)
    expect(await lerConfig(b)).toMatchObject({ nivelMentor: 'medio', nivelMentorProximo: 'dificil' })
    await promoverNivel(b, mais(24 * 6)) // 20/12
    expect((await lerConfig(b)).nivelMentor).toBe('medio')
    await promoverNivel(b, mais(24 * 7))
    expect(await lerConfig(b)).toMatchObject({ nivelMentor: 'dificil', nivelMentorProximo: '', nivelMentorDesde: '' })

    await gerarMetaSemanal(b, mais(24 * 14))
    await trocarMentor(b, 'facil', 'fim', mais(24 * 14))
    await trocarMentor(b, 'dificil', 'fim', mais(24 * 14))
    expect(await lerConfig(b)).toMatchObject({ nivelMentor: 'dificil', nivelMentorProximo: '', nivelMentorDesde: '' })
  })

  it('EX-391 encerrar antes: o planejamento novo já começa com o mentor escolhido', async () => {
    await gerarMetaSemanal(b, AGORA)
    await trocarMentor(b, 'facil', 'fim', AGORA)
    const ids = (edital as Edital).disciplinas.slice(0, 3).map((d) => d.id)
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ids }, mais(48))
    expect(await lerConfig(b)).toMatchObject({ nivelMentor: 'facil', nivelMentorProximo: '' })
  })

  it('EX-392 sem planejamento em andamento, troca na hora', async () => {
    await gerarMetaSemanal(b, AGORA)
    await encerrarCronograma(b, AGORA)
    expect((await previaDaTroca(b, 'dificil', AGORA)).fim).toBeNull()
    await trocarMentor(b, 'dificil', 'fim', AGORA)
    expect(await lerConfig(b)).toMatchObject({ nivelMentor: 'dificil', nivelMentorProximo: '' })
  })

  it('EX-393 a troca já marcada para um domingo vale na data dela', async () => {
    await gerarMetaSemanal(b, AGORA)
    await salvarConfig(b, { nivelMentorProximo: 'dificil', nivelMentorDesde: '2026-12-20' })
    await promoverNivel(b, mais(24 * 5)) // sábado
    expect((await lerConfig(b)).nivelMentor).toBe('medio')
    await promoverNivel(b, mais(24 * 6))
    expect(await lerConfig(b)).toMatchObject({ nivelMentor: 'dificil', nivelMentorProximo: '' })
  })
})
