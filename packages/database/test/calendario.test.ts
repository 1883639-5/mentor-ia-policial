// SPEC 4.4 — leitura do calendário a partir dos cards e das sessões.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { abrirBanco, aplicarSeed, criarPlanejamento, gerarMetaSemanal, lancarSimulado, registrarTempo, lerCalendario, lerCiclo, migrar, registrarBloco, salvarConfig, salvarDisponibilidade, salvarNiveis, type Banco, type Edital } from '../src/index'

let b: Banco
const em = (dia: string, hora = 13) => `${dia}T${String(hora).padStart(2, '0')}:00:00.000Z`
const DOM = '2026-12-20'

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 150, 150])
  await salvarConfig(b, { inicioUso: DOM, arenaMinDia: 30 })
})
afterEach(() => b.fechar())

const primeiroDe = (data: string) => (b.raw.prepare("select id from meta_items where kind = 'activity' and scheduled_date = ? order by day_order").get(data) as { id: string }).id
const entradas = async (de: string, ate: string, agora: string) => (await lerCalendario(b, de, ate, agora)).dias.flatMap((d) => d.entradas.map((e) => ({ data: d.data, ...e })))

describe('4.4 lerCalendario', () => {
  it('card de segunda feito na quarta aparece só na quarta', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const id = primeiroDe('2026-12-21')
    await registrarBloco(b, { itemId: id, minutos: 50, terminou: true, iniciadaEm: em('2026-12-23', 12) }, em('2026-12-23'))
    const dele = async (de: string, ate: string) => (await entradas(de, ate, em('2026-12-23'))).filter((e) => e.itemId === id).map((e) => [e.data, e.situacao, e.previstoMin, e.feitoMin])
    expect(await dele(DOM, '2026-12-26')).toEqual([['2026-12-23', 'feito', 60, 50]])
    expect(await dele('2026-12-21', '2026-12-21')).toEqual([])
    expect(await dele('2026-12-23', '2026-12-23')).toEqual([['2026-12-23', 'feito', 60, 50]])
  })

  it('cabeçalho: cronograma em curso, próximo e o primeiro dia com estudo', async () => {
    expect(await lerCalendario(b, DOM, DOM, em(DOM))).toMatchObject({ hoje: DOM, primeiroDia: DOM, cronograma: null, proximoEm: null })
    await gerarMetaSemanal(b, em(DOM))
    await registrarTempo(b, { disciplinaId: 'portugues', tipo: 'lei_seca', duracaoMin: 35, iniciadaEm: em('2026-11-10') }, em(DOM))
    expect(await lerCalendario(b, DOM, DOM, em(DOM))).toMatchObject({ primeiroDia: '2026-11-10', cronograma: { inicio: DOM, fim: '2026-12-26' }, proximoEm: '2026-12-27' })
    expect(await entradas('2026-11-10', '2026-11-10', em(DOM))).toMatchObject([{ origem: 'avulsa', tipo: 'lei_seca', feitoMin: 35, disciplina: expect.any(String) }])
  })

  it('pendente de ontem: atrasado no atual, não cumprido no encerrado', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const dia = async (agora: string) => new Set((await entradas('2026-12-21', '2026-12-21', agora)).map((e) => e.situacao))
    expect(await dia(em('2026-12-22'))).toEqual(new Set(['atrasado']))
    expect(await dia(em('2026-12-28'))).toEqual(new Set(['nao_cumprido'])) // acabou e ainda não há outro
    await gerarMetaSemanal(b, em('2026-12-28'))
    expect(await dia(em('2026-12-28'))).toEqual(new Set(['nao_cumprido']))
  })

  it('as linhas do mesmo simulado viram uma entrada', async () => {
    const l = (disciplinaId: string) => ({ disciplinaId, certas: 5, erradas: 2, brancos: 1 })
    await lancarSimulado(b, { titulo: 'Simulado 1', data: DOM, duracaoMin: 90, linhas: ['contabilidade', 'portugues', 'informatica'].map(l) }, em(DOM))
    expect((await entradas(DOM, DOM, em(DOM))).filter((e) => e.origem === 'simulado')).toMatchObject([{ titulo: 'Simulado 1', placar: { certas: 15, erradas: 6, brancos: 3 } }])
  })

  it('até 42 dias por leitura', async () => {
    expect((await lerCalendario(b, '2026-11-29', '2027-01-09', em(DOM))).dias).toHaveLength(42)
    await expect(lerCalendario(b, '2026-11-29', '2027-01-10', em(DOM))).rejects.toThrow('42 dias')
    await expect(lerCalendario(b, '2026-12-02', '2026-12-01', em(DOM))).rejects.toThrow('final')
  })

  it('Ciclo de 20 dias projeta até o dia 20, com a matéria em sequência', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['contabilidade', 'portugues', 'informatica'] }, em(DOM))
    expect((await lerCiclo(b, em(DOM)))!.futuro.at(-1)!.data).toBe('2027-01-08')
    const c = await lerCalendario(b, DOM, '2027-01-10', em(DOM))
    const projetados = c.dias.filter((d) => d.entradas.some((e) => e.situacao === 'projecao'))
    expect(projetados.map((d) => d.data).at(-1)).toBe('2027-01-08')
    expect(projetados).toHaveLength(20)
    for (const d of projetados) {
      const ds = d.entradas.map((e) => e.disciplinaId).filter((x, k, t) => x !== t[k - 1])
      expect(new Set(ds).size).toBe(ds.length)
    }
  })
})
