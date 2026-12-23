// A ordem das coisas entre o computador e a nuvem (SPEC 6.28), sem rede, sem banco e com relógio de mentira.
import type { RegistroNaNuvem, Vez } from '@pf/core-engine'
import type { EstadoDaNuvem } from '@pf/servicos/canais'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { criarSincronizador, type Abertura, type Sincronizador } from '../src/nuvem/sincronizador'
import { AGORA, assentar, MIGRACAO, nuvemFalsa, recusado, relogioFalso, semRede, workerFalso } from './apoio/nuvem-falsa'

const UID = 'uid-1'
const CASA = { id: 'casa', nome: 'Chrome no Windows' }
const NOTE = { id: 'note', nome: 'Edge no Windows' }
const INICIO = { comServidor: true, tomar: false }

let relogio: ReturnType<typeof relogioFalso>
let nuvem: ReturnType<typeof nuvemFalsa>

function computador(aparelho = CASA, migracaoDoApp = MIGRACAO, depois: string | null = null) {
  const w = workerFalso(relogio.agora, migracaoDoApp)
  const fases: EstadoDaNuvem['fase'][] = []
  const aoPerderAVez = vi.fn<(vez: Vez | null, faltaEnviar: boolean) => void>()
  const aoReabrir = vi.fn<() => void>()
  const s: Sincronizador = criarSincronizador({
    uid: UID,
    depois,
    aparelho,
    registros: nuvem.registros,
    worker: w.worker,
    migracaoDoApp,
    agora: relogio.agora,
    esperar: relogio.esperar,
    aoMudar: (e) => void (fases.at(-1) !== e.fase && fases.push(e.fase)),
    aoPerderAVez,
    aoReabrir
  })
  return {
    ...w,
    s,
    fases,
    aoPerderAVez,
    aoReabrir,
    preparar: (o: Partial<typeof INICIO> = {}): Promise<Abertura> => s.preparar({ ...INICIO, ...o }),
    /** Prepara e abre, como a página faz. */
    async abrir(concurso = 'pf') {
      expect(await s.preparar(INICIO)).toEqual({ tipo: 'abrir' })
      s.comecar(concurso)
      await assentar()
    },
    /** A pessoa registra algo, e o Worker avisa. */
    registrar(texto: string, c = 'pf') {
      w.mudar(texto, c)
      s.mudou()
    }
  }
}
type Computador = ReturnType<typeof computador>

/** Deixa `texto` na nuvem, enviado por outro computador que já saiu. */
async function jaNaNuvem(texto: string, c = 'pf', aparelho = NOTE): Promise<void> {
  const o = computador(aparelho)
  if (nuvem.concurso(c)) await o.preparar({ tomar: true })
  if (o.texto(c) === undefined) o.por('vazio', {}, c)
  o.mudar(texto, c)
  await o.preparar({ tomar: true })
  o.s.comecar(c)
  expect(await o.s.enviarTudo()).toBe(true)
  await o.s.parar({ liberar: true })
}

beforeEach(() => {
  relogio = relogioFalso()
  nuvem = nuvemFalsa(relogio.agora)
})

