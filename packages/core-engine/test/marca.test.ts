import { describe, expect, it } from 'vitest'
import { apagouBloqueada, decidirMarca, loginDaMarca, type LeituraDaMarca } from '../src'

// Os dados apagados pela própria pessoa: o que fazer com a marca que ficou no servidor (SPEC 6.29).

const T1 = '2026-12-22T12:00:00.000Z'
const T2 = '2026-12-23T12:00:00.000Z'
const com = (login: 'sai' | 'fica', em = T1): LeituraDaMarca => ({ tipo: 'resposta', marca: { em, login } })
const sem: LeituraDaMarca = { tipo: 'resposta', marca: null }
const cheio = { conhecida: null, temRegistros: true }
const vazio = { conhecida: null, temRegistros: false }

describe('a marca de dados apagados', () => {
  it('EX-96: sem resposta, nada é apagado', () => {
    for (const logado of [true, false]) expect(decidirMarca({ tipo: 'sem-resposta' }, cheio, logado)).toBe('seguir')
  })

  it('sem marca, segue', () => {
    expect(decidirMarca(sem, cheio, true)).toBe('seguir')
  })

  it('EX-97: marca que o aparelho não conhece: apaga a cópia daqui', () => {
    expect(decidirMarca(com('fica'), cheio, true)).toBe('apagar-daqui')
    expect(decidirMarca(com('fica', T2), { conhecida: T1, temRegistros: true }, true)).toBe('apagar-daqui')
    expect(decidirMarca(com('sai'), cheio, false)).toBe('apagar-daqui')
  })

  it('EX-98: marca já atendida: os registros feitos depois ficam', () => {
    expect(decidirMarca(com('fica'), { conhecida: T1, temRegistros: true }, true)).toBe('seguir')
  })

  it('EX-99: aparelho vazio só aprende a data', () => {
    expect(decidirMarca(com('fica'), vazio, true)).toBe('aprender')
    expect(decidirMarca(com('sai'), vazio, false)).toBe('seguir')
  })

  it('EX-100: login ainda válido com marca "sai": falta terminar', () => {
    expect(decidirMarca(com('sai'), vazio, true)).toBe('terminar')
    expect(decidirMarca(com('sai'), { conhecida: T1, temRegistros: false }, true)).toBe('terminar')
  })

  it('EX-101: o login fica para quem está bloqueado e para quem administra', () => {
    expect(loginDaMarca({ administrador: false, situacao: 'bloqueada' })).toBe('fica')
    expect(loginDaMarca({ administrador: true, situacao: 'liberada' })).toBe('fica')
    for (const situacao of ['liberada', 'pendente', null] as const) expect(loginDaMarca({ administrador: false, situacao })).toBe('sai')
  })

  it('a data em Acesso bloqueado só vale se apagou depois do bloqueio', () => {
    expect(apagouBloqueada({ em: T2, login: 'fica' }, T1)).toBe(T2)
    expect(apagouBloqueada({ em: T1, login: 'fica' }, T2)).toBeNull()
    expect(apagouBloqueada(null, T1)).toBeNull()
    expect(apagouBloqueada({ em: T2, login: 'fica' }, null)).toBeNull()
  })
})
