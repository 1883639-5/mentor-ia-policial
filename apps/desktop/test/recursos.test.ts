// Versão web, tarefa 7 — as telas leem window.pf.recursos, sem perguntar "é web?".
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Recursos } from '../src/shared/canais'
import { artigosDisponiveis } from '../src/renderer/src/ajuda/artigos'
import { chaveLocal, etapasDoComeco } from '../src/renderer/src/recursos'

const windows: Recursos = { materiais: true, pastas: true, abrirArquivo: true, atualizacao: true, prefixoLocal: '' }
const web: Recursos = { materiais: false, pastas: false, abrirArquivo: false, atualizacao: false, prefixoLocal: 'local/' }

afterEach(() => vi.unstubAllGlobals())

describe('etapasDoComeco', () => {
  it('sem pastas, são três etapas', () => {
    expect(etapasDoComeco(web)).toEqual(['Concurso', 'Diagnóstico', 'Régua e revisão'])
  })
  it('com pastas, são quatro', () => {
    expect(etapasDoComeco(windows)).toEqual(['Concurso', 'Pastas', 'Diagnóstico', 'Régua e revisão'])
  })
})

describe('chaveLocal', () => {
  it('no Windows a chave fica como está', () => {
    vi.stubGlobal('window', { pf: { recursos: windows } })
    expect(chaveLocal('x')).toBe('x')
  })
  it('na web ganha o prefixo local/', () => {
    vi.stubGlobal('window', { pf: { recursos: web } })
    expect(chaveLocal('x')).toBe('local/x')
  })
})

describe('artigosDisponiveis', () => {
  const artigos = [
    { id: 'a', grupo: 'Sistema', titulo: 'A', texto: '', veja: ['materiais', 'b'] },
    { id: 'b', grupo: 'Sistema', titulo: 'B', texto: '' },
    { id: 'materiais', grupo: 'Acompanhar', titulo: 'M', texto: '', requer: 'materiais' }
  ] as const
  it('sem o recurso, o artigo some e ninguém aponta para ele', () => {
    const r = artigosDisponiveis([...artigos] as never, web)
    expect(r.map((a) => a.id)).toEqual(['a', 'b'])
    expect(r[0]!.veja).toEqual(['b'])
  })
  it('com o recurso, tudo fica', () => {
    expect(artigosDisponiveis([...artigos] as never, windows)).toHaveLength(3)
  })
})