describe('ao abrir', () => {
  it('a nuvem é mais nova, e nada mudou aqui: baixa e abre', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    casa.por('velho', { base: 0 })
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
    expect(casa.texto()).toBe('um')
    expect(casa.estado()).toMatchObject({ base: 1, sujo: false })
    expect(nuvem.registro()!.vez).toMatchObject({ aparelho: 'casa', nome: 'Chrome no Windows' })
  })

  it('só este computador mudou: abre e envia', async () => {
    const casa = computador()
    casa.por('meu', { sujo: true, mudancas: 1, alteradoEm: AGORA })
    await casa.abrir()
    expect(casa.s.estado().fase).toBe('falta')
    await relogio.avancar(20)
    expect(nuvem.conteudo()).toBe('meu')
    expect(nuvem.concurso()!.atual).toMatchObject({ versao: 1, nome: 'Chrome no Windows', migracao: MIGRACAO, alteradoEm: AGORA })
    expect(casa.estado()).toMatchObject({ base: 1, sujo: false })
    expect(casa.s.estado()).toMatchObject({ fase: 'salvo', salvoEm: '2026-12-22T17:30:20.000Z' })
  })

  it('nada mudou: abre, sem gravar parte nem baixar', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    casa.por('um', { base: 1 })
    nuvem.chamadas.length = 0
    await casa.abrir()
    await relogio.avancar(60)
    expect(nuvem.chamadas).toEqual(['ler', 'tomarVez'])
    expect(casa.s.estado()).toEqual({ fase: 'salvo', salvoEm: AGORA, guardada: null })
  })

  it('os dois mudaram: pergunta, com o que só existe em cada lado', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    casa.por('meu', { base: 0, sujo: true, mudancas: 2, alteradoEm: '2026-12-21T23:04:00.000Z' })
    expect(await casa.preparar()).toEqual({
      tipo: 'escolher',
      concurso: 'pf',
      aqui: { alteradoEm: '2026-12-21T23:04:00.000Z', so: expect.objectContaining({ bizus: ['meu'] }) },
      nuvem: { alteradoEm: AGORA, so: expect.objectContaining({ bizus: ['um'] }) }
    })
    expect(casa.texto()).toBe('meu')
  })

  it('outro computador em uso: diz qual e a última vez que ele salvou, sem tomar a vez; "Usar aqui" toma', async () => {
    await jaNaNuvem('um')
    const note = computador(NOTE)
    await note.preparar()
    const casa = computador()
    expect(await casa.preparar()).toEqual({ tipo: 'outro-computador', nome: 'Edge no Windows', salvoEm: AGORA })
    expect(nuvem.registro()!.vez!.aparelho).toBe('note')
    expect(casa.concursos()).toEqual([])
    expect(await casa.preparar({ tomar: true })).toEqual({ tipo: 'abrir' })
    expect(nuvem.registro()!.vez!.aparelho).toBe('casa')
    expect(casa.texto()).toBe('um')
  })

  it('outro computador sem sinal há mais de 10 minutos: abre direto', async () => {
    await computador(NOTE).preparar()
    relogio.dormir(601)
    expect(await computador().preparar()).toEqual({ tipo: 'abrir' })
  })

  it('a nuvem não responde: com registros aqui, abre com eles; sem nenhum, não abre vazio', async () => {
    nuvem.antes(() => {
      throw semRede()
    })
    const casa = computador()
    expect(await casa.preparar()).toEqual({ tipo: 'sem-registros' })
    casa.por('meu', { base: 1 })
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
    expect(casa.s.estado().fase).toBe('offline')
  })

  it('sem servidor, faz o mesmo sem chamar a nuvem', async () => {
    const casa = computador()
    expect(await casa.preparar({ comServidor: false })).toEqual({ tipo: 'sem-registros' })
    casa.por('meu', { base: 1 })
    expect(await casa.preparar({ comServidor: false })).toEqual({ tipo: 'abrir' })
    expect(casa.s.estado().fase).toBe('offline')
    expect(nuvem.chamadas).toEqual([])
  })

  it('salvo por um app mais novo: pede para recarregar, antes de falar de outro computador', async () => {
    const novo = computador(NOTE, '0016_y')
    novo.por('novo', { sujo: true, mudancas: 1 })
    await novo.abrir()
    await novo.s.enviarJa()
    const casa = computador()
    casa.por('meu', { base: 1 })
    expect(await casa.preparar()).toEqual({ tipo: 'app-antigo' })
    expect(nuvem.registro()!.vez!.aparelho).toBe('note')
    expect(casa.texto()).toBe('meu')
  })

  it('primeira vez da pessoa, sem nada em lugar nenhum: abre', async () => {
    const casa = computador()
    await casa.abrir()
    expect(casa.ultimo()).toBeNull()
    expect(casa.s.estado()).toEqual({ fase: 'salvo', salvoEm: null, guardada: null })
  })

  it('navegador vazio baixa todos os concursos e abre no último usado', async () => {
    await jaNaNuvem('um', 'pf')
    await jaNaNuvem('dois', 'prf')
    const casa = computador()
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
    expect([casa.texto('pf'), casa.texto('prf')]).toEqual(['um', 'dois'])
    expect(casa.ultimo()).toBe('prf')
  })

  it('navegador que já tem banco não muda de concurso', async () => {
    await jaNaNuvem('dois', 'prf')
    const casa = computador()
    casa.por('meu')
    await casa.preparar()
    expect(casa.ultimo()).toBeNull()
  })

  it('cópia que chega estragada: tenta mais uma vez e depois age como nuvem sem resposta', async () => {
    await jaNaNuvem('um')
    nuvem.estragar()
    const casa = computador()
    casa.por('velho', { base: 0 })
    nuvem.chamadas.length = 0
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
    expect(nuvem.chamadas.filter((c) => c === 'lerParte')).toHaveLength(2)
    expect(casa.texto()).toBe('velho')
    expect(casa.estado()).toMatchObject({ base: 0 })
    expect(await computador(NOTE).preparar({ tomar: true })).toEqual({ tipo: 'sem-registros' })
  })

  it('falha passageira ao baixar é tentada de novo na hora', async () => {
    await jaNaNuvem('um')
    nuvem.antes((op, vez) => {
      if (op === 'lerParte' && vez === 1) throw semRede()
    })
    const casa = computador()
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
    expect(casa.texto()).toBe('um')
  })

  it('concurso que não desceu não abre vazio, mesmo com outros aqui', async () => {
    await jaNaNuvem('um', 'pf')
    await jaNaNuvem('dois', 'prf')
    const casa = computador()
    casa.por('um', { base: 1 }, 'pf')
    nuvem.antes((op) => {
      if (op === 'lerParte') throw semRede()
    })
    expect(await casa.preparar()).toEqual({ tipo: 'sem-registros' })
  })
})

