// Um banco por concurso, guardado inteiro no navegador (desenho da versão web, 4.2).
import { abrirBancoWasm, carregarSqlite, lerConfig, registrarBateria, salvarConfig, type Banco, type Edital, type Perfil } from '@pf/database/web'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import edital from '../../../packages/database/test/edital-teste.json'
import { abrirGerenciadorWeb, ConcursoEstragado, escolherConcurso, recomecarConcurso, type GerenciadorWeb } from '../src/worker/perfis-web'
import { armazemFalso } from './apoio/armazem-falso'

const AGORA = '2026-12-14T13:00:00.000Z'
const E = edital as Edital
const motor = await carregarSqlite()
const ESTRAGADO = new Uint8Array(4096).fill(7)

let guardado: Map<string, Uint8Array>
let armazem: ReturnType<typeof armazemFalso>
let aoReabrir: ReturnType<typeof vi.fn<() => void>>
const abertos: GerenciadorWeb[] = []

beforeEach(() => {
  guardado = new Map()
  armazem = armazemFalso(guardado)
  aoReabrir = vi.fn()
})
afterEach(() => {
  for (const g of abertos.splice(0)) g.fechar()
})

const perfilDeTeste = (id: string, formato: 'ce' | 'me'): Perfil => ({ id, ordem: 1, instituicao: id, sigla: id, cargo: id, cargoCompleto: id, banca: null, formato })
const PERFIS_DE_TESTE = [perfilDeTeste('pf-agente', 'ce'), perfilDeTeste('prf', 'me')]
const opcoes = () => ({ conta: 'local', armazem, motor, editais: { 'pf-agente': E, prf: E }, perfis: PERFIS_DE_TESTE, agora: () => AGORA })

async function abrir(): Promise<GerenciadorWeb> {
  const g = await abrirGerenciadorWeb({ ...opcoes(), aoReabrir })
  abertos.push(g)
  return g
}

const bateria = (b: Banco, certas: number, em = AGORA) =>
  registrarBateria(
    b,
    { disciplinaId: 'portugues', certas, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 30, source: 'manual', iniciadaEm: em },
    em
  )
const baterias = (g: GerenciadorWeb) => (g.ativo().banco.raw.prepare('select correct as c from study_sessions order by correct').all() as { c: number }[]).map((r) => r.c)
const registro = () => JSON.parse(new TextDecoder().decode(guardado.get('local/perfis')))
const falharUmaVez = (nome: string) => vi.mocked(armazem.gravar).mockRejectedValueOnce(new DOMException('sem espaço', nome))

/** PF e PRF criados, com o PRF estragado e como último usado. */
async function comPrfEstragado(): Promise<void> {
  const g = await abrir()
  await bateria(g.ativo().banco, 17)
  await salvarConfig(g.ativo().banco, { nome: 'Fulano', tema: 'claro' })
  await g.trocar('prf')
  g.fechar()
  guardado.set('local/prf', ESTRAGADO.slice())
}

