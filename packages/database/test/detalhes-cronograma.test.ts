// SPEC 6.41 — a leitura da janela Detalhes do cronograma.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco, aplicarSeed, criarPlanejamento, gerarMetaSemanal, lerDetalhesCronograma, lerSemanaCompleta, migrar, painelTipos, registrarBateria, registrarTempo, salvarConfig, salvarDisponibilidade, salvarNiveis, type Banco, type Edital
} from '../src/index'

const AGORA = '2026-12-14T23:00:00.000Z' // segunda, 20:00 em São Paulo
const CONT = 'contabilidade'
let b: Banco

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [120, 120, 120, 120, 120, 120, 120])
  await salvarConfig(b, { inicioUso: '2026-12-10' })
})
afterEach(() => b.fechar())

const planejar = (modo: 'cronograma' | 'ciclo', conteudo: 'mentor' | 'livre') => criarPlanejamento(b, { modo, conteudo, disciplinas: [CONT, 'informatica'], blocoMin: 60, maxMateriasDia: 2, dias: 10 }, '2026-12-12T12:00:00.000Z')
const estudar = (disciplinaId: string, min: number, iniciadaEm = '2026-12-14T18:00:00.000Z') => registrarTempo(b, { disciplinaId, duracaoMin: min, iniciadaEm, tipo: 'teoria' }, AGORA)
const totalDoPainel = async () => (await painelTipos(b, 'cronograma', AGORA)).totalMin
const soma = (xs: number[]) => xs.reduce((a, x) => a + x, 0)

describe('SPEC 6.41: detalhes do cronograma', () => {
  it('Por dia: modelo, datas, proporção e o mesmo total de Painéis', async () => {
    await planejar('cronograma', 'livre')
    await estudar(CONT, 30)
    const d = await lerDetalhesCronograma(b, AGORA)
    expect(d).toMatchObject({ modo: 'cronograma', conteudo: 'livre', criadoEm: '2026-12-12', inicio: '2026-12-12', fim: '2026-12-21', hoje: '2026-12-14', blocoMin: 60, maxMateriasDia: 2, semanaMin: 840, horariosFixos: false, volta: null })
    expect(d.linhas.map((l) => l.id).sort()).toEqual([CONT, 'informatica'])
    expect(soma(d.linhas.map((l) => l.pct))).toBe(100)
    expect(d.estudadoMin).toBe(30)
    expect(d.estudadoMin).toBe(await totalDoPainel())
    const s = await lerSemanaCompleta(b, AGORA)
    expect(d.programado!.totalMin).toBe(soma(s.itens.filter((i) => i.kind !== 'deepening').map((i) => i.duracaoMin)))
    expect(d.emEspera.length).toBeGreaterThan(0)
  })

  it('matéria em espera vai para Outros estudos, e o total continua igual ao de Painéis', async () => {
    await planejar('cronograma', 'livre')
    await estudar('direito-penal', 45)
    await registrarBateria(b, { disciplinaId: CONT, certas: 8, erradas: 2, brancos: 0, revisouAntes: true, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: 20 }, AGORA)
    const d = await lerDetalhesCronograma(b, AGORA)
    expect(d.outrosMin).toBe(45)
    expect(d.estudadoMin).toBe(await totalDoPainel())
  })

  it('o que foi estudado antes do começo do cronograma não conta', async () => {
    await planejar('cronograma', 'livre')
    await estudar(CONT, 30, '2026-12-11T18:00:00.000Z')
    expect((await lerDetalhesCronograma(b, AGORA)).estudadoMin).toBe(0)
  })

  it('Ciclo: a volta no lugar do programado', async () => {
    await planejar('ciclo', 'mentor')
    const d = await lerDetalhesCronograma(b, AGORA)
    const c = (await lerSemanaCompleta(b, AGORA)).ciclo!
    expect(d.programado).toBeNull()
    expect(d.volta).toMatchObject({ numero: c.volta, sessoes: c.sequencia.length, sessoesFeitas: 0, ordemDaPessoa: false, totalMin: soma(c.resumo.map((r) => r.previstoMin)) })
    expect(d.previstoMin).toBe(d.volta!.totalMin)
  })

  it('EX-321: sem planejamento criado, o padrão do app, com todas as matérias', async () => {
    await gerarMetaSemanal(b, AGORA)
    const d = await lerDetalhesCronograma(b, AGORA)
    expect(d).toMatchObject({ modo: 'cronograma', conteudo: 'mentor', criadoEm: null, maxMateriasDia: null, emEspera: [] })
  })
})
