import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  criarPlanejamento,
  encerrarEComecar,
  gerarMetaSemanal,
  resumoMentor,
  registrarBloco,
  gerarAvaliacaoPendente,
  lerAvaliacao,
  listarAvaliacoes,
  marcarAvaliacaoLida,
  migrar,
  porNaSemana,
  refazerAvaliacao,
  registrarBateria,
  registrarTempo,
  salvarConfig,
  salvarDisponibilidade,
  type Banco,
  type Edital
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'inf-1', disciplina: 'informatica', numero: '1', titulo: 'Noções de SO', incidencia: 'alta' },
    { id: 'inf-2', disciplina: 'informatica', numero: '2', titulo: 'Redes', incidencia: 'media' },
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração', incidencia: 'alta' }
  ]
}

let b: Banco
// cronograma de 14 dias, 30/11–13/12; a avaliação sai na segunda 14/12
const SEGUNDA = '2026-12-14T13:00:00.000Z'
const em = (dia: number, hora = 18) => new Date(Date.UTC(2026, 10, 30 + dia, hora + 3)).toISOString()
const semCausas = { desconhecimento: 0, esquecimento: 0, confusao_conceitual: 0, interpretacao: 0, falta_atencao: 0, falta_tempo: 0 }

const bateria = (dia: number, certas: number, erradas: number, causa: keyof typeof semCausas, topicoId = 'inf-1') =>
  registrarBateria(
    b,
    { disciplinaId: topicoId.startsWith('inf') ? 'informatica' : 'contabilidade', topicoId, certas, erradas, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { ...semCausas, [causa]: erradas }, duracaoMin: 45, iniciadaEm: em(dia), source: 'manual' },
    em(dia)
  )

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarDisponibilidade(b, [120, 120, 120, 120, 120, 0, 0])
  await salvarConfig(b, { diasCronograma: 14 })
})

const cronograma = (dia = 0) => gerarMetaSemanal(b, em(dia, 8))
afterEach(() => b.fechar())

async function quinzenaRuim() {
  await cronograma()
  await bateria(0, 14, 8, 'falta_atencao')
  await bateria(2, 5, 5, 'falta_atencao')
  await registrarTempo(b, { disciplinaId: 'contabilidade', duracaoMin: 60, iniciadaEm: em(3), source: 'manual' }, em(3))
}