describe('o que a nuvem tem de um concurso', () => {
  it('a hora do último envio; null sem cópia, sem servidor ou de outro concurso', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    expect(casa.s.salvoNaNuvem('pf')).toBeNull()
    await casa.preparar()
    expect(casa.s.salvoNaNuvem('pf')).toBe(nuvem.concurso()!.atual.salvoEm)
    expect(casa.s.salvoNaNuvem('prf')).toBeNull()
    await casa.s.preparar({ comServidor: false, tomar: false })
    expect(casa.s.salvoNaNuvem('pf')).toBeNull()
  })
})

describe('qual dos dois vale', () => {
  async function doisLados(): Promise<Computador> {
    await jaNaNuvem('nuvem')
    const casa = computador()
    casa.por('daqui', { base: 0, sujo: true, mudancas: 3, alteradoEm: AGORA })
    expect(await casa.preparar()).toMatchObject({ tipo: 'escolher', concurso: 'pf' })
    return casa
  }

  it('este computador: ele sobe, e o da nuvem vira a cópia guardada', async () => {
    const casa = await doisLados()
    await casa.s.escolher('pf', 'aqui')
    expect([nuvem.conteudo(), nuvem.conteudo('guardada')]).toEqual(['daqui', 'nuvem'])
    expect(nuvem.concurso()).toMatchObject({ atual: { versao: 2 }, guardada: { versao: 1 }, guardadaEm: AGORA })
    expect(casa.estado()).toMatchObject({ base: 2, sujo: false })
    await casa.abrir()
    expect(casa.s.estado().guardada).toEqual({ nome: 'Edge no Windows', alteradoEm: AGORA, guardadaEm: AGORA })
  })

  it('a nuvem: o daqui sobe como cópia guardada, e só então o da nuvem entra', async () => {
    const casa = await doisLados()
    await casa.s.escolher('pf', 'nuvem')
    expect([nuvem.conteudo(), nuvem.conteudo('guardada')]).toEqual(['nuvem', 'daqui'])
    expect(casa.texto()).toBe('nuvem')
    expect(casa.estado()).toMatchObject({ base: 1, sujo: false })
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
  })

  it.each([
    ['aqui', 'gravarParte'],
    ['aqui', 'trocar'],
    ['nuvem', 'lerParte'],
    ['nuvem', 'gravarParte'],
    ['nuvem', 'trocar']
  ] as const)('lado %s: falha em %s rejeita, nada muda, e dá para escolher de novo', async (lado, onde) => {
    const casa = await doisLados()
    nuvem.antes((op) => {
      if (op === onde) throw semRede()
    })
    await expect(casa.s.escolher('pf', lado)).rejects.toThrow()
    expect([nuvem.conteudo(), nuvem.conteudo('guardada')]).toEqual(['nuvem', null])
    expect(casa.texto()).toBe('daqui')
    expect(casa.estado()).toMatchObject({ base: 0, sujo: true, mudancas: 3, guardarAnterior: false })
    nuvem.normal()
    await casa.s.escolher('pf', lado)
    expect(nuvem.conteudo()).toBe(lado === 'aqui' ? 'daqui' : 'nuvem')
  })

  it.each(['aqui', 'nuvem'] as const)('lado %s: valeu e a resposta se perdeu; escolher de novo termina igual', async (lado) => {
    const casa = await doisLados()
    nuvem.depois((op) => {
      if (op === 'trocar') throw semRede()
    })
    await expect(casa.s.escolher('pf', lado)).rejects.toThrow()
    nuvem.normal()
    await casa.s.escolher('pf', lado)
    expect([nuvem.conteudo(), nuvem.conteudo('guardada')]).toEqual(lado === 'aqui' ? ['daqui', 'nuvem'] : ['nuvem', 'daqui'])
    expect(casa.estado()).toMatchObject({ sujo: false })
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
  })

  it('outro computador tomou a vez durante a pergunta: rejeita sem mudar nada', async () => {
    const casa = await doisLados()
    await computador(NOTE).preparar({ tomar: true })
    await expect(casa.s.escolher('pf', 'aqui')).rejects.toMatchObject({ name: 'PerdeuAVez' })
    expect(nuvem.conteudo()).toBe('nuvem')
  })

  it.each(['aqui', 'nuvem'] as const)('lado %s: a nuvem mudou durante a escolha: rejeita, sem trocar nem baixar', async (lado) => {
    const casa = await doisLados()
    nuvem.antes((op) => {
      if (op === 'trocar') nuvem.concurso()!.atual.versao = 9
    })
    await expect(casa.s.escolher('pf', lado)).rejects.toThrow('mudaram')
    expect(nuvem.concurso()).toMatchObject({ atual: { versao: 9 }, guardada: null })
    expect(casa.texto()).toBe('daqui')
    expect(casa.estado()).toMatchObject({ base: 0, sujo: true })
  })

  it('dois concursos com dois lados: pergunta um, depois o outro', async () => {
    await jaNaNuvem('nuvem 1', 'pf')
    await jaNaNuvem('nuvem 2', 'prf')
    const casa = computador()
    for (const c of ['pf', 'prf']) casa.por(`daqui ${c}`, { base: 0, sujo: true, mudancas: 1 }, c)
    const primeira = await casa.preparar()
    if (primeira.tipo !== 'escolher') throw new Error(primeira.tipo)
    await casa.s.escolher(primeira.concurso, 'aqui')
    const segunda = await casa.preparar()
    if (segunda.tipo !== 'escolher') throw new Error(segunda.tipo)
    expect([primeira.concurso, segunda.concurso].sort()).toEqual(['pf', 'prf'])
    await casa.s.escolher(segunda.concurso, 'nuvem')
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
  })
})

