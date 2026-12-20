import { describe, expect, it } from 'vitest'
import { abreBateria, destino, doCard, escolherTipo, espacoLigaRelogio, reforcoDaTela, tipoDaTela, tipoInicial, trocarMateria } from '../src/renderer/src/cronometro'

// Desenho 2026-12-19, seção 6: o cronômetro também pede o tipo de estudo
const reforcos = [
  { itemId: 'r1', disciplinaId: 'a' },
  { itemId: 'r2', disciplinaId: 'a' },
  { itemId: 'r3', disciplinaId: 'b' }
]

describe('6 Cronômetro e tipo de estudo', () => {
  it('cronômetro salvo antes da atualização: o tipo sai da caixa de bateria', () => {
    expect(tipoInicial({ abrirBateria: false })).toBe('teoria')
    expect(tipoInicial({ abrirBateria: true })).toBe('questoes')
    expect(tipoInicial({ tipo: 'revisao', abrirBateria: true })).toBe('revisao')
  })
  it('Espaço continua ligando o relógio depois de clicar num tipo, mas não rouba a tecla de campos e botões', () => {
    expect(espacoLigaRelogio({ tagName: 'DIV' })).toBe(true)
    expect(espacoLigaRelogio({ tagName: 'INPUT', type: 'radio', checked: true })).toBe(true)
    expect(espacoLigaRelogio({ tagName: 'INPUT', type: 'radio', checked: false })).toBe(false)
    for (const e of [{ tagName: 'INPUT', type: 'checkbox', checked: true }, { tagName: 'INPUT', type: 'number' }, { tagName: 'SELECT' }, { tagName: 'BUTTON' }, { tagName: 'TEXTAREA' }]) expect(espacoLigaRelogio(e)).toBe(false)
  })
  it('com uma janela aberta por cima, Espaço não mexe no relógio', () => {
    expect(espacoLigaRelogio({ tagName: 'INPUT', type: 'radio', checked: true }, true)).toBe(false)
    expect(espacoLigaRelogio({ tagName: 'DIV' }, true)).toBe(false)
  })
  it('só Questões e Teste abrem a bateria', () => {
    expect(['questoes', 'teste'].map((t) => abreBateria(t as 'teste'))).toEqual([true, true])
    expect(['teoria', 'lei_seca', 'reforco', 'livre'].map((t) => abreBateria(t as 'livre'))).toEqual([false, false, false, false])
  })
  it('ao concluir: falta o reforço, bateria, reforço ou só o tempo', () => {
    expect(destino({ tipo: 'reforco', reforcoId: null, abrirBateria: true })).toBe('falta_reforco')
    expect(destino({ tipo: 'reforco', reforcoId: 'r1', abrirBateria: true })).toBe('bateria')
    expect(destino({ tipo: 'reforco', reforcoId: 'r1', abrirBateria: false })).toBe('reforco')
    expect(destino({ tipo: 'teoria', reforcoId: null, abrirBateria: false })).toBe('tempo')
    expect(destino({ tipo: 'teoria', reforcoId: null, abrirBateria: true })).toBe('bateria')
  })
  it('trocar de matéria na tela de bateria não liga ao card nem chama de reforço', () => {
    const pre = { disciplinaId: 'a', metaItemId: 'm', tipo: 'reforco' as const }
    expect(reforcoDaTela(pre, 'b')).toBeNull()
    expect(reforcoDaTela(pre, 'a')).toBe('m')
    expect(reforcoDaTela(null, 'a')).toBeNull()
    expect(tipoDaTela(pre, 'b')).toBeUndefined()
    expect(tipoDaTela(pre, 'a')).toBe('reforco')
    expect(tipoDaTela({ disciplinaId: 'a', tipo: 'revisao' }, 'b')).toBe('revisao')
    expect(tipoDaTela({ disciplinaId: 'a' }, 'a')).toBeUndefined()
  })
  it('escolher o tipo marca a caixa e, no reforço, já escolhe o primeiro da matéria', () => {
    expect(escolherTipo('teste', 'a', reforcos)).toEqual({ tipo: 'teste', reforcoId: null, abrirBateria: true })
    expect(escolherTipo('reforco', 'a', reforcos)).toEqual({ tipo: 'reforco', reforcoId: 'r1', abrirBateria: false })
  })
  it('trocar de matéria nunca leva o reforço da outra', () => {
    const em = { tipo: 'reforco' as const, reforcoId: 'r1', abrirBateria: false }
    expect(trocarMateria(em, 'b', reforcos)).toEqual({ disciplinaId: 'b', tipo: 'reforco', reforcoId: 'r3', abrirBateria: false })
    expect(trocarMateria(em, 'c', reforcos)).toEqual({ disciplinaId: 'c', tipo: 'questoes', reforcoId: null, abrirBateria: true })
    expect(trocarMateria({ tipo: 'lei_seca', reforcoId: null, abrirBateria: true }, 'c', reforcos)).toEqual({ disciplinaId: 'c', tipo: 'lei_seca', reforcoId: null, abrirBateria: true })
  })
  it('vindo de um card, o tipo é o do card', () => {
    expect(doCard({ id: 'm1', kind: 'reinforcement', activityType: null })).toEqual({ tipo: 'reforco', reforcoId: 'm1', abrirBateria: false })
    expect(doCard({ id: 'm2', kind: 'activity', activityType: 'lei_seca' })).toEqual({ tipo: 'lei_seca', reforcoId: null, abrirBateria: false })
    expect(doCard({ id: 'm3', kind: 'activity', activityType: 'sos' })).toEqual({ tipo: 'questoes', reforcoId: null, abrirBateria: true })
    expect(doCard({ id: 'm4', kind: 'deepening', activityType: null })).toEqual({ tipo: 'questoes', reforcoId: null, abrirBateria: true })
  })
})
