import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  acrescentarExtras,
  adicionarEstudo,
  ajustarCiclo,
  aplicarSeed,
  baixarEstudo,
  criarPlanejamento,
  editarItem,
  excluirExtra,
  excluirItem,
  lerCiclo,
  migrar,
  planejamentoAtivo,
  registrarTempo,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  salvarVolta,
  type Banco,
  type CicloVisao,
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
const CONT = 'contabilidade'
const PORT = 'portugues'
const INF = 'informatica'
const MUDOU = 'A volta mudou enquanto você editava. Abra de novo para ver como ficou.'
const COM_ESTUDO = 'Este card tem estudo registrado: desfaça o registro antes de trocar a matéria.'

type Linha = { id: string; status: string; concluido_min: number | null; activity_type: string; topic_id: string | null; discipline_id: string; scheduled_date: string | null; duration_min: number; da_pessoa: number; day_order: number; grupo: number | null }
const itens = (onde: string): Linha[] => b.raw.prepare(`select * from meta_items where ${onde} order by scheduled_date, volta, day_order`).all() as Linha[]
const ciclo = async (): Promise<CicloVisao> => (await lerCiclo(b, AGORA))!
const resumo = (c: CicloVisao) => c.sessoes.map((s) => [s.disciplinaId, s.minutos])
const pendentes = (c: CicloVisao) => c.sessoes.filter((s) => !s.feita).map((s) => ({ ids: s.ids, disciplinaId: s.disciplinaId, minutos: s.minutos }))
/** Estuda a matéria o tempo dado, com a baixa. */
const estudar = async (d: string, min = 60) => baixarEstudo(b, (await registrarTempo(b, { disciplinaId: d, duracaoMin: min, iniciadaEm: '2026-12-14T11:00:00.000Z', tipo: 'teoria' }, AGORA)).id, AGORA)
const criar = (conteudo: 'livre' | 'mentor' = 'livre', blocoMin = 60, voltaMin: Record<string, number> = { [INF]: 120, [CONT]: 60, [PORT]: 60 }) =>
  criarPlanejamento(b, { modo: 'ciclo', conteudo, disciplinas: Object.keys(voltaMin), voltaMin, blocoMin }, '2026-12-14T10:00:00.000Z')
/** A volta do exemplo do desenho: Inf · Cont · Inf · Port. */
async function voltaDoExemplo(): Promise<CicloVisao> {
  const p = pendentes(await ciclo())
  const inf = p.filter((s) => s.disciplinaId === INF)
  const sessoes = [inf[0]!, p.find((s) => s.disciplinaId === CONT)!, inf[1]!, p.find((s) => s.disciplinaId === PORT)!]
  expect(await salvarVolta(b, { volta: 1, sessoes, excluidos: [] }, AGORA)).toEqual({ ok: true, voltaFechada: false })
  return ciclo()
}

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])))
  await salvarDisponibilidade(b, [135, 135, 135, 135, 135, 135, 135])
  await salvarConfig(b, { inicioUso: HOJE })
  await criar()
})
afterEach(() => b.fechar())