describe('o envio', () => {
  it('EX-94: 20 s depois da última mudança, no máximo em 5 min, com 3 min entre envios', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    await relogio.avancar(19)
    expect(nuvem.conteudo()).toBeNull()
    await relogio.avancar(1)
    expect(nuvem.conteudo()).toBe('1')
    casa.registrar('2')
    await relogio.avancar(179)
    expect(nuvem.conteudo()).toBe('1')
    await relogio.avancar(1)
    expect(nuvem.conteudo()).toBe('2')
    // mexendo sem parar, a cada 10 s
    await relogio.avancar(600)
    for (let i = 0; i < 30; i++) {
      casa.registrar(`a${i}`)
      expect(nuvem.conteudo()).toBe('2')
      await relogio.avancar(10)
    }
    expect(nuvem.conteudo()).toBe('a29')
  })

  it('enviarJa não espera os 3 minutos, e sem nada a enviar não chama a nuvem', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    await casa.s.enviarJa()
    casa.registrar('2')
    await casa.s.enviarJa()
    expect(nuvem.conteudo()).toBe('2')
    nuvem.chamadas.length = 0
    await casa.s.enviarJa()
    expect(nuvem.chamadas).toEqual([])
  })

  it('as fases, na ordem', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    await relogio.avancar(20)
    expect(casa.fases).toEqual(['salvo', 'falta', 'enviando', 'salvo'])
  })

  it('um concurso cujo banco não abre não segura o envio dos outros', async () => {
    const casa = computador()
    casa.por('estragado', { sujo: true, mudancas: 1 }, 'prf')
    casa.por('meu', { sujo: true, mudancas: 1 })
    const exportar = casa.worker.exportar.bind(casa.worker)
    vi.spyOn(casa.worker, 'exportar').mockImplementation(async (c) => {
      if (c === 'prf') throw new Error('file is not a database')
      return exportar(c)
    })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await casa.abrir()
    await casa.s.enviarJa()
    expect(nuvem.conteudo()).toBe('meu')
    expect(casa.estado()).toMatchObject({ sujo: false })
    // o que não subiu continua dito na barra, e a saída não apaga nada
    expect(casa.s.estado().fase).toBe('recusado')
    expect(await casa.s.enviarTudo()).toBe(false)
  })

  it('entre começar o envio e a nuvem confirmar, nunca diz "salvo"', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    const vistas: EstadoDaNuvem['fase'][] = []
    const estados = casa.worker.estados.bind(casa.worker)
    vi.spyOn(casa.worker, 'estados').mockImplementation(() => {
      if (nuvem.conteudo() !== '1') vistas.push(casa.s.estado().fase)
      return estados()
    })
    await casa.s.enviarJa()
    expect(vistas).not.toEqual([])
    expect(vistas).not.toContain('salvo')
    expect(casa.s.estado().fase).toBe('salvo')
  })

  it.each([
    ['entre duas partes', 'gravarParte', 2],
    ['antes de trocar', 'trocar', 1]
  ] as const)('cair %s: a nuvem continua inteira, e o próximo envio dá certo', async (_quando, onde, qual) => {
    const casa = computador()
    casa.por('texto comprido')
    await casa.abrir()
    casa.registrar('primeiro envio')
    await casa.s.enviarJa()
    nuvem.antes((op, vez) => {
      if (op === onde && vez === qual) throw semRede()
    })
    casa.registrar('segundo envio')
    await casa.s.enviarJa()
    expect(nuvem.concurso()!.atual.versao).toBe(1)
    expect(nuvem.conteudo()).toBe('primeiro envio')
    expect(casa.s.estado().fase).toBe('offline')
    expect(casa.estado()).toMatchObject({ base: 1, sujo: true })
    nuvem.normal()
    await relogio.avancar(180)
    expect(nuvem.conteudo()).toBe('segundo envio')
    expect(casa.s.estado().fase).toBe('salvo')
  })

  describe('valeu, e a resposta se perdeu', () => {
    async function semResposta(): Promise<Computador> {
      const casa = computador()
      casa.por('0')
      await casa.abrir()
      nuvem.depois((op) => {
        if (op === 'trocar') throw semRede()
      })
      casa.registrar('1')
      await casa.s.enviarJa()
      nuvem.normal()
      expect(nuvem.concurso()!.atual.versao).toBe(1)
      expect(casa.estado()).toMatchObject({ base: null, sujo: true })
      return casa
    }

    it('a tentativa seguinte reconhece o próprio envio e não manda de novo', async () => {
      const casa = await semResposta()
      await relogio.avancar(180)
      expect(casa.estado()).toMatchObject({ base: 1, sujo: false, enviando: null })
      expect(nuvem.concurso()!.atual.versao).toBe(1)
      expect(casa.s.estado().fase).toBe('salvo')
    })

    it('com outra mudança no meio, reconhece e envia só o que falta', async () => {
      const casa = await semResposta()
      casa.registrar('2')
      await relogio.avancar(180)
      expect(nuvem.concurso()!.atual.versao).toBe(2)
      expect(nuvem.conteudo()).toBe('2')
      expect(casa.aoReabrir).not.toHaveBeenCalled()
    })

    it('com a página recarregada no meio, não pergunta nada', async () => {
      const casa = await semResposta()
      casa.mudar('2')
      const { texto, estado } = { texto: casa.texto()!, estado: casa.estado()! }
      const recarregada = computador()
      recarregada.por(texto, estado)
      expect(await recarregada.preparar()).toEqual({ tipo: 'abrir' })
      expect(recarregada.estado()).toMatchObject({ base: 1, sujo: true })
    })
  })

  it('mudança durante o envio: termina em falta, e outro envio é marcado', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    let uma = true
    casa.aoExportar(() => {
      if (uma) casa.registrar('2')
      uma = false
    })
    casa.registrar('1')
    await casa.s.enviarJa()
    expect(nuvem.conteudo()).toBe('1')
    expect(casa.s.estado().fase).toBe('falta')
    await relogio.avancar(180)
    expect(nuvem.conteudo()).toBe('2')
    expect(casa.s.estado().fase).toBe('salvo')
  })

  it('o que falta em outro concurso também sobe, e o aberto fica como o último', async () => {
    const casa = computador()
    casa.por('meu 1', { sujo: true, mudancas: 1 }, 'pf')
    casa.por('meu 2', { sujo: true, mudancas: 1 }, 'prf')
    await casa.abrir('pf')
    await casa.s.enviarJa()
    expect([nuvem.conteudo('atual', 'pf'), nuvem.conteudo('atual', 'prf')]).toEqual(['meu 1', 'meu 2'])
    expect(nuvem.registro()!.ultimo).toBe('pf')
  })

  it('nuvem que não aceita: recusado, e tenta de novo em 3 minutos', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    nuvem.antes((op) => {
      if (op === 'gravarParte') throw recusado()
    })
    casa.registrar('1')
    await casa.s.enviarJa()
    expect(casa.s.estado().fase).toBe('recusado')
    expect(casa.aoPerderAVez).not.toHaveBeenCalled() // a vez continua aqui: a recusa é outra coisa
    nuvem.normal()
    await relogio.avancar(180)
    expect(casa.s.estado().fase).toBe('salvo')
  })

  it('banco que não dá para exportar não derruba nada: fica como não enviado', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.aoExportar(() => {
      throw new Error('estragado')
    })
    casa.registrar('1')
    await casa.s.enviarJa()
    expect(casa.s.estado().fase).toBe('recusado')
    expect(erro).toHaveBeenCalled()
    erro.mockRestore()
  })
})

