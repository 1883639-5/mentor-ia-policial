// EX-232: errar na Arena não mexe em nada do desempenho em questões.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  falsoDominioDaBateria,
  gerarAvaliacaoPendente,
  gerarMetaSemanal,
  gravarBaralho,
  idDoCard,
  lancarSimulado,
  lerAvaliacao,
  listarAlertas,
  listarMudancasNivel,
  listarReforcosAbertos,
  migrar,
  painelBenchmark,
  painelDesempenho,
  progressoEdital,
  projecaoRecente,
  reforcoDaBateria,
  refazerAvaliacao,
  registrarBateria,
  responderCard,
  resumoArena,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  salvarNotaCorte,
  type Banco,
  type Edital
} from '../src/index'
import { pacote } from './apoio/baralho'

const INF = 'informatica'
const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: ['inf-1', 'inf-2'].map((id, i) => ({ id, disciplina: INF, numero: `${i + 1}`, titulo: id, incidencia: 'alta' as const }))
}
const em = (dia: number) => new Date(Date.UTC(2026, 10, 30 + dia, 21)).toISOString()
const SEGUNDA = '2026-12-14T13:00:00.000Z'
const HOJE = '2026-12-14'

let b: Banco
beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, { ...Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])), [INF]: 4 })
  await salvarDisponibilidade(b, [120, 120, 120, 120, 120, 120, 120])
  await salvarConfig(b, { diasCronograma: 14, inicioUso: '2026-11-30' })
  await gerarMetaSemanal(b, new Date(Date.UTC(2026, 10, 30, 11)).toISOString())
  for (const dia of [0, 2]) await bateria(dia)
  await lancarSimulado(b, { titulo: 'S', data: '2026-12-05', duracaoMin: 90, linhas: EDITAL.disciplinas.map((d) => ({ disciplinaId: d.id, certas: 3, erradas: 1, brancos: 1 })) }, em(5))
  await salvarNotaCorte(b, { ano: 2021, cargo: 'Agente', notaLiquida: 60 }, em(5))
  await gravarBaralho(b, { id: 'bar', pacote: pacote({ Redes: 30 }), ligacoes: [{ caminho: 'Curso > Redes', disciplinaId: INF, topicos: ['inf-1'] }] }, em(0))
})
afterEach(() => b.fechar())

const bateria = (dia: number, certas = 16) =>
  registrarBateria(b, { disciplinaId: INF, topicoId: 'inf-1', certas, erradas: 20 - certas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 20 - certas }, duracaoMin: 45 }, em(dia))

/** 30 respostas erradas no assunto da matéria mais bem avaliada, num dia que já tinha estudo. */
async function errarNaArena(quando = em(2)) {
  const pacotes = new Map([['bar', pacote({ Redes: 30 })]])
  for (let i = 1; i <= 30; i++) await responderCard(b, { cardId: idDoCard('bar', `redes${i}`), resposta: 'E', elapsedMs: 60_000 }, quando, pacotes)
  expect(await resumoArena(b, quando)).toMatchObject({ revisadosHoje: 30, acertosHoje: 0 })
}
async function naoMuda(medir: () => unknown) {
  const antes = await medir()
  expect(antes).toBeTruthy()
  await errarNaArena()
  expect(await medir()).toEqual(antes)
}

describe('EX-232: o que as respostas da Arena não alteram', () => {
  it('EX-232: reforços', async () => {
    const s = await bateria(2, 8)
    await reforcoDaBateria(b, s.id, em(2))
    expect(await listarReforcosAbertos(b, em(2))).not.toEqual([])
    await naoMuda(async () => [await listarReforcosAbertos(b, em(2)), await listarAlertas(b)])
    const outra = await bateria(4, 20) // boa: os 30 erros da Arena não podem pedir reforço por ela
    expect(await reforcoDaBateria(b, outra.id, em(4))).toBeNull()
  })

  it('EX-232: Falso Domínio', async () => {
    await bateria(3, 20)
    await errarNaArena(em(3))
    const s = await bateria(4, 20) // duas boas seguidas: os erros da Arena não podem ter virado bateria ruim no meio
    expect(await falsoDominioDaBateria(b, s.id, em(4))).toBeNull()
    expect(await listarMudancasNivel(b)).toEqual([])
    expect(b.raw.prepare('select nivel_declarado as d, nivel_efetivo as e from disciplines where id = ?').get(INF)).toMatchObject({ d: 4, e: 4 })
  })

  it('EX-232: nota projetada', () => naoMuda(async () => [await projecaoRecente(b, HOJE), await painelBenchmark(b, SEGUNDA)]))

  it('EX-232: aproveitamento por matéria e por tópico', () => naoMuda(() => painelDesempenho(b, SEGUNDA)))

  it('EX-232: porcentagem do edital', () => naoMuda(() => progressoEdital(b)))

  it('EX-232: avaliação do Coruja', async () => {
    const id = (await gerarAvaliacaoPendente(b, SEGUNDA))!
    await naoMuda(async () => {
      await refazerAvaliacao(b, id, SEGUNDA)
      return lerAvaliacao(b, id)!.avaliacao
    })
  })
})
