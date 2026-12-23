import { describe, expect, it } from 'vitest'
import type { Faixa } from '@pf/core-engine'
import { copiarFaixas, erroDoDia, erroDoTempo, horaTexto, lerHora, novaFaixa } from '../src/renderer/src/horarios'

const MANHA: Faixa = [360, 450]
const NOITE: Faixa = [1140, 1260]
const semana = (...dias: Faixa[][]): Faixa[][] => Array.from({ length: 7 }, (_, i) => dias[i] ?? [])
const MINUTOS = [210, 210, 210, 210, 210, 0, 0]

describe('horaTexto e lerHora', () => {
  it('escreve os minutos do dia como HH:MM, até 24:00', () => {
    expect(horaTexto(0)).toBe('00:00')
    expect(horaTexto(360)).toBe('06:00')
    expect(horaTexto(1165)).toBe('19:25')
    expect(horaTexto(1440)).toBe('24:00')
  })
  it('lê HH:MM; no fim, 00:00 vale 24:00', () => {
    expect(lerHora('06:00', false)).toBe(360)
    expect(lerHora('00:00', false)).toBe(0)
    expect(lerHora('00:00', true)).toBe(1440)
    expect(lerHora('23:55', true)).toBe(1435)
  })
  it('recusa o que não é uma hora', () => {
    expect(lerHora('', false)).toBeNull()
    expect(lerHora('7:3', false)).toBeNull()
    expect(lerHora('25:00', true)).toBeNull()
    expect(lerHora('12:60', false)).toBeNull()
  })
})

describe('erroDoDia e erroDoTempo', () => {
  it('campo apagado pede a hora, antes de qualquer outra recusa', () => {
    expect(erroDoDia([[Number.NaN, 450]])).toBe('Preencha a hora.')
    expect(erroDoDia([[360, Number.NaN], NOITE])).toBe('Preencha a hora.')
  })
  it('repassa a recusa das faixas do motor', () => {
    expect(erroDoDia([[1140, 1260], [1230, 1320]])).toBe('20:30–22:00 cruza com 19:00–21:00.')
    expect(erroDoDia([MANHA, NOITE])).toBeNull()
    expect(erroDoDia([])).toBeNull()
  })
  it('diz o dia da faixa recusada', () => {
    const t = { ativo: true, faixas: semana([MANHA], [], [[600, 610]]), minutos: MINUTOS }
    expect(erroDoTempo(t)).toBe('Quarta: Cada faixa precisa de pelo menos 30 min.')
  })
  it('ligado e sem nenhuma faixa: pede pelo menos uma', () => {
    expect(erroDoTempo({ ativo: true, faixas: semana(), minutos: MINUTOS })).toBe('Ponha pelo menos uma faixa.')
  })
  it('ligado com faixas válidas, ou desligado: sem erro', () => {
    expect(erroDoTempo({ ativo: true, faixas: semana([MANHA]), minutos: MINUTOS })).toBeNull()
    expect(erroDoTempo({ ativo: false, faixas: semana([[600, 610]]), minutos: MINUTOS })).toBeNull()
  })
})

describe('copiarFaixas', () => {
  const origem = semana([MANHA, NOITE], [], [], [], [], [[480, 660]], [])
  it('copia o dia para segunda a sexta, sem tocar no fim de semana', () => {
    const r = copiarFaixas(origem, 0, 'uteis')
    expect(r.slice(0, 5)).toEqual(Array(5).fill([MANHA, NOITE]))
    expect(r[5]).toEqual([[480, 660]])
    expect(r[6]).toEqual([])
  })
  it('copia para todos os dias', () => {
    expect(copiarFaixas(origem, 5, 'todos')).toEqual(Array(7).fill([[480, 660]]))
  })
  it('entrega cópias: mexer em um dia não mexe no outro nem na origem', () => {
    const r = copiarFaixas(origem, 0, 'todos')
    r[1]![0]![0] = 0
    expect(r[0]![0]![0]).toBe(360)
    expect(r[2]![0]![0]).toBe(360)
    expect(origem[0]![0]![0]).toBe(360)
  })
})

describe('novaFaixa', () => {
  it('dia vazio começa às 19:00', () => {
    expect(novaFaixa([])).toEqual([1140, 1200])
  })
  it('depois da última, com uma hora de folga', () => {
    expect(novaFaixa([[1140, 1260]])).toEqual([1320, 1380])
    expect(novaFaixa([NOITE, MANHA])).toEqual([1320, 1380])
  })
  it('sem lugar depois da última, pega a primeira brecha de 30 min ou mais', () => {
    expect(novaFaixa([[1380, 1440]])).toEqual([0, 60])
    expect(novaFaixa([[0, 360], [400, 1440]])).toEqual([360, 400])
    expect(novaFaixa([[0, 360], [380, 600], [700, 1440]])).toEqual([600, 660])
  })
  it('não conta o campo apagado', () => {
    expect(novaFaixa([[Number.NaN, 450]])).toEqual([1140, 1200])
  })
})