describe('a vez, com o app aberto', () => {
  it('é renovada a cada 3 minutos', async () => {
    const casa = computador()
    await casa.abrir()
    await relogio.avancar(540)
    expect(nuvem.chamadas.filter((c) => c === 'renovarVez')).toHaveLength(3)
    expect(nuvem.registro()!.vez!.vistoEm).toBe('2026-12-22T17:39:00.000Z')
  })

  it.each([
    ['renovarVez', async () => relogio.avancar(180)],
    ['gravarParte', async (c: Computador) => c.s.enviarJa()]
  ] as const)('perdida em %s: avisa uma vez só, diz que falta enviar e para os relógios', async (_onde, provocar) => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    if (_onde === 'renovarVez') await casa.s.enviarJa()
    await computador(NOTE).preparar({ tomar: true })
    await provocar(casa)
    await assentar()
    expect(casa.aoPerderAVez).toHaveBeenCalledTimes(1)
    expect(casa.aoPerderAVez).toHaveBeenCalledWith(expect.objectContaining({ aparelho: 'note', nome: 'Edge no Windows' }), _onde === 'gravarParte')
    expect(relogio.marcados()).toBe(0)
    nuvem.chamadas.length = 0
    casa.registrar('3')
    await casa.s.enviarJa()
    await relogio.avancar(600)
    expect(nuvem.chamadas).toEqual([])
    expect(casa.aoPerderAVez).toHaveBeenCalledTimes(1)
  })

  it('perdida entre gravar as partes e trocar: a versão do outro continua', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    nuvem.antes(async (op) => {
      if (op === 'trocar') nuvem.registro()!.vez = { aparelho: 'note', nome: 'Edge no Windows', desde: AGORA, vistoEm: AGORA }
    })
    casa.registrar('1')
    await casa.s.enviarJa()
    expect(nuvem.concurso()).toBeUndefined()
    expect(casa.aoPerderAVez).toHaveBeenCalledTimes(1)
  })

  it('sem rede na renovação: offline; quando volta, segue', async () => {
    const casa = computador()
    await casa.abrir()
    nuvem.antes(() => {
      throw semRede()
    })
    await relogio.avancar(180)
    expect(casa.s.estado().fase).toBe('offline')
    nuvem.normal()
    await relogio.avancar(180)
    expect(casa.s.estado().fase).toBe('salvo')
  })
})

