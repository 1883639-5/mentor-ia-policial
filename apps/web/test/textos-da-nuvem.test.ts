// SPEC 6.28 — os textos das páginas inteiras da nuvem (prévia nuvem, 4a a 4c).
import { describe, expect, it } from 'vitest'
import type { EstudoDeUmLado, SoDeUmLado } from '@pf/database/web'
import { choqueDeVaga, CONCURSOS, linhasDoLado, nomeDoConcurso, quandoFoi } from '../src/telas/textos-da-nuvem'

/** 22/12, 12h00 em São Paulo */
const AGORA = '2026-12-22T15:00:00.000Z'
const ONTEM_20H10 = '2026-12-21T23:10:00.000Z'

const estudo = (o: Partial<EstudoDeUmLado>): EstudoDeUmLado => ({ em: ONTEM_20H10, titulo: 'Português', tipo: 'bateria', questoes: 20, minutos: 30, tipoDeEstudo: null, ...o })
const lado = (o: Partial<SoDeUmLado> = {}): SoDeUmLado => ({ estudos: [], flashcards: 0, erros: 0, bizus: [], revisoes: 0, extras: 0, extrasExcluidas: 0, assuntosDeExtras: 0, marcas: 0, assuntosAcrescentados: 0, assuntosExcluidos: 0, ...o })
const detalhes = (so: SoDeUmLado): string[] => linhasDoLado(so, AGORA).map((l) => l.detalhe)

describe('quandoFoi', () => {
  it('hoje, ontem e antes disso', () => {
    expect(quandoFoi('2026-12-22T17:32:00.000Z', AGORA)).toBe('hoje, às 14h32')
    expect(quandoFoi('2026-12-22T00:04:00.000Z', AGORA)).toBe('ontem, às 21h04')
    expect(quandoFoi('2026-12-21T00:04:00.000Z', AGORA)).toBe('20/12, às 21h04')
  })

  it('o dia vira à meia-noite de São Paulo, não na do UTC', () => {
    expect(quandoFoi('2026-12-22T02:59:00.000Z', AGORA)).toBe('ontem, às 23h59')
    expect(quandoFoi('2026-12-22T03:00:00.000Z', AGORA)).toBe('hoje, às 00h00')
    // 22/12 às 23h em São Paulo já é dia 23 no UTC
    expect(quandoFoi('2026-12-22T03:30:00.000Z', '2026-12-23T02:00:00.000Z')).toBe('hoje, às 00h30')
  })
})

