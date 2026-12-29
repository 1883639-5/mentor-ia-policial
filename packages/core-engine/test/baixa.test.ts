import { describe, expect, it } from 'vitest'
import { ordemDaVolta, planejarBaixa, type BlocoAberto, type EstudoFeito } from '../src/index'

const bloco = (id: string, previstoMin: number, mais: Partial<BlocoAberto> = {}): BlocoAberto => ({ id, topicoId: null, tipo: 'teoria', previstoMin, feitoMin: 0, ordem: 0, ...mais })
const estudo = (minutos: number, mais: Partial<EstudoFeito> = {}): EstudoFeito => ({ topicoId: null, tipo: 'teoria', minutos, temPlacar: false, ...mais })

describe('SPEC 6.38: qual bloco recebe o estudo', () => {
  it('EX-262: outro tipo de estudo conclui o bloco da matéria', () => {
    expect(planejarBaixa(estudo(60, { tipo: 'questoes' }), [bloco('a', 60, { topicoId: 'crase' })])).toEqual([{ blocoId: 'a', minutos: 60, conclui: true }])
  })

  it('EX-263: metade deixa aberto; a outra metade conclui', () => {
    expect(planejarBaixa(estudo(30), [bloco('a', 60)])).toEqual([{ blocoId: 'a', minutos: 30, conclui: false }])
    expect(planejarBaixa(estudo(30), [bloco('a', 60, { feitoMin: 30 })])).toEqual([{ blocoId: 'a', minutos: 30, conclui: true }])
  })

  it('EX-264: 56 de 60 conclui, 55 também, 54 não', () => {
    expect([56, 55, 54].map((m) => planejarBaixa(estudo(m), [bloco('a', 60)])[0]!.conclui)).toEqual([true, true, false])
  })

  it('EX-265: o que passa vai para o próximo bloco', () => {
    expect(planejarBaixa(estudo(60), [bloco('t', 40), bloco('q', 20, { tipo: 'questoes', ordem: 1 })])).toEqual([
      { blocoId: 't', minutos: 40, conclui: true },
      { blocoId: 'q', minutos: 20, conclui: true }
    ])
  })

  it('o que sobra depois do último bloco fica nele', () => {
    expect(planejarBaixa(estudo(90), [bloco('a', 60)])).toEqual([{ blocoId: 'a', minutos: 90, conclui: true }])
  })

  it('até 5 minutos a mais não abrem uma parte no próximo bloco', () => {
    expect(planejarBaixa(estudo(65), [bloco('a', 60), bloco('b', 60, { ordem: 1 })])).toEqual([{ blocoId: 'a', minutos: 65, conclui: true }])
    expect(planejarBaixa(estudo(66), [bloco('a', 60), bloco('b', 60, { ordem: 1 })])).toHaveLength(2)
  })

  it('com placar, um bloco só: o do mesmo tipo', () => {
    expect(planejarBaixa(estudo(60, { temPlacar: true, tipo: 'questoes' }), [bloco('t', 40), bloco('q', 20, { tipo: 'questoes', ordem: 1 })])).toEqual([{ blocoId: 'q', minutos: 60, conclui: true }])
  })

  it('EX-266: sem bloco, o estudo é avulso', () => {
    expect(planejarBaixa(estudo(60), [])).toEqual([])
  })

  it('um bloco curto não conclui sozinho com um minuto de estudo', () => {
    expect(planejarBaixa(estudo(1), [bloco('a', 5)])).toEqual([{ blocoId: 'a', minutos: 1, conclui: false }])
  })

  it('preferência: o mesmo tópico, depois o mesmo tipo, depois a ordem do dia', () => {
    const blocos = [bloco('c', 60, { tipo: 'questoes', topicoId: 'regencia', ordem: 2 }), bloco('b', 60, { tipo: 'revisao', ordem: 1 }), bloco('a', 60)]
    const primeiro = (mais: Partial<EstudoFeito>) => planejarBaixa(estudo(60, mais), blocos)[0]!.blocoId
    expect(primeiro({ topicoId: 'regencia', tipo: 'revisao' })).toBe('c')
    expect(primeiro({ tipo: 'revisao' })).toBe('b')
    expect(primeiro({ tipo: null })).toBe('a')
  })

  it('EX-270: o bloco escolhido vem primeiro', () => {
    expect(planejarBaixa(estudo(60, { blocoId: 'b' }), [bloco('a', 60), bloco('b', 60, { ordem: 1 })])[0]!.blocoId).toBe('b')
  })
})

describe('SPEC 6.17: a ordem guardada da volta', () => {
  it('junta as linhas do mesmo bloco no lugar da primeira', () => {
    expect(
      ordemDaVolta([
        { disciplinaId: 'cont', minutos: 40, grupo: 1 },
        { disciplinaId: 'port', minutos: 60, grupo: null },
        { disciplinaId: 'cont', minutos: 20, grupo: 1 },
        { disciplinaId: 'port', minutos: 30, grupo: null }
      ])
    ).toEqual([
      { disciplinaId: 'cont', minutos: 60 },
      { disciplinaId: 'port', minutos: 60 },
      { disciplinaId: 'port', minutos: 30 }
    ])
  })
})
