// Um Worker, uma conta: quem manda é a primeira mensagem `iniciar`.
import { expect, it } from 'vitest'
import { umaConta } from '../src/worker/conta'

it('a primeira conta fica, e outra é recusada', () => {
  const conferir = umaConta()
  expect(conferir('uid-1')).toBe('uid-1')
  expect(conferir('uid-1')).toBe('uid-1')
  expect(() => conferir('uid-2')).toThrow('Conta inválida')
})

it.each([[undefined], [null], [true], [''], ['a/b'], ['../x'], ['com espaço'], ['x'.repeat(129)]])('recusa %j', (uid) => {
  expect(() => umaConta()(uid)).toThrow('Conta inválida')
})