describe('conferir, ao voltar para a aba ou a internet voltar', () => {
  it('a vez passou para outro enquanto este dormia: não envia por cima e avisa que a perdeu', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    relogio.dormir(4 * 3600)
    const note = computador(NOTE)
    await note.abrir()
    expect(await casa.s.conferir()).toBe('segue')
    expect(casa.aoPerderAVez).toHaveBeenCalledWith(expect.objectContaining({ aparelho: 'note' }), true)
    expect(nuvem.concurso()).toBeUndefined()
  })

  it('o outro já saiu e deixou a nuvem mais nova: reabrir', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    await casa.abrir()
    await jaNaNuvem('dois')
    expect(await casa.s.conferir()).toBe('reabrir')
    expect(await casa.preparar()).toEqual({ tipo: 'abrir' })
    expect(casa.texto()).toBe('dois')
  })

  it('os dois mudaram: reabrir, para perguntar', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    await casa.abrir()
    await jaNaNuvem('dois')
    casa.mudar('daqui')
    expect(await casa.s.conferir()).toBe('reabrir')
    expect(await casa.preparar()).toMatchObject({ tipo: 'escolher' })
  })

  it('sem resposta, segue', async () => {
    const casa = computador()
    await casa.abrir()
    nuvem.antes(() => {
      throw semRede()
    })
    expect(await casa.s.conferir()).toBe('segue')
    expect(casa.s.estado().fase).toBe('offline')
  })

  it('aberto sem servidor, e agora com resposta: toma a vez livre, segue e envia', async () => {
    const casa = computador()
    casa.por('meu', { sujo: true, mudancas: 1 })
    await casa.preparar({ comServidor: false })
    casa.s.comecar('pf')
    expect(await casa.s.conferir()).toBe('segue')
    await assentar()
    expect(nuvem.registro()!.vez!.aparelho).toBe('casa')
    expect(nuvem.conteudo()).toBe('meu')
    expect(casa.s.estado().fase).toBe('salvo')
  })

  it('aberto sem servidor, com outro computador em uso: reabrir, sem tomar a vez dele', async () => {
    const casa = computador()
    casa.por('meu', { sujo: true, mudancas: 1 })
    await casa.preparar({ comServidor: false })
    casa.s.comecar('pf')
    await computador(NOTE).preparar()
    expect(await casa.s.conferir()).toBe('reabrir')
    expect(nuvem.registro()!.vez!.aparelho).toBe('note')
  })

  it('a internet volta sem o navegador avisar: a tentativa seguinte resolve, e pede para reabrir se houver dois lados', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    casa.por('daqui', { base: 0, sujo: true, mudancas: 1 })
    await casa.preparar({ comServidor: false })
    casa.s.comecar('pf')
    await relogio.avancar(180)
    expect(casa.aoReabrir).toHaveBeenCalledTimes(1)
    expect(nuvem.conteudo()).toBe('um')
  })

  it('se baixar falhou na abertura, os relógios não ficam fechando o app', async () => {
    await jaNaNuvem('um')
    nuvem.estragar()
    const casa = computador()
    casa.por('velho', { base: 0 })
    await casa.abrir()
    casa.registrar('daqui')
    await relogio.avancar(900)
    expect(casa.aoReabrir).not.toHaveBeenCalled()
    expect(casa.s.estado().fase).not.toBe('salvo')
    expect(nuvem.concurso()!.atual.versao).toBe(1)
    expect(await casa.s.conferir()).toBe('reabrir')
  })
})