describe('SPEC 6.19 — avaliação quinzenal no banco', () => {
  it('não gera antes de o cronograma fechar, nem sem nenhum estudo', async () => {
    await cronograma()
    expect(await gerarAvaliacaoPendente(b, SEGUNDA)).toBeNull()
    await quinzenaRuim()
    expect(await gerarAvaliacaoPendente(b, '2026-12-13T13:00:00.000Z')).toBeNull()
  })

  it('gera uma vez, com os números do período, e o que ficou fraco', async () => {
    await quinzenaRuim()
    const id = await gerarAvaliacaoPendente(b, SEGUNDA)
    expect(id).not.toBeNull()
    expect(await gerarAvaliacaoPendente(b, SEGUNDA)).toBeNull()
    const a = lerAvaliacao(b)!.avaliacao
    expect(a.periodo).toEqual({ inicio: '2026-11-30', fim: '2026-12-13' })
    expect(a.desempenho).toMatchObject({ minutos: 150, diasEstudados: 3, questoes: 32 })
    expect(a.desempenho.planoMin).toBe(10 * 105) // 2 h por dia útil menos 15 min de Arena
    expect(a.tom).toBe('bronca') // 3 de 10 dias
    expect(a.assuntos.revisar[0]).toMatchObject({ disciplinaId: 'informatica', nivel: 'critico', piorTopico: { id: 'inf-1' } })
    expect(a.padraoErros[0]).toMatchObject({ causa: 'falta_atencao', quantidade: 13, total: 13 })
    expect(a.orientacoes[0]).toMatchObject({ id: 'al:informatica', card: { topicoId: 'inf-1' } })
  })

  it('o cronograma seguinte mede os compromissos da anterior e lembra o tom', async () => {
    await quinzenaRuim()
    await gerarAvaliacaoPendente(b, SEGUNDA)
    await gerarMetaSemanal(b, SEGUNDA)
    for (let d = 14; d < 26; d++) await registrarTempo(b, { disciplinaId: 'informatica', duracaoMin: 100, iniciadaEm: em(d), source: 'manual' }, em(d))
    await bateria(15, 18, 2, 'interpretacao')
    await gerarAvaliacaoPendente(b, '2026-12-28T13:00:00.000Z')
    const a = lerAvaliacao(b)!.avaliacao
    expect(a.periodo).toEqual({ inicio: '2026-12-14', fim: '2026-12-27' })
    const al = a.compromissos.find((c) => c.tipo === 'al_disciplina')!
    expect(al).toMatchObject({ real: 80, resultado: 'cumprido' })
    expect(a.compromissos.find((c) => c.tipo === 'horas')).toMatchObject({ resultado: 'cumprido' })
    expect(listarAvaliacoes(b).map((r) => r.inicio)).toEqual(['2026-12-14', '2026-11-30'])
  })

  it('"Pôr na semana" cria o card uma única vez, e refazer mantém o vínculo e o "já li"', async () => {
    await quinzenaRuim()
    const id = (await gerarAvaliacaoPendente(b, SEGUNDA))!
    marcarAvaliacaoLida(b, id, SEGUNDA)
    const um = await porNaSemana(b, id, 'al:informatica', SEGUNDA)
    const dois = await porNaSemana(b, id, 'al:informatica', SEGUNDA)
    expect(um.criado).toBe(true)
    expect(dois).toEqual({ itemId: um.itemId, criado: false })
    const item = b.raw.prepare('select topic_id as t, activity_type as tipo, scheduled_date as d, status from meta_items where id = ?').get(um.itemId)
    expect(item).toEqual({ t: 'inf-1', tipo: 'questoes', d: '2026-12-14', status: 'pendente' })
    expect(await refazerAvaliacao(b, id, SEGUNDA)).toBe(id)
    expect(lerAvaliacao(b, id)).toMatchObject({ lidaEm: SEGUNDA, comCard: ['al:informatica'] })
  })

  it('"Pôr na semana" também vale para assunto sem orientação própria, sem duplicar', async () => {
    await quinzenaRuim()
    await bateria(4, 13, 7, 'interpretacao', 'cont-1')
    // terceiro assunto fraco: fica sem orientação (são no máximo duas de acerto)
    await registrarBateria(b, { disciplinaId: 'portugues', certas: 12, erradas: 8, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { ...semCausas, interpretacao: 8 }, duracaoMin: 45, iniciadaEm: em(5), source: 'manual' }, em(5))
    const id = (await gerarAvaliacaoPendente(b, SEGUNDA))!
    const a = lerAvaliacao(b, id)!.avaliacao
    const sem = a.assuntos.revisar.find((x) => !a.orientacoes.some((o) => o.id === `al:${x.disciplinaId}`))
    expect(sem).toBeDefined()
    const chave = `al:${sem!.disciplinaId}`
    const um = await porNaSemana(b, id, chave, SEGUNDA)
    expect((await porNaSemana(b, id, chave, SEGUNDA)).itemId).toBe(um.itemId)
    expect(lerAvaliacao(b, id)!.comCard).toContain(chave)
    await refazerAvaliacao(b, id, SEGUNDA)
    expect(lerAvaliacao(b, id)!.comCard).toContain(chave)
    await expect(porNaSemana(b, id, 'al:nada', SEGUNDA)).rejects.toThrow()
  })

  it('no Ciclo, diz quantas voltas fecharam no cronograma e onde está a atual', async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['informatica', 'contabilidade'] }, em(0, 8))
    const primeiro = b.raw.prepare("select id, duration_min as d from meta_items where volta = 1 order by day_order limit 1").get() as { id: string; d: number }
    await registrarBloco(b, { itemId: primeiro.id, minutos: primeiro.d, terminou: true }, em(1))
    await gerarAvaliacaoPendente(b, SEGUNDA)
    const c = lerAvaliacao(b)!.avaliacao.ciclo!
    expect(c).toMatchObject({ fechadas: 0, atual: 1 })
    expect(c.pct).toBeGreaterThan(0)
  })

  it('o contexto e o prazo da primeira passada vêm das configurações', async () => {
    await salvarConfig(b, { contextoPessoal: 'Trabalho de dia', fimPrimeiraPassada: '2027-06-30' })
    await cronograma()
    for (let d = 0; d < 14; d++) if (d % 7 < 5) await registrarTempo(b, { disciplinaId: 'informatica', duracaoMin: 105, iniciadaEm: em(d), source: 'manual' }, em(d))
    await gerarAvaliacaoPendente(b, SEGUNDA)
    const a = lerAvaliacao(b)!.avaliacao
    expect(a.tom).toBe('reconhecimento')
    expect(a.recado).toMatch(/trabalho de dia/)
    expect(a.ritmo.fechaEm).toBeNull()
  })
})

