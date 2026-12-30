// SPEC 6.43 — os cards do Mural, lidos dos mesmos blocos do cronograma.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco, aplicarSeed, baixarEstudo, concluirItem, criarPlanejamento, desfazerRegistroBloco, gerarMetaSemanal, lerMural, lerSemana, ligarBateria, migrar,
  reforcoDaBateria, registrarBateria, registrarBloco, registrarTempo, salvarConfig, salvarDisponibilidade, salvarNiveis, type Banco, type Edital
} from '../src/index'

let b: Banco
const em = (dia: string, hora = 13) => `${dia}T${String(hora).padStart(2, '0')}:00:00.000Z`
const DOM = '2026-12-20'
const TER = '2026-12-22'

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 150, 150])
  await salvarConfig(b, { inicioUso: DOM, arenaMinDia: 30 })
})
afterEach(() => b.fechar())

type Linha = { id: string; discipline_id: string; duration_min: number; scheduled_date: string; activity_type: string }
const sql = (s: string, ...p: unknown[]) => b.raw.prepare(s).run(...(p as never[]))
/** Um bloco de daqui a dois dias, ajustado para o tipo e o tempo do exemplo. */
async function bloco(tipo = 'teoria', min = 60): Promise<Linha> {
  await gerarMetaSemanal(b, em(DOM))
  const id = (b.raw.prepare("select id from meta_items where kind = 'activity' and revisao_marcada = 0 and scheduled_date = ? order by day_order").get(TER) as { id: string }).id
  sql('update meta_items set activity_type = ?, duration_min = ? where id = ?', tipo, min, id)
  return b.raw.prepare('select * from meta_items where id = ?').get(id) as Linha
}
const card = async (id: string, agora = em(DOM)) => (await lerMural(b, agora)).cards.find((c) => c.id === id)
const estudar = async (x: Linha, min: number) => {
  const { id } = await registrarTempo(b, { disciplinaId: x.discipline_id, tipo: x.activity_type as never, duracaoMin: min, iniciadaEm: em(DOM, 12) }, em(DOM))
  await baixarEstudo(b, id, em(DOM), x.id)
}
const bateria = (x: Linha, min: number) =>
  registrarBateria(b, { disciplinaId: x.discipline_id, certas: 8, erradas: 2, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: min, iniciadaEm: em(DOM, 12) }, em(DOM))
const reforco = (id: string, metaId: string | null = null) =>
  sql("insert into meta_items (id, meta_id, kind, reinforcement_level, discipline_id, duration_min, status, created_at, expires_at) values (?, ?, 'reinforcement', 'padrao', 'portugues', 60, 'pendente', ?, ?)", id, metaId, em(DOM), em('2026-12-27'))

