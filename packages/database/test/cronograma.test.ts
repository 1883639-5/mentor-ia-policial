// SPEC 6.4 a 6.6 e 6.16 — cronograma de 7 a 30 dias no banco.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { MIGRACOES } from '../src/migrador'
import {
  abrirBanco,
  aplicarSeed,
  criarPlanejamento,
  cronogramaEm,
  definirDuracaoCronograma,
  desfazerRegistroBloco,
  encaixarNoDia,
  encerrarCronograma,
  encerrarEComecar,
  excluirSessao,
  falsoDominioDaBateria,
  gerarMetaSemanal,
  lancarSimulado,
  lerConfig,
  listarAvaliacoes,
  registrarTempo,
  resumoBriefing,
  lerSemana,
  migrar,
  moverItem,
  painelTipos,
  previaPlanejamento,
  reforcoDaBateria,
  reforcosDoSimuladoGravado,
  registrarBateria,
  registrarBloco,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  tempoLivreDoMentor,
  ultimoCronograma,
  type Banco,
  type Edital,
  type ItemSemana
} from '../src/index'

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

type Item = { id: string; meta: string | null; kind: string; status: string; data: string | null; d: string | null }
const itens = (onde = '1 = 1') => (b.raw.prepare(`select id, meta_id as meta, kind, status, scheduled_date as data, discipline_id as d from meta_items where ${onde} order by scheduled_date, day_order`).all() as Item[]).map((x) => ({ ...x }))
const linhas = () => (b.raw.prepare('select week_start as inicio, fim, legado from weekly_metas order by week_start').all() as object[]).map((x) => ({ ...x }))
const status = (id: string) => itens(`id = '${id}'`)[0]!.status
const atividadeDe = (data: string) => itens(`kind = 'activity' and scheduled_date = '${data}'`)[0]!

describe('migração 0014', () => {
  it('a meta antiga vira um cronograma legado até o domingo, com os cards intactos', () => {
    const velho = abrirBanco(':memory:')
    const antes = MIGRACOES.filter((m) => m.nome < '0014')
    velho.raw.exec('create table _migracoes (nome text primary key, aplicada_em text not null)')
    for (const m of antes) {
      for (const c of m.sql.split('--> statement-breakpoint')) if (c.trim()) velho.raw.exec(c)
      velho.raw.prepare('insert into _migracoes values (?, ?)').run(m.nome, em(DOM))
    }
    velho.raw.exec("insert into weekly_metas (id, week_start, gerada_em, modo_atraso) values ('m1', '2026-12-07', '2026-12-07T10:00:00Z', 0), ('m2', '2026-12-28', '2026-12-28T10:00:00Z', 1)")
    velho.raw.exec("insert into meta_items (id, meta_id, kind, duration_min, scheduled_date, created_at) values ('i1', 'm1', 'deepening', 30, '2026-12-08', '2026-12-07T10:00:00Z')")
    expect(migrar(velho.raw)).toEqual(MIGRACOES.slice(antes.length).map((m) => m.nome))
    expect((velho.raw.prepare('select id, week_start as i, fim, legado, modo_atraso as a from weekly_metas order by id').all() as object[]).map((x) => ({ ...x }))).toEqual([
      { id: 'm1', i: '2026-12-07', fim: '2026-12-13', legado: 1, a: 0 },
      { id: 'm2', i: '2026-12-28', fim: '2027-01-03', legado: 1, a: 1 }
    ])
    expect(velho.raw.prepare("select meta_id as m, status from meta_items where id = 'i1'").get()).toMatchObject({ m: 'm1', status: 'pendente' })
    velho.fechar()
  })
})

