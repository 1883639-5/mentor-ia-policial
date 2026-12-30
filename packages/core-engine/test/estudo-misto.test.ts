import { describe, expect, it } from 'vitest'
import { erroDaBateriaAnotada, erroDoTempoEmQuestoes, apararCausas, mudarPlacar, somarBaterias, sugerirTempoEmQuestoes } from '../src/index'

describe('6.42 estudo misto', () => {
  describe('EX-339 várias baterias viram uma', () => {
    it('soma placar e causas', () => {
      expect(
        somarBaterias([
          { certas: 8, erradas: 2, brancos: 0, causas: { desconhecimento: 2 } },
          { certas: 9, erradas: 1, brancos: 0, causas: {} },
          { certas: 7, erradas: 2, brancos: 1, causas: { desconhecimento: 1, falta_atencao: 1 } }
        ])
      ).toEqual({ certas: 24, erradas: 5, brancos: 1, causas: { desconhecimento: 3, falta_atencao: 1 } })
    })
    it('sem bateria, tudo zero', () => {
      expect(somarBaterias([])).toEqual({ certas: 0, erradas: 0, brancos: 0, causas: {} })
    })
    it('causa marcada com zero não aparece na soma', () => {
      expect(somarBaterias([{ certas: 1, erradas: 1, brancos: 0, causas: { esquecimento: 0 } }]).causas).toEqual({})
    })
  })

  describe('EX-340 sugestão do tempo em questões', () => {
    it.each([[90, 30], [50, 15], [10, 5], [2, 1]])('%i → %i', (total, questoes) => expect(sugerirTempoEmQuestoes(total)).toBe(questoes))
  })

  it('tempo em questões fica entre 1 e o total menos 1', () => {
    expect(erroDoTempoEmQuestoes(90, 30)).toBeNull()
    expect(erroDoTempoEmQuestoes(20, 30)).toBe('O tempo em questões vai de 1 a 19 min.')
    expect(erroDoTempoEmQuestoes(20, 20)).toBe('O tempo em questões vai de 1 a 19 min.')
    expect(erroDoTempoEmQuestoes(20, 0)).toBe('O tempo em questões vai de 1 a 19 min.')
    expect(erroDoTempoEmQuestoes(1, 1)).toBe('O tempo total precisa ser de 2 minutos ou mais para dividir.')
  })

  it('recusa bateria vazia e causas a mais', () => {
    expect(erroDaBateriaAnotada({ certas: 0, erradas: 0, brancos: 0, causas: {} })).not.toBeNull()
    expect(erroDaBateriaAnotada({ certas: 5, erradas: 1, brancos: 0, causas: { desconhecimento: 2 } })).not.toBeNull()
    expect(erroDaBateriaAnotada({ certas: 5, erradas: 2, brancos: 0, causas: { desconhecimento: 1 } })).toBeNull()
  })
})

describe('6.43 o placar no card', () => {
  it('menos erradas que motivos: os que sobram saem', () => {
    const dois = mudarPlacar({ certas: 0, erradas: 3, brancos: 0, causas: { desconhecimento: 2, falta_atencao: 1 } }, 'erradas', 2)
    // no meio da digitação nada se perde; o corte é no número final
    expect(dois.causas).toEqual({ desconhecimento: 2, falta_atencao: 1 })
    expect(apararCausas(dois).causas).toEqual({ desconhecimento: 2 })
    expect(mudarPlacar({ certas: 0, erradas: 0, brancos: 0, causas: {} }, 'certas', -1).certas).toBe(0)
  })
})