describe('6.43 lerMural', () => {
  it('EX-351: adiantar e estudar o tempo todo: vai para Feito hoje', async () => {
    const x = await bloco()
    await estudar(x, 60)
    expect(await card(x.id)).toMatchObject({ feitoEm: DOM, feitoMin: 60, temRegistro: true })
  })
  it('EX-352: parte do tempo fica aberta, e na Semana o bloco segue pendente', async () => {
    const x = await bloco()
    await estudar(x, 32)
    expect(await card(x.id)).toMatchObject({ concluidoEm: null, feitoMin: 32 })
    expect((await lerSemana(b, em(DOM))).itens.find((i) => i.id === x.id)!.status).toBe('pendente')
  })
  it('EX-353: "terminei o conteúdo" com 32 min conclui, sem sobra na bandeja', async () => {
    const x = await bloco()
    const soltos = async () => (await lerMural(b, em(DOM))).cards.filter((c) => c.data === null).length
    const antes = await soltos()
    await registrarBloco(b, { itemId: x.id, minutos: 32, terminou: true, iniciadaEm: em(DOM, 12) }, em(DOM))
    expect(await card(x.id)).toMatchObject({ feitoEm: DOM, feitoMin: 32 })
    expect(await soltos()).toBe(antes)
  })
  it('EX-355: marcado como feito na tela Hoje aparece em Feito, sem registro', async () => {
    const x = await bloco()
    await concluirItem(b, x.id, em(DOM))
    expect(await card(x.id)).toMatchObject({ feitoEm: DOM, temRegistro: false, temBateria: false })
  })
  it('EX-357: a bateria do Mural conclui o bloco mesmo com menos tempo', async () => {
    const x = await bloco('questoes', 45)
    const { id } = await bateria(x, 21)
    await ligarBateria(b, { itemId: x.id, minutos: 21, sessaoId: id }, em(DOM))
    expect(await card(x.id)).toMatchObject({ feitoEm: DOM, feitoMin: 21, temBateria: true, placar: { certas: 8, erradas: 2 } })
  })
  it('EX-358: desfazer o registro devolve o bloco ao dia dele', async () => {
    const x = await bloco()
    await estudar(x, 60)
    await desfazerRegistroBloco(b, x.id, em(DOM))
    expect(await card(x.id)).toMatchObject({ concluidoEm: null, feitoMin: 0, data: TER, temRegistro: false })
  })
  it('EX-359: com bateria, o desfazer é recusado', async () => {
    const x = await bloco('questoes', 45)
    const { id } = await bateria(x, 45)
    await ligarBateria(b, { itemId: x.id, minutos: 45, sessaoId: id }, em(DOM))
    expect(await card(x.id)).toMatchObject({ temBateria: true })
    await expect(desfazerRegistroBloco(b, x.id, em(DOM))).rejects.toThrow('exclua a bateria no Histórico')
  })
  it('EX-361: no Ciclo, a terceira sessão da volta é feita e a primeira continua primeira', async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['contabilidade', 'portugues', 'informatica'] }, em(DOM))
    const sessoes = async () => (await lerMural(b, em(DOM))).cards.filter((c) => c.daVolta).sort((x, y) => x.ordem - y.ordem)
    const [primeira, , terceira] = await sessoes()
    await registrarBloco(b, { itemId: terceira!.id, minutos: terceira!.previstoMin, terminou: true, iniciadaEm: em(DOM, 11) }, em(DOM))
    const depois = await sessoes()
    expect(depois.find((c) => c.id === terceira!.id)!.feitoEm).toBe(DOM)
    expect(depois.filter((c) => c.concluidoEm === null)[0]!.id).toBe(primeira!.id)
    expect(await lerMural(b, em(DOM))).toMatchObject({ ciclo: true, volta: 1 })
  })
  it('EX-362: reforço com menos tempo fica aberto com o que falta, no mesmo prazo', async () => {
    reforco('r1')
    await registrarBloco(b, { itemId: 'r1', minutos: 20, terminou: false, iniciadaEm: em(DOM, 12) }, em(DOM))
    expect(await card('r1')).toMatchObject({ kind: 'reinforcement', concluidoEm: null, feitoMin: 20, expiresAt: em('2026-12-27') })
  })
  it('no Ciclo, o reforço criado pela bateria ruim aparece, com o dia marcado', async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['contabilidade', 'portugues', 'informatica'] }, em(DOM))
    const s = await registrarBateria(b, { disciplinaId: 'portugues', certas: 2, erradas: 8, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 8 }, duracaoMin: 30, iniciadaEm: em(DOM, 10) }, em(DOM))
    const r = (await reforcoDaBateria(b, s.id, em(DOM)))!
    const marcado = b.raw.prepare('select meta_id as meta, scheduled_date as data from meta_items where id = ?').get(r.id) as { meta: string | null; data: string | null }
    expect(marcado.meta).not.toBeNull()
    expect((await lerMural(b, em(DOM))).cards.find((c) => c.id === r.id)).toMatchObject({ kind: 'reinforcement', data: marcado.data, daVolta: false, concluidoEm: null })
  })
  it('revisão marcada e reforço sem cronograma aparecem; o não cumprido antigo e a revisão baixada, não', async () => {
    reforco('r1')
    sql("insert into meta_items (id, kind, activity_type, discipline_id, duration_min, scheduled_date, status, created_at, revisao_marcada) values ('rv', 'activity', 'revisao', 'portugues', 30, ?, 'pendente', ?, 1)", TER, em(DOM))
    sql("insert into meta_items (id, kind, activity_type, discipline_id, duration_min, scheduled_date, status, created_at, completed_at, revisao_marcada, baixa_por) values ('bx', 'activity', 'revisao', 'portugues', 30, ?, 'concluido', ?, ?, 1, 'rv')", DOM, em(DOM), em(DOM))
    const x = await bloco()
    const depois = (await lerMural(b, em('2026-12-28'))).cards.map((c) => c.id)
    expect(depois).not.toContain(x.id)
    const antes = (await lerMural(b, em(DOM))).cards.map((c) => c.id)
    expect(antes).toEqual(expect.arrayContaining(['r1', 'rv', x.id]))
    expect(antes).not.toContain('bx')
  })
  it('reforço vencido fica de fora', async () => {
    reforco('r1')
    expect(await card('r1', em('2026-12-28'))).toBeUndefined()
  })
  it('6.5: o card de questões avisa que a teoria ainda está por fazer', async () => {
    const x = await bloco('questoes')
    sql("insert into topics (id, discipline_id, ordem, titulo) values ('ponto', ?, 1, 'Pontuação')", x.discipline_id) // o edital de teste não tem assuntos
    sql("update meta_items set topic_id = 'ponto' where id = ?", x.id)
    sql("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, scheduled_date, day_order, status, created_at) select 'te', meta_id, 'activity', 'teoria', discipline_id, topic_id, 60, ?, 9, 'pendente', created_at from meta_items where id = ?", TER, x.id)
    const t = (await card(x.id))!
    expect(t.trava).toBe('Trava didática: a teoria de Pontuação ainda não foi feita. Ela está na terça, 22/12.')
  })
})
