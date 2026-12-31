// SPEC 6.31 — Horários fixos: guardar as faixas, dar hora aos cards e trocar dois de lugar.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Faixa, Horario } from '@pf/core-engine'
import edital from './edital-teste.json'
import {
  abrirBanco, aplicarSeed, briefingDoMotor, concluirItem, criarPlanejamento, desfazerRegistroBloco, detalheDoBloco, gerarMetaSemanal, horasDosCards, inserirRevisoes, lerCalendario, lerConfig, lerDisponibilidade, lerSemana, lerTempo,
  livresDasDatas, migrar, moverItem, previaPlanejamento, reforcoDaBateria, registrarBateria, registrarBloco, salvarConfig, salvarDisponibilidade, salvarNiveis, salvarTempo, schema, trocarItens, trocaveisCom, type Banco, type Edital, type EntradaPlanejamento, type Tempo
} from '../src/index'

let b: Banco
const SEG = '2026-12-21'
const TER = '2026-12-22'
const DOM_FIM = '2026-12-27'
/** instante em Brasília */
const as = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`).toISOString()
const CEDO = as(SEG, '00:05')
/** a segunda dos exemplos do desenho: 06:00–07:30 e 19:00–21:00 */
const DIA: Faixa[] = [[360, 450], [1140, 1260]]
const todos = (f: Faixa[]): Faixa[][] => Array.from({ length: 7 }, () => f)
const tempo = (faixas: Faixa[][] = todos(DIA), ativo = true): Tempo => ({ ativo, faixas, minutos: [0, 0, 0, 0, 0, 0, 0] })
const ATIVAS = ['portugues', 'informatica', 'contabilidade', 'direito-penal', 'rlm', 'estatistica']
const EX131 = ['360-420', '420-450', '1140-1200', '1200-1245']

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarConfig(b, { inicioUso: SEG })
})
afterEach(() => b.fechar())

const criar = (agora = CEDO, extra: Partial<EntradaPlanejamento> = {}) => criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS, blocoMin: 60, tempo: tempo(), ...extra }, agora)
const texto = (h: Horario | null | undefined) => (h ? `${h.ini}-${h.fim}` : h === null ? 'sem hora' : 'ausente')
const doDia = async (data: string, agora: string) => (await lerSemana(b, agora)).itens.filter((i) => i.data === data)
const porHora = (xs: string[]) => [...xs].sort((x, y) => (parseInt(x) || 9999) - (parseInt(y) || 9999))
const horas = async (data = SEG, agora = CEDO) => porHora((await doDia(data, agora)).map((i) => texto(i.horario)))
const mapa = async (data = SEG, agora = CEDO) => Object.fromEntries((await doDia(data, agora)).map((i) => [i.id, texto(i.horario)]))
const das6 = async (data = SEG, agora = CEDO) => (await doDia(data, agora)).find((i) => i.horario?.ini === 360)!
const naHora = async (ini: number, data = SEG, agora = CEDO) => (await doDia(data, agora)).find((i) => i.horario?.ini === ini)!
const entradas = async (data = SEG, agora = CEDO) => (await lerCalendario(b, data, data, agora)).dias[0]!

let seq = 0
type Novo = Partial<typeof schema.metaItems.$inferInsert>
/** um card posto à mão, no fim do dia */
async function por(n: Novo = {}): Promise<string> {
  const id = n.id ?? `m-${++seq}`
  const meta = b.raw.prepare('select id from weekly_metas order by week_start desc limit 1').get() as { id: string }
  const data = n.scheduledDate === undefined ? SEG : n.scheduledDate
  const ultimo = b.raw.prepare('select max(day_order) as o from meta_items where scheduled_date = ?').get(data) as { o: number | null }
  await b.orm.insert(schema.metaItems).values({ id, metaId: meta.id, kind: 'activity', activityType: 'questoes', disciplineId: 'portugues', durationMin: 60, scheduledDate: data, dayOrder: (ultimo.o ?? -1) + 1, createdAt: CEDO, ...n })
  return id
}
/** cronograma vazio, com os horários ligados: os cards de cada teste são postos à mão */
async function vazio(faixas: Faixa[][] = todos(DIA), agora = CEDO) {
  await criar(agora, { tempo: tempo(faixas) })
  b.raw.prepare('delete from meta_items').run()
}
const topicos = (...ids: string[]) => b.orm.insert(schema.topics).values(ids.map((id, ordem) => ({ id, disciplineId: 'portugues', ordem, titulo: `Tópico ${id}` })))
const revisar = (datas: string[], sessaoId: string | null = null, agora = CEDO) => b.transacao(() => inserirRevisoes(b, { disciplinaId: 'portugues', topicoId: null, sessaoId, pedido: { datas, minutos: 20 } }, agora))
const recusa = async (p: Promise<{ ok: true } | { ok: false; mensagem: string }>) => p.then((r) => (r.ok ? 'aceitou' : r.mensagem), (e: Error) => e.message)

describe('6.31 guardar as faixas', () => {
  it('EX-130 ligado: a soma das faixas vira a disponibilidade', async () => {
    await salvarTempo(b, tempo([DIA, [], [], [], [], [], [[600, 660]]]), CEDO)
    expect(await lerDisponibilidade(b)).toEqual([210, 0, 0, 0, 0, 0, 60])
    expect(await lerTempo(b)).toEqual({ ativo: true, faixas: [DIA, [], [], [], [], [], [[600, 660]]], minutos: [210, 0, 0, 0, 0, 0, 60] })
  })

  it('EX-141 voltar a Quantidade por dia mantém os minutos e guarda as faixas', async () => {
    await salvarTempo(b, tempo(), CEDO)
    await salvarTempo(b, { ...(await lerTempo(b)), ativo: false }, CEDO)
    expect(await lerTempo(b)).toEqual({ ativo: false, faixas: todos(DIA), minutos: Array(7).fill(210) })
  })

  it('faixa inválida é recusada com o motivo, e nada é gravado', async () => {
    await salvarTempo(b, tempo(), CEDO)
    await expect(salvarTempo(b, tempo([[[1140, 1260], [1230, 1320]], ...todos([]).slice(1)]), CEDO)).rejects.toThrow('20:30–22:00 cruza com 19:00–21:00.')
    await expect(salvarTempo(b, tempo(todos(DIA).slice(1)), CEDO)).rejects.toThrow('7 dias')
    await expect(salvarTempo(b, { ativo: false, faixas: todos(DIA), minutos: [1441, 0, 0, 0, 0, 0, 0] }, CEDO)).rejects.toThrow('0 a 1440')
    expect(await lerTempo(b)).toEqual({ ativo: true, faixas: todos(DIA), minutos: Array(7).fill(210) })
  })

  it('ligado sem nenhuma faixa é recusado', async () => {
    await expect(salvarTempo(b, tempo(todos([])), CEDO)).rejects.toThrow('Ponha pelo menos uma faixa.')
    expect((await lerTempo(b)).ativo).toBe(false)
  })

  it('salvar a disponibilidade por fora desliga os horários e guarda as faixas', async () => {
    await salvarTempo(b, tempo(), CEDO)
    await salvarDisponibilidade(b, [90, 90, 90, 90, 90, 90, 90])
    expect(await lerTempo(b)).toEqual({ ativo: false, faixas: todos(DIA), minutos: Array(7).fill(90) })
  })

  it('criar com faixas inválidas não encerra o cronograma atual', async () => {
    await criar()
    const antes = b.raw.prepare('select id, fim from weekly_metas').all()
    await expect(criar(as(TER, '10:00'), { tempo: tempo(todos([])) })).rejects.toThrow('Ponha pelo menos uma faixa.')
    expect(b.raw.prepare('select id, fim from weekly_metas').all()).toEqual(antes)
  })
})

describe('6.31 a hora dos cards', () => {
  it('EX-131 as mesmas horas na Semana, no calendário, em Hoje e no painel do bloco', async () => {
    await criar()
    expect(await horas()).toEqual(EX131)
    const dia = await entradas()
    expect(dia.entradas.map((e) => texto(e.horario))).toEqual(EX131)
    expect(dia.arena).toEqual({ ini: 1245, fim: 1260 })
    const semana = await mapa()
    expect(Object.fromEntries(dia.entradas.map((e) => [e.itemId, texto(e.horario)]))).toEqual(semana)
    const hoje = (await briefingDoMotor(b, CEDO)).blocosHoje
    expect(hoje.map((i) => texto(i.horario))).toEqual(EX131)
    expect(Object.fromEntries(hoje.map((i) => [i.id, texto(i.horario)]))).toEqual(semana)
    for (const id of Object.keys(semana)) expect(texto((await detalheDoBloco(b, id, CEDO)).item.horario)).toBe(semana[id])
  })

  it('desligado, nada tem hora', async () => {
    await criar()
    await salvarTempo(b, { ...(await lerTempo(b)), ativo: false }, CEDO)
    expect(await horasDosCards(b, SEG, SEG, CEDO)).toBeNull()
    expect(await livresDasDatas(b, [SEG], CEDO)).toBeUndefined()
    expect((await doDia(SEG, CEDO)).every((i) => !('horario' in i))).toBe(true)
    const dia = await entradas()
    expect(dia.entradas.every((e) => !('horario' in e) && !('estudado' in e))).toBe(true)
    expect('arena' in dia).toBe(false)
    expect((await briefingDoMotor(b, CEDO)).blocosHoje).toHaveLength(3)
  })

  it('EX-136 mais um bloco de 60 fica sem horário, e os outros mantêm a hora', async () => {
    await criar()
    const antes = await mapa()
    const id = await por()
    expect(await mapa()).toEqual({ ...antes, [id]: 'sem hora' })
    expect((await entradas()).entradas.at(-1)).toMatchObject({ itemId: id, horario: null })
  })

  it('EX-145 o tempo do mentor, primeiro na ordem, não tira a hora de outro', async () => {
    await criar()
    const antes = await mapa()
    const id = await por({ extra: true, dayOrder: -1 })
    expect(await mapa()).toEqual({ ...antes, [id]: 'sem hora' })
  })

  it('EX-142 revisões marcadas não ocupam faixa e vão para o fim do dia', async () => {
    await criar()
    const antes = await mapa()
    const [r] = await revisar([SEG])
    b.raw.prepare('update meta_items set day_order = -1 where id = ?').run(r!)
    expect(await mapa()).toEqual(antes)
    const dia = await entradas()
    expect(dia.entradas.map((e) => texto(e.horario))).toEqual([...EX131, 'ausente'])
    expect(dia.entradas.at(-1)).toMatchObject({ itemId: r, marcada: true })
  })

  it('EX-138 concluir, desfazer e parar no meio não mudam a hora dos outros', async () => {
    await criar()
    const antes = await mapa()
    const { id } = await das6()
    await registrarBloco(b, { itemId: id, minutos: 40, terminou: true, iniciadaEm: as(SEG, '06:00') }, as(SEG, '06:40'))
    expect(await mapa(SEG, as(SEG, '06:40'))).toEqual(antes)
    const [feita] = (await entradas(SEG, as(SEG, '06:40'))).entradas
    expect(feita).toMatchObject({ itemId: id, situacao: 'feito', horario: { ini: 360, fim: 420 }, estudado: { ini: 360, fim: 400 } })
    expect((await briefingDoMotor(b, as(SEG, '06:40'))).feitosHoje.map((i) => texto(i.horario))).toEqual(['360-420'])
    await desfazerRegistroBloco(b, id, as(SEG, '06:45'))
    expect(await mapa(SEG, as(SEG, '06:45'))).toEqual(antes)
    await registrarBloco(b, { itemId: id, minutos: 20, terminou: false, iniciadaEm: as(SEG, '06:45') }, as(SEG, '07:05'))
    expect(await mapa(SEG, as(SEG, '07:05'))).toEqual(antes)
  })

  it('a continuação feita direto da bandeja não toma a hora dos outros', async () => {
    await criar()
    const antes = await mapa()
    const { id } = await das6()
    const { sobraId } = await registrarBloco(b, { itemId: id, minutos: 20, terminou: false, iniciadaEm: as(SEG, '06:00') }, as(SEG, '06:20'))
    await registrarBloco(b, { itemId: sobraId!, minutos: 40, terminou: true, iniciadaEm: as(SEG, '10:00') }, as(SEG, '10:40'))
    expect(await mapa(SEG, as(SEG, '10:40'))).toMatchObject(antes)
    // a de ontem, que não tem hora mínima hoje
    const ontem = (await doDia(SEG, CEDO)).find((i) => i.status === 'pendente' && i.kind === 'activity')!
    const sobra = await registrarBloco(b, { itemId: ontem.id, minutos: 10, terminou: false, iniciadaEm: as(SEG, '19:00') }, as(SEG, '19:10'))
    const terca = await mapa(TER)
    await registrarBloco(b, { itemId: sobra.sobraId!, minutos: 60, terminou: true, iniciadaEm: as(TER, '08:00') }, as(TER, '09:00'))
    expect(await mapa(TER, as(TER, '09:00'))).toEqual({ ...terca, [sobra.sobraId!]: 'sem hora' })
  })

  it('teoria terminada antes passa o tempo às questões, e o bloco seguinte não muda de hora', async () => {
    await vazio(todos([[360, 600]]))
    await topicos('t1')
    const teoria = await por({ activityType: 'teoria', topicId: 't1', durationMin: 80, grupo: 1 })
    const questoes = await por({ topicId: 't1', durationMin: 40, grupo: 1 })
    const outro = await por({ disciplineId: 'rlm' })
    expect(await mapa()).toEqual({ [teoria]: '360-440', [questoes]: '440-480', [outro]: '480-540' })
    await registrarBloco(b, { itemId: teoria, minutos: 60, terminou: true, iniciadaEm: as(SEG, '06:00') }, as(SEG, '07:00'))
    expect(await mapa(SEG, as(SEG, '07:00'))).toEqual({ [teoria]: '360-420', [questoes]: '420-480', [outro]: '480-540' })
    await registrarBloco(b, { itemId: questoes, minutos: 60, terminou: true, iniciadaEm: as(SEG, '07:00') }, as(SEG, '08:00'))
    expect(await mapa(SEG, as(SEG, '08:00'))).toEqual({ [teoria]: '360-420', [questoes]: '420-480', [outro]: '480-540' })
  })

  it('o par que não cabe em nenhuma faixa se separa, com a teoria antes', async () => {
    await vazio(todos([[360, 440], [1140, 1215]]))
    await topicos('t1')
    const teoria = await por({ activityType: 'teoria', topicId: 't1', durationMin: 80, grupo: 1 })
    const questoes = await por({ topicId: 't1', durationMin: 40, grupo: 1 })
    expect(await mapa()).toEqual({ [teoria]: '360-440', [questoes]: '1140-1180' })
  })

  it('EX-146 o reforço termina até o prazo', async () => {
    await vazio()
    const reforco = await por({ kind: 'reinforcement', activityType: null, reinforcementLevel: 'leve', durationMin: 30, expiresAt: as(SEG, '08:00') })
    expect(await mapa()).toEqual({ [reforco]: '360-390' })
    b.raw.prepare('update meta_items set expires_at = ?').run(as(SEG, '06:20'))
    expect(await mapa()).toEqual({ [reforco]: 'sem hora' })
  })

  it('EX-139 faixas novas valem na hora de hoje em diante; o dia passado não muda', async () => {
    await criar()
    const agora = as(TER, '00:10')
    const passado = await entradas(SEG, agora)
    expect(passado.entradas.every((e) => !('horario' in e))).toBe(true)
    const antes = (await doDia(TER, agora)).map((i) => [i.id, i.duracaoMin])
    const manhaUmaHoraDepois = (await doDia(TER, agora)).map((i) => (i.horario!.ini < 720 ? { ini: i.horario!.ini + 60, fim: i.horario!.fim + 60 } : i.horario))
    expect(await salvarTempo(b, tempo(todos([[420, 510], [1140, 1260]])), agora)).toEqual({ semHorario: 0 })
    expect((await doDia(TER, agora)).map((i) => i.horario)).toEqual(manhaUmaHoraDepois)
    expect((await doDia(TER, agora)).map((i) => [i.id, i.duracaoMin])).toEqual(antes)
    expect((await entradas(SEG, agora)).entradas).toEqual(passado.entradas)
    // sem a noite, os dois da noite de cada dia, de terça a domingo, ficam sem horário
    expect(await salvarTempo(b, tempo(todos([[420, 525]])), agora)).toEqual({ semHorario: 12 })
  })

  it('sem horário conta blocos, e não cards, sem os do mentor nem os feitos', async () => {
    await vazio()
    await por({ activityType: 'teoria', durationMin: 80, grupo: 1 })
    await por({ durationMin: 80, grupo: 1 })
    await por({ durationMin: 80, extra: true })
    const feito = await por({ durationMin: 80 })
    await concluirItem(b, feito, CEDO)
    expect(await salvarTempo(b, tempo(todos([[360, 405]])), CEDO)).toEqual({ semHorario: 1 })
  })

  it('EX-144 criado às 15:00, nada de manhã', async () => {
    await criar(as(SEG, '15:00'))
    expect(await horas(SEG, as(SEG, '15:00'))).toEqual(['1140-1200', '1200-1245'])
    // na terça, o dia inteiro: os dois da manhã e os dois da noite
    const terca = await horas(TER, as(SEG, '15:00'))
    expect([terca.length, terca[0]!.split('-')[0], terca[1]!.split('-')[1], terca[3]!.split('-')[1]]).toEqual([4, '360', '450', '1245'])
  })

  it('EX-144 refeito às 19:20 com um bloco feito, os novos usam só o que resta', async () => {
    await criar()
    const { id } = await das6()
    await registrarBloco(b, { itemId: id, minutos: 60, terminou: true, iniciadaEm: as(SEG, '06:00') }, as(SEG, '07:00'))
    const agora = as(SEG, '19:18')
    await gerarMetaSemanal(b, agora, true)
    const dia = await doDia(SEG, agora)
    expect(porHora(dia.map((i) => texto(i.horario)))).toEqual(['360-420', '1160-1220'])
    expect(dia.find((i) => i.id === id)).toMatchObject({ horario: { ini: 360, fim: 420 }, status: 'concluido' })
    expect(Math.min(...dia.filter((i) => i.id !== id).map((i) => i.ordem))).toBeGreaterThan(dia.find((i) => i.id === id)!.ordem)
    // desfazer o da manhã devolve a hora dele, e não empurra o da noite
    await desfazerRegistroBloco(b, id, as(SEG, '19:25'))
    expect(await horas(SEG, as(SEG, '19:25'))).toEqual(['360-420', '1160-1220'])
  })

  it('refazer com uma revisão marcada hoje, nascida de um registro, dá os mesmos blocos e horas', async () => {
    const rodar = async (comRevisao: boolean) => {
      b.raw.prepare('delete from meta_items').run()
      b.raw.prepare('delete from study_sessions').run()
      b.raw.prepare('delete from weekly_metas').run()
      await criar()
      const { id } = await das6()
      const { sessaoId } = await registrarBloco(b, { itemId: id, minutos: 60, terminou: true, iniciadaEm: as(SEG, '06:00') }, as(SEG, '07:00'))
      if (comRevisao) await revisar([SEG, TER], sessaoId, as(SEG, '07:00'))
      await gerarMetaSemanal(b, as(SEG, '07:10'), true)
      return (await lerSemana(b, as(SEG, '07:10'))).itens.map((i) => [i.data, i.disciplinaId, i.duracaoMin, texto(i.horario)])
    }
    const sem = await rodar(false)
    expect(sem.length).toBeGreaterThan(20)
    expect(await rodar(true)).toEqual(sem)
  })

  it('refazer à noite com um reforço que vence antes da próxima faixa: vai para a bandeja', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await criar(CEDO, { tempo: tempo([[[360, 450], [1320, 1410]], ...todos([]).slice(1)]) })
    const id = await por({ kind: 'reinforcement', activityType: null, reinforcementLevel: 'leve', durationMin: 30, expiresAt: as(SEG, '21:00') })
    const agora = as(SEG, '19:00')
    await gerarMetaSemanal(b, agora, true)
    const s = await lerSemana(b, agora)
    expect(s.itens.some((i) => i.id === id)).toBe(false)
    expect(s.bandeja.find((i) => i.id === id)).toMatchObject({ status: 'pendente', data: null })
    expect(await horas(SEG, agora)).toEqual(['1320-1380'])
  })

  it('o reforço começado reserva a duração inteira ao refazer', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await criar(CEDO, { tempo: tempo(todos([[360, 465], [1140, 1260]])) })
    const id = await por({ kind: 'reinforcement', activityType: null, reinforcementLevel: 'leve', durationMin: 30, concluidoMin: 15, expiresAt: as(TER, '23:00') })
    await gerarMetaSemanal(b, as(SEG, '00:10'), true)
    const h = await mapa(SEG, as(SEG, '00:10'))
    expect(h[id]).toBe('360-390')
    expect(porHora(Object.values(h))).toEqual(['360-390', '390-450', '1140-1200', '1200-1245'])
  })

  it('mais de um aprofundamento no dia: cada um com a sua hora, também depois de refazer', async () => {
    const conferir = async (agora: string, esperado: string[]) => {
      const dia = await doDia(SEG, agora)
      expect(dia.filter((i) => i.kind === 'deepening').length).toBeGreaterThan(1)
      expect(porHora(dia.map((i) => texto(i.horario)))).toEqual(esperado)
      expect((await entradas(SEG, agora)).entradas.map((e) => texto(e.horario))).toEqual(esperado)
      const m = await briefingDoMotor(b, agora)
      expect(m.blocosHoje.map((i) => texto(i.horario))).toEqual(esperado)
      expect(m).toMatchObject({ aprofundamentoHoje: true, totalHoje: dia.filter((i) => i.kind !== 'deepening').length })
    }
    // uma matéria só: no máximo 2 blocos dela por dia, e os outros 2 ficam vagos
    await criar(CEDO, { disciplinas: ['portugues'] })
    await conferir(CEDO, EX131)
    await gerarMetaSemanal(b, as(SEG, '00:30'), true)
    await conferir(as(SEG, '00:30'), EX131)
  })

  it('o Resumo conta os blocos que serão criados', async () => {
    const e: EntradaPlanejamento = { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS, blocoMin: 90, tempo: tempo([DIA, [[600, 645]], [], DIA, [[480, 700]], [[540, 580], [600, 640]], []]) }
    const conferir = async (agora: string) => {
      const p = await previaPlanejamento(b, e, agora)
      const jaFeitos = new Set((b.raw.prepare("select id from meta_items where status = 'concluido'").all() as { id: string }[]).map((x) => x.id))
      await criarPlanejamento(b, e, agora)
      const novos = (await lerSemana(b, agora)).itens.filter((i) => i.kind === 'activity' && !jaFeitos.has(i.id))
      expect(novos.length).toBeGreaterThan(5)
      const criados = Object.fromEntries(ATIVAS.map((d) => [d, new Set(novos.filter((i) => i.disciplinaId === d).map((i) => i.grupo)).size]))
      expect(Object.fromEntries(p.blocosPorDisciplina.map((d) => [d.id, d.blocos]))).toEqual(criados)
    }
    await conferir(as(SEG, '06:20'))
    // outra vez no mesmo dia, com um bloco já feito: a hora dele não está livre
    const { id } = (await doDia(SEG, as(SEG, '06:20'))).find((i) => i.horario?.ini === 1140)!
    await registrarBloco(b, { itemId: id, minutos: 90, terminou: true, iniciadaEm: as(SEG, '09:00') }, as(SEG, '10:30'))
    await conferir(as(SEG, '10:40'))
  })

  it('no Ciclo nenhum card tem hora, e o tempo da semana é a soma das faixas', async () => {
    const e: EntradaPlanejamento = { modo: 'ciclo', conteudo: 'mentor', disciplinas: ATIVAS, tempo: tempo() }
    expect((await previaPlanejamento(b, e, CEDO)).totalSemanalMin).toBe(7 * 195)
    expect(await lerDisponibilidade(b)).toEqual([0, 0, 0, 0, 0, 0, 0])
    await criarPlanejamento(b, e, CEDO)
    expect(await lerDisponibilidade(b)).toEqual(Array(7).fill(210))
    expect(await horasDosCards(b, SEG, DOM_FIM, CEDO)).toBeNull()
    const dia = await entradas()
    expect(dia.entradas.length).toBeGreaterThan(0)
    expect(dia.entradas.every((x) => !('horario' in x))).toBe(true)
  })

  it('refazer a qualquer hora: todo bloco novo ganha hora, depois de agora e sem sobrepor', { timeout: 60_000 }, async () => {
    let s = 7
    const sorte = (n: number) => (s = (s * 48271) % 2147483647) % n
    const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    for (let caso = 0; caso < 60; caso++) {
      b.raw.prepare('delete from meta_items').run()
      b.raw.prepare('delete from study_sessions').run()
      b.raw.prepare('delete from weekly_metas').run()
      const faixas: Faixa[] = []
      for (let ini = 300 + 5 * sorte(24), k = 0; k < 1 + sorte(4) && ini < 1300; k++) {
        const fim = Math.min(1440, ini + 30 + 5 * sorte(40))
        faixas.push([ini, fim])
        ini = fim + 5 * (1 + sorte(40))
      }
      await criar(CEDO, { tempo: tempo(todos(faixas)), blocoMin: [60, 80, 90, 120, 150, 180][sorte(6)]!, maxMateriasDia: [null, 2, 3][sorte(3)]! })
      const agora = 420 + sorte(900)
      for (const i of await doDia(SEG, CEDO)) if (i.kind === 'activity' && i.horario && i.horario.fim < agora && sorte(2)) await registrarBloco(b, { itemId: i.id, minutos: 1 + sorte(i.duracaoMin), terminou: sorte(3) > 0, iniciadaEm: as(SEG, hhmm(i.horario.ini)) }, as(SEG, hhmm(agora)))
      if (sorte(2)) await por({ kind: 'reinforcement', activityType: null, reinforcementLevel: 'leve', durationMin: 30, expiresAt: as(TER, '20:00') })
      const feitos = new Set((await doDia(SEG, CEDO)).filter((i) => i.status === 'concluido').map((i) => i.id))
      await gerarMetaSemanal(b, as(SEG, hhmm(agora)), true)
      const dia = await doDia(SEG, as(SEG, hhmm(agora)))
      const onde = `caso ${caso} às ${agora}: ${JSON.stringify(faixas)}`
      const normais = dia.filter((i) => !i.extra)
      expect(normais.filter((i) => !i.horario), onde).toEqual([])
      for (const i of normais) if (!feitos.has(i.id)) expect(i.horario!.ini, onde).toBeGreaterThanOrEqual(agora)
      const emOrdem = dia.flatMap((i) => (i.horario ? [i.horario] : [])).sort((x, y) => x.ini - y.ini)
      for (const [k, h] of emOrdem.entries()) if (k) expect(h.ini, onde).toBeGreaterThanOrEqual(emOrdem[k - 1]!.fim)
    }
  })
})

describe('6.31 trocar de horário', () => {
  it('EX-143 o de 45 passa às 19:00 e o de 60 às 19:45', async () => {
    await vazio(todos([[1140, 1260]]))
    const um = await por()
    const dois = await por({ durationMin: 45, disciplineId: 'rlm' })
    expect(await mapa()).toEqual({ [um]: '1140-1200', [dois]: '1200-1245' })
    expect(await trocarItens(b, um, dois, CEDO)).toEqual({ ok: true })
    expect(await mapa()).toEqual({ [dois]: '1140-1185', [um]: '1185-1245' })
  })

  it('pode separar blocos da mesma matéria, e o calendário segue a hora', async () => {
    await vazio(todos([[360, 555]]))
    const [a1, a2, c] = [await por(), await por(), await por({ disciplineId: 'rlm' })]
    expect(await trocarItens(b, a2!, c!, CEDO)).toEqual({ ok: true })
    expect((await entradas()).entradas.map((e) => e.itemId)).toEqual([a1, c, a2])
  })

  it('o bloco com teoria e questões troca inteiro, com a ordem de dentro', async () => {
    await vazio(todos([[360, 600]]))
    await topicos('t1')
    const teoria = await por({ activityType: 'teoria', topicId: 't1', durationMin: 80, grupo: 1 })
    const questoes = await por({ topicId: 't1', durationMin: 40, grupo: 1 })
    const outro = await por({ disciplineId: 'rlm' })
    expect(await trocarItens(b, outro, questoes, CEDO)).toEqual({ ok: true })
    expect(await mapa()).toEqual({ [outro]: '360-420', [teoria]: '420-500', [questoes]: '500-540' })
    expect(await recusa(trocarItens(b, teoria, questoes, CEDO))).toBe('Os dois cards são do mesmo bloco.')
  })

  it('recusa o que não pode trocar', async () => {
    await vazio()
    const a = await por()
    const terca = await por({ scheduledDate: TER })
    const extra = await por({ extra: true, durationMin: 30 })
    const feito = await por({ durationMin: 30 })
    await concluirItem(b, feito, CEDO)
    const ciclo = await por({ volta: 1, metaId: null, scheduledDate: null })
    const [marcada] = await revisar([SEG])
    const antes = await mapa()
    expect(await recusa(trocarItens(b, a, terca, CEDO))).toBe('Só dá para trocar blocos do mesmo dia.')
    expect(await recusa(trocarItens(b, a, feito, CEDO))).toBe('Só blocos por fazer trocam de horário.')
    expect(await recusa(trocarItens(b, a, extra, CEDO))).toBe('Os blocos do tempo do mentor não trocam de horário.')
    expect(await recusa(trocarItens(b, a, ciclo, CEDO))).toContain('ciclo')
    for (const [x, y] of [[a, marcada!], [marcada!, a]] as const) expect(await recusa(trocarItens(b, x, y, CEDO))).toContain('Revisão marcada')
    expect(await recusa(trocarItens(b, a, 'nao-existe', CEDO))).toContain('não encontrado')
    expect(await mapa()).toEqual(antes)
  })

  it('a hora do outro não pode ter passado; a do próprio bloco pode', async () => {
    await vazio()
    const manha = await por()
    const noite = await por({ disciplineId: 'rlm', durationMin: 90 })
    const agora = as(SEG, '10:00')
    expect(await mapa(SEG, agora)).toEqual({ [manha]: '360-420', [noite]: '1140-1230' })
    expect(await recusa(trocarItens(b, noite, manha, agora))).toBe('Esse horário já passou.')
    expect(await trocarItens(b, manha, noite, agora)).toEqual({ ok: true })
    expect(await mapa(SEG, agora)).toEqual({ [noite]: '360-450', [manha]: '1140-1200' })
  })

  it('quando um não cabe no lugar do outro, avisa e nada muda', async () => {
    await criar()
    const [curto, longo] = [await naHora(420), await naHora(1140)]
    const antes = await mapa()
    const ordem = () => b.raw.prepare('select id, day_order as o from meta_items where scheduled_date = ? order by id').all(SEG)
    const guardada = ordem()
    expect(await recusa(trocarItens(b, curto.id, longo.id, CEDO))).toBe('Esses blocos não cabem um no horário do outro.')
    expect(await mapa()).toEqual(antes)
    expect(ordem()).toEqual(guardada)
  })

  it('troca o que se vê, pela hora, mesmo que a ordem do dia seja outra', async () => {
    await vazio()
    // o de 45 não cabe no resto da manhã: na ordem do dia vem antes do de 30, na hora vem depois
    const [hora, meia2, meia] = [await por(), await por({ durationMin: 45, disciplineId: 'rlm' }), await por({ durationMin: 30, disciplineId: 'informatica' })]
    expect(await mapa()).toEqual({ [hora!]: '360-420', [meia]: '420-450', [meia2]: '1140-1185' })
    expect(await trocaveisCom(b, meia, CEDO)).toEqual([hora])
    expect(await trocarItens(b, meia, hora!, CEDO)).toEqual({ ok: true })
    expect(await mapa()).toEqual({ [meia]: '360-390', [hora!]: '390-450', [meia2]: '1140-1185' })
  })

  it('a lista para trocar só tem quem cabe no lugar', async () => {
    await criar()
    const [seis, curto, longo, medio] = [await naHora(360), await naHora(420), await naHora(1140), await naHora(1200)]
    expect(await trocaveisCom(b, curto.id, CEDO)).toEqual([seis.id])
    expect(await trocaveisCom(b, longo.id, CEDO)).toEqual([seis.id, medio.id])
    const antes = await mapa()
    for (const outro of [longo, medio]) expect(await recusa(trocarItens(b, curto.id, outro.id, CEDO))).toBe('Esses blocos não cabem um no horário do outro.')
    expect(await mapa()).toEqual(antes)
  })

  it('a lista fica sem o que a troca recusa por outro motivo', async () => {
    await vazio()
    const a = await por()
    await por({ scheduledDate: TER })
    await por({ extra: true, durationMin: 30 })
    await concluirItem(b, await por({ durationMin: 30 }), CEDO)
    const ciclo = await por({ volta: 1, metaId: null, scheduledDate: null })
    const [marcada] = await revisar([SEG])
    for (const id of [a, ciclo, marcada!, 'nao-existe']) expect(await trocaveisCom(b, id, CEDO)).toEqual([])
  })

  it('na lista, a hora do outro não pode ter passado; desligados, não há lista', async () => {
    await vazio()
    const manha = await por()
    const noite = await por({ disciplineId: 'rlm', durationMin: 90 })
    const agora = as(SEG, '10:00')
    expect(await trocaveisCom(b, noite, agora)).toEqual([])
    expect(await trocaveisCom(b, manha, agora)).toEqual([noite])
    await salvarDisponibilidade(b, Array(7).fill(210))
    expect(await trocaveisCom(b, manha, CEDO)).toEqual([])
  })

  it('trava didática: as questões não passam para antes da teoria do mesmo tópico', async () => {
    await vazio(todos([[360, 600]]))
    await topicos('t1', 't2')
    await b.orm.insert(schema.topicPrereqs).values({ topicId: 't2', prereqId: 't1' })
    const teoria = await por({ activityType: 'teoria', topicId: 't1' })
    const questoes = await por({ topicId: 't1' })
    const seguinte = await por({ activityType: 'teoria', topicId: 't2' })
    const antes = await mapa()
    expect(await trocarItens(b, teoria, questoes, CEDO)).toEqual({ ok: false, mensagem: 'Trava didática: as questões de Tópico t1 exigem a teoria antes.' })
    expect(await recusa(trocarItens(b, teoria, seguinte, CEDO))).toContain('Trava didática: Tópico t2')
    expect(await mapa()).toEqual(antes)
    // continuam na lista: quem escolhe lê o motivo
    expect(await trocaveisCom(b, teoria, CEDO)).toEqual([questoes, seguinte])
  })

  it('com os horários desligados não há o que trocar', async () => {
    await vazio()
    const [x, y] = [await por(), await por({ disciplineId: 'rlm' })]
    await salvarDisponibilidade(b, Array(7).fill(210))
    expect(await recusa(trocarItens(b, x!, y!, CEDO))).toBe('Os horários fixos estão desligados.')
  })

  it('mover para outro dia continua igual, e a hora se acerta sozinha', async () => {
    await vazio()
    const a = await por()
    const c = await por({ disciplineId: 'rlm' })
    expect(await moverItem(b, a, TER, 0, CEDO)).toEqual({ ok: true })
    expect([await mapa(), await mapa(TER)]).toEqual([{ [c]: '360-420' }, { [a]: '360-420' }])
    expect((await lerConfig(b)).horarios.ativo).toBe(true)
  })
})

describe('6.31 quem chega a um dia já montado', () => {
  const HORA = (h: string) => as(SEG, h)
  /** ninguém perde nem muda a hora por causa de quem chegou */
  const iguais = (antes: Record<string, string>, depois: Record<string, string>) => {
    for (const [id, h] of Object.entries(antes)) expect(depois[id], id).toBe(h)
  }
  const ruim = async (disciplinaId: string, agora: string) => {
    const { id } = await registrarBateria(b, { disciplinaId, certas: 10, erradas: 25, brancos: 5, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 25 }, duracaoMin: 20, iniciadaEm: agora, source: 'manual' }, agora)
    return reforcoDaBateria(b, id, agora)
  }
  const inicio = (h: string | undefined) => Number(h?.split('-')[0])

  it('o card movido para um dia cheio fica sem horário, e os do dia não mudam', async () => {
    await vazio()
    await por()
    await por({ disciplineId: 'rlm', durationMin: 30 })
    await por({ disciplineId: 'direito-penal', durationMin: 105 })
    const novo = await por({ scheduledDate: TER, durationMin: 45 })
    const antes = await mapa()
    expect(await moverItem(b, novo, SEG, 99, CEDO)).toEqual({ ok: true })
    const depois = await mapa()
    iguais(antes, depois)
    expect(depois[novo]).toBe('sem hora')
  })

  it('o card movido para hoje não vai para uma hora que já passou', async () => {
    await vazio()
    await por({ disciplineId: 'rlm' })
    const novo = await por({ scheduledDate: TER })
    const agora = HORA('10:00')
    const antes = await mapa(SEG, agora)
    expect(await moverItem(b, novo, SEG, 99, agora)).toEqual({ ok: true })
    const depois = await mapa(SEG, agora)
    iguais(antes, depois)
    expect(inicio(depois[novo])).toBeGreaterThanOrEqual(1140)
  })

  it('o card movido para o meio do dia não toma a hora dos que já estavam', async () => {
    await vazio()
    await por()
    await por({ disciplineId: 'rlm', durationMin: 30 })
    await por({ disciplineId: 'direito-penal' })
    await por({ disciplineId: 'informatica', durationMin: 45 })
    const novo = await por({ scheduledDate: TER, durationMin: 90 })
    const antes = await mapa()
    expect(await moverItem(b, novo, SEG, 99, CEDO)).toEqual({ ok: true })
    const depois = await mapa()
    iguais(antes, depois)
    expect(depois[novo]).toBe('sem hora')
  })

  it('o card movido para hoje começa a partir de agora, mesmo com vão de manhã', async () => {
    await vazio()
    await por({ disciplineId: 'rlm' })
    const novo = await por({ scheduledDate: TER, durationMin: 30 })
    const agora = HORA('10:00')
    const antes = await mapa(SEG, agora)
    expect(await moverItem(b, novo, SEG, 99, agora)).toEqual({ ok: true })
    const depois = await mapa(SEG, agora)
    iguais(antes, depois)
    expect(inicio(depois[novo])).toBeGreaterThanOrEqual(1140)
  })

  it('o reforço criado de manhã não tira a hora de quem já estava', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await criar()
    const primeiro = (await naHora(360)).disciplinaId!
    const agora = HORA('06:50')
    const antes = await mapa(SEG, agora)
    await ruim(primeiro, agora)
    const depois = await mapa(SEG, agora)
    const [reforco] = (await doDia(SEG, agora)).filter((i) => i.kind === 'reinforcement')
    expect(reforco).toBeDefined()
    for (const [id, h] of Object.entries(antes)) expect(depois[id], id).not.toBe('sem hora')
    if (reforco!.horario) expect(reforco!.horario.ini).toBeGreaterThanOrEqual(410)
  })

  it('o reforço que chega não joga pendente para hora passada nem desloca o que já foi feito', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await vazio(todos([[360, 450], [1140, 1290]]))
    const feito1 = await por()
    const feito2 = await por({ disciplineId: 'rlm', durationMin: 30 })
    await por({ disciplineId: 'informatica' })
    await por({ disciplineId: 'contabilidade' })
    await concluirItem(b, feito1, HORA('07:00'))
    await concluirItem(b, feito2, HORA('07:30'))
    const agora = HORA('10:00')
    const antes = await mapa(SEG, agora)
    await ruim('contabilidade', agora)
    const depois = await mapa(SEG, agora)
    const [reforco] = (await doDia(SEG, agora)).filter((i) => i.kind === 'reinforcement')
    expect(reforco).toBeDefined()
    expect(depois[feito1]).toBe(antes[feito1])
    expect(depois[feito2]).toBe(antes[feito2])
    for (const [id, h] of Object.entries(depois)) if (id !== feito1 && id !== feito2 && h !== 'sem hora') expect(inicio(h), id).toBeGreaterThanOrEqual(600)
    for (const id of Object.keys(antes)) expect(depois[id], id).not.toBe('sem hora')
  })

  it('o reforço que chega passa na frente, a partir de agora, quando todos ainda cabem', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' })
    await vazio(todos([[360, 450], [1140, 1440]]))
    await por({ disciplineId: 'informatica' })
    const agora = HORA('10:00')
    await ruim('portugues', agora)
    const [reforco] = (await doDia(SEG, agora)).filter((i) => i.kind === 'reinforcement')
    expect(reforco!.horario!.ini).toBe(1140)
  })

  it('mover um card não junta de novo os blocos que a troca separou', async () => {
    await vazio(todos([[360, 660]]))
    const [a1, a2, c] = [await por(), await por(), await por({ disciplineId: 'rlm' })]
    await trocarItens(b, a2!, c!, CEDO)
    const novo = await por({ scheduledDate: TER, disciplineId: 'informatica' })
    expect(await moverItem(b, novo, SEG, 99, CEDO)).toEqual({ ok: true })
    expect((await entradas()).entradas.map((e) => e.itemId)).toEqual([a1, c, a2, novo])
  })
})

describe('6.31 a troca é com quem foi escolhido', () => {
  it('não aceita a troca que acabaria trocando com outro bloco', async () => {
    await criar()
    const [a, d] = [await naHora(360), await naHora(1200)]
    const antes = await mapa()
    expect(await trocaveisCom(b, a.id, CEDO)).not.toContain(d.id)
    expect(await recusa(trocarItens(b, a.id, d.id, CEDO))).toBe('Esses blocos não cabem um no horário do outro.')
    expect(await mapa()).toEqual(antes)
  })
})

it('EX-382 horários fixos sem reserva da Arena: a última faixa vai até o fim com matéria', async () => {
  await criar(CEDO, { arena: { reserva: false, minutos: 15 } })
  const h = (await horasDosCards(b, SEG, SEG, CEDO))!
  expect(h.arena.size).toBe(0)
  expect(Math.max(...[...h.cards.values()].map((x) => x?.fim ?? 0))).toBe(1260)
  expect((await livresDasDatas(b, [TER], CEDO, undefined, 15))![TER]!.at(-1)![1]).toBeLessThanOrEqual(1245)
})
