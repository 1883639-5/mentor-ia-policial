// SPEC 6.35: o que fazer com cada concurso de um backup em arquivo.
import { describe, expect, it } from 'vitest'
import { FORMATO_BACKUP, identidadeDoConcurso, lerCabecalhoDoBackup, planejarBackup, type CabecalhoDoBackup, type ConcursoAqui, type ConcursoNoBackup } from '../src/backup'

const RESUMO = { dias: 3, questoes: 40, ate: '2026-12-12' }
const DO_APP = ['pf-agente', 'prf', 'pcpr-delegado', 'pmpr-cadete']

const noBackup = (id: string, cargo?: string): ConcursoNoBackup => ({
  id,
  nome: cargo ?? id,
  identidade: cargo === undefined ? null : identidadeDoConcurso(cargo, 'Prefeitura'),
  resumo: RESUMO,
  tamanho: 10,
  sha256: 'a'.repeat(64)
})
const daqui = (id: string, cargo?: string): ConcursoAqui => ({ id, nome: cargo ?? id, identidade: cargo === undefined ? null : identidadeDoConcurso(cargo, 'Prefeitura'), resumo: RESUMO })
const cabecalho = (...concursos: ConcursoNoBackup[]): CabecalhoDoBackup => ({ formato: FORMATO_BACKUP, versao: '1.11.0', feitoEm: '2026-12-12T23:10:00.000Z', conta: 'abc', concursos })
const planejar = (arquivo: ConcursoNoBackup[], aqui: ConcursoAqui[], livres: string[] = []) => planejarBackup({ cabecalho: cabecalho(...arquivo), aqui, doApp: DO_APP, livres })
const destinos = (p: ReturnType<typeof planejar>) => p.linhas.map((l) => l.destino)

describe('EX-215', () => {
  it('o concurso que não está no arquivo fica como está', () => {
    const p = planejar([noBackup('pf-agente'), noBackup('prf')], [daqui('pf-agente'), daqui('prf'), daqui('pcpr-delegado')])
    expect(destinos(p)).toEqual(['pf-agente', 'prf'])
    expect(p.linhas.every((l) => l.estaAqui && l.motivo === null)).toBe(true)
    expect(p.ficam).toEqual(['pcpr-delegado'])
  })

  it('o do app que ainda não foi aberto aqui entra, sem nada a trocar', () => {
    expect(planejar([noBackup('prf')], []).linhas).toMatchObject([{ destino: 'prf', estaAqui: false, agora: null, motivo: null }])
  })
})

describe('EX-216', () => {
  it('o mesmo cargo e instituição em outra vaga: troca o que existe', () => {
    const p = planejar([noBackup('meu-1', 'Guarda  municipal')], [daqui('meu-1', 'Outro'), daqui('meu-3', 'GUARDA MUNICIPAL')], ['meu-2'])
    expect(p.linhas).toMatchObject([{ id: 'meu-1', destino: 'meu-3', estaAqui: true }])
    expect(p.ficam).toEqual(['Outro'])
  })

  it('diferente: a primeira vaga livre; sem vaga, não pode ser marcado', () => {
    const p = planejar([noBackup('meu-1', 'A'), noBackup('meu-2', 'B')], [daqui('meu-1', 'Outro')], ['meu-4'])
    expect(p.linhas).toMatchObject([
      { destino: 'meu-4', motivo: null, estaAqui: false },
      { destino: null, motivo: 'sem-vaga', estaAqui: false }
    ])
  })

  it('dois com o mesmo nome: cada um acha o seu, primeiro o da mesma vaga', () => {
    const p = planejar([noBackup('meu-1', 'A'), noBackup('meu-2', 'A')], [daqui('meu-2', 'A'), daqui('meu-5', 'A')], ['meu-3'])
    expect(destinos(p)).toEqual(['meu-5', 'meu-2'])
  })

  it('concurso que este app não tem não entra', () => {
    expect(planejar([noBackup('sumiu')], []).linhas).toMatchObject([{ destino: null, motivo: 'desconhecido' }])
  })
})

describe('EX-217', () => {
  const bom = cabecalho(noBackup('prf'))
  it('de versão anterior ou igual: serve', () => {
    expect(lerCabecalhoDoBackup(bom, '1.11.0')).toEqual(bom)
    expect(lerCabecalhoDoBackup(bom, '1.12.0')).toEqual(bom)
  })
  it('de versão mais nova do app, ou de outro formato: não serve', () => {
    expect(lerCabecalhoDoBackup(bom, '1.10.9')).toBe('versao-nova')
    expect(lerCabecalhoDoBackup({ formato: FORMATO_BACKUP + 1 }, '1.11.0')).toBe('versao-nova')
  })
  it('o que não é um cabeçalho não passa', () => {
    for (const x of [null, 3, {}, { ...bom, concursos: 'x' }, { ...bom, concursos: [] }, { ...bom, feitoEm: 'ontem' }, { ...bom, concursos: [{ ...bom.concursos[0], tamanho: -1 }] }, { ...bom, concursos: [bom.concursos[0], bom.concursos[0]] }])
      expect(lerCabecalhoDoBackup(x, '1.11.0')).toBeNull()
  })
})
