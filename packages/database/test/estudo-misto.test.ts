import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  falsoDominioDaBateria,
  migrar,
  registrarEstudoMisto,
  registrarTempo,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital,
  type EntradaEstudoMisto
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T23:00:00.000Z' // segunda, 20:00 em São Paulo
const HOJE = '2026-12-14'
const CONT = 'contabilidade'

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [240, 240, 240, 240, 240, 240, 240])
  await salvarConfig(b, { inicioUso: '2026-12-10' })
})
afterEach(() => b.fechar())

const entrada = (mais: Partial<EntradaEstudoMisto> = {}): EntradaEstudoMisto => ({
  disciplinaId: CONT,
  teoriaMin: 60,
  duracaoMin: 30,
  certas: 24,
  erradas: 5,
  brancos: 1,
  revisouAntes: true,
  gabarito: 'ao_final',
  causas: { desconhecimento: 5 },
  ...mais
})

type Sessao = { id: string; tipo: string | null; duration_min: number; started_at: string; dia_estudo: string; correct: number | null; wrong: number | null; blank: number | null; note: string | null; page_count: number | null; topic_id: string | null; source: string }
// teoria primeiro
const sessoes = () => (b.raw.prepare('select * from study_sessions order by tipo desc').all() as Sessao[]).map((s) => ({ ...s }))

describe('6.42 estudo misto no banco', () => {
  it('EX-338 grava Teoria com o tempo dela e Questões com o tempo e o placar; o total do dia não conta duas vezes', async () => {
    const r = await registrarEstudoMisto(b, entrada(), AGORA)
    const s = sessoes()
    expect(s.map((x) => [x.tipo, x.duration_min, x.correct, x.wrong, x.blank])).toEqual([
      ['teoria', 60, null, null, null],
      ['questoes', 30, 24, 5, 1]
    ])
    expect(r.id).toBe(s[1]!.id)
    expect(r.teoriaId).toBe(s[0]!.id)
    expect(r.resultado.N).toBe(30)
    expect(s[0]!.started_at).toBe(s[1]!.started_at)
    expect(s[0]!.started_at).toBe('2026-12-14T21:30:00.000Z') // agora menos os 90 min
    expect(b.raw.prepare('select sum(duration_min) as m from study_sessions where dia_estudo = ?').get(HOJE)).toMatchObject({ m: 90 })
  })

  it('EX-346 estudo começado às 23:40 fica inteiro no dia em que começou', async () => {
    await registrarEstudoMisto(b, entrada({ teoriaMin: 40, duracaoMin: 20, iniciadaEm: '2026-12-15T02:40:00.000Z' }), '2026-12-15T04:00:00.000Z')
    expect(sessoes().map((s) => s.dia_estudo)).toEqual([HOJE, HOJE])
  })

  it('EX-349 se as questões falham, a teoria também não fica gravada', async () => {
    b.raw.exec("create trigger falha before insert on study_sessions when new.tipo = 'questoes' begin select raise(abort, 'falha'); end")
    await expect(registrarEstudoMisto(b, entrada(), AGORA)).rejects.toThrow()
    expect(sessoes()).toEqual([])
  })

  it('EX-350 no nível 3, duas baterias mistas abaixo da régua com "Revisei antes" não rebaixam', async () => {
    const fraca = { certas: 8, erradas: 7, brancos: 0, causas: { desconhecimento: 7 } }
    await registrarEstudoMisto(b, entrada(fraca), '2026-12-14T15:00:00.000Z')
    const s2 = await registrarEstudoMisto(b, entrada(fraca), AGORA)
    expect(await falsoDominioDaBateria(b, s2.id, AGORA)).toBeNull()
    expect(b.raw.prepare('select nivel_efetivo as n from disciplines where id = ?').get(CONT)).toMatchObject({ n: 3 })
  })

  it('revisões ficam na bateria; páginas e observação, na teoria', async () => {
    const r = await registrarEstudoMisto(
      b,
      entrada({ revisoes: { datas: ['2026-12-20'], minutos: 20 }, anotacao: { paginaDe: 1, paginaAte: 10, paginas: null, observacao: 'aula 3' } }),
      AGORA
    )
    expect((b.raw.prepare('select origem_session_id as s from meta_items where revisao_marcada = 1').all() as { s: string }[]).map((x) => x.s)).toEqual([r.id])
    const [teoria, questoes] = sessoes()
    expect([teoria!.note, teoria!.page_count]).toEqual(['aula 3', 10])
    expect([questoes!.note, questoes!.page_count]).toEqual([null, null])
  })

  it('recusa teoria ou questões sem tempo, sem gravar nada', async () => {
    await expect(registrarEstudoMisto(b, entrada({ teoriaMin: 0 }), AGORA)).rejects.toThrow('1 min')
    await expect(registrarEstudoMisto(b, entrada({ duracaoMin: 0 }), AGORA)).rejects.toThrow('1 min')
    expect(sessoes()).toEqual([])
  })

  it('EX-348 lançar só a teoria grava um registro, sem bateria', async () => {
    await registrarTempo(b, { disciplinaId: CONT, duracaoMin: 50, iniciadaEm: '2026-12-14T18:00:00.000Z', tipo: 'teoria', source: 'manual' }, AGORA)
    expect(sessoes().map((s) => [s.tipo, s.duration_min, s.correct])).toEqual([['teoria', 50, null]])
  })
})
