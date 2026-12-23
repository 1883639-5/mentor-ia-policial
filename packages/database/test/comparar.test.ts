// O que só existe em um de dois bancos do mesmo concurso (SPEC 6.28; desenho da nuvem, 5.4).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  criarPagina,
  editarErro,
  excluirPagina,
  lancarSimulado,
  marcarRevisoes,
  migrar,
  registrarBateria,
  registrarErro,
  registrarTempo,
  soDesteLado,
  type Banco,
  type Edital
} from '../src/index'

const AGORA = '2026-12-21T23:30:00.000Z'
const mais = (min: number) => new Date(Date.parse(AGORA) + min * 60_000).toISOString()
const NADA = { estudos: [], flashcards: 0, erros: 0, bizus: [], revisoes: 0 }

let a: Banco
let b: Banco
beforeEach(async () => {
  a = abrirBanco(':memory:')
  migrar(a.raw)
  await aplicarSeed(a, edital as Edital)
  const ins = a.raw.prepare('insert into topics (id, discipline_id, ordem, titulo) values (?, ?, ?, ?)')
  ins.run('pt-crase', 'portugues', 1, 'Crase')
  ins.run('pt-regencia', 'portugues', 2, 'Regência')
})
afterEach(() => {
  a.fechar()
  b?.fechar()
})

/** `b` passa a ser uma cópia exata de `a`, como a que desceu da nuvem. */
function separar(): void {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  b.raw.exec('pragma foreign_keys = off')
  const tabelas = a.raw.prepare("select name as n from sqlite_master where type = 'table' and name not like 'sqlite_%' and sql not like '%virtual%' and name not like '%_fts%'").all() as { n: string }[]
  for (const { n } of tabelas) {
    b.raw.exec(`delete from "${n}"`)
    for (const l of a.raw.prepare(`select * from "${n}"`).all() as Record<string, unknown>[]) {
      const cols = Object.keys(l)
      b.raw.prepare(`insert into "${n}" (${cols.map((c) => `"${c}"`).join(',')}) values (${cols.map(() => '?').join(',')})`).run(...Object.values(l))
    }
  }
  b.raw.exec('pragma foreign_keys = on')
}
const lados = () => [soDesteLado(a.raw, b.raw), soDesteLado(b.raw, a.raw)]

const bateria = (p: Partial<Parameters<typeof registrarBateria>[1]> = {}): Parameters<typeof registrarBateria>[1] => ({
  disciplinaId: 'portugues',
  certas: 14,
  erradas: 4,
  brancos: 2,
  revisouAntes: false,
  gabarito: 'ao_final',
  causas: { desconhecimento: 4 },
  duracaoMin: 30,
  formato: 'ce',
  ...p
})
const erro = { disciplinaId: 'portugues', topicoId: 'pt-crase', motivo: 'confundi' as const, enunciado: 'Há crase antes de palavra masculina.', respostaCerta: 'E', anotacao: null }

