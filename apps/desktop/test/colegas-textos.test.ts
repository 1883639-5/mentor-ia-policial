import { describe, expect, it } from 'vitest'
import { aparecendoPara, conversasQueSomem, graduacaoEmTexto, letrasQueFaltam, nomeComRecados, porDia } from '../src/renderer/src/colegas-textos'
import { itensNav } from '../src/renderer/src/componentes/navegacao'
import { itensDoMais } from '../src/renderer/src/itens-toque'
import type { Recursos } from '../src/shared/canais'

const recado = (n: number, em: string) => ({ n, meu: false, texto: 'oi', em })

describe('Colegas (SPEC 6.37)', () => {
  it('no menu depois de Conquistas, e em Mais no celular; no Windows não existe', () => {
    const r = { administracao: false, materiais: false } as Recursos
    for (const itens of [(x: Recursos) => itensNav(x), (x: Recursos) => itensDoMais('celular', x)]) {
      const ids = itens({ ...r, colegas: true }).map((i) => i.id)
      expect(ids[ids.indexOf('conquistas') + 1]).toBe('colegas')
      expect(itens(r).map((i) => i.id)).not.toContain('colegas')
    }
  })
  it('o número do menu é dito por extenso', () => {
    expect([0, 1, 3].map((n) => nomeComRecados('Colegas', n))).toEqual(['Colegas', 'Colegas, 1 conversa com recado novo', 'Colegas, 3 conversas com recado novo'])
  })
  it('separa os recados por dia de São Paulo', () => {
    // 02:30 UTC ainda é a véspera aqui
    const dias = porDia([recado(0, '2025-12-31T15:00:00.000Z'), recado(1, '2026-12-26T15:00:00.000Z'), recado(2, '2026-12-28T02:30:00.000Z'), recado(3, '2026-12-28T12:05:00.000Z'), recado(4, '2026-12-28T13:00:00.000Z')], '2026-12-28T14:00:00.000Z')
    expect(dias.map((d) => [d.dia, d.recados.map((r) => r.hora)])).toEqual([
      ['31/12/2025', ['12h00']],
      ['26/12', ['12h00']],
      ['Ontem', ['23h30']],
      ['Hoje', ['09h05', '10h00']]
    ])
  })
  it('conta as letras que faltam', () => {
    expect([0, 299, 300, 301, 320].map(letrasQueFaltam)).toEqual(['300 letras', '1 letra', '0 letras', '1 letra a mais', '20 letras a mais'])
  })
  it('singular e plural', () => {
    expect([0, 1, 4].map(aparecendoPara)).toEqual(['Nenhum colega apareceu ainda', 'Aparecendo para 1 colega', 'Aparecendo para 4 colegas'])
    expect([0, 1, 3].map(conversasQueSomem)).toEqual(['Você não tem conversas para apagar.', 'A sua conversa é apagada, para os dois lados.', 'As suas 3 conversas são apagadas, para os dois lados.'])
    expect([graduacaoEmTexto(1), graduacaoEmTexto(0)]).toEqual(['Novato, com 1 divisa', 'Novato, com 0 divisas'])
  })
})