describe('6.16 criar o cronograma', () => {
  it('padrão de 7 dias a partir de hoje; com 20, há itens depois do dia 14', async () => {
    await gerarMetaSemanal(b, em(DOM))
    expect(linhas()).toEqual([{ inicio: DOM, fim: '2026-12-26', legado: 0 }])
    await encerrarCronograma(b, em('2026-12-22'))
    await salvarConfig(b, { diasCronograma: 20 })
    await gerarMetaSemanal(b, em('2026-12-22'))
    expect(await cronogramaEm(b, '2026-12-22')).toMatchObject({ inicio: '2026-12-22', fim: '2027-01-10', legado: false })
    const s = await lerSemana(b, em('2026-12-22'))
    expect([s.semanaInicio, s.fim, s.dias.length]).toEqual(['2026-12-22', '2027-01-10', 20])
    expect(s.itens.some((i) => i.data! > '2027-01-05')).toBe(true)
  })

  it('aberto 10 dias depois do fim: começa hoje, sem programação no intervalo, e o que sobrou vira não cumprido', async () => {
    await gerarMetaSemanal(b, em(DOM))
    await gerarMetaSemanal(b, em('2027-01-05'))
    expect(linhas()).toEqual([
      { inicio: DOM, fim: '2026-12-26', legado: 0 },
      { inicio: '2027-01-05', fim: '2027-01-11', legado: 0 }
    ])
    expect(itens("scheduled_date > '2026-12-26' and scheduled_date < '2027-01-05'")).toEqual([])
    expect(itens("scheduled_date < '2027-01-05'").every((i) => i.status === 'nao_cumprido')).toBe(true)
    expect(await ultimoCronograma(b)).toMatchObject({ inicio: '2027-01-05' })
  })

  it('a semana de segunda a domingo em curso na atualização segue até o domingo', async () => {
    b.raw.exec("insert into weekly_metas (id, week_start, fim, legado, gerada_em) values ('m1', '2026-12-14', '2026-12-20', 1, '2026-12-14T10:00:00Z')")
    expect(await gerarMetaSemanal(b, em('2026-12-16'))).toEqual({ id: 'm1', gerada: false })
    expect(await gerarMetaSemanal(b, em(DOM))).toEqual({ id: 'm1', gerada: false })
    expect((await lerSemana(b, em(DOM))).semanaInicio).toBe('2026-12-14')
    await gerarMetaSemanal(b, em('2026-12-21'))
    expect(await cronogramaEm(b, '2026-12-21')).toMatchObject({ inicio: '2026-12-21', fim: '2026-12-27', legado: false })
  })

  it('a continuação que estava na bandeja passa para o cronograma novo', async () => {
    const { id } = await gerarMetaSemanal(b, em(DOM))
    const bloco = atividadeDe(DOM)
    const r = await registrarBloco(b, { itemId: bloco.id, minutos: 20, terminou: false, iniciadaEm: em(DOM, 12) }, em(DOM))
    expect(itens(`id = '${r.sobraId}'`)[0]).toMatchObject({ meta: id, data: null })
    const novo = await gerarMetaSemanal(b, em('2026-12-27'))
    expect(itens(`id = '${r.sobraId}'`)[0]).toMatchObject({ meta: novo.id, data: null, status: 'pendente' })
  })
})

