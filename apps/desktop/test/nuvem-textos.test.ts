// SPEC 6.28 — o que a barra do topo e o cartão Conta dizem em cada situação (prévia nuvem, 1a a 1e e 5a a 6a).
import { describe, expect, it } from 'vitest'
import type { EstadoDaNuvem } from '../src/shared/canais'
import { avisoDaNuvem, dataDaCopia, depoisDe, situacaoDaNuvem, voltaDaCopia } from '../src/renderer/src/nuvem-textos'

/** 22/12, 16h00 em São Paulo */
const AGORA = '2026-12-22T19:00:00.000Z'
const HOJE_14H32 = '2026-12-22T17:32:00.000Z'
const ONTEM_21H04 = '2026-12-22T00:04:00.000Z'
const em = (fase: EstadoDaNuvem['fase'], salvoEm: string | null = HOJE_14H32): EstadoDaNuvem => ({ fase, salvoEm, guardada: null })

describe('depoisDe', () => {
  it('hoje é só a hora; antes disso, o dia', () => {
    expect(depoisDe(HOJE_14H32, AGORA)).toBe(' depois das 14h32')
    expect(depoisDe(ONTEM_21H04, AGORA)).toBe(' depois de ontem, às 21h04')
    expect(depoisDe(null, AGORA)).toBe('')
  })
})

describe('dataDaCopia', () => {
  it('o dia e a hora em São Paulo, mesmo que sejam de hoje', () => {
    expect(dataDaCopia(ONTEM_21H04)).toEqual({ dia: '21/12', hora: '21h04' })
    expect(dataDaCopia(HOJE_14H32)).toEqual({ dia: '22/12', hora: '14h32' })
  })
})

describe('avisoDaNuvem', () => {
  it('salvo (1a)', () => {
    expect(avisoDaNuvem(em('salvo'), AGORA)).toEqual({ icone: 'salvo', rotulo: 'Salvo às 14h32', frase: 'Tudo salvo na nuvem às 14h32', ruim: false })
  })

  it('salvo em outro dia não mostra só a hora, que pareceria de hoje', () => {
    expect(avisoDaNuvem(em('salvo', ONTEM_21H04), AGORA)).toMatchObject({ rotulo: 'Salvo', frase: 'Tudo salvo na nuvem ontem, às 21h04' })
    expect(avisoDaNuvem(em('salvo', null), AGORA)).toMatchObject({ rotulo: 'Salvo', frase: 'Tudo salvo na nuvem' })
  })

  it('falta enviar e enviando (1b, 1c)', () => {
    expect(avisoDaNuvem(em('falta'), AGORA)).toEqual({ icone: 'subindo', rotulo: 'Falta enviar', frase: 'O que você acabou de fazer sobe em poucos minutos', ruim: false })
    expect(avisoDaNuvem(em('enviando'), AGORA)).toEqual({ icone: 'subindo', rotulo: 'Enviando…', frase: 'Enviando para a nuvem', ruim: false })
  })

  it('sem internet e recusado (1d, 1e)', () => {
    expect(avisoDaNuvem(em('offline'), AGORA)).toEqual({ icone: 'sem', rotulo: 'Sem internet', frase: 'Sem internet: o que você fez depois das 14h32 está só neste aparelho', ruim: true })
    expect(avisoDaNuvem(em('offline', null), AGORA).frase).toBe('Sem internet: o que você fez está só neste aparelho')
    expect(avisoDaNuvem(em('recusado'), AGORA)).toEqual({ icone: 'sem', rotulo: 'Não enviou', frase: 'A nuvem não aceitou o envio. O app tenta de novo sozinho', ruim: true })
  })
})

describe('situacaoDaNuvem', () => {
  it('tudo salvo (5a): sem botão de tentar', () => {
    expect(situacaoDaNuvem(em('salvo'), AGORA)).toEqual({ icone: 'salvo', titulo: 'Tudo salvo na nuvem', detalhe: 'Hoje, às 14h32', ruim: false, tentar: false })
    expect(situacaoDaNuvem(em('salvo', null), AGORA).detalhe).toBe('')
  })

  it('sem internet (5b)', () => {
    expect(situacaoDaNuvem(em('offline'), AGORA)).toEqual({
      icone: 'sem',
      titulo: 'Sem internet',
      detalhe: 'O que você fez depois das 14h32 está só neste aparelho. Sobe sozinho quando a internet voltar.',
      ruim: true,
      tentar: true
    })
  })

  it('enviando, falta e recusado', () => {
    expect(situacaoDaNuvem(em('enviando'), AGORA)).toEqual({ icone: 'subindo', titulo: 'Enviando para a nuvem…', detalhe: 'Última vez: hoje, às 14h32', ruim: false, tentar: false })
    expect(situacaoDaNuvem(em('falta'), AGORA)).toEqual({ icone: 'subindo', titulo: 'Falta enviar', detalhe: 'O que você acabou de fazer sobe em poucos minutos.', ruim: false, tentar: true })
    expect(situacaoDaNuvem(em('recusado'), AGORA)).toEqual({
      icone: 'sem',
      titulo: 'A nuvem não aceitou o envio',
      detalhe: 'O que você fez depois das 14h32 está só neste aparelho. O app tenta de novo sozinho.',
      ruim: true,
      tentar: true
    })
  })
})

describe('voltar à cópia guardada', () => {
  it('num concurso do app, é ele que volta', () => {
    expect(voltaDaCopia('PF · Agente', false)).toEqual({ antes: 'PF · Agente volta a ficar como estava em', depois: '' })
  })
  it('num concurso da pessoa, avisa que pode ser outro, já excluído', () => {
    expect(voltaDaCopia('PCSC · Perito', true)).toEqual({
      antes: 'No lugar de PCSC · Perito, volta o que estava guardado em',
      depois: ' Se era de um concurso que você excluiu, é ele que volta.'
    })
  })
})
