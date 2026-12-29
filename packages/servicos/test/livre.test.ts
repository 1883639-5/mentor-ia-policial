// Cronograma livre e baixa automática pelos canais (SPEC 6.16, 6.17 e 6.38).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarPlanejamento, lerConfig, registrarTempo, salvarConfig, salvarDisponibilidade, type Banco } from '@pf/database'
import { CANAIS } from '../src/canais'
import { iniciarMotor } from '../src/motor'
import { criarTratadores } from '../src/tratadores'
import { bancoDeTeste, EDITAL_DE_TESTE, motorParado } from './apoio'

const AGORA = '2026-12-21T15:00:00.000Z'
const HOJE = '2026-12-21'
const CEDO = '2026-12-21T13:00:00.000Z'
let b: Banco
let motor: ReturnType<typeof motorParado>
let t: ReturnType<typeof criarTratadores>
beforeEach(async () => {
  b = await bancoDeTeste()
  motor = motorParado()
  t = criarTratadores({ b, motor, medidas: () => [], exigePastaDeBackup: false, concurso: { id: 'conc-x', edital: EDITAL_DE_TESTE }, agora: () => AGORA })
  await salvarDisponibilidade(b, [135, 135, 135, 135, 135, 135, 135])
  await planejar('cronograma')
})
afterEach(() => b.fechar())

const planejar = async (modo: 'cronograma' | 'ciclo') => {
  await criarPlanejamento(b, { modo, conteudo: 'livre', disciplinas: ['portugues'] }, '2026-12-19T12:00:00.000Z')
  if (modo === 'cronograma') b.raw.prepare('delete from meta_items').run()
}
const bloco = (id: string, dia = HOJE, materia = 'portugues') =>
  b.raw.prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, scheduled_date, day_order, status, created_at) values (?, (select id from weekly_metas order by week_start desc limit 1), 'activity', 'teoria', ?, 60, ?, 0, 'pendente', ?)").run(id, materia, dia, '2026-12-19T12:00:00.000Z')
const status = (id: string) => (b.raw.prepare('select status from meta_items where id = ?').get(id) as { status: string } | undefined)?.status
const tempo = { disciplinaId: 'portugues', duracaoMin: 60, iniciadaEm: CEDO, tipo: 'teoria' }
const bateria = { disciplinaId: 'portugues', certas: 10, erradas: 0, brancos: 0, revisouAntes: true, gabarito: 'ao_final', causas: {}, duracaoMin: 60, iniciadaEm: CEDO }

describe('baixa automática pelos canais', () => {
  it('o tempo registrado devolve a baixa e avisa o motor; "Não era esse" desfaz', async () => {
    bloco('a')
    const r = (await t[CANAIS.tempoRegistrar]!(tempo)) as { id: string; baixa: { sessaoIds: string[]; blocos: { itemId: string }[] } }
    expect(r.baixa).toMatchObject({ sessaoIds: [r.id], blocos: [{ itemId: 'a', concluido: true }] })
    expect(motor.mudancas).toBe(1)
    await t[CANAIS.baixaDesfazer]!(r.baixa.sessaoIds)
    expect(status('a')).toBe('pendente')
    expect(motor.mudancas).toBe(2)
  })

  it('sem bloco, a baixa vem nula', async () => {
    expect(await t[CANAIS.tempoRegistrar]!(tempo)).toMatchObject({ baixa: null })
  })

  it('o bloco do cronômetro vai junto', async () => {
    bloco('a')
    bloco('b', '2026-12-22')
    await t[CANAIS.tempoRegistrar]!({ ...tempo, blocoId: 'b' })
    expect([status('a'), status('b')]).toEqual(['pendente', 'concluido'])
  })

  it('a bateria avulsa também dá baixa; com o card escolhido, vale o caminho dele', async () => {
    bloco('a')
    bloco('b')
    expect(await t[CANAIS.bateriaRegistrar]!({ ...bateria, metaItemId: 'b', blocoId: 'a' })).toMatchObject({ baixa: null })
    expect([status('a'), status('b')]).toEqual(['pendente', 'concluido'])
    expect(await t[CANAIS.bateriaRegistrar]!(bateria)).toMatchObject({ baixa: { blocos: [{ itemId: 'a' }] } })
  })

  it('entrada inválida é recusada', async () => {
    await expect(async () => t[CANAIS.baixaDesfazer]!([])).rejects.toThrow()
    await expect(async () => t[CANAIS.estudoAdicionar]!({ disciplinaId: 'portugues', topicoId: null, tipo: 'nada', duracaoMin: 60, lugar: { em: 'bandeja' } })).rejects.toThrow()
    await expect(async () => t[CANAIS.voltaSalvar]!({ volta: 1, sessoes: [{ ids: [], disciplinaId: '', minutos: 60 }], excluidos: [] })).rejects.toThrow()
  })
})

