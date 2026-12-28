import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  criarPlanejamento,
  editarItem,
  encerrarEComecar,
  gerarMetaSemanal,
  lerSemana,
  migrar,
  moverItem,
  previaPlanejamento,
  registrarTempo,
  baixarEstudo,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  type Banco,
  type Edital
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'DRE' },
    { id: 'port-1', disciplina: 'portugues', numero: '1', titulo: 'Crase' }
  ]
}
let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const AMANHA = '2026-12-15'
const CONT = 'contabilidade'
const PORT = 'portugues'

type Linha = { id: string; status: string; concluido_min: number | null; topic_id: string | null; discipline_id: string | null; scheduled_date: string | null; duration_min: number; da_pessoa: number; material_path: string | null; grupo: number | null; meta_id: string | null }
const itens = (onde: string): Linha[] => b.raw.prepare(`select * from meta_items where ${onde} order by scheduled_date, day_order`).all() as Linha[]
const card = (id: string): Linha => itens(`id = '${id}'`)[0]!
const minutosDoDia = (data: string) => itens(`scheduled_date = '${data}' and status = 'pendente'`).reduce((a, x) => a + x.duration_min - (x.concluido_min ?? 0), 0)
/** Um bloco que a pessoa pôs no dia. */
function seu(id: string, dia: string | null, min = 60, mais: { topico?: string; pessoa?: number } = {}): void {
  b.raw
    .prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, scheduled_date, day_order, status, created_at, da_pessoa) values (?, (select id from weekly_metas order by week_start desc limit 1), 'activity', 'teoria', ?, ?, ?, ?, 50, 'pendente', ?, ?)")
    .run(id, CONT, mais.topico ?? null, min, dia, AGORA, mais.pessoa ?? 1)
}
const criar = (modo: 'cronograma' | 'ciclo' = 'cronograma') => criarPlanejamento(b, { modo, conteudo: 'livre', disciplinas: [CONT, PORT, 'informatica'], blocoMin: 60 }, AGORA)

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [135, 135, 135, 135, 135, 135, 135]) // 2h de estudo e 15 min de Arena
  await salvarConfig(b, { inicioUso: HOJE })
  await criar()
})
afterEach(() => b.fechar())

describe('SPEC 6.16: Refazer cronograma mantém o que é da pessoa', () => {
  it('EX-259: o bloco dela fica, e o Mentor põe só o que resta do dia', async () => {
    seu('meu', AMANHA)
    await gerarMetaSemanal(b, AGORA, true)
    expect(card('meu')).toMatchObject({ status: 'pendente', scheduled_date: AMANHA })
    expect(minutosDoDia(AMANHA)).toBe(120)
    expect(minutosDoDia('2026-12-16')).toBe(120)
  })

  it('sem bloco dela, o cronograma refeito é o mesmo de antes', async () => {
    const retrato = () => itens("status = 'pendente'").map((x) => [x.scheduled_date, x.discipline_id, x.duration_min])
    const antes = retrato()
    await gerarMetaSemanal(b, AGORA, true)
    expect(retrato()).toEqual(antes)
  })

  it('o bloco pela metade fica, com o estudo ligado, e ocupa só o que falta', async () => {
    b.raw.prepare('delete from meta_items').run()
    seu('meio', HOJE, 60, { pessoa: 0 })
    const s = await registrarTempo(b, { disciplinaId: CONT, duracaoMin: 20, iniciadaEm: '2026-12-14T12:00:00.000Z', tipo: 'teoria' }, AGORA)
    await baixarEstudo(b, s.id, AGORA)
    await gerarMetaSemanal(b, AGORA, true)
    expect(card('meio')).toMatchObject({ status: 'pendente', concluido_min: 20 })
    expect(b.raw.prepare('select meta_item_id as item from study_sessions').get()).toMatchObject({ item: 'meio' })
    // faltam 40 dele; dos 80 que sobram sai um bloco de 60, e 20 não chegam a um bloco
    expect(minutosDoDia(HOJE)).toBe(100)
  })

  it('com horários fixos, o bloco dela é descontado uma vez só', async () => {
    const faixas = Array.from({ length: 7 }, () => [[600, 735]] as [number, number][])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: [CONT, PORT, 'informatica'], blocoMin: 60, tempo: { ativo: true, faixas, minutos: [135, 135, 135, 135, 135, 135, 135] } as never }, AGORA)
    seu('meu', AMANHA)
    const antes = minutosDoDia('2026-12-16')
    await gerarMetaSemanal(b, AGORA, true)
    expect(card('meu').scheduled_date).toBe(AMANHA)
    expect(minutosDoDia(AMANHA)).toBe(antes)
  })

  it('na bandeja, continua nela e segue para o próximo cronograma', async () => {
    seu('solto', null)
    await gerarMetaSemanal(b, AGORA, true)
    expect(card('solto')).toMatchObject({ status: 'pendente', scheduled_date: null })
    const { id } = await gerarMetaSemanal(b, '2027-01-25T13:00:00.000Z')
    expect(card('solto')).toMatchObject({ status: 'pendente', scheduled_date: null, meta_id: id })
  })

  it('Encerrar e começar outro também mantém o de hoje em diante', async () => {
    seu('meu', AMANHA)
    const { id } = await encerrarEComecar(b, 7, AGORA)
    expect(card('meu')).toMatchObject({ scheduled_date: AMANHA, meta_id: id })
  })

  it('o de um dia passado vira não cumprido, como os outros', async () => {
    seu('velho', HOJE)
    await gerarMetaSemanal(b, '2026-12-15T13:00:00.000Z', true)
    expect(card('velho').status).toBe('nao_cumprido')
  })

  it('o tópico que ela marcou não ganha outro bloco de estudo do Mentor', async () => {
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [CONT], blocoMin: 60 }, AGORA)
    seu('meu', AMANHA, 60, { topico: 'cont-1' })
    await gerarMetaSemanal(b, AGORA, true)
    expect(itens("topic_id = 'cont-1' and activity_type in ('teoria', 'mapeamento', 'lei_seca')").map((x) => x.id)).toEqual(['meu'])
  })

  it('Novo planejamento tira os dela, e a prévia conta com eles', async () => {
    const antes = (await previaPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: [CONT] }, AGORA)).cardsQueSaem
    seu('meu', AMANHA)
    seu('solto', null)
    expect((await previaPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: [CONT] }, AGORA)).cardsQueSaem).toBe(antes + 2)
    await criar()
    expect(itens("da_pessoa = 1")).toEqual([])
  })
})