describe('SPEC 6.17: editar a volta', () => {
  it('EX-255: Português no começo passa a ser a próxima', async () => {
    const p = pendentes(await voltaDoExemplo())
    await salvarVolta(b, { volta: 1, sessoes: [p[3]!, p[0]!, p[1]!, p[2]!], excluidos: [] }, AGORA)
    const c = await ciclo()
    expect(resumo(c).map((x) => x[0])).toEqual([PORT, INF, CONT, INF])
    expect(c.sequencia[0]).toMatchObject({ disciplinaId: PORT, status: 'proxima' })
  })

  it('EX-256: a sessão feita fica no começo e não muda', async () => {
    await voltaDoExemplo()
    await estudar(INF)
    const c = await ciclo()
    const p = pendentes(c)
    expect(p).toHaveLength(3)
    await salvarVolta(b, { volta: 1, sessoes: [p[2]!, p[0]!, p[1]!], excluidos: [] }, AGORA)
    const d = await ciclo()
    expect(d.sessoes.map((s) => [s.disciplinaId, s.feita])).toEqual([[INF, true], [PORT, false], [CONT, false], [INF, false]])
  })

  it('trocar a matéria, mudar o tempo, excluir e adicionar de uma vez', async () => {
    const p = pendentes(await voltaDoExemplo())
    const r = await salvarVolta(b, { volta: 1, sessoes: [{ ...p[0]!, disciplinaId: PORT }, { ids: [], disciplinaId: CONT, minutos: 30 }, { ...p[1]!, minutos: 45 }, p[3]!], excluidos: p[2]!.ids }, AGORA)
    expect(r).toEqual({ ok: true, voltaFechada: false })
    expect(resumo(await ciclo())).toEqual([[PORT, 60], [CONT, 30], [CONT, 45], [PORT, 60]])
    expect(itens('volta = 1').map((x) => x.da_pessoa)).toEqual([1, 1, 0, 0])
  })

  it.each(['livre', 'mentor'] as const)('EX-257: a ordem guardada vale na volta seguinte (%s)', async (conteudo) => {
    await criar(conteudo)
    const p = pendentes(await ciclo())
    const de = (d: string) => p.find((s) => s.disciplinaId === d)!
    const ficam = [de(PORT), de(INF), { ...de(CONT), minutos: 30 }]
    const sai = p.filter((s) => !ficam.some((f) => f.ids[0] === s.ids[0]))
    await salvarVolta(b, { volta: 1, sessoes: ficam, excluidos: sai.flatMap((s) => s.ids), repetir: true }, AGORA)
    await estudar(PORT)
    await estudar(INF)
    await estudar(CONT, 30)
    const c = await ciclo()
    expect(c.volta).toBe(2)
    expect(resumo(c)).toEqual([[PORT, 60], [INF, 60], [CONT, 30]])
    expect(c.ordemGuardada).toBe('ligada')
    if (conteudo === 'mentor') expect(itens(`volta = 2 and discipline_id = '${CONT}'`)[0]!.topic_id).toBe('cont-1')
  })

  it('sem repetir, a volta seguinte é a do Mentor; sem dizer nada, a escolha não muda', async () => {
    const doMentor = resumo(await ciclo())
    const p = pendentes(await voltaDoExemplo())
    expect((await ciclo()).ordemGuardada).toBe('nunca')
    await salvarVolta(b, { volta: 1, sessoes: [p[3]!], excluidos: p.slice(0, 3).flatMap((s) => s.ids), repetir: false }, AGORA)
    expect((await ciclo()).ordemGuardada).toBe('desligada')
    await estudar(PORT)
    expect(resumo(await ciclo())).toEqual(doMentor)
  })

  it('EX-258: esvaziar a volta começa a seguinte', async () => {
    await estudar(INF)
    const p = pendentes(await ciclo())
    expect(await salvarVolta(b, { volta: 1, sessoes: [], excluidos: p.flatMap((s) => s.ids) }, AGORA)).toEqual({ ok: true, voltaFechada: true })
    expect((await ciclo()).volta).toBe(2)
  })

  it('EX-258: excluir a única pendente também', async () => {
    await estudar(INF)
    for (const s of pendentes(await ciclo())) for (const id of s.ids) await excluirItem(b, id, AGORA)
    const c = await ciclo()
    expect(c.volta).toBe(2)
    expect(pendentes(c).length).toBeGreaterThan(0)
  })

  it('a volta mudou com a janela aberta: recusa e não grava nada', async () => {
    const p = pendentes(await voltaDoExemplo())
    const recusa = { ok: false, mensagem: MUDOU }
    expect(await salvarVolta(b, { volta: 2, sessoes: p, excluidos: [] }, AGORA)).toEqual(recusa)
    // um pendente que a janela não conhecia
    expect(await salvarVolta(b, { volta: 1, sessoes: p.slice(1), excluidos: [] }, AGORA)).toEqual(recusa)
    // um que já foi feito em outro aparelho
    await estudar(INF)
    const antes = itens('volta = 1')
    expect(await salvarVolta(b, { volta: 1, sessoes: [...p].reverse(), excluidos: [] }, AGORA)).toEqual(recusa)
    expect(itens('volta = 1')).toEqual(antes)
  })

  it('sessão com estudo: muda de lugar e de tempo, mas não de matéria, nem sai, nem fica menor que o feito', async () => {
    await voltaDoExemplo()
    await estudar(INF, 30)
    const p = pendentes(await ciclo())
    const [inf, ...resto] = p as [(typeof p)[0], ...typeof p]
    await expect(salvarVolta(b, { volta: 1, sessoes: [{ ...inf, disciplinaId: PORT }, ...resto], excluidos: [] }, AGORA)).rejects.toThrow(COM_ESTUDO)
    await expect(salvarVolta(b, { volta: 1, sessoes: resto, excluidos: inf.ids }, AGORA)).rejects.toThrow(/desfaça o registro antes de excluir/)
    await expect(salvarVolta(b, { volta: 1, sessoes: [{ ...inf, minutos: 20 }, ...resto], excluidos: [] }, AGORA)).rejects.toThrow(/menos que o já estudado/)
    expect(await salvarVolta(b, { volta: 1, sessoes: [...resto, { ...inf, minutos: 45 }], excluidos: [] }, AGORA)).toMatchObject({ ok: true })
    expect((await ciclo()).sessoes.at(-1)).toMatchObject({ disciplinaId: INF, minutos: 45, feitoMin: 30 })
  })

  it.each([4, 1441, 30.5])('recusa duração de %s min', async (minutos) => {
    const p = pendentes(await ciclo())
    await expect(salvarVolta(b, { volta: 1, sessoes: [{ ...p[0]!, minutos }, ...p.slice(1)], excluidos: [] }, AGORA)).rejects.toThrow(/5 min a 24h/)
  })

  it('bloco com teoria e questões: uma sessão só, e o tempo novo é dividido entre as partes', async () => {
    await criar('mentor', 120, { [CONT]: 240, [PORT]: 120 })
    const c = await ciclo()
    const alvo = c.sessoes.find((s) => s.ids.length > 1)!
    expect(alvo.minutos).toBe(120)
    await salvarVolta(b, { volta: 1, sessoes: pendentes(c).map((s) => (s.ids[0] === alvo.ids[0] ? { ...s, minutos: 60 } : s)), excluidos: [] }, AGORA)
    const linhas = itens(`id in (${alvo.ids.map((i) => `'${i}'`).join(',')})`)
    expect(linhas.reduce((a, x) => a + x.duration_min, 0)).toBe(60)
    expect(linhas.every((x) => x.duration_min >= 15)).toBe(true)
    // trocar a matéria deixa um card só, de estudo livre
    await salvarVolta(b, { volta: 1, sessoes: pendentes(await ciclo()).map((s) => (s.ids[0] === alvo.ids[0] ? { ...s, disciplinaId: INF } : s)), excluidos: [] }, AGORA)
    expect(itens(`discipline_id = '${INF}'`)).toMatchObject([{ activity_type: 'livre', duration_min: 60, topic_id: null, grupo: null }])
  })
})

