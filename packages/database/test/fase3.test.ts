import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from '../../../data/edital-pf-agente.json'
import {
  abrirBanco,
  aplicarSeed,
  bizuDoItem,
  briefingDoMotor,
  concluirItem,
  criarCard,
  excluirSessao,
  falsoDominioDaBateria,
  filaArena,
  gerarMetaSemanal,
  importarCsv,
  lerBizu,
  lerSemana,
  listarAlertas,
  listarCards,
  listarMudancasNivel,
  migrar,
  mudarStatusCard,
  progressoEdital,
  registrarBateria,
  responderCard,
  resumoArena,
  resumoBriefing,
  salvarBizu,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  statusCoruja,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const H = 3_600_000
const mais = (h: number) => new Date(Date.parse(AGORA) + h * H).toISOString()
const DC = 'direito-constitucional'

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  await salvarNiveis(b, { ...Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 3])), [DC]: 4 })
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: '2026-12-14' })
})
afterEach(() => b.fechar())

const bateria = (disciplinaId: string, N: number, certas: number, erradas: number, revisouAntes: boolean, agora: string, topicoId?: string) =>
  registrarBateria(
    b,
    { disciplinaId, topicoId, certas, erradas, brancos: N - certas - erradas, revisouAntes, gabarito: 'ao_final', causas: erradas ? { desconhecimento: erradas } : {}, duracaoMin: 20 },
    agora
  )
const nivel = (id: string) => b.raw.prepare('select nivel_declarado as declarado, nivel_efetivo as efetivo from disciplines where id = ?').get(id)

describe('6.3 Falso Domínio no banco', () => {
  it('EX-08: rebaixa para 3, registra a mudança, cria Mapeamento de 60 min, Reforço Intenso e alerta', async () => {
    await bateria(DC, 20, 13, 4, false, AGORA)
    expect(await falsoDominioDaBateria(b, (await bateria(DC, 5, 1, 4, false, mais(0.5))).id, mais(0.5))).toBeNull() // N < 10 não conta
    const s2 = await bateria(DC, 15, 11, 2, false, mais(1))
    const fd = await falsoDominioDaBateria(b, s2.id, mais(1))
    expect(fd).toMatchObject({ tipo: 'rebaixar', de: 4, para: 3, disciplinaId: DC, mapeamento: { data: '2026-12-16' }, reforco: { nivel: 'intenso', expiresAt: mais(49) } })
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 3 })
    expect(await listarMudancasNivel(b)).toMatchObject([{ disciplinaId: DC, de: 4, para: 3 }])

    const semana = await lerSemana(b, mais(1))
    const mapa = semana.itens.find((i) => i.id === fd!.mapeamento!.id)
    expect(mapa).toMatchObject({ activityType: 'mapeamento', duracaoMin: 60, disciplinaId: DC, data: '2026-12-16' })
    const alertas = await listarAlertas(b)
    expect(alertas.find((a) => a.tipo === 'falso_dominio')?.texto).toBe(
      'Falso domínio em Direito Constitucional: nível 4 → 3. Entrou um Mapeamento de 60 min na quarta e um Reforço Intenso de 48 h.'
    )
    expect((await statusCoruja(b, mais(1), { estado: 'auditing_metrics', em: mais(1) })).evento.estado).toBe('alert_reinforcement')

    // não dispara de novo para as mesmas duas baterias
    expect(await falsoDominioDaBateria(b, s2.id, mais(2))).toBeNull()
  })

  it('semana cheia: o Mapeamento toma o lugar de um bloco de Direito Constitucional e sobrevive a regerar', async () => {
    await gerarMetaSemanal(b, AGORA)
    await bateria(DC, 20, 13, 4, false, AGORA)
    const s2 = await bateria(DC, 15, 11, 2, false, mais(1))
    const fd = await falsoDominioDaBateria(b, s2.id, mais(1))
    const semana = await lerSemana(b, mais(1))
    const dia = semana.dias.find((d) => d.data === fd!.mapeamento!.data)!
    expect(dia.agendado).toBeLessThanOrEqual(dia.disponivel)
    expect(semana.bandeja.some((i) => i.disciplinaId === DC && i.kind === 'activity')).toBe(true)
    await gerarMetaSemanal(b, mais(2), true)
    expect((await lerSemana(b, mais(2))).itens.some((i) => i.id === fd!.mapeamento!.id)).toBe(true)
  })

  it('EX-09: com "revisei antes" na bateria 2, não dispara', async () => {
    await bateria(DC, 20, 13, 4, false, AGORA)
    const s2 = await bateria(DC, 15, 11, 2, true, mais(1))
    expect(await falsoDominioDaBateria(b, s2.id, mais(1))).toBeNull()
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 4 })
  })

  it('EX-10: três baterias com 72%, 80% e 70% devolvem o nível 4', async () => {
    await bateria(DC, 20, 13, 4, false, AGORA)
    await falsoDominioDaBateria(b, (await bateria(DC, 15, 11, 2, false, mais(1))).id, mais(1))
    await bateria(DC, 20, 15, 1, false, mais(24))
    await bateria(DC, 20, 17, 1, false, mais(25))
    const s = await bateria(DC, 25, 21, 3, false, mais(26))
    expect(await falsoDominioDaBateria(b, s.id, mais(26))).toMatchObject({ tipo: 'recuperar', de: 3, para: 4 })
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 4 })
  })

  it('apagar a bateria que causou a mudança desfaz o rebaixamento e tira o Mapeamento', async () => {
    await bateria(DC, 20, 13, 4, false, AGORA)
    const s2 = await bateria(DC, 15, 11, 2, false, mais(1))
    const fd = await falsoDominioDaBateria(b, s2.id, mais(1))
    await excluirSessao(b, s2.id)
    expect(nivel(DC)).toEqual({ declarado: 4, efetivo: 4 })
    expect(await listarMudancasNivel(b)).toEqual([])
    expect(b.raw.prepare('select count(*) as n from meta_items where id = ?').get(fd!.mapeamento!.id)).toEqual({ n: 0 })
  })
})