describe('salvar', () => {
  it('abre o PF na primeira vez e já o deixa guardado', async () => {
    const g = await abrir()
    expect(g.ativo().id).toBe('pf-agente')
    expect([...guardado.keys()].sort()).toEqual(['local/perfis', 'local/pf-agente', 'local/pf-agente/nuvem'])
    expect(registro()).toEqual({ ultimo: 'pf-agente', criados: ['pf-agente'] })
  })

  it('reabre com o que foi salvo', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    expect(await g.salvar(true)).toBe(true)
    g.fechar()
    expect(baterias(await abrir())).toEqual([17])
  })

  it('não grava quando nada mudou', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    await g.salvar(true)
    vi.mocked(armazem.gravar).mockClear()
    expect(await g.salvar(true)).toBe(false)
    expect(armazem.gravar).not.toHaveBeenCalled()
  })

  it('falha ao salvar desfaz e avisa', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    falharUmaVez('QuotaExceededError')
    await expect(g.salvar(true)).rejects.toThrow('Não consegui salvar neste navegador: o espaço acabou. A última alteração não foi registrada.')
    expect(aoReabrir).toHaveBeenCalledTimes(1)
    expect(baterias(g)).toEqual([])
    // desfeito, não há o que salvar; registrar de novo deixa uma só
    expect(await g.salvar(true)).toBe(false)
    await bateria(g.ativo().banco, 17)
    expect(await g.salvar(true)).toBe(true)
    g.fechar()
    expect(baterias(await abrir())).toEqual([17])
  })

  it('ao avisar que reabriu, o banco ativo já é o novo', async () => {
    const g = await abrir()
    const antigo = g.ativo().banco
    let visto: Banco | null = null
    aoReabrir.mockImplementation(() => void (visto = g.ativo().banco))
    await bateria(antigo, 17)
    falharUmaVez('QuotaExceededError')
    await expect(g.salvar(true)).rejects.toThrow()
    expect(visto).toBe(g.ativo().banco)
    expect(visto).not.toBe(antigo)
    expect(antigo.raw.isOpen).toBe(false)
  })

  it('a falha volta ao último salvamento, não ao começo', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    await g.salvar(true)
    await bateria(g.ativo().banco, 5)
    falharUmaVez('QuotaExceededError')
    await expect(g.salvar(true)).rejects.toThrow()
    expect(baterias(g)).toEqual([17])
  })

  it('outra falha não fala em espaço', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    falharUmaVez('UnknownError')
    await expect(g.salvar(true)).rejects.toThrow('Não consegui salvar neste navegador. A última alteração não foi registrada.')
  })

  it('sem espaço para abrir, diz isso e não fala em alteração', async () => {
    falharUmaVez('QuotaExceededError')
    await expect(abrir()).rejects.toThrow(/^Não consegui salvar neste navegador: o espaço acabou\.$/)
  })
})

describe('troca de concurso', () => {
  it('troca de concurso guarda os dois e leva as preferências', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    await salvarConfig(g.ativo().banco, { tema: 'claro', nome: 'Fulano' })
    expect(await g.trocar('prf')).toBe(true)
    expect(g.ativo().id).toBe('prf')
    expect(baterias(g)).toEqual([])
    expect(await lerConfig(g.ativo().banco)).toMatchObject({ tema: 'claro', nome: 'Fulano', formatoPadrao: 'me' })
    await bateria(g.ativo().banco, 5)
    await g.salvar(true)
    g.fechar()

    const outro = await abrir()
    expect(outro.ativo().id).toBe('prf')
    expect(baterias(outro)).toEqual([5])
    await outro.trocar('pf-agente')
    expect(baterias(outro)).toEqual([17])
  })

  it('trocar para o mesmo concurso não faz nada, e concurso sem edital é recusado', async () => {
    const g = await abrir()
    expect(await g.trocar('pf-agente')).toBe(false)
    await expect(g.trocar('pc-pr')).rejects.toThrow('Este concurso ainda não tem edital no app.')
    expect(g.ativo().id).toBe('pf-agente')
  })

  it('troca que não consegue salvar mantém o concurso atual', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    await g.salvar(true)
    falharUmaVez('QuotaExceededError') // sem alteração pendente, a primeira gravação é a do concurso novo
    await expect(g.trocar('prf')).rejects.toThrow('Não consegui salvar neste navegador: o espaço acabou.')
    expect(g.ativo().id).toBe('pf-agente')
    expect(baterias(g)).toEqual([17])
    expect(aoReabrir).not.toHaveBeenCalled()
    expect(registro().ultimo).toBe('pf-agente')
    expect(await g.trocar('prf')).toBe(true)
  })

  it('volta para o PF se o último concurso não tiver edital ou o registro estiver estragado', async () => {
    await escolherConcurso(armazem, 'local', 'sem-edital')
    expect((await abrir()).ativo().id).toBe('pf-agente')
    guardado.set('local/perfis', new TextEncoder().encode('{ estragado'))
    expect((await abrir()).ativo().id).toBe('pf-agente')
  })
})

