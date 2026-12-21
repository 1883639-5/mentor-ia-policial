// Versão web, etapa 2 — o que a tela Entrar diz quando o login falha.
import { describe, expect, it } from 'vitest'
import { ErroDeLogin, mensagemDoLogin } from '../src/acesso/nuvem'

describe('mensagemDoLogin', () => {
  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])('%s não é erro: a pessoa desistiu', (codigo) => {
    expect(mensagemDoLogin(codigo)).toBeNull()
  })

  it.each([
    ['auth/popup-blocked', 'O navegador bloqueou a janela do Google. Libere os pop-ups deste site e tente de novo.'],
    ['auth/network-request-failed', 'Sem internet. Confira a conexão e tente de novo.'],
    ['auth/unauthorized-domain', 'Este endereço não está autorizado no Firebase. Veja o roteiro de instalação.'],
    ['auth/internal-error', 'Não consegui entrar com o Google. Tente de novo.'],
    ['', 'Não consegui entrar com o Google. Tente de novo.']
  ])('%s', (codigo, mensagem) => {
    expect(mensagemDoLogin(codigo)).toBe(mensagem)
  })
})

it('ErroDeLogin leva o código', () => {
  const e = new ErroDeLogin('auth/popup-blocked')
  expect(e).toBeInstanceOf(Error)
  expect(e.codigo).toBe('auth/popup-blocked')
})