describe('SPEC 6.15: trocar a matéria do bloco', () => {
  it('sem registro: muda a matéria, limpa tópico e material, e passa a ser da pessoa', async () => {
    seu('x', AMANHA, 60, { topico: 'cont-1', pessoa: 0 })
    b.raw.prepare("update meta_items set material_path = 'a.pdf', grupo = 9 where id = 'x'").run()
    expect(await editarItem(b, 'x', { disciplinaId: PORT }, AGORA)).toEqual({ ok: true })
    expect(card('x')).toMatchObject({ discipline_id: PORT, topic_id: null, material_path: null, grupo: null, da_pessoa: 1 })
    expect((await lerSemana(b, AGORA)).itens.find((i) => i.id === 'x')!.daPessoa).toBe(true)
  })

  it('com o tópico da matéria nova', async () => {
    seu('x', AMANHA)
    await editarItem(b, 'x', { disciplinaId: PORT, topicoId: 'port-1' }, AGORA)
    expect(card('x').topic_id).toBe('port-1')
    await expect(editarItem(b, 'x', { disciplinaId: CONT, topicoId: 'port-1' }, AGORA)).rejects.toThrow(/mesma disciplina/)
  })

  it('mudar só a duração, ou mandar a mesma matéria, não marca como da pessoa', async () => {
    seu('x', AMANHA, 60, { pessoa: 0, topico: 'cont-1' })
    await editarItem(b, 'x', { duracaoMin: 45, disciplinaId: CONT }, AGORA)
    expect(card('x')).toMatchObject({ da_pessoa: 0, duration_min: 45, topic_id: 'cont-1' })
  })

  it('EX-260: com estudo registrado, recusa e orienta', async () => {
    seu('x', HOJE)
    const s = await registrarTempo(b, { disciplinaId: CONT, duracaoMin: 20, iniciadaEm: '2026-12-14T12:00:00.000Z', tipo: 'teoria' }, AGORA)
    await baixarEstudo(b, s.id, AGORA, 'x')
    await expect(editarItem(b, 'x', { disciplinaId: PORT }, AGORA)).rejects.toThrow('Este card tem estudo registrado: desfaça o registro antes de trocar a matéria.')
  })

  it('recusa matéria que não existe', async () => {
    seu('x', HOJE)
    await expect(editarItem(b, 'x', { disciplinaId: 'nada' }, AGORA)).rejects.toThrow('Matéria não encontrada.')
  })
})

describe('SPEC 6.5: a trava vira aviso quando a mudança é da pessoa', () => {
  beforeEach(() => {
    b.raw.prepare('delete from meta_items').run()
    b.raw.prepare("insert into topic_prereqs (topic_id, prereq_id) values ('cont-2', 'cont-1')").run()
    seu('esc', '2026-12-16', 60, { topico: 'cont-1' })
    seu('dre', '2026-12-17', 60, { topico: 'cont-2' })
  })

  it('EX-261: mover sem confirmar devolve o aviso; confirmando, grava', async () => {
    expect(await moverItem(b, 'dre', AMANHA, 0, AGORA)).toEqual({ ok: false, trava: true, mensagem: 'Trava didática: DRE exige Escrituração antes. Escrituração está na quarta, 16/12.' })
    expect(card('dre').scheduled_date).toBe('2026-12-17')
    expect(await moverItem(b, 'dre', AMANHA, 0, AGORA, true)).toEqual({ ok: true })
    expect(card('dre').scheduled_date).toBe(AMANHA)
  })

  it('EX-261: em Editar, o mesmo', async () => {
    seu('x', AMANHA)
    expect(await editarItem(b, 'x', { topicoId: 'cont-2' }, AGORA)).toMatchObject({ ok: false, trava: true })
    expect(await editarItem(b, 'x', { topicoId: 'cont-2', confirmado: true }, AGORA)).toEqual({ ok: true })
    expect(card('x').topic_id).toBe('cont-2')
  })
})