describe('6.10 rastreamento do edital no banco', () => {
  it('EX-15: tópicos em 100%, 80%, 40%, 0% e 0% → disciplina em 44%; grava o cache', async () => {
    const ins = b.raw.prepare('insert into topics (id, discipline_id, ordem, titulo) values (?, ?, ?, ?)')
    for (let i = 1; i <= 5; i++) ins.run(`cont-t${i}`, 'contabilidade', i, `Tópico ${i}`)
    const meta = await gerarMetaSemanal(b, AGORA)
    const item = b.raw.prepare(
      "insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, status, created_at, completed_at) values (?, ?, 'activity', ?, 'contabilidade', ?, 60, 'concluido', ?, ?)"
    )
    item.run('i1', meta.id, 'teoria', 'cont-t1', AGORA, AGORA)
    item.run('i2', meta.id, 'revisao', 'cont-t1', AGORA, AGORA)
    item.run('i3', meta.id, 'mapeamento', 'cont-t2', AGORA, AGORA)
    item.run('i4', meta.id, 'teoria', 'cont-t3', AGORA, AGORA)
    await bateria('contabilidade', 20, 15, 2, false, AGORA, 'cont-t1')
    await bateria('contabilidade', 20, 15, 2, false, AGORA, 'cont-t2')
    await bateria('contabilidade', 5, 4, 0, false, AGORA, 'cont-t3') // N < 10: não conta

    const cont = (await progressoEdital(b)).find((d) => d.id === 'contabilidade')!
    expect(cont.topicos.map((t) => t.pct)).toEqual([1, 0.8, 0.4, 0, 0].map((x) => expect.closeTo(x, 9)))
    expect(cont.pct).toBeCloseTo(0.44)
    expect(b.raw.prepare("select concl_pct as p from topics where id = 'cont-t2'").get()).toEqual({ p: expect.closeTo(0.8, 9) })
    expect((await progressoEdital(b)).find((d) => d.id === 'portugues')!.pct).toBeNull()
  })
})