describe('6.16 refazer e encerrar', () => {
  it('refazer no dia 5 deixa o pendente do dia 2 como não cumprido, fora do Modo Atraso e da trava', async () => {
    const { id } = await gerarMetaSemanal(b, em(DOM))
    const perdido = atividadeDe('2026-12-21')
    const antes = (await lerSemana(b, em('2026-12-24'))).pendenteMin
    expect(await gerarMetaSemanal(b, em('2026-12-24'), true)).toEqual({ id, gerada: true })
    expect(linhas()).toEqual([{ inicio: DOM, fim: '2026-12-26', legado: 0 }])
    expect(status(perdido.id)).toBe('nao_cumprido')
    const s = await lerSemana(b, em('2026-12-24'))
    expect(s.pendenteMin).toBeLessThan(antes)
    expect(s.pendenteMin).toBe(s.itens.filter((i) => i.data! >= '2026-12-24' && !i.extra).reduce((a, i) => a + i.duracaoMin, 0))
    expect(s.itens.filter((i) => i.data! < '2026-12-24').every((i) => i.status === 'nao_cumprido')).toBe(true)
  })

  it('refazer preserva a continuação atrasada: ela não volta a ser programada', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const r = await registrarBloco(b, { itemId: atividadeDe(DOM).id, minutos: 20, terminou: false, iniciadaEm: em(DOM, 12) }, em(DOM))
    expect(await moverItem(b, r.sobraId!, '2026-12-21', 0, em(DOM))).toEqual({ ok: true })
    await gerarMetaSemanal(b, em('2026-12-23'), true)
    expect(itens(`id = '${r.sobraId}'`)[0]).toMatchObject({ status: 'pendente', data: '2026-12-21' })
  })

  it('encerrar no mesmo dia reaproveita a linha', async () => {
    const { id } = await gerarMetaSemanal(b, em(DOM))
    await encerrarCronograma(b, em(DOM))
    expect(await cronogramaEm(b, DOM)).toBeNull()
    await salvarConfig(b, { diasCronograma: 10 })
    expect(await gerarMetaSemanal(b, em(DOM, 14))).toEqual({ id, gerada: true })
    expect(linhas()).toEqual([{ inicio: DOM, fim: '2026-12-29', legado: 0 }])
    expect(itens("status = 'nao_cumprido'")).toEqual([])
    const blocosHoje = itens(`kind = 'activity' and scheduled_date = '${DOM}'`)
    expect(blocosHoje).toHaveLength(2)
  })

  it('encerrar no meio: o que já passou fica como não cumprido e o que viria some', async () => {
    const { id } = await gerarMetaSemanal(b, em(DOM))
    await encerrarCronograma(b, em('2026-12-22'))
    const novo = await gerarMetaSemanal(b, em('2026-12-22'))
    expect(linhas().map((l) => (l as { fim: string }).fim)).toEqual(['2026-12-21', '2026-12-28'])
    const velhos = itens(`meta_id = '${id}' and kind <> 'reinforcement' and scheduled_date is not null`)
    expect(velhos.length).toBeGreaterThan(0)
    expect(velhos.every((i) => i.status === 'nao_cumprido' && i.data! < '2026-12-22')).toBe(true)
    expect(itens("scheduled_date >= '2026-12-22'").every((i) => i.meta === novo.id)).toBe(true)
  })
})

describe('não cumprido', () => {
  const perder = async () => {
    await gerarMetaSemanal(b, em(DOM))
    const card = atividadeDe('2026-12-21')
    await gerarMetaSemanal(b, em('2026-12-24'), true)
    expect(status(card.id)).toBe('nao_cumprido')
    return card
  }

  it('registrar estudo conclui; desfazer devolve a não cumprido', async () => {
    const card = await perder()
    const r = await registrarBloco(b, { itemId: card.id, minutos: 60, terminou: true, iniciadaEm: em('2026-12-24', 12) }, em('2026-12-24'))
    expect(r.concluido).toBe(true)
    expect(status(card.id)).toBe('concluido')
    await desfazerRegistroBloco(b, card.id, em('2026-12-24', 14))
    expect(status(card.id)).toBe('nao_cumprido')
  })

  it('excluir a sessão pelo Histórico também devolve a não cumprido', async () => {
    const card = await perder()
    const r = await registrarBloco(b, { itemId: card.id, minutos: 60, terminou: true, iniciadaEm: em('2026-12-24', 12) }, em('2026-12-24'))
    await excluirSessao(b, r.sessaoId, em('2026-12-24', 14))
    expect(status(card.id)).toBe('nao_cumprido')
  })

  it('feito antes de refazer e desfeito depois: não cumprido; sem refazer, volta a pendente', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const [x, y] = [atividadeDe('2026-12-20'), atividadeDe('2026-12-21')]
    for (const i of [x, y]) await registrarBloco(b, { itemId: i.id, minutos: 60, terminou: true, iniciadaEm: em(i.data!, 12) }, em(i.data!))
    await desfazerRegistroBloco(b, x.id, em('2026-12-22'))
    expect(status(x.id)).toBe('pendente')
    await gerarMetaSemanal(b, em('2026-12-22'), true)
    await desfazerRegistroBloco(b, y.id, em('2026-12-22', 14))
    expect(status(y.id)).toBe('nao_cumprido')
  })

  it('a continuação de um card de cronograma encerrado nasce no atual', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const card = atividadeDe('2026-12-21')
    const novo = await gerarMetaSemanal(b, em('2026-12-27'))
    const r = await registrarBloco(b, { itemId: card.id, minutos: 20, terminou: false, iniciadaEm: em('2026-12-27', 12) }, em('2026-12-27'))
    expect(itens(`id = '${r.sobraId}'`)[0]).toMatchObject({ meta: novo.id, status: 'pendente' })
  })

  it('não volta ao calendário por arrasto', async () => {
    const card = await perder()
    await expect(moverItem(b, card.id, '2026-12-25', 0, em('2026-12-24'))).rejects.toThrow('não cumprido')
  })
})

