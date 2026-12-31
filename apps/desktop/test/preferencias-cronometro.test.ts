import { describe, expect, it } from 'vitest'
import { lerPreferencias, minutosDoCampo, PREFERENCIAS_PADRAO } from '../src/renderer/src/preferencias-cronometro'

describe('preferências do cronômetro neste aparelho (6.30)', () => {
  it('padrões: Livre, Círculo, 60, 60, 25, 5 e som ligado', () => {
    expect(PREFERENCIAS_PADRAO).toEqual({ modo: 'livre', mostrador: 'circulo', alvoMin: 60, tempoMin: 60, estudoMin: 25, descansoMin: 5, metaQuestoes: null, som: true, cenas: {}, cenaTema: 'app' })
  })
  it('nada salvo ou texto quebrado: tudo no padrão', () => {
    expect(lerPreferencias(null)).toEqual(PREFERENCIAS_PADRAO)
    expect(lerPreferencias('{')).toEqual(PREFERENCIAS_PADRAO)
    expect(lerPreferencias('null')).toEqual(PREFERENCIAS_PADRAO)
  })
  it('campo fora do limite volta ao padrão, e os outros ficam', () => {
    expect(lerPreferencias('{"estudoMin":999,"descansoMin":10,"mostrador":"placas","modo":"x"}')).toEqual({ ...PREFERENCIAS_PADRAO, descansoMin: 10, mostrador: 'placas' })
  })
  it('a animação de cada concurso e a luz são guardadas; o que não serve volta ao padrão (6.44)', () => {
    expect(lerPreferencias('{"mostrador":"animacao","cenas":{"prf":"motos","pf-agente":3},"cenaTema":"dia"}')).toMatchObject({ mostrador: 'animacao', cenas: { prf: 'motos' }, cenaTema: 'dia' })
    expect(lerPreferencias('{"cenas":["cot"],"cenaTema":"tarde"}')).toEqual(PREFERENCIAS_PADRAO)
  })
  it('o alvo vazio é guardado', () => {
    expect(lerPreferencias('{"alvoMin":null,"som":false}')).toMatchObject({ alvoMin: null, som: false })
  })
  it('6.45: a meta de questões começa vazia, é guardada e vai de 1 a 500', () => {
    expect(lerPreferencias('{"metaQuestoes":30}').metaQuestoes).toBe(30)
    for (const ruim of ['0', '501', '1.5', '"30"', 'null']) expect(lerPreferencias(`{"metaQuestoes":${ruim}}`).metaQuestoes).toBeNull()
    expect(minutosDoCampo('', 'metaQuestoes', 30)).toBeNull()
    expect(minutosDoCampo('900', 'metaQuestoes', null)).toBe(500)
  })
  it('o que se digita é cortado nos limites; vazio só vale no alvo', () => {
    expect(minutosDoCampo('', 'alvoMin', 60)).toBeNull()
    expect(minutosDoCampo('', 'tempoMin', 60)).toBe(60)
    expect(minutosDoCampo('2', 'estudoMin', 25)).toBe(5)
    expect(minutosDoCampo('500', 'tempoMin', 60)).toBe(240)
    expect(minutosDoCampo('abc', 'descansoMin', 5)).toBe(5)
  })
})
