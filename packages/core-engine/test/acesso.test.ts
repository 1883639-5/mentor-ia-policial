import { describe, expect, it } from 'vitest'
import { decidirAcesso, horaDeConferir, type Consulta, type SituacaoDaPessoa } from '../src'

// Quem pode abrir o app na web: a consulta ao servidor, a última conferência guardada e o "agora".

const agora = '2026-12-21T12:00:00.000Z'
const antes = (ms: number): string => new Date(Date.parse(agora) - ms).toISOString()
const ok = { em: agora, administrador: false }
const resp = (situacao: SituacaoDaPessoa | null, administrador = false): Consulta => ({ tipo: 'resposta', administrador, situacao })
const SETE = 7 * 86_400_000

describe('regra de acesso', () => {
  it('EX-81: liberada abre e renova a conferência', () => {
    expect(decidirAcesso(resp('liberada'), null, agora)).toEqual({ decisao: 'abrir', administrador: false, ultima: ok })
  })

  it('EX-82: sem resposta, vale por 7 dias desde a última conferência', () => {
    const u = (ms: number) => ({ em: antes(ms), administrador: false })
    expect(decidirAcesso({ tipo: 'sem-resposta' }, u(SETE), agora)).toEqual({ decisao: 'abrir', administrador: false, ultima: u(SETE) })
    expect(decidirAcesso({ tipo: 'sem-resposta' }, u(SETE + 1), agora)).toEqual({ decisao: 'pedir-internet', administrador: false, ultima: u(SETE + 1) })
    expect(decidirAcesso({ tipo: 'sem-resposta' }, null, agora).decisao).toBe('pedir-internet')
  })

  it('EX-83: bloqueio vale na hora, e ficar sem internet depois não reabre', () => {
    const r = decidirAcesso(resp('bloqueada'), ok, agora)
    expect(r).toEqual({ decisao: 'bloquear', administrador: false, ultima: null })
    expect(decidirAcesso({ tipo: 'sem-resposta' }, r.ultima, agora).decisao).toBe('pedir-internet')
  })

  it('EX-84: sem cadastro ou sem login volta para Entrar', () => {
    expect(decidirAcesso(resp(null), ok, agora)).toEqual({ decisao: 'entrar', administrador: false, ultima: null })
    expect(decidirAcesso({ tipo: 'sem-login' }, ok, agora)).toEqual({ decisao: 'entrar', administrador: false, ultima: null })
  })

  it('EX-85: administrador abre em qualquer situação', () => {
    for (const s of [null, 'pendente', 'bloqueada', 'liberada'] as const)
      expect(decidirAcesso(resp(s, true), null, agora), String(s)).toEqual({ decisao: 'abrir', administrador: true, ultima: { em: agora, administrador: true } })
  })

  it('EX-86: pendente aguarda', () => {
    expect(decidirAcesso(resp('pendente'), ok, agora)).toEqual({ decisao: 'aguardar', administrador: false, ultima: null })
  })

  it('sem resposta, o administrador continua administrador, sem renovar o prazo', () => {
    const ultima = { em: antes(SETE), administrador: true }
    expect(decidirAcesso({ tipo: 'sem-resposta' }, ultima, agora)).toEqual({ decisao: 'abrir', administrador: true, ultima })
  })

  it('relógio que voltou muito não dá prazo sem fim', () => {
    expect(decidirAcesso({ tipo: 'sem-resposta' }, { em: antes(-SETE - 1), administrador: false }, agora).decisao).toBe('pedir-internet')
  })

  it('conferência guardada com data estragada não abre e manda conferir', () => {
    expect(decidirAcesso({ tipo: 'sem-resposta' }, { em: 'x', administrador: false }, agora).decisao).toBe('pedir-internet')
    expect(horaDeConferir('x', agora)).toBe(true)
  })

  it('hora de conferir: nunca conferiu, ou passou 1 hora para qualquer lado', () => {
    expect([null, antes(3_600_000), antes(-3_600_000), antes(3_599_999)].map((t) => horaDeConferir(t, agora))).toEqual([true, true, true, false])
  })
})
