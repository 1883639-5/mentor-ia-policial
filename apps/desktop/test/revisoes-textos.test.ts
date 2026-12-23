import { describe, expect, it } from 'vitest'
import { avisoMarcadas, avisoSaem, erroDaEscolha, erroDoOutro, pedidoDe, resumoRevisoes, SEM_REVISOES, tituloRevisoes } from '../src/renderer/src/revisoes-textos'

const HOJE = '2026-12-23'
const com = (extra: Partial<typeof SEM_REVISOES>) => ({ ...SEM_REVISOES, ...extra })

describe('revisões marcadas: textos', () => {
  it('título conforme o assunto', () => {
    expect([tituloRevisoes(true), tituloRevisoes(false), tituloRevisoes(true, true)]).toEqual(['Revisar este assunto?', 'Revisar esta matéria?', 'Revisar de novo?'])
  })
  it('singular e plural', () => {
    expect(resumoRevisoes(1, 20)).toBe('1 revisão de 20 min. Entra por cima do tempo do dia, sem tirar nenhum bloco.')
    expect(resumoRevisoes(3, 5)).toBe('3 revisões de 5 min. Entram por cima do tempo do dia, sem tirar nenhum bloco.')
    expect([avisoMarcadas(1), avisoMarcadas(4)]).toEqual(['1 revisão marcada.', '4 revisões marcadas.'])
  })
})

describe('revisões marcadas: o pedido', () => {
  it('sem escolha não há pedido', () => {
    expect(SEM_REVISOES.minutos).toBe(20)
    expect(pedidoDe(SEM_REVISOES, HOJE, HOJE, [])).toBeUndefined()
    expect(pedidoDe(com({ outro: '' }), HOJE, HOJE, [])).toBeUndefined()
  })
  it('intervalo que já passou ou já está marcado é ignorado', () => {
    expect(pedidoDe(com({ intervalos: [1, 7, 21] }), '2026-12-20', HOJE, ['2027-01-10'])).toEqual({ datas: ['2026-12-27'], minutos: 20 })
  })
  it('Outro dia igual a um intervalo é uma data só', () => {
    expect(pedidoDe(com({ intervalos: [7, 1], outro: '2026-12-30', minutos: 10 }), HOJE, HOJE, [])).toEqual({ datas: ['2026-12-24', '2026-12-30'], minutos: 10 })
  })
  it('mudar o dia do estudo tira a data de 24h que passou', () => {
    const escolha = com({ intervalos: [1, 7] })
    expect(pedidoDe(escolha, HOJE, HOJE, [])!.datas).toEqual(['2026-12-24', '2026-12-30'])
    expect(pedidoDe(escolha, '2026-12-20', HOJE, [])!.datas).toEqual(['2026-12-27'])
  })
  it('Outro dia inválido fica de fora e diz por quê', () => {
    for (const [data, erro] of [['2026-12-22', 'Este dia já passou.'], ['2027-12-24', 'Escolha até um ano à frente.'], ['2026-12-31', 'Este assunto já tem revisão neste dia.']] as const) {
      expect(erroDoOutro(data, HOJE, ['2026-12-31'])).toBe(erro)
      expect(pedidoDe(com({ outro: data }), HOJE, HOJE, ['2026-12-31'])).toBeUndefined()
    }
    expect(erroDoOutro('2027-12-23', HOJE, [])).toBeNull()
    expect(erroDoOutro('', HOJE, [])).toBeNull()
  })
})

describe('o aviso de quem apaga o registro que marcou', () => {
  it('só quando há revisão por fazer, no singular e no plural', () => {
    expect(avisoSaem(0)).toBe('')
    expect(avisoSaem(1)).toBe('Sai também 1 revisão marcada que você ainda não fez.')
    expect(avisoSaem(3)).toBe('Saem também 3 revisões marcadas que você ainda não fez.')
  })
})

describe('"Outro dia" aberto sem uma data que valha', () => {
  const escolha = (outro: string | null) => ({ ...SEM_REVISOES, outro })
  it('não deixa gravar calado', () => {
    expect(erroDaEscolha(escolha(''), '2026-12-23', [])).toBe('Escolha o dia da revisão, ou desmarque "Outro dia".')
    expect(erroDaEscolha(escolha('2026-12-20'), '2026-12-23', [])).toBe('Este dia já passou.')
    expect(erroDaEscolha(escolha('2026-12-30'), '2026-12-23', ['2026-12-30'])).toBe('Este assunto já tem revisão neste dia.')
  })
  it('fechado, ou com data boa, segue', () => {
    expect(erroDaEscolha(escolha(null), '2026-12-23', [])).toBeNull()
    expect(erroDaEscolha(escolha('2026-12-30'), '2026-12-23', [])).toBeNull()
  })
})