describe('6.5 mover no cronograma', () => {
  it('só de hoje ao fim', async () => {
    await salvarConfig(b, { diasCronograma: 10 })
    await gerarMetaSemanal(b, em(DOM))
    const livre = async (data: string) => moverItem(b, itens("kind = 'activity'").at(-1)!.id, data, 0, em('2026-12-22'))
    await expect(livre('2026-12-21')).rejects.toThrow('hoje')
    await expect(livre('2026-12-30')).rejects.toThrow('29/12')
  })

  it('o card entra junto dos da mesma matéria', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const poe = (id: string, d: string, ordem: number) =>
      b.raw.prepare(`insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, scheduled_date, day_order, created_at) select ?, id, 'activity', 'livre', ?, 30, '2026-12-25', ?, ? from weekly_metas`).run(id, d, ordem, em(DOM))
    b.raw.exec("delete from meta_items where scheduled_date = '2026-12-25'")
    poe('p1', 'portugues', 0), poe('p2', 'portugues', 1), poe('c1', 'contabilidade', 2)
    b.raw.prepare(`insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, created_at) select 'p3', id, 'activity', 'livre', 'portugues', 30, ? from weekly_metas`).run(em(DOM))
    expect(await moverItem(b, 'p3', '2026-12-25', 3, em(DOM))).toEqual({ ok: true })
    expect(itens("scheduled_date = '2026-12-25'").map((i) => i.id)).toEqual(['p1', 'p2', 'p3', 'c1'])
  })
})

describe('6.6 e 6.23 num cronograma longo', () => {
  const soma = (xs: ItemSemana[]) => xs.reduce((a, i) => a + i.duracaoMin, 0)

  it('o Modo Atraso olha até sábado, com os atrasados somados', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await gerarMetaSemanal(b, em(DOM))
    const s = await lerSemana(b, em('2026-12-23'))
    expect(s.capacidadeMin).toBe(4 * 120)
    expect(s.pendenteMin).toBe(soma(s.itens.filter((i) => i.data! <= '2026-12-26' && !i.extra)))
    expect(s.pendenteMin).toBeLessThan(soma(s.itens.filter((i) => !i.extra)))
  })

  it('perto do fim, a conta para no último dia do cronograma', async () => {
    await salvarConfig(b, { diasCronograma: 10 }) // 20/12 a 29/12, terça
    await gerarMetaSemanal(b, em(DOM))
    expect((await lerSemana(b, em('2026-12-28'))).capacidadeMin).toBe(2 * 120)
  })

  it('o tempo do mentor é por trecho de 7 dias', async () => {
    await salvarConfig(b, { diasCronograma: 10, nivelMentor: 'dificil' })
    await gerarMetaSemanal(b, em(DOM))
    const cheio = await tempoLivreDoMentor(b, DOM)
    expect(cheio).toBeGreaterThan(0)
    expect(await tempoLivreDoMentor(b, '2026-12-27')).toBe(Math.round((cheio * 3) / 7))
    b.raw.prepare("update meta_items set extra = 1, duration_min = 20 where id = ?").run(atividadeDe('2026-12-22').id)
    expect(await tempoLivreDoMentor(b, '2026-12-26')).toBe(cheio - 20)
    expect(await tempoLivreDoMentor(b, '2026-12-27')).toBe(Math.round((cheio * 3) / 7))
    expect(await tempoLivreDoMentor(b, '2026-12-30')).toBe(0)
  })
})

