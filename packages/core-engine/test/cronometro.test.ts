import { describe, expect, it } from 'vitest'
import { acionar, lerCronometro, pausarEstudo, somarMinutos, type ModoCronometro, type RelogioGuardado } from '../src/index'

/** 23/12/2026 em São Paulo (UTC−3). */
const h = (hora: number, minuto = 0): number => Date.UTC(2026, 11, 23, hora + 3, minuto)
const novo = (modo: ModoCronometro, extra: Partial<RelogioGuardado> = {}): RelogioGuardado => ({
  modo,
  alvoMin: 60,
  tempoMin: 60,
  estudoMin: 25,
  descansoMin: 5,
  acumuladoMs: 0,
  etapaMs: 0,
  correndoDesde: null,
  descansoDesde: null,
  rodada: 1,
  iniciadaEm: null,
  ...extra
})
const iniciado = (modo: ModoCronometro, extra: Partial<RelogioGuardado> = {}): RelogioGuardado => acionar(novo(modo, extra), h(8))
const min = (c: RelogioGuardado, agora: number): number => Math.round(lerCronometro(c, agora).estudadoMs / 60_000)

describe('cronômetro (SPEC 6.30)', () => {
  it('EX-117', () => {
    const c = iniciado('livre')
    expect(lerCronometro(c, h(9, 15))).toMatchObject({ situacao: 'estudando', mostradorSeg: 4500, fracao: 1 })
    expect(min(c, h(9, 15))).toBe(75)
  })

  it('EX-118', () => {
    const c = iniciado('livre', { alvoMin: null })
    expect(lerCronometro(c, h(9, 15))).toMatchObject({ mostradorSeg: 4500, fracao: 0.25 })
    expect(min(c, h(9, 15))).toBe(75)
  })

  it('EX-119', () => {
    const c = iniciado('regressivo')
    expect(lerCronometro(c, h(8, 40)).mostradorSeg).toBe(1200)
    expect(min(c, h(8, 40))).toBe(40)
  })

  it('EX-120', () => {
    const c = iniciado('regressivo')
    expect(lerCronometro(c, h(11))).toMatchObject({ situacao: 'encerrado', mostradorSeg: 0, fracao: 0, desde: h(9) })
    expect(min(c, h(11))).toBe(60)
  })

  it('EX-121', () => {
    const c = somarMinutos(iniciado('regressivo'), 10, h(9, 30))
    expect(lerCronometro(c, h(9, 39))).toMatchObject({ situacao: 'estudando', mostradorSeg: 60 })
    expect(lerCronometro(c, h(9, 40)).situacao).toBe('encerrado')
    expect(min(c, h(9, 40))).toBe(70)
  })

  it('EX-122', () => {
    const c = acionar(pausarEstudo(iniciado('regressivo'), h(8, 20)), h(8, 35))
    expect(lerCronometro(c, h(9, 14)).situacao).toBe('estudando')
    expect(lerCronometro(c, h(9, 15)).situacao).toBe('encerrado')
    expect(min(c, h(9, 15))).toBe(60)
  })

  it('EX-123', () => {
    const c = iniciado('pomodoro')
    expect(lerCronometro(c, h(8, 27))).toMatchObject({ situacao: 'descansando', mostradorSeg: 180, desde: h(8, 25) })
    expect(min(c, h(8, 27))).toBe(25)
  })

  it('EX-124', () => {
    const c = iniciado('pomodoro')
    expect(lerCronometro(c, h(9))).toMatchObject({ situacao: 'esperando', mostradorSeg: 0, desde: h(8, 30) })
    expect(min(c, h(9))).toBe(25)
  })

  it('EX-125', () => {
    const c = acionar(acionar(iniciado('pomodoro'), h(8, 30)), h(9))
    expect(lerCronometro(c, h(9, 10))).toMatchObject({ situacao: 'estudando', rodada: 3 })
    expect(min(c, h(9, 10))).toBe(60)
  })

  it('EX-126', () => {
    const c = acionar(iniciado('pomodoro'), h(8, 27))
    expect(lerCronometro(c, h(8, 28))).toMatchObject({ situacao: 'estudando', rodada: 2, mostradorSeg: 1440 })
    expect(min(c, h(8, 28))).toBe(26)
  })

  it('EX-127', () => {
    const c = JSON.parse(JSON.stringify(iniciado('pomodoro'))) as RelogioGuardado
    expect(lerCronometro(c, h(8, 28))).toMatchObject({ situacao: 'descansando', mostradorSeg: 120 })
    expect(min(c, h(8, 28))).toBe(25)
  })

  it('EX-128', () => {
    const c = acionar(acionar(iniciado('pomodoro'), h(8, 10)), h(8, 20))
    expect(lerCronometro(c, h(8, 34)).situacao).toBe('estudando')
    expect(lerCronometro(c, h(8, 35))).toMatchObject({ situacao: 'descansando', mostradorSeg: 300 })
  })

  it('o relógio do aparelho atrasado não dá tempo negativo', () => {
    const c = iniciado('livre')
    expect(min(c, h(7, 50))).toBe(0)
    expect(lerCronometro(c, h(7, 50)).mostradorSeg).toBe(0)
  })

  it('pausar depois do fim da etapa grava o descanso', () => {
    const c = pausarEstudo(iniciado('pomodoro'), h(8, 27))
    expect(c).toMatchObject({ descansoDesde: h(8, 25), acumuladoMs: 25 * 60_000, correndoDesde: null })
  })

  it('acionar no encerrado não muda nada', () => {
    const c = iniciado('regressivo')
    expect(acionar(c, h(10))).toBe(c)
  })

  it('o segundo da regressiva só cai quando passa', () => {
    expect(lerCronometro(iniciado('regressivo'), h(8) + 400).mostradorSeg).toBe(3600)
  })
})