describe('4.8 Bizu', () => {
  it('bloco sem tópico guarda o Bizu no próprio bloco; com tópico, no tópico', async () => {
    b.raw.prepare("insert into topics (id, discipline_id, ordem, titulo) values ('inf-redes', 'informatica', 1, 'Redes')").run()
    const meta = await gerarMetaSemanal(b, AGORA)
    const novo = b.raw.prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, created_at) values (?, ?, 'activity', 'teoria', 'informatica', ?, 60, ?)")
    novo.run('sem', meta.id, null, AGORA)
    novo.run('com', meta.id, 'inf-redes', AGORA)
    await salvarBizu(b, { metaItemId: 'sem' }, '# UDP\nSem conexão.')
    await salvarBizu(b, { metaItemId: 'com' }, 'TCP: 3 vias.')
    expect(await bizuDoItem(b, 'sem')).toEqual({ md: '# UDP\nSem conexão.', doTopico: false })
    expect(await bizuDoItem(b, 'com')).toEqual({ md: 'TCP: 3 vias.', doTopico: true })
    expect(await lerBizu(b, { topicoId: 'inf-redes' })).toBe('TCP: 3 vias.')
    expect((await progressoEdital(b)).find((d) => d.id === 'informatica')!.topicos[0]!.temBizu).toBe(true)
  })
})