describe('cards que entram depois', () => {
  const ordemDo = (data: string) => itens(`scheduled_date = '${data}' and status = 'pendente'`)
  const emSequencia = (data: string) => {
    const ds = ordemDo(data).map((i) => i.d).filter((d, k, t) => d && d !== t[k - 1])
    return new Set(ds).size === ds.length
  }

  it('6.2: o reforço abre o dia junto dos cards da matéria dele', async () => {
    await salvarConfig(b, { nivelMentor: 'facil' }) // sem tempo do mentor
    await gerarMetaSemanal(b, em(DOM))
    const ultima = ordemDo(DOM).filter((i) => i.kind === 'activity').at(-1)!.d!
    const s = await registrarBateria(b, { disciplinaId: ultima, certas: 4, erradas: 10, brancos: 6, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 10 }, duracaoMin: 30 }, em(DOM))
    const r = await reforcoDaBateria(b, s.id, em(DOM))
    const dia = ordemDo(DOM)
    expect(dia[0]!.id).toBe(r!.id)
    expect(dia[1]).toMatchObject({ kind: 'activity', d: ultima })
    expect(emSequencia(DOM)).toBe(true)
  })

  it('6.8: os reforços do simulado entram nos próximos dias do cronograma em curso, até o prazo', async () => {
    await salvarConfig(b, { diasCronograma: 30, nivelMentor: 'facil' })
    await salvarDisponibilidade(b, [60, 60, 60, 60, 60, 60, 60])
    await gerarMetaSemanal(b, em(DOM))
    b.raw.exec("delete from meta_items where kind <> 'reinforcement'")
    const placar = (disciplinaId: string) => ({ disciplinaId, certas: 4, erradas: 12, brancos: 8 })
    const s = await lancarSimulado(b, { titulo: 'S', data: '2026-12-22', linhas: ['contabilidade', 'informatica', 'portugues'].map(placar) }, em('2026-12-22'))
    const rs = await reforcosDoSimuladoGravado(b, s.id, em('2026-12-22'))
    expect(rs.length).toBeGreaterThanOrEqual(2)
    const datas = rs.map((r) => ({ data: itens(`id = '${r.id}'`)[0]!.data!, vence: r.expiresAt }))
    expect(datas[0]!.data).toBe('2026-12-27')
    expect(datas[1]!.data).toBe('2026-12-28') // 30 min livres por dia, 30 por reforço
    for (const d of datas) expect(Date.parse(`${d.data}T03:00:00Z`)).toBeLessThan(Date.parse(d.vence))
  })

  it('6.8: cronograma que acaba antes do domingo deixa o reforço na bandeja, para o próximo', async () => {
    await gerarMetaSemanal(b, em(DOM)) // até sábado, 26/12
    const s = await lancarSimulado(b, { titulo: 'S', data: '2026-12-22', linhas: [{ disciplinaId: 'contabilidade', certas: 4, erradas: 12, brancos: 8 }] }, em('2026-12-22'))
    const [r] = await reforcosDoSimuladoGravado(b, s.id, em('2026-12-22'))
    expect(itens(`id = '${r!.id}'`)[0]!.data).toBeNull()
    await gerarMetaSemanal(b, em('2026-12-27'))
    expect(itens(`id = '${r!.id}'`)[0]!.data).toBe('2026-12-27')
  })

  it('6.3: o Mapeamento procura lugar só nos próximos 7 dias', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await salvarNiveis(b, { contabilidade: 4 })
    await gerarMetaSemanal(b, em(DOM))
    // livre só depois do sétimo dia
    b.raw.exec("delete from meta_items where scheduled_date > '2026-12-26' or discipline_id = 'contabilidade' or kind = 'deepening'")
    b.raw.exec("update meta_items set duration_min = 120 where kind = 'activity'")
    let fd = null
    for (const h of [10, 11, 12]) {
      const s = await registrarBateria(b, { disciplinaId: 'contabilidade', certas: 11, erradas: 4, brancos: 5, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 4 }, duracaoMin: 1 }, em(DOM, h))
      fd ??= await falsoDominioDaBateria(b, s.id, em(DOM, h))
    }
    expect(fd).toMatchObject({ tipo: 'rebaixar' })
    expect(itens(`id = '${fd!.mapeamento!.id}'`)[0]!.data).toBeNull()
  })

  it('6.19: "Pôr no cronograma" e o desafio entram junto da matéria', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const [primeira] = ordemDo(DOM).filter((i) => i.kind === 'activity')
    b.raw.prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, created_at) select 'novo', id, 'activity', 'questoes', ?, 30, ? from weekly_metas").run(primeira!.d, em(DOM))
    await encaixarNoDia(b, 'novo', DOM, em(DOM))
    expect(ordemDo(DOM).map((i) => i.id).indexOf('novo')).toBe(ordemDo(DOM).findLastIndex((i) => i.d === primeira!.d))
    expect(ordemDo(DOM).at(-1)!.id).not.toBe('novo')
    expect(emSequencia(DOM)).toBe(true)
  })
})

