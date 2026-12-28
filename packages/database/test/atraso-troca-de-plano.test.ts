// SPEC 6.6 e 6.16 — trocar de planejamento ou de cronograma zera o Modo Atraso, e só ele.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  avaliarModoAtraso,
  briefingDoMotor,
  criarPlanejamento,
  encerrarEComecar,
  gerarMetaSemanal,
  listarAlertas,
  migrar,
  registrarBateria,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const SEG = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const QUI = '2026-12-17T13:00:00.000Z'
const MATERIAS = ['portugues', 'informatica', 'contabilidade']
const plano = { modo: 'cronograma' as const, conteudo: 'mentor' as const, disciplinas: MATERIAS, blocoMin: 60, dias: 7 }
const deAtraso = async () => (await listarAlertas(b)).filter((a) => a.tipo === 'modo_atraso')

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 2])) as Record<string, 1 | 2 | 3 | 4 | 5>)
  await salvarConfig(b, { onboardingConcluido: true })
  await salvarDisponibilidade(b, [180, 180, 180, 180, 180, 180, 180])
})
afterEach(() => b.fechar())

/** Segunda a quarta sem estudar: na quinta o cronograma está em atraso. */
async function atrasar(): Promise<void> {
  await criarPlanejamento(b, plano, SEG)
  expect((await avaliarModoAtraso(b, QUI)).ativo).toBe(true)
  expect(await deAtraso()).toHaveLength(1)
}

describe('6.6 Modo Atraso ao trocar de plano', () => {
  it('EX-206 criar outro planejamento desliga o Modo Atraso e tira o aviso dele', async () => {
    await atrasar()
    await criarPlanejamento(b, { ...plano, disciplinas: MATERIAS.slice(0, 2) }, QUI)
    expect((await briefingDoMotor(b, QUI)).modoAtraso).toBe(false)
    expect(await deAtraso()).toEqual([])
  })

  it('EX-206 encerrar e começar outro cronograma faz o mesmo', async () => {
    await atrasar()
    await encerrarEComecar(b, 7, QUI)
    expect((await briefingDoMotor(b, QUI)).modoAtraso).toBe(false)
    expect(await deAtraso()).toEqual([])
  })

  it('EX-207 o que foi estudado hoje antes da troca não liga o Modo Atraso do cronograma novo', async () => {
    await atrasar()
    await registrarBateria(b, { disciplinaId: 'portugues', certas: 15, erradas: 5, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 5 }, duracaoMin: 90 }, '2026-12-17T11:00:00.000Z')
    await criarPlanejamento(b, plano, QUI)
    expect(await avaliarModoAtraso(b, QUI)).toMatchObject({ ativo: false })
    expect(await deAtraso()).toEqual([])
    // o que se estuda depois da troca já gasta a capacidade do dia
    const antes = (await avaliarModoAtraso(b, QUI)).capacidade
    await registrarBateria(b, { disciplinaId: 'portugues', certas: 15, erradas: 5, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 5 }, duracaoMin: 30 }, '2026-12-17T14:00:00.000Z')
    expect((await avaliarModoAtraso(b, '2026-12-17T14:00:00.000Z')).capacidade).toBe(antes - 30)
  })

  it('EX-208 a troca mantém o histórico e os outros avisos', async () => {
    await atrasar()
    await registrarBateria(b, { disciplinaId: 'portugues', certas: 15, erradas: 5, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 5 }, duracaoMin: 30 }, QUI)
    b.raw.prepare("insert into alerts (id, tipo, ref_id, texto, created_at) values ('x', 'infracao', null, 'outro aviso', ?)").run(QUI)
    const contar = (t: string) => (b.raw.prepare(`select count(*) as n from ${t}`).get() as { n: number }).n
    const antes = [contar('study_sessions'), contar('session_error_causes')]
    await criarPlanejamento(b, plano, QUI)
    expect(antes[0]).toBeGreaterThan(0)
    expect([contar('study_sessions'), contar('session_error_causes')]).toEqual(antes)
    expect((await listarAlertas(b)).map((a) => a.id)).toContain('x')
  })

  it('EX-209 quando a semana volta a caber, o aviso sai sozinho; se ligar de novo, há um só, com os números de agora', async () => {
    await atrasar()
    await salvarDisponibilidade(b, [900, 900, 900, 900, 900, 900, 900])
    expect((await avaliarModoAtraso(b, QUI)).ativo).toBe(false)
    expect(await deAtraso()).toEqual([])
    await salvarDisponibilidade(b, [180, 180, 180, 180, 180, 180, 180])
    expect((await avaliarModoAtraso(b, QUI)).ativo).toBe(true)
    expect(await deAtraso()).toHaveLength(1)
  })

  it('o cronograma novo liga o próprio Modo Atraso quando atrasa', async () => {
    await atrasar()
    await criarPlanejamento(b, plano, QUI)
    expect((await avaliarModoAtraso(b, '2026-12-19T13:00:00.000Z')).ativo).toBe(true)
    expect(await deAtraso()).toHaveLength(1)
  })
})
