// O ciclo do motor, com o relógio falso (SPEC 6.7).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lerConfig, salvarConfig, type Banco } from '@pf/database'
import { iniciarMotor, type PlataformaMotor } from '../src/motor'
import { bancoDeTeste } from './apoio'

const QUINZE_MIN = 15 * 60_000

let b: Banco
beforeEach(async () => {
  b = await bancoDeTeste()
  vi.useFakeTimers({ now: new Date('2026-12-21T15:00:00.000Z') })
})
afterEach(() => {
  vi.useRealTimers()
  b.fechar()
})

const plataforma = (extra: Pick<PlataformaMotor, 'emFila'> & { emPrimeiroPlano?: () => boolean } = {}) => ({
  notificar: vi.fn<PlataformaMotor['notificar']>(),
  emPrimeiroPlano: () => true,
  avisarTela: vi.fn<PlataformaMotor['avisarTela']>(),
  registrarErro: vi.fn<PlataformaMotor['registrarErro']>(),
  ...extra
})

describe('motor', () => {
  it('avisa a tela ao abrir e a cada 15 minutos', async () => {
    const p = plataforma()
    const motor = iniciarMotor(b, p)
    await vi.advanceTimersByTimeAsync(0)
    expect(p.avisarTela).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(QUINZE_MIN)
    expect(p.avisarTela).toHaveBeenCalledTimes(2)
    await motor.parar()
  })

  it('depois de parar, não avisa mais a tela', async () => {
    const p = plataforma()
    const motor = iniciarMotor(b, p)
    await motor.parar()
    const antes = p.avisarTela.mock.calls.length
    await vi.advanceTimersByTimeAsync(2 * QUINZE_MIN)
    await motor.mudou()
    expect(p.avisarTela).toHaveBeenCalledTimes(antes)
  })

  it('ciclos do relógio passam por emFila; mudou() não', async () => {
    let naFila = 0
    const p = plataforma({
      emFila: (fn) => {
        naFila++
        return fn()
      }
    })
    const motor = iniciarMotor(b, p)
    await vi.advanceTimersByTimeAsync(0)
    expect(naFila).toBe(1)
    await motor.mudou()
    expect(naFila).toBe(1)
    await vi.advanceTimersByTimeAsync(QUINZE_MIN)
    expect(naFila).toBe(2)
    expect(p.avisarTela).toHaveBeenCalledTimes(3)
    await motor.parar()
  })

  it('parar não espera ciclo que ainda não saiu da fila, e ele não roda depois', async () => {
    let liberar = (): void => undefined
    const p = plataforma({ emFila: (fn) => new Promise((ok, erro) => (liberar = () => void fn().then(ok, erro))) })
    const motor = iniciarMotor(b, p)
    await motor.parar()
    liberar()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.avisarTela).not.toHaveBeenCalled()
  })

  it('erro da fila é registrado, sem derrubar o relógio', async () => {
    const p = plataforma({ emFila: () => Promise.reject(new Error('sem espaço')) })
    const motor = iniciarMotor(b, p)
    await vi.advanceTimersByTimeAsync(0)
    expect(p.registrarErro).toHaveBeenCalledWith('motor: sem espaço')
    await motor.parar()
  })

  it('avisa do Briefing uma vez por dia, só com o app fora do primeiro plano', async () => {
    await salvarConfig(b, { onboardingConcluido: true, inicioUso: '2026-12-21' })
    const p = plataforma({ emPrimeiroPlano: () => false })
    const motor = iniciarMotor(b, p)
    await vi.waitFor(() => expect(p.avisarTela).toHaveBeenCalled())
    await motor.mudou()
    await motor.mudou()
    expect(p.registrarErro).not.toHaveBeenCalled()
    expect(p.notificar.mock.calls.filter(([titulo]) => titulo === 'Briefing do dia')).toHaveLength(1)
    await motor.parar()
  })

  it('usa o relógio da plataforma quando ela traz um', async () => {
    await salvarConfig(b, { onboardingConcluido: true, inicioUso: '2026-12-21' })
    const p = { ...plataforma(), agora: () => '2026-12-22T15:00:00.000Z' }
    const motor = iniciarMotor(b, p)
    await motor.mudou()
    expect((await lerConfig(b)).ultimaNotificacaoBriefing).toBe('2026-12-22')
    await motor.parar()
  })

  it('sem o ciclo inicial, espera os 15 minutos', async () => {
    const p = { ...plataforma(), cicloInicial: false }
    const motor = iniciarMotor(b, p)
    await vi.advanceTimersByTimeAsync(0)
    expect(p.avisarTela).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(QUINZE_MIN)
    expect(p.avisarTela).toHaveBeenCalledTimes(1)
    await motor.parar()
  })
})