describe('6.16 duração no planejamento', () => {
  const plano = { modo: 'cronograma' as const, conteudo: 'mentor' as const, disciplinas: ['portugues', 'contabilidade'] }

  it('a duração é um inteiro de 7 a 30', async () => {
    for (const dias of [6, 31, 7.5]) {
      await expect(criarPlanejamento(b, { ...plano, dias }, em(DOM))).rejects.toThrow('O cronograma vai de 7 a 30 dias.')
      await expect(previaPlanejamento(b, { ...plano, dias }, em(DOM))).rejects.toThrow('7 a 30')
      await expect(definirDuracaoCronograma(b, dias)).rejects.toThrow('7 a 30')
      await expect(encerrarEComecar(b, dias, em(DOM))).rejects.toThrow('7 a 30')
    }
    expect(linhas()).toEqual([])
  })

  it('criar encerra o atual e começa outro hoje, com a duração pedida', async () => {
    await gerarMetaSemanal(b, em(DOM))
    const previa = await previaPlanejamento(b, { ...plano, dias: 20 }, em('2026-12-23'))
    expect(previa).toMatchObject({ inicio: '2026-12-23', fim: '2027-01-11', avaliaEncerrado: false })
    expect(previa.cardsQueSaem).toBe(itens("status = 'pendente' and kind <> 'reinforcement' and (scheduled_date >= '2026-12-23' or scheduled_date is null)").length)
    expect(previa.blocosPorDisciplina.reduce((a, d) => a + d.blocos, 0)).toBe(40) // 2 blocos de 60 por dia, 20 dias
    await criarPlanejamento(b, { ...plano, dias: 20 }, em('2026-12-23'))
    expect((await lerConfig(b)).diasCronograma).toBe(20)
    expect(linhas()).toEqual([
      { inicio: DOM, fim: '2026-12-22', legado: 0 },
      { inicio: '2026-12-23', fim: '2027-01-11', legado: 0 }
    ])
    expect(itens("scheduled_date < '2026-12-23'").every((i) => i.status === 'nao_cumprido')).toBe(true)
    expect(new Set(itens("scheduled_date >= '2026-12-23' and kind = 'activity'").map((i) => i.d))).toEqual(new Set(plano.disciplinas))
  })

  it('sem duração pedida, vale a que está guardada', async () => {
    await definirDuracaoCronograma(b, 10)
    await criarPlanejamento(b, plano, em(DOM))
    expect(linhas()).toEqual([{ inicio: DOM, fim: '2026-12-29', legado: 0 }])
  })

  it('mudar a duração só vale para o próximo', async () => {
    await gerarMetaSemanal(b, em(DOM))
    await definirDuracaoCronograma(b, 15)
    await gerarMetaSemanal(b, em('2026-12-22'))
    await gerarMetaSemanal(b, em('2026-12-27'))
    expect(linhas().map((l) => (l as { fim: string }).fim)).toEqual(['2026-12-26', '2027-01-10'])
  })

  it('encerrar e começar outro vale na hora', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await gerarMetaSemanal(b, em(DOM))
    expect((await previaPlanejamento(b, { ...plano, dias: 7 }, em('2026-12-29'))).avaliaEncerrado).toBe(true)
    const r = await encerrarEComecar(b, 12, em('2026-12-29'))
    expect(await cronogramaEm(b, '2026-12-29')).toMatchObject({ id: r.id, inicio: '2026-12-29', fim: '2027-01-09' })
    expect((await lerConfig(b)).diasCronograma).toBe(12)
  })

  it('encerrar no dia 10 gera a avaliação dos 9 dias, e no dia 4 não gera', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await gerarMetaSemanal(b, em(DOM))
    await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 60, iniciadaEm: em(DOM), source: 'manual' }, em(DOM))
    await encerrarEComecar(b, 20, em('2026-12-23')) // dia 4: 3 dias
    expect(listarAvaliacoes(b)).toEqual([])
    await encerrarEComecar(b, 20, em('2027-01-01')) // dia 10 do segundo: 9 dias
    expect(listarAvaliacoes(b).map((r) => [r.inicio, r.fim])).toEqual([['2026-12-23', '2026-12-31']])
  })
})

