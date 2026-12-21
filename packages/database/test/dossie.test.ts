import type { Dossie } from '@pf/core-engine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, definirIncidencia, guardarDossie, lerDossieGuardado, prepararBanco, retirarDossie, type Banco, type Edital } from '../src/index'

// SPEC 6.26 — o dossiê importado fica no banco do concurso e é juntado ao edital a cada abertura. Tudo aqui é inventado.

const EDITAL: Edital = {
  versao: 'v1',
  itensProva: 16,
  duracaoMin: 60,
  blocos: [
    { id: 'I', itens: 10, minimoLiquido: null },
    { id: 'II', itens: 6, minimoLiquido: null }
  ],
  disciplinas: [
    { id: 'mat-a', nome: 'Matéria A', bloco: 'I', itensEstimados: 5 },
    { id: 'mat-b', nome: 'Matéria B', bloco: 'I', itensEstimados: 5 },
    { id: 'mat-c', nome: 'Matéria C', bloco: 'II', itensEstimados: 6 }
  ],
  topicos: [
    { id: 'a1', disciplina: 'mat-a', titulo: 'Tópico A1' },
    { id: 'a2', disciplina: 'mat-a', titulo: 'Tópico A2' },
    { id: 'b1', disciplina: 'mat-b', titulo: 'Tópico B1' }
  ]
}
const DOSSIE: Dossie = {
  formato: 'delogocon-dossie/1',
  concurso: 'conc-x',
  editalVersao: 'v1',
  topicos: [{ id: 'a1', incidencia: 'alta', documento: 'Dossiê Exemplo', pagina: '1', tema: 'Tema' }],
  itensPorMateria: { 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 },
  notaDoPeso: 'Nota.'
}
const OUTRO: Dossie = { formato: 'delogocon-dossie/1', concurso: 'conc-x', editalVersao: 'v1', topicos: [{ id: 'b1', incidencia: 'baixa', documento: 'Dossiê Dois' }] }
const AGORA = '2026-12-21T12:00:00.000Z'
const DEPOIS = '2026-12-22T12:00:00.000Z'

let b: Banco
const abrir = (edital = EDITAL) => prepararBanco(b, { edital, agora: AGORA })
const topicos = () => Object.fromEntries((b.raw.prepare('select id, incidencia as i, incidencia_fonte as f from topics').all() as { id: string; i: string | null; f: string | null }[]).map((t) => [t.id, [t.i, t.f]]))
const itens = () => (b.raw.prepare('select itens_estimados as n from disciplines order by ordem').all() as { n: number }[]).map((d) => d.n)

beforeEach(async () => {
  b = abrirBanco(':memory:')
  await abrir()
})
afterEach(() => b.fechar())

describe('SPEC 6.26 — dossiê guardado no banco', () => {
  it('sem nenhum, devolve null', () => expect(lerDossieGuardado(b)).toBeNull())

  it('guardar muda a incidência e os itens, e devolve o mesmo dossiê', async () => {
    await guardarDossie(b, EDITAL, DOSSIE, AGORA)
    expect(topicos()).toEqual({ a1: ['alta', 'Dossiê Exemplo, p. 1: Tema'], a2: [null, null], b1: [null, null] })
    expect(itens()).toEqual([7, 3, 6])
    expect(lerDossieGuardado(b)).toEqual({ dossie: DOSSIE, guardadoEm: AGORA })
  })

  it('continua depois de abrir o banco de novo', async () => {
    await guardarDossie(b, EDITAL, DOSSIE, AGORA)
    await abrir()
    expect(topicos().a1).toEqual(['alta', 'Dossiê Exemplo, p. 1: Tema'])
    expect(itens()).toEqual([7, 3, 6])
  })

  it('guardar outro tira o que era só do primeiro', async () => {
    await guardarDossie(b, EDITAL, DOSSIE, AGORA)
    await guardarDossie(b, EDITAL, OUTRO, DEPOIS)
    expect(topicos()).toEqual({ a1: [null, null], a2: [null, null], b1: ['baixa', 'Dossiê Dois'] })
    expect(itens()).toEqual([5, 5, 6])
    expect(lerDossieGuardado(b)).toEqual({ dossie: OUTRO, guardadoEm: DEPOIS })
  })

  it('retirar volta ao edital', async () => {
    await guardarDossie(b, EDITAL, DOSSIE, AGORA)
    await retirarDossie(b, EDITAL)
    expect(topicos()).toEqual({ a1: [null, null], a2: [null, null], b1: [null, null] })
    expect(itens()).toEqual([5, 5, 6])
    expect(lerDossieGuardado(b)).toBeNull()
  })

  it('o ajuste da pessoa não muda ao guardar nem ao retirar', async () => {
    const ajustes = () => b.raw.prepare('select id, incidencia_usuario as u from topics where incidencia_usuario is not null').all().map((x) => ({ ...(x as object) }))
    await definirIncidencia(b, 'a1', 'baixa')
    await guardarDossie(b, EDITAL, DOSSIE, AGORA)
    expect(ajustes()).toEqual([{ id: 'a1', u: 'baixa' }])
    await retirarDossie(b, EDITAL)
    expect(ajustes()).toEqual([{ id: 'a1', u: 'baixa' }])
  })

  it('falha no meio da gravação deixa tudo como estava', async () => {
    await guardarDossie(b, EDITAL, DOSSIE, AGORA)
    b.raw.exec("create temp trigger falha before update on topics when new.id = 'b1' begin select raise(abort, 'falhou'); end")
    await expect(guardarDossie(b, EDITAL, OUTRO, DEPOIS)).rejects.toThrow()
    b.raw.exec('drop trigger falha')
    expect(topicos().a1).toEqual(['alta', 'Dossiê Exemplo, p. 1: Tema'])
    expect(itens()).toEqual([7, 3, 6])
    expect(lerDossieGuardado(b)).toEqual({ dossie: DOSSIE, guardadoEm: AGORA })
  })

  it('edital novo sem um tópico do dossiê: abre, e o resto do dossiê vale', async () => {
    await guardarDossie(b, EDITAL, { ...DOSSIE, topicos: [...DOSSIE.topicos, ...OUTRO.topicos] }, AGORA)
    await abrir({ ...EDITAL, versao: 'v2', topicos: EDITAL.topicos.filter((t) => t.id !== 'a1') })
    expect(topicos()).toEqual({ a2: [null, null], b1: ['baixa', 'Dossiê Dois'] })
  })

  it('dado estragado conta como sem dossiê, e o banco abre', async () => {
    for (const ruim of ['{', 'null', '{"topicos":3}', '{"topicos":[null]}', '{"topicos":[{"id":"a1"}]}', '{"topicos":[{"id":"a1","incidencia":"x","documento":"D"}]}']) {
      b.raw.prepare("insert or replace into dossie (id, dados_json, guardado_em) values (1, ?, 'x')").run(ruim)
      expect(lerDossieGuardado(b), ruim).toBeNull()
      await abrir()
    }
    expect(topicos().a1).toEqual([null, null])
  })
})