describe('SPEC 6.17: a ordem guardada acompanha o que muda', () => {
  const guardar = async () => salvarVolta(b, { volta: 1, sessoes: pendentes(await voltaDoExemplo()), excluidos: [], repetir: true }, AGORA)
  const guardada = async () => (await planejamentoAtivo(b))!.voltaPessoa!.map((x) => [x.disciplinaId, x.minutos])

  it('excluir, editar e adicionar entram na ordem guardada', async () => {
    await guardar()
    const [i1, c1] = pendentes(await ciclo()) as [{ ids: string[] }, { ids: string[] }]
    await excluirItem(b, i1.ids[0]!, AGORA)
    expect(await guardada()).toEqual([[CONT, 60], [INF, 60], [PORT, 60]])
    await editarItem(b, c1.ids[0]!, { disciplinaId: PORT, duracaoMin: 30 }, AGORA)
    expect(await guardada()).toEqual([[PORT, 30], [INF, 60], [PORT, 60]])
    await adicionarEstudo(b, { disciplinaId: CONT, topicoId: null, tipo: 'livre', duracaoMin: 45, lugar: { em: 'volta', depoisDe: null } }, AGORA)
    expect(await guardada()).toEqual([[CONT, 45], [PORT, 30], [INF, 60], [PORT, 60]])
  })

  it('sem ordem guardada, nada é guardado sozinho', async () => {
    await excluirItem(b, pendentes(await ciclo())[0]!.ids[0]!, AGORA)
    expect((await planejamentoAtivo(b))!.voltaPessoa).toBeNull()
  })

  it('Ajustar ciclo refaz a ordem', async () => {
    await guardar()
    await ajustarCiclo(b, { [INF]: 60, [CONT]: 60, [PORT]: 60 }, AGORA)
    expect((await ciclo()).ordemGuardada).toBe('nunca')
  })

  it('a matéria extra excluída sai da ordem, e a volta seguinte nasce sem ela', async () => {
    await acrescentarExtras(b, [{ nome: 'Redação', nivel: 3, assuntos: [] }], AGORA)
    const extra = (b.raw.prepare("select id from disciplines where nome = 'Redação'").get() as { id: string }).id
    await guardar()
    await adicionarEstudo(b, { disciplinaId: extra, topicoId: null, tipo: 'livre', duracaoMin: 60, lugar: { em: 'volta', depoisDe: null } }, AGORA)
    expect((await guardada())[0]).toEqual([extra, 60])
    await excluirExtra(b, extra, AGORA)
    expect((await guardada()).map((x) => x[0])).toEqual([INF, CONT, INF, PORT])
    for (const d of [INF, CONT, INF, PORT]) await estudar(d)
    expect(resumo(await ciclo()).map((x) => x[0])).toEqual([INF, CONT, INF, PORT])
  })

  it('ordem só com matérias que não existem mais: vale a do Mentor', async () => {
    const doMentor = resumo(await ciclo())
    b.raw.prepare("update planejamentos set volta_pessoa_json = ? where ativo = 1").run(JSON.stringify([{ disciplinaId: 'sumiu', minutos: 60 }]))
    for (const d of [INF, INF, CONT, PORT]) await estudar(d)
    expect(resumo(await ciclo())).toEqual(doMentor)
  })

  it('matéria em espera entra na volta seguinte sem entrar no planejamento', async () => {
    const fora = 'rlm'
    await adicionarEstudo(b, { disciplinaId: fora, topicoId: null, tipo: 'livre', duracaoMin: 60, lugar: { em: 'volta', depoisDe: null } }, AGORA)
    await salvarVolta(b, { volta: 1, sessoes: pendentes(await ciclo()), excluidos: [], repetir: true }, AGORA)
    for (const d of [fora, INF, INF, CONT, PORT]) await estudar(d)
    expect(resumo(await ciclo())[0]).toEqual([fora, 60])
    expect((await planejamentoAtivo(b))!.disciplinas).not.toContain(fora)
  })
})