describe('Painéis: tempo por tipo no cronograma (etapa B, tarefa 11)', () => {
  it('o período cronograma vai do início do atual até hoje e deixa de fora a véspera', async () => {
    await salvarConfig(b, { diasCronograma: 20 })
    await gerarMetaSemanal(b, em('2026-12-20'))
    const tempo = (dia: string, tipo: 'teoria' | 'revisao' | 'lei_seca') => registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: em(dia, 12), tipo }, em(dia, 20))
    await tempo('2026-12-19', 'lei_seca') // a véspera: sábado, antes do cronograma
    await tempo('2026-12-20', 'teoria')
    await tempo('2026-12-23', 'revisao')
    const linhas = async (hoje: string) => (await painelTipos(b, 'cronograma', em(hoje, 20))).linhas.map((l) => l.linha).sort()
    expect(await linhas('2026-12-23')).toEqual(['revisao', 'teoria'])
    // o cronograma de 20 dias não vira na quarta seguinte, como a semana viraria
    expect(await linhas('2026-12-27')).toEqual(['revisao', 'teoria'])
    expect((await painelTipos(b, 'tudo', em('2026-12-27', 20))).totalMin).toBe(90)
  })
  it('sem cronograma em curso, conta só o dia de hoje', async () => {
    await registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: em('2026-12-20', 12), tipo: 'teoria' }, em('2026-12-20', 20))
    expect((await painelTipos(b, 'cronograma', em('2026-12-21', 20))).linhas).toEqual([])
  })
})

describe('Briefing: o cronograma no lugar da semana (etapa B, tarefa 11)', () => {
  it('minutos estudados no período, do total disponível nele', async () => {
    await salvarConfig(b, { diasCronograma: 10 })
    await gerarMetaSemanal(b, em(DOM)) // 20/12 a 29/12, 10 dias de 150 min
    const tempo = (dia: string, min: number) => registrarTempo(b, { disciplinaId: 'portugues', duracaoMin: min, iniciadaEm: em(dia, 12), tipo: 'teoria' }, em(dia, 20))
    await tempo('2026-12-19', 45) // a véspera não conta
    await tempo(DOM, 60)
    await tempo('2026-12-28', 30) // já passou do sábado: a semana teria virado, o cronograma não
    const r = await resumoBriefing(b, em('2026-12-28', 20))
    expect(r.minutosSemana).toBe(90)
    expect(r.metaSemanaMin).toBe(1500)
    expect(r.progressoSemana).toBeCloseTo(90 / 1500)
  })
  it('só a disponibilidade dos dias do cronograma entra no total', async () => {
    await salvarDisponibilidade(b, [100, 100, 100, 100, 100, 0, 0])
    await salvarConfig(b, { diasCronograma: 10 })
    await gerarMetaSemanal(b, em(DOM)) // dom 20/12 a ter 29/12
    const r = await resumoBriefing(b, em(DOM, 20))
    expect(r.metaSemanaMin).toBe(700) // seg 21 a sex 25 e seg 28 e ter 29: 7 dias de 100 min; os fins de semana são zero
  })
  it('sem cronograma em curso, vale a semana de domingo a sábado', async () => {
    const r = await resumoBriefing(b, em('2026-12-23', 20))
    expect(r.metaSemanaMin).toBe(1050)
  })
})