describe('6.9 Arena no banco', () => {
  const csv = 'pergunta,resposta\nO que é UDP?,"Sem conexão, sem confirmação"\nO que é TCP?,Orientado à conexão\nlinha quebrada\n'

  it('importa o CSV como pergunta e resposta ativos, na ordem do arquivo, sem repetir', async () => {
    const r = await importarCsv(b, { arquivo: 'INFORMATICA/Redes.csv', disciplinaId: 'informatica', texto: csv }, AGORA)
    expect(r).toEqual({ arquivo: 'INFORMATICA/Redes.csv', disciplinaId: 'informatica', novos: 2, repetidos: 0, ignoradas: [4] })
    const de2 = await importarCsv(b, { arquivo: 'INFORMATICA/Redes.csv', disciplinaId: 'informatica', texto: csv.replace('O que é TCP?', 'o que é  tcp?') }, mais(1))
    expect(de2).toMatchObject({ novos: 0, repetidos: 2 })
    const fila = await filaArena(b, AGORA)
    expect(fila.map((c) => c.frente)).toEqual(['O que é UDP?', 'O que é TCP?'])
    expect(fila[0]).toMatchObject({ tipo: 'pergunta_resposta', status: 'ativo', criadoPor: 'importado', verso: 'Sem conexão, sem confirmação' })
    // um segundo arquivo importado no mesmo instante entra depois do primeiro
    await importarCsv(b, { arquivo: 'INFORMATICA/Outro.csv', disciplinaId: 'informatica', texto: 'Z?,z\nA?,a\n' }, AGORA)
    expect((await filaArena(b, AGORA)).map((c) => c.frente)).toEqual(['O que é UDP?', 'O que é TCP?', 'Z?', 'A?'])
  })

  it('card da IA nasce rascunho, fora da fila, e só entra depois de validado', async () => {
    await expect(criarCard(b, { tipo: 'cebraspe', disciplinaId: DC, frente: 'A PF integra a segurança pública.', gabarito: 'C', criadoPor: 'ia' }, AGORA)).rejects.toThrow('fonte')
    const { id } = await criarCard(b, { tipo: 'cebraspe', disciplinaId: DC, frente: 'A PF integra a segurança pública.', gabarito: 'C', criadoPor: 'ia', fonteTexto: 'CF, art. 144' }, AGORA)
    expect(await listarCards(b, { status: 'rascunho' })).toHaveLength(1)
    expect(await filaArena(b, AGORA)).toEqual([])
    await mudarStatusCard(b, id, 'ativo')
    expect((await filaArena(b, AGORA)).map((c) => c.id)).toEqual([id])
  })

  it('Cebraspe: errar vira Again e o card volta hoje; acertar com certeza manda para outro dia', async () => {
    const { id } = await criarCard(b, { tipo: 'cebraspe', disciplinaId: DC, frente: 'Afirmativa', gabarito: 'E', criadoPor: 'manual', pegadinha: 'troca de órgão', fundamento: 'CF, art. 144' }, AGORA)
    const errou = await responderCard(b, { cardId: id, resposta: 'C', elapsedMs: 30_000 }, AGORA)
    expect(errou).toMatchObject({ nota: 1, acertou: false, volta: true })
    // ainda em aprendizado: Certeza devolve o card em minutos; Fácil manda para outro dia
    expect(await responderCard(b, { cardId: id, resposta: 'E', confianca: 3, elapsedMs: 30_000 }, mais(0.1))).toMatchObject({ nota: 3, acertou: true, volta: true })
    expect(await responderCard(b, { cardId: id, resposta: 'E', confianca: 4, elapsedMs: 30_000 }, mais(0.4))).toMatchObject({ nota: 4, volta: false })
    await expect(responderCard(b, { cardId: id, resposta: 'E', elapsedMs: 1000 }, mais(0.2))).rejects.toThrow('confiança')
  })

  it('o tempo da Arena conta no dia estudado, mas não come a capacidade do Modo Atraso', async () => {
    await importarCsv(b, { arquivo: 'x.csv', disciplinaId: 'informatica', texto: csv }, AGORA)
    const [c1, c2] = await filaArena(b, AGORA)
    await responderCard(b, { cardId: c1!.id, confianca: 3, elapsedMs: 50_000 }, AGORA)
    await responderCard(b, { cardId: c2!.id, confianca: 1, elapsedMs: 10 * 60_000 }, mais(0.2)) // conta no máximo 2 min
    const r = await resumoArena(b, mais(0.3))
    expect(r).toMatchObject({ revisadosHoje: 2, acertosHoje: 1, minutosHoje: 3, metaMin: 15, ativos: 2 })
    expect((await resumoBriefing(b, mais(0.3))).minutosHoje).toBe(3)
    expect((await lerSemana(b, mais(0.3))).capacidadeMin).toBe(5 * 135 + 255 + 165)
  })

  it('limite de 20 novos por dia e contagem para o Briefing', async () => {
    const linhas = Array.from({ length: 25 }, (_, i) => `Pergunta ${i},Resposta ${i}`).join('\n')
    await importarCsv(b, { arquivo: 'x.csv', disciplinaId: 'informatica', texto: linhas }, AGORA)
    expect((await resumoArena(b, AGORA)).devidos).toBe(20)
    const fila = await filaArena(b, AGORA)
    for (const c of fila.slice(0, 5)) await responderCard(b, { cardId: c.id, confianca: 4, elapsedMs: 5000 }, mais(0.5))
    expect(await resumoArena(b, mais(0.6))).toMatchObject({ devidos: 15, novos: 15 })
    expect((await briefingDoMotor(b, mais(0.6))).arena).toMatchObject({ devidos: 15 })
    expect((await statusCoruja(b, mais(0.6), { estado: 'auditing_metrics', em: mais(0.6) })).metricas.cardsDevidos).toBe(15)
  })
})

describe('meta da semana continua inteira', () => {
  it('concluir o Mapeamento do Falso Domínio funciona como qualquer bloco', async () => {
    await bateria(DC, 20, 13, 4, false, AGORA)
    const fd = await falsoDominioDaBateria(b, (await bateria(DC, 15, 11, 2, false, mais(1))).id, mais(1))
    await concluirItem(b, fd!.mapeamento!.id, mais(2))
    expect((await lerSemana(b, mais(2))).itens.find((i) => i.id === fd!.mapeamento!.id)?.status).toBe('concluido')
  })
})
