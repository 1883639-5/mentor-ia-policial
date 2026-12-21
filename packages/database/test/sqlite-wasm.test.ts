import { describe, expect, it } from 'vitest'
import { abrirBancoWasm, carregarSqlite, CopiaEstragada } from '../src/sqlite-wasm'

const m = await carregarSqlite()

describe('SQLite do navegador com o contrato do node:sqlite', () => {
  it('lê, grava e devolve undefined sem linha', () => {
    const { raw } = abrirBancoWasm(m)
    raw.exec('create table t (id integer primary key, n text, v real); insert into t values (1, null, 1.5)')
    expect(raw.prepare('select * from t').all()).toEqual([{ id: 1, n: null, v: 1.5 }])
    expect(raw.prepare('select * from t where id = ?').get(9)).toBeUndefined()
    expect(Number(raw.prepare('update t set n = ? where id = 1').run('a').changes)).toBe(1)
  })
  it('devolve linhas como listas só no comando que pediu', () => {
    const { raw } = abrirBancoWasm(m)
    const c = raw.prepare('select 1 as a, 2 as a')
    c.setReturnArrays(true)
    expect(c.get()).toEqual([1, 2])
    expect(raw.prepare('select 1 as a').get()).toEqual({ a: 1 })
  })
  it('a lista não passa para outro comando com o mesmo texto', () => {
    const { raw } = abrirBancoWasm(m)
    raw.prepare('select 1 as a').setReturnArrays(true)
    expect(raw.prepare('select 1 as a').get()).toEqual({ a: 1 })
  })
  it('recusa undefined e booleano, como o node:sqlite', () => {
    const { raw } = abrirBancoWasm(m)
    expect(() => raw.prepare('select ?').get(undefined)).toThrow()
    expect(() => raw.prepare('select ?').get(true)).toThrow()
  })
  it('número vai como real, como no node:sqlite: a divisão não trunca', () => {
    const { raw } = abrirBancoWasm(m)
    expect(raw.prepare('select ? / 2 as r').get(5)).toEqual({ r: 2.5 })
  })
  it('SQL inválido falha já no prepare', () => {
    expect(() => abrirBancoWasm(m).raw.prepare('selec 1')).toThrow(/syntax error/)
  })
  it('depois de um erro, o mesmo comando volta a funcionar e não deixa parâmetro nem trava', () => {
    const { raw } = abrirBancoWasm(m)
    raw.exec('create table t (id integer primary key, n text)')
    const inserir = raw.prepare('insert into t values (?, ?)')
    inserir.run(1, 'a')
    expect(() => inserir.run(1, 'b')).toThrow(/UNIQUE constraint failed/)
    inserir.run(2) // sem o segundo parâmetro: tem de ser nulo, e não o 'b' de antes
    expect(raw.prepare('select n from t where id = 2').get()).toEqual({ n: null })
    raw.exec('drop table t')
  })
  it('comando guardado enxerga coluna nova', () => {
    const { raw } = abrirBancoWasm(m)
    raw.exec('create table t (a); insert into t values (1)')
    const c = raw.prepare('select * from t')
    expect(c.all()).toEqual([{ a: 1 }])
    raw.exec('alter table t add column b default 2')
    expect(c.all()).toEqual([{ a: 1, b: 2 }])
  })
  it('comando que já saiu dos 200 guardados continua servindo', () => {
    const { raw } = abrirBancoWasm(m)
    const c = raw.prepare('select ? as a')
    for (let i = 0; i < 250; i++) raw.prepare(`select ${i} as n`).get()
    expect(c.get('x')).toEqual({ a: 'x' })
    raw.close()
    expect(raw.isOpen).toBe(false)
  })
  it('liga as chaves estrangeiras', () => expect(abrirBancoWasm(m).raw.prepare('pragma foreign_keys').get()).toEqual({ foreign_keys: 1 }))
  it('exporta e reabre igual; a exportação espera a transação', async () => {
    const b = abrirBancoWasm(m)
    b.raw.exec('create table t (n)')
    let copia!: Promise<Uint8Array>
    await b.transacao(async () => {
      b.raw.exec('insert into t values (1)')
      copia = b.exportar()
      await Promise.resolve()
      b.raw.exec('insert into t values (2)')
    })
    const reaberto = abrirBancoWasm(m, await copia)
    expect(reaberto.raw.prepare('select count(*) as c from t').get()).toEqual({ c: 2 })
    expect(reaberto.raw.prepare('pragma foreign_keys').get()).toEqual({ foreign_keys: 1 })
  })
  it('o banco reaberto cresce além do tamanho da cópia', async () => {
    const b = abrirBancoWasm(m)
    b.raw.exec('create table t (n)')
    const r = abrirBancoWasm(m, await b.exportar())
    r.raw.prepare('insert into t values (?)').run('x'.repeat(200_000))
    expect(r.raw.prepare('select length(n) as l from t').get()).toEqual({ l: 200_000 })
  })
  it('conta mudanças só quando grava', () => {
    const b = abrirBancoWasm(m)
    b.raw.exec('create table t (n)')
    const antes = b.totalDeMudancas()
    b.raw.prepare('select * from t').all()
    expect(b.totalDeMudancas()).toBe(antes)
    b.raw.prepare('insert into t values (?)').run(1)
    expect(b.totalDeMudancas()).toBeGreaterThan(antes)
  })
  it('cópia estragada lança CopiaEstragada', () => {
    expect(() => abrirBancoWasm(m, new Uint8Array(4096).fill(7))).toThrow(CopiaEstragada)
  })
  it('cópia vazia ou cortada também, em vez de virar um banco em branco', async () => {
    expect(() => abrirBancoWasm(m, new Uint8Array(0))).toThrow(CopiaEstragada)
    const b = abrirBancoWasm(m)
    b.raw.exec('create table t (n); create table u (n)')
    b.raw.prepare('insert into t values (?)').run('x'.repeat(50_000))
    const inteira = await b.exportar()
    expect(() => abrirBancoWasm(m, inteira.slice(0, 8192))).toThrow(CopiaEstragada)
  })
})