describe('o que só existe em cada lado', () => {
  it('bancos iguais: nada dos dois lados', async () => {
    await registrarBateria(a, bateria(), AGORA)
    await registrarErro(a, erro, AGORA)
    await criarPagina(a, 'pt-crase', {}, AGORA)
    separar()
    expect(lados()).toEqual([NADA, NADA])
  })

  it('bateria só em um lado aparece com a matéria e o total de questões', async () => {
    separar()
    await registrarBateria(a, bateria({ iniciadaEm: AGORA }), mais(30))
    const linha = { em: AGORA, titulo: 'Português', tipo: 'bateria', questoes: 20, minutos: 30, tipoDeEstudo: 'questoes' }
    expect(lados()).toEqual([{ ...NADA, estudos: [linha] }, NADA])
  })

  it('simulado de três matérias vira uma linha', async () => {
    separar()
    const l = (disciplinaId: string) => ({ disciplinaId, certas: 5, erradas: 2, brancos: 1 })
    await lancarSimulado(a, { titulo: 'Simulado 1', data: '2026-12-20', duracaoMin: 90, formato: 'ce', linhas: ['contabilidade', 'portugues', 'informatica'].map(l) }, AGORA)
    expect(lados()).toEqual([
      { ...NADA, estudos: [{ em: '2026-12-20T15:00:00.000Z', titulo: 'Simulado 1', tipo: 'simulado', questoes: 24, minutos: 90, tipoDeEstudo: null }] },
      NADA
    ])
  })

  it('tempo sem placar não tem questões e diz o tipo de estudo', async () => {
    separar()
    await registrarTempo(b, { disciplinaId: 'informatica', duracaoMin: 40, iniciadaEm: AGORA, tipo: 'teoria' }, mais(40))
    expect(lados()).toEqual([NADA, { ...NADA, estudos: [{ em: AGORA, titulo: 'Informática', tipo: 'tempo', questoes: null, minutos: 40, tipoDeEstudo: 'teoria' }] }])
  })

  it('bateria editada em um lado aparece nos dois, cada um com o seu placar', async () => {
    const { id } = await registrarBateria(a, bateria(), AGORA)
    separar()
    a.raw.prepare('update study_sessions set correct = 24 where id = ?').run(id)
    const [aqui, la] = lados()
    expect(aqui!.estudos.map((e) => e.questoes)).toEqual([30])
    expect(la!.estudos.map((e) => e.questoes)).toEqual([20])
  })

  it('o que o app refaz sozinho em uma sessão não conta como diferença', async () => {
    const { id } = await registrarBateria(a, bateria(), AGORA)
    separar()
    a.raw.prepare("update study_sessions set meta_item_id = 'item-novo' where id = ?").run(id)
    expect(lados()).toEqual([NADA, NADA])
  })

  it('a Arena não entra nos estudos; conta os flashcards respondidos', async () => {
    a.raw
      .prepare(
        "insert into arena_cards (id, tipo, discipline_id, frente, gabarito, status, criado_por, chave, fsrs_json, due_at, created_at) values ('c1', 'cebraspe', 'portugues', 'Frente', 'C', 'ativo', 'manual', 'frente', '{}', ?, ?)"
      )
      .run(AGORA, AGORA)
    const revisar = (x: Banco, id: string) => x.raw.prepare('insert into arena_reviews (id, card_id, reviewed_at, dia_estudo, rating, elapsed_ms) values (?, ?, ?, ?, 3, 5000)').run(id, 'c1', AGORA, '2026-12-21')
    revisar(a, 'r0')
    separar()
    for (const id of ['r1', 'r2']) revisar(a, id)
    revisar(b, 'r3')
    a.raw.prepare("insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values ('s1', 'arena', 'portugues', ?, '2026-12-21', 5, ?)").run(AGORA, AGORA)
    expect(lados()).toEqual([{ ...NADA, flashcards: 2 }, { ...NADA, flashcards: 1 }])
  })

  it('erro anotado só em um lado, e erro editado nos dois', async () => {
    const { id } = await registrarErro(a, erro, AGORA)
    separar()
    await registrarErro(a, { ...erro, enunciado: 'Outro erro.' }, mais(1))
    expect(lados()).toEqual([{ ...NADA, erros: 1 }, NADA])
    await editarErro(b, id, { ...erro, anotacao: 'Revisar.' })
    expect(lados()).toEqual([{ ...NADA, erros: 2 }, { ...NADA, erros: 1 }])
  })

  it('Bizu alterado aparece no lado que mexeu por último, ou no único que o tem', async () => {
    const { id } = await criarPagina(a, 'pt-crase', {}, AGORA)
    separar()
    await criarPagina(b, 'pt-crase', {}, mais(5))
    await criarPagina(a, 'pt-regencia', {}, mais(1))
    expect(lados()).toEqual([{ ...NADA, bizus: ['Regência'] }, { ...NADA, bizus: ['Crase'] }])
    await excluirPagina(a, id, mais(6)) // apagado aqui: só existe lá
    expect(lados()[1]!.bizus).toEqual(['Crase'])
  })

  it('estudos do mais novo para o mais antigo', async () => {
    separar()
    for (const [disciplinaId, min] of [['portugues', 0], ['informatica', 60], ['contabilidade', 30]] as const) await registrarBateria(a, bateria({ disciplinaId, iniciadaEm: mais(min) }), mais(90))
    expect(lados()[0]!.estudos.map((e) => e.titulo)).toEqual(['Informática', 'Contabilidade', 'Português'])
  })
})

describe('revisões marcadas na escolha do lado (6.4, 6.28)', () => {
  it('marcada, movida ou mudada de um lado só: conta no lado que tem a versão diferente', async () => {
    const { id } = await registrarTempo(a, { disciplinaId: 'portugues', tipo: 'teoria', duracaoMin: 30, iniciadaEm: AGORA }, AGORA)
    separar()
    await marcarRevisoes(a, { sessaoId: id, pedido: { datas: ['2026-12-23', '2027-01-20'], minutos: 20 } }, AGORA)
    expect(lados().map((l) => l.revisoes)).toEqual([2, 0])
  })
  it('a movida aparece nos dois lados', async () => {
    const { id } = await registrarTempo(a, { disciplinaId: 'portugues', tipo: 'teoria', duracaoMin: 30, iniciadaEm: AGORA }, AGORA)
    await marcarRevisoes(a, { sessaoId: id, pedido: { datas: ['2026-12-23'], minutos: 20 } }, AGORA)
    separar()
    b.raw.exec("update meta_items set scheduled_date = '2026-12-28' where revisao_marcada = 1")
    expect(lados().map((l) => l.revisoes)).toEqual([1, 1])
  })
})