describe('SPEC 6.17: adicionar um estudo', () => {
  const novo = { disciplinaId: PORT, topicoId: null, tipo: 'livre' as const, duracaoMin: 60 }

  it('no Ciclo: como próxima, depois de outra e no fim', async () => {
    const c = await voltaDoExemplo()
    const ultimo = c.sessoes.at(-1)!.ids.at(-1)!
    await adicionarEstudo(b, { ...novo, duracaoMin: 10, lugar: { em: 'volta', depoisDe: null } }, AGORA)
    await adicionarEstudo(b, { ...novo, duracaoMin: 20, lugar: { em: 'volta', depoisDe: c.sessoes[1]!.ids[0]! } }, AGORA)
    await adicionarEstudo(b, { ...novo, duracaoMin: 30, lugar: { em: 'volta', depoisDe: ultimo } }, AGORA)
    expect(resumo(await ciclo()).map((x) => x[1])).toEqual([10, 60, 60, 20, 60, 60, 30])
  })

  it('no Ciclo, a próxima vem depois das feitas', async () => {
    await voltaDoExemplo()
    await estudar(INF)
    await adicionarEstudo(b, { ...novo, duracaoMin: 10, lugar: { em: 'volta', depoisDe: null } }, AGORA)
    expect((await ciclo()).sessoes.slice(0, 2).map((s) => [s.minutos, s.feita])).toEqual([[60, true], [10, false]])
  })

  it('o lugar errado para o modo é recusado', async () => {
    await expect(adicionarEstudo(b, { ...novo, lugar: { em: 'dia', data: HOJE } }, AGORA)).rejects.toThrow(/Ciclo/)
  })

  describe('por dia', () => {
    beforeEach(async () => {
      await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: [CONT, INF], blocoMin: 60 }, AGORA)
    })

    it('no fim do dia escolhido, com a marca da pessoa', async () => {
      const r = await adicionarEstudo(b, { ...novo, topicoId: 'port-1', tipo: 'teoria', lugar: { em: 'dia', data: '2026-12-15' } }, AGORA)
      if (!r.ok) throw new Error('recusado')
      const dia = itens("scheduled_date = '2026-12-15'")
      expect(dia.at(-1)).toMatchObject({ id: r.id, discipline_id: PORT, topic_id: 'port-1', activity_type: 'teoria', da_pessoa: 1 })
      expect(new Set(dia.map((x) => x.day_order)).size).toBe(dia.length)
    })

    it('na bandeja', async () => {
      const r = await adicionarEstudo(b, { ...novo, lugar: { em: 'bandeja' } }, AGORA)
      expect(itens(`id = '${r.ok && r.id}'`)[0]).toMatchObject({ scheduled_date: null, da_pessoa: 1 })
    })

    it('recusa dia fora do cronograma, duração inválida, tópico de outra matéria e matéria que não existe', async () => {
      const n = itens('1 = 1').length
      await expect(adicionarEstudo(b, { ...novo, lugar: { em: 'dia', data: '2027-03-01' } }, AGORA)).rejects.toThrow(/Escolha uma data/)
      await expect(adicionarEstudo(b, { ...novo, lugar: { em: 'dia', data: '2026-12-13' } }, AGORA)).rejects.toThrow(/Escolha uma data/)
      await expect(adicionarEstudo(b, { ...novo, duracaoMin: 4, lugar: { em: 'bandeja' } }, AGORA)).rejects.toThrow(/5 min a 24h/)
      await expect(adicionarEstudo(b, { ...novo, topicoId: 'cont-1', lugar: { em: 'bandeja' } }, AGORA)).rejects.toThrow(/mesma/)
      await expect(adicionarEstudo(b, { ...novo, disciplinaId: 'nada', lugar: { em: 'bandeja' } }, AGORA)).rejects.toThrow('Matéria não encontrada.')
      await expect(adicionarEstudo(b, { ...novo, lugar: { em: 'volta', depoisDe: null } }, AGORA)).rejects.toThrow(/Ciclo/)
      expect(itens('1 = 1')).toHaveLength(n)
    })

    it('EX-261: contra a trava, avisa sem gravar; confirmando, grava', async () => {
      b.raw.prepare("insert into topic_prereqs (topic_id, prereq_id) values ('cont-2', 'cont-1')").run()
      const n = itens('1 = 1').length
      const e = { disciplinaId: CONT, topicoId: 'cont-2', tipo: 'teoria' as const, duracaoMin: 60, lugar: { em: 'dia' as const, data: '2026-12-15' } }
      await adicionarEstudo(b, { ...e, topicoId: 'cont-1', lugar: { em: 'dia', data: '2026-12-16' } }, AGORA)
      expect(await adicionarEstudo(b, e, AGORA)).toMatchObject({ ok: false, trava: true })
      expect(itens('1 = 1')).toHaveLength(n + 1)
      expect(await adicionarEstudo(b, { ...e, confirmado: true }, AGORA)).toMatchObject({ ok: true })
    })
  })
})