describe('sair e voltar à cópia', () => {
  it('enviarTudo: mudança que chega durante o envio também sobe antes de responder true', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    let uma = true
    casa.aoExportar(() => {
      if (uma) casa.registrar('2')
      uma = false
    })
    casa.registrar('1')
    expect(await casa.s.enviarTudo()).toBe(true)
    expect(nuvem.conteudo()).toBe('2')
    expect(casa.estado()).toMatchObject({ sujo: false })
  })

  it('enviarTudo: nuvem que falha dá false; sem nada a enviar dá true', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    expect(await casa.s.enviarTudo()).toBe(true)
    nuvem.antes(() => {
      throw semRede()
    })
    casa.registrar('1')
    expect(await casa.s.enviarTudo()).toBe(false)
    expect(casa.estado()).toMatchObject({ sujo: true })
  })

  it('enviarTudo em quem abriu sem servidor precisa falar com a nuvem', async () => {
    const casa = computador()
    casa.por('meu', { base: 1 })
    await casa.preparar({ comServidor: false })
    casa.s.comecar('pf')
    nuvem.antes(() => {
      throw semRede()
    })
    expect(await casa.s.enviarTudo()).toBe(false)
  })

  it('enviarTudo com a vez em outro computador dá false', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    await computador(NOTE).preparar({ tomar: true })
    expect(await casa.s.enviarTudo()).toBe(false)
  })

  describe('tudoNaNuvem, que decide se sair apaga os registros daqui', () => {
    it('tudo enviado: sim; com mudança por enviar: não', async () => {
      const casa = computador()
      casa.por('0')
      await casa.abrir()
      casa.registrar('1')
      expect(await casa.s.tudoNaNuvem()).toBe(false)
      await casa.s.enviarJa()
      expect(await casa.s.tudoNaNuvem()).toBe(true)
      await casa.s.parar({ liberar: false }) // o banco já fechado, na saída
      expect(await casa.s.tudoNaNuvem()).toBe(true)
    })

    it('com o app em outro computador, vale o que se leu dele: igual, sim; mais novo lá, não', async () => {
      await jaNaNuvem('um')
      await computador(NOTE).preparar()
      const casa = computador()
      casa.por('um', { base: 1 })
      expect((await casa.preparar()).tipo).toBe('outro-computador')
      expect(await casa.s.tudoNaNuvem()).toBe(true)
      casa.por('velho', { base: 0 })
      expect(await casa.s.tudoNaNuvem()).toBe(false)
    })

    it('sem ter falado com a nuvem nesta abertura: não', async () => {
      const casa = computador()
      casa.por('um', { base: 1 })
      await casa.preparar({ comServidor: false })
      expect(await casa.s.tudoNaNuvem()).toBe(false)
    })
  })

  async function comGuardada(): Promise<Computador> {
    await jaNaNuvem('antiga')
    const casa = computador()
    casa.por('nova', { base: 0, sujo: true, mudancas: 1 })
    await casa.preparar()
    await casa.s.escolher('pf', 'aqui')
    await casa.abrir()
    return casa
  }

  it('voltarCopia envia o que falta e troca as duas; de novo, desfaz', async () => {
    const casa = await comGuardada()
    casa.registrar('nova 2')
    await casa.s.voltarCopia('pf')
    expect([nuvem.conteudo(), nuvem.conteudo('guardada')]).toEqual(['antiga', 'nova 2'])
    await casa.s.parar({ liberar: false })
    await casa.abrir()
    expect(casa.texto()).toBe('antiga')
    await casa.s.voltarCopia('pf')
    await casa.s.parar({ liberar: false })
    await casa.abrir()
    expect(casa.texto()).toBe('nova 2')
  })

  it.each(['gravarParte', 'trocar'] as const)('voltarCopia que falha em %s rejeita sem trocar nada', async (onde) => {
    const casa = await comGuardada()
    casa.registrar('nova 2')
    nuvem.antes((op) => {
      if (op === onde) throw semRede()
    })
    await expect(casa.s.voltarCopia('pf')).rejects.toThrow()
    expect([nuvem.conteudo(), nuvem.conteudo('guardada')]).toEqual(['nova', 'antiga'])
    expect(casa.texto()).toBe('nova 2')
  })

  it('voltarCopia sem cópia guardada rejeita', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    await expect(casa.s.voltarCopia('pf')).rejects.toThrow('cópia guardada')
  })

  it('parar para os relógios; com liberar, solta a vez', async () => {
    const casa = computador()
    casa.por('0')
    await casa.abrir()
    casa.registrar('1')
    await casa.s.parar({ liberar: false })
    expect(relogio.marcados()).toBe(0)
    expect((nuvem.registro() as RegistroNaNuvem).vez!.aparelho).toBe('casa')
    await casa.s.parar({ liberar: true })
    expect(nuvem.registro()!.vez).toBeNull()
  })

  it('parar sem rede não rejeita: a vez vence sozinha', async () => {
    const casa = computador()
    await casa.abrir()
    nuvem.antes(() => {
      throw semRede()
    })
    await casa.s.parar({ liberar: true })
  })
})

