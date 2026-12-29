// SPEC 6.40: situação do assunto (Não iniciado, Iniciado, Finalizado).
import { describe, expect, it } from 'vitest'
import { assuntosParaEscolher, marcaAoEscolher, situacaoDoAssunto } from '../src/index'

const nada = { teorias: [], registros: [] }
const T1 = '2026-12-10T13:00:00.000Z'
const M = '2026-12-12T13:00:00.000Z'
const T2 = '2026-12-12T15:00:00.000Z'
const estudado = { teorias: [T1], registros: [T1] }

describe('situação do assunto', () => {
  it('EX-298 sem registro → Não iniciado', () => {
    expect(situacaoDoAssunto(nada, null)).toEqual({ situacao: 'nao_iniciado', automatica: 'nao_iniciado', marcada: false, vistoEm: null })
  })
  it('EX-299 só questões → Iniciado', () => {
    expect(situacaoDoAssunto({ teorias: [], registros: [T1] }, null).situacao).toBe('iniciado')
  })
  it('EX-300 teoria concluída → Finalizado, vista no dia dela', () => {
    expect(situacaoDoAssunto(estudado, null)).toMatchObject({ situacao: 'finalizado', vistoEm: T1 })
  })
  it('EX-301 marcado Finalizado sem registro: visto na marca', () => {
    expect(situacaoDoAssunto(nada, { situacao: 'finalizado', em: M })).toEqual({ situacao: 'finalizado', automatica: 'nao_iniciado', marcada: true, vistoEm: M })
  })
  it('EX-302 marcado Não iniciado depois da teoria: a teoria antiga não conta', () => {
    expect(situacaoDoAssunto(estudado, { situacao: 'nao_iniciado', em: M })).toMatchObject({ situacao: 'nao_iniciado', automatica: 'finalizado', marcada: true, vistoEm: null })
  })
  it('EX-303 marcado Iniciado e teoria concluída depois → Finalizado', () => {
    expect(situacaoDoAssunto({ teorias: [T2], registros: [T2] }, { situacao: 'iniciado', em: M })).toMatchObject({ situacao: 'finalizado', marcada: false, vistoEm: T2 })
  })
  it('estudo depois da marca no mesmo dia conta', () => {
    expect(situacaoDoAssunto({ teorias: [], registros: [T2] }, { situacao: 'nao_iniciado', em: M }).situacao).toBe('iniciado')
  })
  it('marcado Finalizado com teoria antiga guarda o dia antigo', () => {
    expect(situacaoDoAssunto(estudado, { situacao: 'finalizado', em: M }).vistoEm).toBe(T1)
  })
  it('escolher o valor automático limpa a marca', () => {
    expect(marcaAoEscolher(estudado, 'finalizado', M)).toBeNull()
    expect(marcaAoEscolher(estudado, 'iniciado', M)).toEqual({ situacao: 'iniciado', em: M })
  })
  it('o assunto excluído só aparece quando é o atual', () => {
    const a = [{ id: '1', titulo: 'A' }]
    const x = [{ id: '2', titulo: 'B' }]
    expect(assuntosParaEscolher(a, x, null)).toEqual(a)
    expect(assuntosParaEscolher(a, x, '2')).toEqual([...a, { id: '2', titulo: 'B (excluído)' }])
  })
})
