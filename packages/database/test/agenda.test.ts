// SPEC 6.32 — Google Agenda: o que o cronograma do banco pede, e as escolhas guardadas.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Faixa } from '@pf/core-engine'
import edital from './edital-teste.json'
import {
  abrirBanco, aplicarSeed, concluirItem, copiarPreferencias, criarPlanejamento, gravarAgenda, inserirRevisoes, lerAgenda, lerCalendario, lerConfig, migrar, salvarConfig, salvarNiveis, salvarTempo, schema, type Banco, type Edital
} from '../src/index'

let b: Banco
/** uma segunda-feira */
const SEG = '2026-12-21'
const TER = '2026-12-22'
const as = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`).toISOString()
const CEDO = as(SEG, '00:05')
/** 06:00–07:30 e 19:00–21:00, com a Arena de 15 min no fim */
const DIA: Faixa[] = [[360, 450], [1140, 1260]]
const FAIXAS = Array.from({ length: 7 }, () => DIA)
const SEM_MINUTOS = [0, 0, 0, 0, 0, 0, 0]
const ENDERECO = 'https://exemplo.test'

beforeEach(async () => {
  b = await banco()
})
afterEach(() => b.fechar())

async function banco(): Promise<Banco> {
  const novo = abrirBanco(':memory:')
  migrar(novo.raw)
  await aplicarSeed(novo, edital as Edital)
  await salvarNiveis(novo, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarConfig(novo, { inicioUso: SEG })
  return novo
}
const criar = (agora = CEDO) =>
  criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ['portugues', 'informatica', 'contabilidade', 'direito-penal', 'rlm', 'estatistica'], blocoMin: 60, tempo: { ativo: true, faixas: FAIXAS, minutos: SEM_MINUTOS } }, agora)
/** cronograma com os horários ligados e sem card nenhum */
async function vazio(): Promise<void> {
  await criar()
  b.raw.prepare('delete from meta_items').run()
}
let seq = 0
async function por(n: Partial<typeof schema.metaItems.$inferInsert> = {}): Promise<string> {
  const id = n.id ?? `m-${++seq}`
  const meta = b.raw.prepare('select id from weekly_metas order by week_start desc limit 1').get() as { id: string }
  await b.orm.insert(schema.metaItems).values({ id, metaId: meta.id, kind: 'activity', activityType: 'questoes', disciplineId: 'portugues', durationMin: 60, scheduledDate: SEG, dayOrder: ++seq, createdAt: CEDO, ...n })
  return id
}
const ler = (agora = CEDO) => lerAgenda(b, ENDERECO, agora)
const doDia = async (dia = SEG, agora = CEDO) => (await ler(agora)).eventos.filter((e) => e.dia === dia)
const revisar = (datas: string[]) => b.transacao(() => inserirRevisoes(b, { disciplinaId: 'portugues', topicoId: null, sessaoId: null, pedido: { datas, minutos: 20 } }, CEDO))

describe('6.32 os eventos do cronograma', () => {
  it('EX-149: a segunda inteira dá cinco eventos com a Arena e quatro sem ela', async () => {
    await criar()
    const horas = (await doDia()).map((e) => [e.horario!.ini, e.horario!.fim])
    expect(horas).toEqual([[360, 420], [420, 450], [1140, 1200], [1200, 1245], [1245, 1260]])
    await gravarAgenda(b, { opcoes: { cor: null, lembrete: 10, arena: false, revisoes: true } })
    expect(await doDia()).toHaveLength(4)
  })

  it('EX-150: revisão marcada vira evento de dia inteiro; com a opção desmarcada, nenhum', async () => {
    await vazio()
    await revisar(['2026-12-23'])
    expect((await doDia('2026-12-23')).filter((e) => e.horario === null)).toMatchObject([{ titulo: expect.stringMatching(/^Revisão · /), lembrete: 0 }])
    await gravarAgenda(b, { opcoes: { cor: null, lembrete: 10, arena: true, revisoes: false } })
    expect((await doDia('2026-12-23')).filter((e) => e.horario === null)).toEqual([])
  })

  it('a hora de cada evento é a mesma do calendário, em todos os dias enviados', async () => {
    await criar()
    const { eventos, ate } = await ler()
    const cal = await lerCalendario(b, SEG, ate, CEDO)
    const noCalendario = cal.dias.flatMap((d) => [...d.entradas.flatMap((e) => (e.horario ? [`${d.data} ${e.horario.ini}`] : [])), ...(d.arena ? [`${d.data} ${d.arena.ini}`] : [])])
    expect(noCalendario.length).toBeGreaterThan(20)
    // o evento junta teoria e questões: o começo dele é o do primeiro card
    for (const e of eventos) expect(noCalendario).toContain(`${e.dia} ${e.horario!.ini}`)
    expect(eventos.reduce((a, e) => a + e.horario!.fim - e.horario!.ini, 0)).toBe(
      cal.dias.flatMap((d) => [...d.entradas.map((e) => e.horario), d.arena]).reduce((a, h) => a + (h ? h.fim - h.ini : 0), 0)
    )
  })

  it('teoria e questões do mesmo bloco são um evento com duas partes; o card do mentor com hora também vai', async () => {
    await vazio()
    const topicId = 'crase'
    await b.orm.insert(schema.topics).values({ id: topicId, disciplineId: 'portugues', ordem: 0, titulo: 'Crase' })
    await por({ activityType: 'teoria', durationMin: 40, grupo: 1, topicId })
    await por({ activityType: 'questoes', durationMin: 20, grupo: 1, topicId })
    await por({ kind: 'deepening', activityType: null, durationMin: 30, extra: true })
    const [bloco, mentor, arena] = await doDia()
    expect(bloco).toMatchObject({ titulo: expect.stringMatching(/ · Crase$/), horario: { ini: 360, fim: 420 }, descricao: `Teoria 40 min · Questões 20 min\n\n${ENDERECO}` })
    expect(mentor).toMatchObject({ horario: { ini: 420, fim: 450 }, descricao: `Aprofundamento 30 min\n\n${ENDERECO}` })
    expect(arena!.titulo).toBe('Arena')
  })

  it('EX-151: o bloco sem horário é contado uma vez, mesmo com teoria e questões; o tempo do mentor não conta', async () => {
    await vazio()
    for (const _ of [1, 2, 3, 4]) await por({ durationMin: 45 })
    await por({ activityType: 'teoria', durationMin: 60, grupo: 9 })
    await por({ activityType: 'questoes', durationMin: 60, grupo: 9 })
    await por({ kind: 'deepening', activityType: null, durationMin: 60, extra: true })
    expect((await ler()).semHorario).toBe(1)
  })

  it('bloco de amanhã feito hoje sai da agenda; o de hoje fica', async () => {
    await vazio()
    const hoje = await por({ durationMin: 60 })
    const amanha = await por({ durationMin: 60, scheduledDate: TER })
    await concluirItem(b, hoje, as(SEG, '08:00'))
    await concluirItem(b, amanha, as(SEG, '09:00'))
    const chaves = (await ler(as(SEG, '10:00'))).eventos.map((e) => e.chave)
    expect(chaves).toContain(hoje)
    expect(chaves).not.toContain(amanha)
  })
})

describe('6.32 a situação', () => {
  const ligar = async () => {
    await gravarAgenda(b, { calendario: 'cal-1' })
  }

  it('sem horários fixos, falta a hora; com eles, está desligada', async () => {
    expect((await ler()).situacao).toBe('sem-hora')
    await criar()
    expect((await ler()).situacao).toBe('desligada')
  })
  it('ligada e sem os horários: perdeu a hora, e não pede evento nenhum, nem de revisão', async () => {
    await criar()
    await revisar(['2026-12-23'])
    await ligar()
    expect((await ler()).situacao).toBe('mudou')
    await salvarTempo(b, { ativo: false, faixas: FAIXAS, minutos: Array(7).fill(60) }, CEDO)
    expect(await ler()).toMatchObject({ situacao: 'perdeu-a-hora', eventos: [], semHorario: 0 })
  })
  it('sem cronograma, não pede nem a Arena', async () => {
    await salvarTempo(b, { ativo: true, faixas: FAIXAS, minutos: SEM_MINUTOS }, CEDO)
    expect((await ler()).eventos).toEqual([])
  })
})

describe('6.32 as escolhas guardadas', () => {
  const enviado = { em: CEDO, ate: '2026-12-27', dias: { [SEG]: 'abc' } }

  it('começa desligada, com lembrete de 10 min e tudo incluído', async () => {
    expect((await lerConfig(b)).agenda).toEqual({ calendario: null, opcoes: { cor: null, lembrete: 10, arena: true, revisoes: true }, enviado: null })
  })
  it('desligar esquece o envio e mantém as opções', async () => {
    const opcoes = { cor: 3, lembrete: 30 as const, arena: false, revisoes: false }
    await gravarAgenda(b, { calendario: 'cal-1', opcoes })
    await gravarAgenda(b, { enviado })
    expect(await gravarAgenda(b, { calendario: null })).toEqual({ calendario: null, opcoes, enviado: null })
  })
  it('uma agenda nova começa sem envio; repetir a mesma mantém', async () => {
    await gravarAgenda(b, { calendario: 'cal-1' })
    await gravarAgenda(b, { enviado })
    expect((await gravarAgenda(b, { calendario: 'cal-1' })).enviado).toEqual(enviado)
    expect((await gravarAgenda(b, { calendario: 'cal-2' })).enviado).toBeNull()
  })
  it('envio que termina depois de desligar não volta a ligar nem fica guardado', async () => {
    expect(await gravarAgenda(b, { enviado })).toMatchObject({ calendario: null, enviado: null })
  })
  it('a agenda de um concurso não vai para o outro', async () => {
    await gravarAgenda(b, { calendario: 'cal-1' })
    const outro = await banco()
    await copiarPreferencias(b, outro)
    expect((await lerConfig(outro)).agenda.calendario).toBeNull()
    outro.fechar()
  })
})