describe('blocos ajustados no Resumo (SPEC 6.16)', () => {
  const plano = { modo: 'cronograma' as const, conteudo: 'livre' as const, dias: 14, blocoMin: 60, maxMateriasDia: null }
  const duas = () => (edital as Edital).disciplinas.slice(0, 2).map((d) => d.id)
  // 14 dias com 2 blocos de 1h (150 min menos 30 da Arena) = 28 blocos
  const porMateria = (de: string, ate: string) =>
    Object.fromEntries((b.raw.prepare("select discipline_id as d, count(*) as n from meta_items where kind = 'activity' and scheduled_date between ? and ? group by 1").all(de, ate) as { d: string; n: number }[]).map((x) => [x.d, x.n]))

  it('a prévia e o que é criado seguem o ajuste', async () => {
    const [x, y] = duas() as [string, string]
    const e = { ...plano, disciplinas: [x, y], blocos: { [x]: 20, [y]: 8 } }
    const p = await previaPlanejamento(b, e, em(DOM))
    expect(Object.fromEntries(p.blocosPorDisciplina.map((d) => [d.id, d.blocos]))).toEqual(e.blocos)
    expect(p.maxBlocosPorMateria).toBe(28)
    expect((await criarPlanejamento(b, e, em(DOM))).blocos).toEqual(e.blocos)
    expect(porMateria('2026-12-20', '2027-01-02')).toEqual(e.blocos)
  })
  it('o próximo cronograma mantém a proporção, em outra duração', async () => {
    const [x, y] = duas() as [string, string]
    await criarPlanejamento(b, { ...plano, disciplinas: [x, y], blocos: { [x]: 21, [y]: 7 } }, em(DOM))
    await encerrarEComecar(b, 8, em('2027-01-03'))
    expect(porMateria('2027-01-03', '2027-01-10')).toEqual({ [x]: 12, [y]: 4 })
  })
  it('o Resumo conta o que não ganha dia e o que fica sem matéria', async () => {
    const [x, y] = duas() as [string, string]
    // 5 blocos de 1h por dia: 35, mas duas matérias vão só até 14 cada; e com 1 matéria por dia, 2 blocos por dia
    await salvarDisponibilidade(b, [330, 330, 330, 330, 330, 330, 330])
    const e = { ...plano, dias: 7, maxMateriasDia: 1, disciplinas: [x, y] }
    const p = await previaPlanejamento(b, e, em(DOM))
    await criarPlanejamento(b, e, em(DOM))
    const criado = porMateria('2026-12-20', '2026-12-26')
    expect(p.blocosSemMateria).toBe(7)
    expect(Object.fromEntries(p.semDia.map((d) => [d.id, d.blocos]))).toEqual(Object.fromEntries(p.blocosPorDisciplina.map((d) => [d.id, d.blocos - (criado[d.id] ?? 0)])))
    expect(p.semDia.reduce((a, d) => a + d.blocos, 0)).toBe(14)
  })
  it('recusa matéria fora do plano, número quebrado, negativo e tudo zero', async () => {
    const [x, y] = duas() as [string, string]
    for (const blocos of [{ outra: 3 }, { [x]: 1.5 }, { [x]: -1, [y]: 3 }, { [x]: 0, [y]: 0 }])
      await expect(previaPlanejamento(b, { ...plano, disciplinas: [x, y], blocos }, em(DOM))).rejects.toThrow('Ajuste dos blocos inválido')
  })
})
