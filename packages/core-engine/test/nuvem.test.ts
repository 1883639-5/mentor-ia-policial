import { describe, expect, it } from 'vitest'
import {
  conjuntoLivre,
  decidirConcurso,
  guardarOutra,
  publicar,
  quandoEnviar,
  vezLivre,
  voltarParaGuardada,
  type Conjunto,
  type ConcursoNaNuvem,
  type CopiaNaNuvem,
  type EstadoLocal
} from '../src'

// A nuvem dos registros (SPEC 6.28): o que fazer com cada concurso, de quem é a vez, quando enviar e onde gravar.

const APP = '0015_x'
const agora = '2026-12-22T17:30:00.000Z'
const antes = (ms: number): string => new Date(Date.parse(agora) - ms).toISOString()
/** `s` segundos depois do "agora" */
const t = (s: number): string => antes(-s * 1000)

const local = (base: number | null, sujo: boolean): EstadoLocal => ({
  base,
  sujo,
  alteradoEm: null,
  mudancas: 0,
  guardarAnterior: false,
  enviando: null
})
const copia = (conjunto: Conjunto): Omit<CopiaNaNuvem, 'versao'> => ({
  conjunto,
  partes: 1,
  sha256: `sha-${conjunto}`,
  migracao: APP,
  alteradoEm: agora,
  salvoEm: agora,
  nome: 'Chrome no Windows'
})
const nuvem = (versao: number, migracao = APP): CopiaNaNuvem => ({ ...copia('a'), versao, migracao })

describe('o que fazer com cada concurso ao abrir', () => {
  it('EX-87: a nuvem é mais nova e nada mudou aqui: baixa', () => expect(decidirConcurso(local(3, false), nuvem(4), APP)).toBe('baixar'))
  it('EX-88: só este computador mudou: envia', () => expect(decidirConcurso(local(4, true), nuvem(4), APP)).toBe('enviar'))
  it('EX-89: nada mudou: nada a fazer', () => expect(decidirConcurso(local(4, false), nuvem(4), APP)).toBe('nada'))
  it('EX-90: os dois mudaram: a pessoa escolhe', () => {
    expect(decidirConcurso(local(3, true), nuvem(4), APP)).toBe('escolher')
    expect(decidirConcurso(local(null, true), nuvem(1), APP)).toBe('escolher') // banco de antes da nuvem
  })
  it('EX-91: um lado vazio', () => {
    expect(decidirConcurso(null, nuvem(4), APP)).toBe('baixar')
    expect(decidirConcurso(local(null, true), null, APP)).toBe('enviar')
    expect(decidirConcurso(local(4, false), null, APP)).toBe('enviar') // apagada à mão no console
    expect(decidirConcurso(local(null, false), null, APP)).toBe('nada') // recém-criado, sem mudança da pessoa
    expect(decidirConcurso(null, null, APP)).toBe('nada')
  })
  it('EX-92: salvo por uma versão mais nova do app', () => {
    for (const l of [null, local(3, true), local(4, false)]) expect(decidirConcurso(l, nuvem(4, '0016_y'), APP)).toBe('app-antigo')
  })
  it('salvo por uma versão mais antiga do app abre normalmente', () => {
    expect(decidirConcurso(local(3, false), nuvem(4, '0014_w'), APP)).toBe('baixar')
  })
})

describe('a vez', () => {
  const v = (ms: number) => ({ aparelho: 'casa', nome: 'Chrome no Windows', desde: antes(ms), vistoEm: antes(ms) })
  it('EX-93: a vez vale por 10 minutos sem sinal', () => {
    expect(vezLivre(null, 'note', agora)).toBe(true)
    expect(vezLivre(v(0), 'casa', agora)).toBe(true)
    expect(vezLivre(v(600_000), 'note', agora)).toBe(false)
    expect(vezLivre(v(600_001), 'note', agora)).toBe(true)
  })
  it('data estragada conta como vez livre', () => {
    expect(vezLivre({ ...v(0), vistoEm: 'ontem' }, 'note', agora)).toBe(true)
  })
})

describe('quando enviar', () => {
  it('EX-94: envia 20 s depois da última mudança, no máximo em 5 min, com 3 min entre envios', () => {
    expect(quandoEnviar({ primeira: t(0), ultima: t(0), envioAnterior: null })).toBe(t(20))
    expect(quandoEnviar({ primeira: t(0), ultima: t(295), envioAnterior: null })).toBe(t(300))
    expect(quandoEnviar({ primeira: t(0), ultima: t(0), envioAnterior: t(-10) })).toBe(t(170))
  })
})

describe('onde gravar e o que fica guardado', () => {
  const c1 = publicar(null, copia('a'), { base: null, guardarAnterior: false, agora })!
  const c2 = publicar(c1, copia('b'), { base: 1, guardarAnterior: true, agora })!

  it('EX-95: o envio usa o conjunto livre, e a escolha guarda o outro lado', () => {
    expect(c1).toMatchObject({ atual: { versao: 1, conjunto: 'a' }, guardada: null, guardadaEm: null })
    expect(c2).toMatchObject({ atual: { versao: 2, conjunto: 'b' }, guardada: { versao: 1, conjunto: 'a' }, guardadaEm: agora })
    expect(conjuntoLivre(null)).toBe('a')
    expect(conjuntoLivre(c1)).toBe('b')
    expect(conjuntoLivre(c2)).toBe('c')
    expect(voltarParaGuardada(c2, agora)).toMatchObject({ atual: { versao: 3, conjunto: 'a' }, guardada: { versao: 2, conjunto: 'b' } })
    expect(guardarOutra(c1, copia('b'), agora)).toMatchObject({
      atual: { versao: 1, conjunto: 'a' },
      guardada: { versao: 0, conjunto: 'b' }, // nunca foi a atual
      guardadaEm: agora
    })
  })
  it('publicar recusa versão que mudou e conjunto ocupado', () => {
    expect(publicar(c1, copia('b'), { base: null, guardarAnterior: false, agora })).toBeNull()
    expect(publicar(c1, copia('a'), { base: 1, guardarAnterior: false, agora })).toBeNull()
    expect(publicar(c2, copia('a'), { base: 2, guardarAnterior: false, agora })).toBeNull() // onde está a guardada
  })
  it('sem guardarAnterior, a guardada que já havia continua', () => {
    const depois = '2026-12-23T10:00:00.000Z'
    const c3 = publicar(c2, copia('c'), { base: 2, guardarAnterior: false, agora: depois }) as ConcursoNaNuvem
    expect(c3).toMatchObject({ atual: { versao: 3, conjunto: 'c' }, guardada: { versao: 1, conjunto: 'a' }, guardadaEm: agora })
    expect(conjuntoLivre(c3)).toBe('b')
  })
  it('nuvem apagada à mão: a versão segue de onde este computador estava, sem repetir número', () => {
    expect(publicar(null, copia('a'), { base: 4, guardarAnterior: true, agora })).toMatchObject({ atual: { versao: 5 }, guardada: null })
  })
  it('guardar a outra em conjunto ocupado e voltar sem ter guardada não fazem nada', () => {
    expect(guardarOutra(c1, copia('a'), agora)).toBeNull()
    expect(voltarParaGuardada(c1, agora)).toBeNull()
  })
})
