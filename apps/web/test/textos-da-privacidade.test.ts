import { describe, expect, it } from 'vitest'
import { confirma, diaDe, oQueSome } from '../src/telas/textos-da-privacidade'

describe('apagar meus dados (SPEC 6.29)', () => {
  it('só APAGAR acende o botão', () => {
    for (const s of ['APAGAR', 'apagar', ' Apagar ']) expect(confirma(s)).toBe(true)
    for (const s of ['', 'APAGA', 'APAGAR TUDO', 'SIM']) expect(confirma(s)).toBe(false)
  })

  it('bloqueada e quem administra leem o que fica', () => {
    expect(oQueSome.bloqueada.fica).toBe('O seu nome, o seu e-mail e o bloqueio. Apagar os registros não libera o acesso.')
    expect(oQueSome.admin.fica).toBe('O seu login e a administração do app. As outras pessoas não são afetadas.')
    expect(oQueSome.comum.fica).toBeNull()
  })

  it('só quem perde o cadastro lê que ele some, e como voltar', () => {
    expect(oQueSome.comum.some).toHaveLength(2)
    expect(oQueSome.comum.nota).toContain('espera a liberação')
    for (const quem of ['bloqueada', 'admin'] as const) {
      expect(oQueSome[quem].some.join()).not.toContain('cadastro')
      expect(oQueSome[quem].nota).toBeNull()
    }
  })

  it('o dia é o de São Paulo', () => {
    expect(diaDe('2026-12-23T01:30:00.000Z')).toBe('22/12/2026')
  })
})
