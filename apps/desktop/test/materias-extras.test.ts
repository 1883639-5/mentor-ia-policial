// Matérias extras (desenho de 2026-12-26): o que a janela Adicionar matérias lista e o que o Resumo soma e avisa.
import type { Partes } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import { avisoDaFatia, buscarMaterias } from '../src/renderer/src/componentes/extras/contas'
import { somaNaUnidade, type Conta } from '../src/renderer/src/divisao-tempo'
import type { CatalogoVisao } from '../src/shared/canais'

const catalogo: CatalogoVisao = [
  {
    nome: 'Básicas',
    materias: [
      { nome: 'Informática', noEdital: true, fontes: [] },
      { nome: 'Atualidades', noEdital: false, fontes: [] }
    ]
  },
  { nome: 'Direito', materias: [{ nome: 'Direito Tributário', noEdital: false, fontes: [] }] }
]

const nomes = (r: ReturnType<typeof buscarMaterias>) => r.areas.flatMap((a) => a.materias.map((m) => m.nome))

describe('a busca da janela', () => {
  it('sem busca, lista por área, sem oferecer nome nenhum', () => {
    const r = buscarMaterias(catalogo, '', [], [])
    expect(r.areas.map((a) => a.nome)).toEqual(['Básicas', 'Direito'])
    expect(nomes(r)).toEqual(['Informática', 'Atualidades', 'Direito Tributário'])
    expect(r.digitadas).toEqual([])
    expect(r.oferecer).toBeNull()
  })

  it('não liga para acento nem maiúscula, e some a área sem resultado', () => {
    const r = buscarMaterias(catalogo, '  TRIBUTARIO ', [], [])
    expect(r.areas.map((a) => a.nome)).toEqual(['Direito'])
    expect(nomes(r)).toEqual(['Direito Tributário'])
    expect(r.oferecer).toBe('TRIBUTARIO')
  })

  it('o que está no edital ou já foi acrescentado aparece desligado', () => {
    const r = buscarMaterias(catalogo, '', ['atualidades'], [])
    expect(r.areas[0]!.materias.map((m) => m.fora)).toEqual(['já está no seu edital', 'já acrescentada'])
    expect(r.areas[1]!.materias[0]!.fora).toBeNull()
  })

  it('nome igual a um do catálogo não é oferecido, nem o do edital', () => {
    expect(buscarMaterias(catalogo, 'informatica', [], []).oferecer).toBeNull()
    expect(buscarMaterias(catalogo, 'direito  tributario', [], []).oferecer).toBeNull()
  })

  it('nome de matéria do edital que o catálogo chama de outro jeito não é oferecido: diz onde ela está', () => {
    const r = buscarMaterias(catalogo, 'contabilidade', [], [], ['Contabilidade'])
    expect(r.oferecer).toBeNull()
    expect(r.noEdital).toBe('Contabilidade')
    // a que o catálogo tem já aparece desligada na lista
    expect(buscarMaterias(catalogo, 'informatica', [], [], ['Informática']).noEdital).toBeNull()
    expect(buscarMaterias(catalogo, 'contab', [], [], ['Contabilidade']).noEdital).toBeNull()
  })

  it('só oferece com 2 letras ou mais, e junta os espaços do nome', () => {
    expect(buscarMaterias(catalogo, ' x ', [], []).oferecer).toBeNull()
    expect(buscarMaterias(catalogo, '  Ciência   do  Solo ', [], []).oferecer).toBe('Ciência do Solo')
  })

  it('a digitada marcada vem à parte, some com a busca de outra coisa e não é oferecida de novo', () => {
    const r = buscarMaterias(catalogo, 'meteorologia', [], ['Meteorologia'])
    expect(r.digitadas).toEqual([{ nome: 'Meteorologia', fora: null, fontes: [] }])
    expect(r.oferecer).toBeNull()
    expect(buscarMaterias(catalogo, 'trib', [], ['Meteorologia']).digitadas).toEqual([])
  })

  it('a digitada que já é uma extra aparece desligada quando procurada', () => {
    expect(buscarMaterias(catalogo, '', ['Meteorologia'], []).digitadas).toEqual([])
    const r = buscarMaterias(catalogo, 'meteoro', ['Meteorologia'], [])
    expect(r.digitadas).toEqual([{ nome: 'Meteorologia', fora: 'já acrescentada', fontes: [] }])
    expect(buscarMaterias(catalogo, 'METEOROLOGIA', ['Meteorologia'], []).oferecer).toBeNull()
  })
})