describe('SPEC 6.19 — avaliação por cronograma', () => {
  const tempo = (dia: number, duracaoMin = 60) => registrarTempo(b, { disciplinaId: 'informatica', duracaoMin, iniciadaEm: em(dia), source: 'manual' }, em(dia))
  const avaliacaoAntiga = (compromissos: object[]) => {
    b.raw.prepare("insert into avaliacoes (id, inicio, fim, tom, dados_json, criada_em, lida_em) values ('velha', '2026-11-16', '2026-11-29', 'ajuste', '{}', ?, null)").run(em(0))
    compromissos.forEach((c, k) => b.raw.prepare("insert into compromissos (id, avaliacao_id, chave, ordem, compromisso_json, meta_item_id) values (?, 'velha', ?, ?, ?, null)").run(`c${k}`, `k${k}`, k, JSON.stringify(c)))
  }

  it('EX-73: cronograma de 20 dias avalia exatamente os 20, com o plano somado dia a dia', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await cronograma()
    await tempo(1)
    expect(await gerarAvaliacaoPendente(b, em(19))).toBeNull()
    await gerarAvaliacaoPendente(b, em(20))
    const a = lerAvaliacao(b)!.avaliacao
    expect(a.periodo).toEqual({ inicio: '2026-11-30', fim: '2026-12-19' })
    expect(a.desempenho.planoMin).toBe(15 * 105) // 15 dias úteis em 20
  })

  it('compromisso de 20 h para 20 dias, encerrado com 10 dias e 10 h feitas → cumprido; o antigo, sem dias, vale 14', async () => {
    avaliacaoAntiga([
      { tipo: 'horas', titulo: '20h de estudo no cronograma', alvo: 1200, sentido: 'min', unidade: 'min', dias: 20 },
      { tipo: 'dias', titulo: 'Estudar ao menos 14 dias na quinzena', alvo: 14, sentido: 'min', unidade: 'dias' }
    ])
    await salvarConfig(b, { diasCronograma: 20 })
    await cronograma()
    for (let d = 0; d < 10; d++) await tempo(d)
    await encerrarEComecar(b, 20, em(10))
    const a = lerAvaliacao(b)!.avaliacao
    expect(a.periodo).toEqual({ inicio: '2026-11-30', fim: '2026-12-09' })
    expect(a.compromissos.map((c) => [c.tipo, c.alvo, c.real, c.resultado])).toEqual([
      ['horas', 600, 600, 'cumprido'],
      ['dias', 10, 10, 'cumprido']
    ])
  })

  it('app fechado 60 dias: uma só avaliação, a do último cronograma fechado', async () => {
    await cronograma()
    await tempo(1)
    expect(await gerarAvaliacaoPendente(b, em(74))).not.toBeNull()
    await gerarMetaSemanal(b, em(74))
    expect(await gerarAvaliacaoPendente(b, em(74))).toBeNull()
    expect(await gerarAvaliacaoPendente(b, em(80))).toBeNull()
    expect(listarAvaliacoes(b).map((r) => [r.inicio, r.fim])).toEqual([['2026-11-30', '2026-12-13']])
  })

  it('legado: do dia seguinte à última avaliação até o fim dele', async () => {
    avaliacaoAntiga([])
    b.raw.prepare("update avaliacoes set inicio = '2026-11-30', fim = '2026-12-13'").run()
    await gerarMetaSemanal(b, em(21, 8))
    b.raw.prepare("update weekly_metas set legado = 1, fim = '2026-12-27'").run()
    await tempo(15)
    await gerarAvaliacaoPendente(b, '2026-12-28T13:00:00.000Z')
    expect(lerAvaliacao(b)!.avaliacao.periodo).toEqual({ inicio: '2026-12-14', fim: '2026-12-27' })
  })

  it('trechos de 7 dias: em dia quando tudo do trecho foi feito até o último dia dele', async () => {
    await cronograma()
    const doTrecho = b.raw.prepare("select id, duration_min as d, scheduled_date as data from meta_items where kind = 'activity' and scheduled_date <= '2026-12-06' order by scheduled_date, day_order").all() as { id: string; d: number; data: string }[]
    expect(doTrecho.length).toBeGreaterThan(0)
    for (const i of doTrecho) await registrarBloco(b, { itemId: i.id, minutos: i.d, terminou: true, iniciadaEm: `${i.data}T12:00:00.000Z` }, `${i.data}T21:00:00.000Z`)
    await gerarAvaliacaoPendente(b, SEGUNDA)
    expect(lerAvaliacao(b)!.avaliacao.desempenho.metas).toMatchObject({ emDia: 1, comAtraso: 1 })
  })

  it('na atualização, com a meta antiga ainda em curso, a semana anterior espera para sair junto', async () => {
    // última avaliação até 29/11; metas antigas de 30/11–6/12 (fechada) e 7/12–13/12 (em curso)
    avaliacaoAntiga([])
    await salvarConfig(b, { diasCronograma: 7 })
    await gerarMetaSemanal(b, em(0, 8))
    await gerarMetaSemanal(b, em(7, 8))
    expect(b.raw.prepare('select count(*) as n from weekly_metas').get()).toEqual({ n: 2 })
    b.raw.prepare("update weekly_metas set legado = 1, fim = date(week_start, '+6 days')").run()
    await tempo(2)
    expect(await gerarAvaliacaoPendente(b, em(9))).toBeNull()
    await gerarAvaliacaoPendente(b, SEGUNDA)
    expect(b.raw.prepare('select inicio, fim from avaliacoes order by inicio desc').all()).toEqual([{ inicio: '2026-11-30', fim: '2026-12-13' }, { inicio: '2026-11-16', fim: '2026-11-29' }])
  })

  it('o andamento dos compromissos segue o cronograma em curso', async () => {
    await quinzenaRuim()
    await gerarAvaliacaoPendente(b, SEGUNDA)
    await salvarConfig(b, { diasCronograma: 20 })
    await gerarMetaSemanal(b, SEGUNDA)
    const r = await resumoMentor(b, '2026-12-16T13:00:00.000Z')
    expect(r.andamento).toMatchObject({ dia: 3, de: 20, confereEm: '2027-01-03' })
  })
})