describe('linhasDoLado', () => {
  it('bateria: a matéria, as questões e quando', () => {
    expect(linhasDoLado(lado({ estudos: [estudo({})] }), AGORA)).toEqual([{ titulo: 'Português', detalhe: 'Bateria de 20 questões · ontem, 20h10' }])
    expect(detalhes(lado({ estudos: [estudo({ questoes: 1 })] }))).toEqual(['Bateria de 1 questão · ontem, 20h10'])
  })

  it('simulado e tempo de estudo', () => {
    expect(linhasDoLado(lado({ estudos: [estudo({ tipo: 'simulado', titulo: 'Simulado 3', questoes: 120 })] }), AGORA)).toEqual([{ titulo: 'Simulado 3', detalhe: 'Simulado de 120 questões · ontem, 20h10' }])
    const tempo = (tipoDeEstudo: string | null, minutos = 40) => estudo({ tipo: 'tempo', questoes: null, minutos, tipoDeEstudo })
    expect(detalhes(lado({ estudos: [tempo('teoria'), tempo('lei_seca', 95), tempo('livre'), tempo(null)] }))).toEqual([
      '40 min de teoria · ontem, 20h10',
      '1h35 de lei seca · ontem, 20h10',
      '40 min de estudo · ontem, 20h10',
      '40 min de estudo · ontem, 20h10'
    ])
  })

  it('o que não é estudo vira uma contagem, no singular e no plural', () => {
    expect(linhasDoLado(lado({ flashcards: 1 }), AGORA)).toEqual([{ titulo: '', detalhe: '1 flashcard respondido' }])
    expect(detalhes(lado({ flashcards: 12, erros: 1, bizus: ['Crase'] }))).toEqual(['12 flashcards respondidos', '1 erro no caderno', '1 Bizu alterado: Crase'])
    expect(detalhes(lado({ erros: 3, bizus: ['Crase', 'Pronomes'] }))).toEqual(['3 erros no caderno', '2 Bizus alterados: Crase, Pronomes'])
  })

  it('as revisões marcadas também contam (6.4)', () => {
    expect(detalhes(lado({ revisoes: 1 }))).toEqual(['1 revisão marcada'])
    expect(detalhes(lado({ erros: 1, revisoes: 3 }))).toEqual(['1 erro no caderno', '3 revisões marcadas'])
  })

  it('as matérias extras e os assuntos delas também contam (6.33)', () => {
    expect(detalhes(lado({ extras: 1, assuntosDeExtras: 1 }))).toEqual(['1 matéria extra', '1 assunto de matéria extra'])
    expect(detalhes(lado({ extras: 2, assuntosDeExtras: 40 }))).toEqual(['2 matérias extras', '40 assuntos de matérias extras'])
    expect(detalhes(lado({ marcas: 1, assuntosAcrescentados: 1, assuntosExcluidos: 1 }))).toEqual(['1 assunto com a situação marcada', '1 assunto acrescentado no edital', '1 assunto excluído do edital'])
    expect(detalhes(lado({ marcas: 2, assuntosAcrescentados: 3, assuntosExcluidos: 4 }))).toEqual(['2 assuntos com a situação marcada', '3 assuntos acrescentados no edital', '4 assuntos excluídos do edital'])
    expect(detalhes(lado({ extrasExcluidas: 1 }))).toEqual(['1 matéria extra excluída'])
    expect(detalhes(lado({ extrasExcluidas: 3 }))).toEqual(['3 matérias extras excluídas'])
  })

  it('mais de 8 estudos: mostra 8 e diz quantos sobraram', () => {
    const estudos = Array.from({ length: 11 }, (_, i) => estudo({ titulo: `Matéria ${i + 1}` }))
    const linhas = linhasDoLado(lado({ estudos, flashcards: 2 }), AGORA)
    expect(linhas).toHaveLength(10)
    expect(linhas[7]!.titulo).toBe('Matéria 8')
    expect(linhas.slice(8).map((l) => l.detalhe)).toEqual(['e mais 3', '2 flashcards respondidos'])
  })

  // quem só excluiu também cai aqui: o que saiu aparece do outro lado
  it('lado sem nada a mais (4c)', () => {
    expect(linhasDoLado(lado(), AGORA)).toEqual([{ titulo: '', detalhe: 'Nada a mais deste lado. Mudou só a configuração, ou algo foi excluído.' }])
  })
})

describe('choqueDeVaga', () => {
  it('o mesmo concurso nos dois lados: vale a frase de sempre', () => {
    expect(choqueDeVaga(undefined, undefined)).toBeNull()
    expect(choqueDeVaga('Perito', 'Perito')).toBeNull()
  })
  it('concursos diferentes na mesma vaga, ou um deles excluído', () => {
    expect(choqueDeVaga('Perito', 'Escrivão')).toBe('Sem internet entre um aparelho e outro, cada um ficou com um concurso seu diferente no mesmo lugar: Perito e Escrivão. Só um pode ficar.')
    const excluido = 'Perito foi excluído em um aparelho e continuou em uso no outro, sem internet entre um e outro. Escolha qual vale.'
    expect(choqueDeVaga('Perito', null)).toBe(excluido)
    expect(choqueDeVaga(null, 'Perito')).toBe(excluido)
  })
})

describe('nomeDoConcurso', () => {
  it('sigla e cargo; um id desconhecido aparece como veio', () => {
    expect(nomeDoConcurso('pf-agente')).toBe('PF · Agente')
    expect(nomeDoConcurso('outro')).toBe('outro')
  })
  it('o da pessoa vem de fora; sem nome guardado, não aparece o código', () => {
    expect(nomeDoConcurso('meu-1', { 'meu-1': 'Perito Criminal' })).toBe('Perito Criminal')
    expect(nomeDoConcurso('meu-1')).toBe('Concurso seu')
  })
  it('a lista de concursos inclui as cinco vagas, para apagar os dados delas também', () => {
    expect(CONCURSOS).toHaveLength(9)
    expect(CONCURSOS).toEqual(expect.arrayContaining(['pf-agente', 'meu-1', 'meu-5']))
  })
})