describe('todos os concursos', () => {
  it('medidas somam todos os concursos criados', async () => {
    const g = await abrir()
    expect(await g.medidas()).toHaveLength(1)
    await bateria(g.ativo().banco, 17)
    await g.trocar('prf')
    await bateria(g.ativo().banco, 5)
    const medidas = await g.medidas()
    expect(medidas).toHaveLength(2)
    expect(medidas.map((m) => m.questoes).sort((a, b) => a - b)).toEqual([5, 17])
  })

  it('diasDeEstudo conta o aberto e os guardados; de concurso nunca aberto é 0', async () => {
    const g = await abrir()
    expect(await g.diasDeEstudo('prf')).toBe(0)
    await bateria(g.ativo().banco, 17)
    await bateria(g.ativo().banco, 5, '2026-12-13T13:00:00.000Z')
    expect(await g.diasDeEstudo('pf-agente')).toBe(2)
    await g.trocar('prf')
    expect(await g.diasDeEstudo('pf-agente')).toBe(2)
  })

  it('registro perdido não some com os outros concursos das medidas', async () => {
    const g = await abrir()
    await g.trocar('prf')
    g.fechar()
    guardado.delete('local/perfis')
    expect(await (await abrir()).medidas()).toHaveLength(2)
  })
})

describe('concurso estragado', () => {
  it('concurso estragado não afeta os outros', async () => {
    await comPrfEstragado()
    const pf = guardado.get('local/pf-agente')!.slice()
    const erro = await abrir().catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ConcursoEstragado)
    expect((erro as ConcursoEstragado).perfil).toBe('prf')
    expect(guardado.get('local/prf')).toEqual(ESTRAGADO)

    await recomecarConcurso(opcoes(), 'prf')
    const g = await abrir()
    expect(g.ativo().id).toBe('prf')
    expect(baterias(g)).toEqual([])
    expect(guardado.get('local/pf-agente')).toEqual(pf)
  })

  it('recomeçar não apaga o nome e o tema dos outros concursos', async () => {
    await comPrfEstragado()
    await recomecarConcurso(opcoes(), 'prf')
    const g = await abrir()
    expect(await lerConfig(g.ativo().banco)).toMatchObject({ nome: 'Fulano', tema: 'claro' })
    await g.trocar('pf-agente')
    expect(await lerConfig(g.ativo().banco)).toMatchObject({ nome: 'Fulano', tema: 'claro' })
  })

  it('banco que abre mas não aceita as migrações também é estragado', async () => {
    await comPrfEstragado()
    const b = abrirBancoWasm(motor)
    b.raw.exec('create table settings (outra integer)')
    guardado.set('local/prf', await b.exportar())
    b.fechar()
    await expect(abrir()).rejects.toBeInstanceOf(ConcursoEstragado)
  })

  it('abrir outro concurso deixa o estragado como está', async () => {
    await comPrfEstragado()
    await escolherConcurso(armazem, 'local', 'pf-agente')
    expect(registro().criados).toContain('prf')
    const g = await abrir()
    expect(g.ativo().id).toBe('pf-agente')
    expect(baterias(g)).toEqual([17])
    expect(guardado.get('local/prf')).toEqual(ESTRAGADO)
  })

  it('concurso estragado não derruba os outros', async () => {
    await comPrfEstragado()
    await escolherConcurso(armazem, 'local', 'pf-agente')
    const g = await abrir()
    expect(await g.medidas()).toHaveLength(1)
    expect(await g.diasDeEstudo('prf')).toBe(0)
  })

  it('trocar para um concurso estragado salva o atual e lança ConcursoEstragado', async () => {
    await comPrfEstragado()
    await escolherConcurso(armazem, 'local', 'pf-agente')
    const g = await abrir()
    await bateria(g.ativo().banco, 5)
    await expect(g.trocar('prf')).rejects.toBeInstanceOf(ConcursoEstragado)
    expect(registro().ultimo).toBe('prf')
    g.fechar()
    await expect(abrir()).rejects.toBeInstanceOf(ConcursoEstragado)
    await escolherConcurso(armazem, 'local', 'pf-agente')
    expect(baterias(await abrir())).toEqual([5, 17])
  })
})
