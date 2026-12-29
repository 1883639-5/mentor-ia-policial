import { describe, expect, it } from 'vitest'
import { caixasDe, fatosDe, foraDaTabela, modeloDe } from '../src/renderer/src/detalhes-cronograma-textos'
import type { DetalhesCronograma } from '../src/shared/canais'

const POR_DIA: DetalhesCronograma = {
  modo: 'cronograma', conteudo: 'livre', criadoEm: '2026-12-26', inicio: '2026-12-26', fim: '2027-01-09', hoje: '2026-12-29',
  blocoMin: 60, maxMateriasDia: 2, semanaMin: 840, horariosFixos: false,
  programado: { feitoMin: 270, totalMin: 1575 }, volta: null,
  linhas: [], previstoMin: 1575, estudadoMin: 315, outrosMin: 0, mediaMin: 105, diasComEstudo: 3, diasPassados: 4, diasRestantes: 11, aParteMin: 0, bandejaMin: 0, emEspera: []
}
const CICLO: DetalhesCronograma = {
  ...POR_DIA, modo: 'ciclo', conteudo: 'mentor', inicio: '2026-12-17', fim: '2026-12-31', hoje: '2026-12-19', criadoEm: '2026-12-17', maxMateriasDia: null, programado: null,
  volta: { numero: 1, feitoMin: 285, totalMin: 750, sessoesFeitas: 4, sessoes: 14, ordemDaPessoa: false },
  estudadoMin: 285, mediaMin: 143, diasComEstudo: 2, diasPassados: 3, diasRestantes: 12
}

describe('SPEC 6.41: textos dos detalhes do cronograma', () => {
  it('o modelo diz o modo e quem escolhe o assunto', () => {
    expect(modeloDe(POR_DIA)).toEqual({ titulo: 'Por dia · Livre', explica: 'Os blocos ficam em dias marcados. O app reserva o tempo de cada matéria, e você decide o assunto.' })
    expect(modeloDe({ modo: 'cronograma', conteudo: 'mentor' })).toEqual({ titulo: 'Por dia · O Mentor escolhe', explica: 'Os blocos ficam em dias marcados. O Mentor escolhe o assunto de cada um.' })
    expect(modeloDe({ modo: 'ciclo', conteudo: 'livre' })).toEqual({ titulo: 'Ciclo · Livre', explica: 'As matérias giram em sequência, sem dia marcado. O app reserva o tempo de cada uma, e você decide o assunto.' })
    expect(modeloDe(CICLO)).toEqual({ titulo: 'Ciclo · O Mentor escolhe', explica: 'As matérias giram em sequência, sem dia marcado. O Mentor escolhe o assunto de cada sessão.' })
  })

  it('os três números do Por dia', () => {
    expect(caixasDe(POR_DIA)).toEqual([
      { rotulo: 'Tempo estudado', valor: '5h15', sub: 'média de 1h45 por dia estudado' },
      { rotulo: 'Programado já feito', valor: '17%', sub: '4h30 de 26h15', barra: 17 },
      { rotulo: 'Dias com estudo', valor: '3 de 4', sub: 'faltam 11 dias para o fim' }
    ])
  })

  it('no Ciclo, a volta no lugar do programado', () => {
    expect(caixasDe(CICLO)[1]).toEqual({ rotulo: 'Volta 1', valor: '38%', sub: '4h45 de 12h30 · 4 de 14 sessões', barra: 38 })
  })

  it('a volta passada de tempo para em 100%', () => {
    expect(caixasDe({ ...CICLO, volta: { ...CICLO.volta!, feitoMin: 180, totalMin: 120, sessoesFeitas: 1, sessoes: 1 } })[1]).toEqual({ rotulo: 'Volta 1', valor: '100%', sub: '3h00 de 2h00 · 1 de 1 sessão', barra: 100 })
  })

  it('sem estudo não há média; o último dia e a véspera', () => {
    const [tempo, feito, dias] = caixasDe({ ...POR_DIA, estudadoMin: 0, mediaMin: null, programado: { feitoMin: 0, totalMin: 0 }, diasComEstudo: 0, diasRestantes: 1 })
    expect([tempo!.valor, tempo!.sub, feito!.valor, dias!.sub]).toEqual(['0 min', null, '0%', 'falta 1 dia para o fim'])
    expect(caixasDe({ ...POR_DIA, diasRestantes: 0 })[2]!.sub).toBe('termina hoje')
  })

  it('como foi montado, no Por dia e no Ciclo', () => {
    expect(fatosDe(POR_DIA)).toEqual([
      ['Período', '26/12 a 09/01 · 15 dias'], ['Hoje', 'dia 4 de 15'], ['Criado em', '26/12/2026'], ['Próximo cronograma', '10/01'],
      ['Blocos', '1h'], ['Matérias por dia', 'até 2'], ['Tempo disponível', '14h00 por semana'], ['Horários', 'quantidade por dia']
    ])
    expect(fatosDe({ ...POR_DIA, horariosFixos: true }).at(-1)).toEqual(['Horários', 'fixos'])
    expect(fatosDe(CICLO).at(-1)).toEqual(['Ordem da volta', 'a do Mentor'])
    expect(fatosDe({ ...CICLO, volta: { ...CICLO.volta!, ordemDaPessoa: true } }).at(-1)).toEqual(['Ordem da volta', 'a sua'])
    expect(fatosDe(CICLO)[5]).toEqual(['Matérias por dia', 'sem limite'])
  })

  it('sem planejamento criado, Criado em some', () => {
    expect(fatosDe({ ...POR_DIA, criadoEm: null }).map(([t]) => t)).not.toContain('Criado em')
  })

  it('o que fica fora da tabela', () => {
    expect(foraDaTabela({ aParteMin: 0, bandejaMin: 0 })).toBeNull()
    expect(foraDaTabela({ aParteMin: 30, bandejaMin: 0 })).toBe('Reforços e revisões marcadas somam 30 min e ficam fora da proporção.')
    expect(foraDaTabela({ aParteMin: 0, bandejaMin: 60 })).toBe('Na bandeja, sem dia: 1h00.')
    expect(foraDaTabela({ aParteMin: 30, bandejaMin: 60 })).toBe('Reforços e revisões marcadas somam 30 min e ficam fora da proporção. Na bandeja, sem dia: 1h00.')
  })
})