// SPEC 6.29
describe('dados apagados em outro aparelho', () => {
  const EM = '2026-12-22T18:00:00.000Z'

  it('toma a vez levando a data da marca; quem não a conhece não recria os registros', async () => {
    nuvem.apagarTudo(EM)
    const antigo = computador()
    antigo.por('velho', { sujo: true, mudancas: 1, alteradoEm: AGORA })
    await antigo.preparar()
    expect(nuvem.registro()).toBeNull()

    const casa = computador(CASA, MIGRACAO, EM)
    casa.por('vazio')
    await casa.abrir()
    casa.registrar('novo')
    expect(await casa.s.enviarTudo()).toBe(true)
    expect(nuvem.registro()!.vez).toMatchObject({ aparelho: 'casa' })
  })

  it('já recriados pelo outro aparelho, "Usar aqui" não devolve os antigos', async () => {
    await jaNaNuvem('antigo')
    const casa = computador()
    await casa.abrir()
    nuvem.apagarTudo(EM)
    const note = computador(NOTE, MIGRACAO, EM)
    note.por('vazio')
    await note.abrir()
    await casa.s.conferir()
    expect(casa.aoPerderAVez).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ aparelho: 'note' }), false)
    await casa.s.preparar({ comServidor: true, tomar: true })
    expect(casa.s.estado().fase).toBe('recusado')
    casa.s.comecar('pf')
    await casa.s.enviarTudo()
    expect(nuvem.registro()!.vez).toMatchObject({ aparelho: 'note' })
    expect(nuvem.conteudo()).not.toBe('antigo')
  })

  it('com a vez aqui e o registro sumido da nuvem, conferir perde a vez em vez de criar outro', async () => {
    await jaNaNuvem('um')
    const casa = computador()
    await casa.abrir()
    nuvem.por(null)
    const antes = nuvem.chamadas.filter((c) => c === 'tomarVez').length
    await casa.s.conferir()
    expect(casa.aoPerderAVez).toHaveBeenCalledExactlyOnceWith(null, false)
    expect(nuvem.chamadas.filter((c) => c === 'tomarVez')).toHaveLength(antes)
    expect(nuvem.registro()).toBeNull()
  })

  it.each(['renovar a vez', 'enviar uma mudança'])('ao %s, percebe que o registro sumiu', async (quando) => {
    await jaNaNuvem('um')
    const casa = computador()
    await casa.abrir()
    nuvem.apagarTudo(EM)
    if (quando === 'enviar uma mudança') {
      casa.registrar('depois')
      await casa.s.enviarJa()
    } else await relogio.avancar(180)
    await assentar()
    expect(casa.aoPerderAVez).toHaveBeenCalledExactlyOnceWith(null, quando === 'enviar uma mudança')
    expect(nuvem.registro()).toBeNull()
  })
})