describe('edição pelos canais', () => {
  it('adicionar, trocar a matéria e editar a volta', async () => {
    expect(await t[CANAIS.estudoAdicionar]!({ disciplinaId: 'portugues', topicoId: null, tipo: 'livre', duracaoMin: 60, lugar: { em: 'dia', data: HOJE } })).toMatchObject({ ok: true })
    bloco('a')
    expect(await t[CANAIS.itemEditar]!('a', { disciplinaId: 'informatica', confirmado: true })).toEqual({ ok: true })
    expect(await t[CANAIS.itemMover]!('a', '2026-12-22', 0, true)).toEqual({ ok: true })
    await planejar('ciclo')
    const ids = (b.raw.prepare("select id from meta_items where volta = 1 and status = 'pendente'").all() as { id: string }[]).map((x) => x.id)
    expect(await t[CANAIS.voltaSalvar]!({ volta: 1, sessoes: [{ ids: [], disciplinaId: 'informatica', minutos: 60 }], excluidos: ids, repetir: true })).toEqual({ ok: true, voltaFechada: false })
  })
})

describe('os estudos de antes da atualização', () => {
  const ciclo = async () => {
    vi.useFakeTimers({ now: new Date(AGORA) })
    const m = iniciarMotor(b, { notificar: () => {}, emPrimeiroPlano: () => true, avisarTela: () => {}, registrarErro: (e) => { throw new Error(e) } })
    await vi.advanceTimersByTimeAsync(0)
    await m.parar()
    vi.useRealTimers()
  }
  const estudo = (dia: string) => registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 60, iniciadaEm: `${dia}T13:00:00.000Z`, tipo: 'teoria' }, AGORA)
  beforeEach(() => salvarConfig(b, { onboardingConcluido: true, inicioUso: '2026-12-01' }))

  it('dão baixa uma vez só, e a tela mostra quantos blocos', async () => {
    bloco('a', '2026-12-20')
    await estudo('2026-12-20')
    await estudo('2026-12-19')
    await estudo('2026-12-10') // de antes deste cronograma
    expect((await lerConfig(b)).baixaRetroativa).toBeNull()
    await ciclo()
    expect(status('a')).toBe('concluido')
    expect((await lerConfig(b)).baixaRetroativa).toBe(1)
    bloco('b', '2026-12-19')
    await ciclo()
    expect(status('b')).toBe('pendente')
    await t[CANAIS.baixaRetroativaVista]!()
    expect((await lerConfig(b)).baixaRetroativa).toBe(-1)
  })

  it('no Ciclo não mexe em nada', async () => {
    await planejar('ciclo')
    await estudo(HOJE)
    await ciclo()
    expect((b.raw.prepare("select count(*) as n from meta_items where status = 'concluido'").get() as { n: number }).n).toBe(0)
    expect((await lerConfig(b)).baixaRetroativa).toBe(-1)
  })
})
