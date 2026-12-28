// A lista que a janela "Editar volta" mostra e o que ela manda gravar (SPEC 6.17).
import { describe, expect, it } from 'vitest'
import type { CicloVisao } from '@pf/servicos/canais'
import { edicaoDaVolta, mudarDeLugar, pendentesDaVolta, vizinhasDaSessao } from '../../desktop/src/renderer/src/volta-edicao'

const s = (id: string, disciplina: string, mais = {}) => ({ ids: [id], disciplinaId: disciplina.toLowerCase(), disciplina, topico: null, minutos: 60, feitoMin: 0, feita: false, ...mais })
const c = { volta: 3, sessoes: [s('0', 'Inf', { feita: true }), s('a', 'Cont', { ids: ['a', 'a2'] }), s('b', 'Port'), s('d', 'Inf')] } as unknown as CicloVisao

describe('editar a volta na tela', () => {
  it('só as que faltam entram na lista', () => expect(pendentesDaVolta(c).map((x) => x.ids[0])).toEqual(['a', 'b', 'd']))

  it('mudar de lugar para cima, para baixo e fora da lista', () => {
    expect(mudarDeLugar(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(mudarDeLugar(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(mudarDeLugar(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(mudarDeLugar(['a', 'b'], 1, 2)).toEqual(['a', 'b'])
  })

  it('o que saiu da lista vai como excluído, com todos os cards da sessão', () => {
    const [, b] = pendentesDaVolta(c)
    expect(edicaoDaVolta(c, [b!, { ids: [], disciplinaId: 'inf', minutos: 30 }], true)).toEqual({
      volta: 3,
      sessoes: [{ ids: ['b'], disciplinaId: 'port', minutos: 60 }, { ids: [], disciplinaId: 'inf', minutos: 30 }],
      excluidos: ['a', 'a2', 'd'],
      repetir: true
    })
    expect(edicaoDaVolta(c, pendentesDaVolta(c))).not.toHaveProperty('repetir')
  })

  it('a posição de um card: número, antes e depois', () => {
    expect(vizinhasDaSessao(c, 'a2')).toEqual({ numero: 2, total: 4, posicao: 0, faltam: 3, texto: 'Primeira das que faltam, antes de Port.' })
    expect(vizinhasDaSessao(c, 'b')!.texto).toBe('Depois de Cont, antes de Inf.')
    expect(vizinhasDaSessao(c, 'd')!.texto).toBe('Depois de Port, no fim da volta.')
    expect(vizinhasDaSessao(c, '0')).toBeNull()
  })
})
