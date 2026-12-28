// Os textos do backup em arquivo (SPEC 6.35).
import { describe, expect, it } from 'vitest'
import { avisoDaSubstituicao, botaoDeCarregar, estudoAte, ficamComoEstao, MOTIVOS, RECUSAS, tamanhoEmMB } from '../src/renderer/src/backup-textos'

const RESUMO = { dias: 0, questoes: 0, ate: null }

it('o que há de cada lado', () => {
  expect(estudoAte({ dias: 41, questoes: 2310, ate: '2026-12-28' }, '2026-12-28')).toEqual({ dias: '41 dias de estudo', resto: '2.310 questões, até hoje' })
  expect(estudoAte({ dias: 1, questoes: 1, ate: '2026-12-12' }, '2026-12-28')).toEqual({ dias: '1 dia de estudo', resto: '1 questão, até 12/12' })
  expect(estudoAte({ dias: 3, questoes: 0, ate: '2025-11-03' }, '2026-12-28').resto).toBe('0 questões, até 03/11/2025')
  expect(estudoAte(RESUMO, '2026-12-28')).toEqual({ dias: 'Nenhum estudo registrado', resto: '' })
})

it('o tamanho do arquivo', () => {
  expect(tamanhoEmMB(1_363_149)).toBe('1,3 MB')
  expect(tamanhoEmMB(20_000)).toBe('0,1 MB')
})

it('o botão diz quantos', () => {
  expect([0, 1, 3].map(botaoDeCarregar)).toEqual(['Marque um concurso', 'Carregar 1 concurso', 'Carregar 3 concursos'])
})

describe('avisos', () => {
  it('cópia guardada que será substituída', () => {
    expect(avisoDaSubstituicao([])).toBeNull()
    expect(avisoDaSubstituicao([{ nome: 'PF · Agente', guardadaDe: '2026-12-20T12:00:00.000Z' }])).toBe('PF · Agente já tem uma cópia guardada, de 20/12. Ela será substituída.')
    expect(avisoDaSubstituicao([{ nome: 'PF · Agente', guardadaDe: '2026-12-20T12:00:00.000Z' }, { nome: 'PRF · Policial', guardadaDe: '2026-12-21T12:00:00.000Z' }])).toBe(
      'PF · Agente (de 20/12) e PRF · Policial (de 21/12) já têm uma cópia guardada. Elas serão substituídas.'
    )
  })
  it('os que ficam como estão', () => {
    expect(ficamComoEstao([])).toBeNull()
    expect(ficamComoEstao(['A'])).toBe('A não está no arquivo e fica como está.')
    expect(ficamComoEstao(['A', 'B', 'C'])).toBe('A, B e C não estão no arquivo e ficam como estão.')
  })
  it('todo motivo tem texto', () => {
    expect(Object.keys(MOTIVOS)).toEqual(['sem-vaga', 'desconhecido'])
    expect(Object.keys(RECUSAS)).toEqual(['incompleto', 'outro-arquivo', 'versao-nova'])
  })
})