const conta = (modo: Conta['modo']): Conta => ({
  modo,
  blocoMin: 60,
  linhas: [
    { id: 'inf', nome: 'Informática', s: 3 },
    { id: 'cont', nome: 'Contabilidade', s: 2 },
    { id: 'adm', nome: 'Administração Pública', s: 1, extra: true },
    { id: 'trib', nome: 'Direito Tributário', s: 1, extra: true }
  ]
})
const de = (v: number[], ajustadas: string[] = []): Partes => ({ valores: Object.fromEntries(['inf', 'cont', 'adm', 'trib'].map((id, i) => [id, v[i]!])), ajustadas })
const doGrupo = (c: Conta, extra: boolean) => c.linhas.filter((l) => !!l.extra === extra)

describe('as somas do Resumo', () => {
  it('edital e extras somam o total, na unidade pedida', () => {
    const c = conta('cronograma')
    const p = de([5, 4, 2, 1])
    expect([somaNaUnidade(c, p, 'blocos'), somaNaUnidade(c, p, 'pct')]).toEqual(['12 blocos', '100%'])
    expect([somaNaUnidade(c, p, 'blocos', 'edital'), somaNaUnidade(c, p, 'pct', 'edital')]).toEqual(['9 blocos', '75%'])
    expect([somaNaUnidade(c, p, 'blocos', 'extras'), somaNaUnidade(c, p, 'pct', 'extras')]).toEqual(['3 blocos', '25%'])
  })

  it('no Ciclo, também em sessões e horas', () => {
    const c = conta('ciclo')
    const p = de([5, 4, 2, 1])
    expect(somaNaUnidade(c, p, 'horas', 'extras')).toBe('1h30')
    expect(somaNaUnidade(c, p, 'sessoes', 'extras')).toBe('2 sessões')
  })
})

describe('a porcentagem de cada grupo vem do total do grupo', () => {
  it('EX-174: 4, 3, 1, 4 de edital e 2, 1 de extras dão 80% e 20%, sem frase', () => {
    const linhas = [4, 3, 1, 4, 2, 1].map((_, i) => ({ id: String(i), nome: String(i), s: 1, extra: i >= 4 }))
    const c: Conta = { modo: 'cronograma', blocoMin: 60, linhas }
    const p: Partes = { valores: { '0': 4, '1': 3, '2': 1, '3': 4, '4': 2, '5': 1 }, ajustadas: [] }
    expect([somaNaUnidade(c, p, 'pct', 'edital'), somaNaUnidade(c, p, 'pct', 'extras')]).toEqual(['80%', '20%'])
    expect(avisoDaFatia(c, p, 20)).toBeNull()
  })

  it('pode diferir em 1 ponto da soma das linhas: aqui elas somam 34% e o grupo tem 33%', () => {
    const c = conta('cronograma')
    const p = de([2, 2, 1, 1])
    expect([somaNaUnidade(c, p, 'pct', 'edital'), somaNaUnidade(c, p, 'pct', 'extras')]).toEqual(['67%', '33%'])
    expect(avisoDaFatia(c, p, 20)).toBe('Você pediu 20% para as extras. O cronograma anda em blocos inteiros, e ficaram 33%.')
    expect(avisoDaFatia({ ...c, modo: 'ciclo' }, p, 20)).toBe('Você pediu 20% para as extras. O ciclo anda de meia em meia hora, e ficaram 33%.')
  })
})

describe('a frase da fatia', () => {
  it('diz quanto ficou quando os blocos inteiros não dão o pedido', () => {
    expect(avisoDaFatia(conta('cronograma'), de([5, 4, 2, 1]), 20)).toBe('Você pediu 20% para as extras. O cronograma anda em blocos inteiros, e ficaram 25%.')
    expect(avisoDaFatia(conta('ciclo'), de([5, 4, 2, 1]), 20)).toBe('Você pediu 20% para as extras. O ciclo anda de meia em meia hora, e ficaram 25%.')
  })

  it('cala quando ficou o pedido, quando há ajuste e quando um dos grupos falta', () => {
    expect(avisoDaFatia(conta('cronograma'), de([5, 3, 1, 1]), 20)).toBeNull()
    expect(avisoDaFatia(conta('cronograma'), de([5, 4, 2, 1], ['inf']), 20)).toBeNull()
    const so = (extra: boolean): Conta => ({ ...conta('cronograma'), linhas: doGrupo(conta('cronograma'), extra) })
    expect(avisoDaFatia(so(true), de([0, 0, 2, 1]), 20)).toBeNull()
    expect(avisoDaFatia(so(false), de([5, 4, 0, 0]), 20)).toBeNull()
  })
})
