import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarReforco,
  aplicarSeed,
  ajustarCiclo,
  criarPlanejamento,
  definirIncidencia,
  desfazerRegistroBloco,
  detalheDoBloco,
  editarItem,
  excluirItem,
  gerarMetaSemanal,
  lerCiclo,
  lerPlanejamento,
  lerSemanaCompleta,
  migrar,
  moverItem,
  planejamentoAtivo,
  previaPlanejamento,
  registrarBateria,
  registrarBloco,
  salvarDisponibilidade,
  salvarNiveis,
  salvarConfig,
  type Banco,
  type Edital
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração', incidencia: 'alta', incidenciaFonte: 'Dossiê Contabilidade, p. 1' },
    { id: 'cont-2', disciplina: 'contabilidade', numero: '2', titulo: 'Balanço', incidencia: 'media' },
    { id: 'cont-3', disciplina: 'contabilidade', numero: '3', titulo: 'DRE', incidencia: 'alta' },
    { id: 'inf-1', disciplina: 'informatica', numero: '1', titulo: 'Redes', incidencia: 'alta' },
    { id: 'inf-2', disciplina: 'informatica', numero: '2', titulo: 'Navegadores', incidencia: 'baixa' }
  ]
}

let b: Banco
const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const HOJE = '2026-12-14'
const CONT = 'contabilidade'
const INF = 'informatica'
const ATIVAS4 = ['informatica', 'contabilidade', 'portugues', 'direito-penal']

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, EDITAL)
  await salvarNiveis(b, { ...Object.fromEntries(EDITAL.disciplinas.map((d) => [d.id, 3])), [CONT]: 2 })
  await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
  await salvarConfig(b, { inicioUso: HOJE })
})
afterEach(() => b.fechar())

type Linha = { id: string; kind: string; activity_type: string | null; discipline_id: string | null; topic_id: string | null; duration_min: number; scheduled_date: string | null; status: string; concluido_min: number | null; parcial: number; origem_item_id: string | null; volta: number | null; day_order: number; completed_at: string | null; meta_id: string | null }
const itens = (onde = '1=1'): Linha[] => b.raw.prepare(`select * from meta_items where ${onde} order by volta, day_order, created_at, id`).all() as Linha[]
const sessoes = (onde = '1=1') => b.raw.prepare(`select id, meta_item_id, duration_min, topic_id, discipline_id, started_at from study_sessions where ${onde}`).all() as { id: string; meta_item_id: string | null; duration_min: number; topic_id: string | null; discipline_id: string; started_at: string }[]
const estudoPendente = (topico: string) => itens(`status = 'pendente' and topic_id = '${topico}' and activity_type in ('teoria','mapeamento','lei_seca')`)

const cronograma = (conteudo: 'mentor' | 'livre' = 'mentor', disciplinas = ATIVAS4) => criarPlanejamento(b, { modo: 'cronograma', conteudo, disciplinas }, AGORA)
const ciclo = (conteudo: 'mentor' | 'livre' = 'mentor', disciplinas = ATIVAS4) => criarPlanejamento(b, { modo: 'ciclo', conteudo, disciplinas }, AGORA)
const primeiroDeContabilidade = () => itens(`kind = 'activity' and status = 'pendente' and discipline_id = '${CONT}' and activity_type = 'teoria' and topic_id = 'cont-1'`)[0]!

describe('SPEC 6.18 — incidência e conteúdo do Mentor', () => {
  it('o seed grava a incidência e a fonte vindas do edital', () => {
    const t = b.raw.prepare("select incidencia, incidencia_fonte as fonte from topics where id = 'cont-1'").get() as { incidencia: string; fonte: string }
    expect(t).toEqual({ incidencia: 'alta', fonte: 'Dossiê Contabilidade, p. 1' })
  })

  it('o ajuste do usuário prevalece e voltar a null restaura a do dossiê', async () => {
    await definirIncidencia(b, 'cont-2', 'alta')
    expect((b.raw.prepare("select incidencia, incidencia_usuario as u from topics where id = 'cont-2'").get() as { incidencia: string; u: string })).toEqual({ incidencia: 'media', u: 'alta' })
    await definirIncidencia(b, 'cont-2', null)
    expect((b.raw.prepare("select incidencia_usuario as u from topics where id = 'cont-2'").get() as { u: string | null }).u).toBeNull()
  })

  it('recusa tópico inexistente', async () => {
    await expect(definirIncidencia(b, 'nao-existe', 'alta')).rejects.toThrow()
  })

  it('Mentor: a meta estuda primeiro os de incidência alta (Escrituração, DRE) e depois Balanço', async () => {
    await cronograma('mentor')
    const ordem = itens(`kind = 'activity' and discipline_id = '${CONT}' and activity_type = 'teoria'`).sort((x, y) => (x.scheduled_date! + x.day_order).localeCompare(y.scheduled_date! + y.day_order)).map((x) => x.topic_id)
    expect(ordem.slice(0, 3)).toEqual(['cont-1', 'cont-3', 'cont-2'])
  })

  it('Mentor: o ajuste do usuário muda a ordem', async () => {
    await definirIncidencia(b, 'cont-2', 'alta')
    await cronograma('mentor')
    const ordem = itens(`kind = 'activity' and discipline_id = '${CONT}' and activity_type = 'teoria'`).sort((x, y) => (x.scheduled_date! + x.day_order).localeCompare(y.scheduled_date! + y.day_order)).map((x) => x.topic_id)
    expect(ordem.slice(0, 3)).toEqual(['cont-1', 'cont-2', 'cont-3'])
  })

  it('Livre: blocos do tipo livre, sem tópico', async () => {
    await cronograma('livre')
    const blocos = itens("kind = 'activity'")
    expect(blocos.length).toBeGreaterThan(0)
    expect(blocos.every((x) => x.activity_type === 'livre' && x.topic_id === null)).toBe(true)
  })
})

describe('SPEC 6.16 — planejamento', () => {
  it('sem planejamento criado, o ativo é nulo e a leitura devolve o padrão', async () => {
    expect(await planejamentoAtivo(b)).toBeNull()
    const l = await lerPlanejamento(b, AGORA)
    expect(l.ativo).toBeNull()
    expect(l.disciplinas.every((d) => d.ativa)).toBe(true)
  })

  it('EX-23: a meta de um cronograma de 4 matérias só tem essas matérias', async () => {
    await cronograma('mentor')
    const discs = new Set(itens("kind = 'activity'").map((x) => x.discipline_id))
    expect([...discs].every((d) => ATIVAS4.includes(d!))).toBe(true)
    expect(discs.size).toBeGreaterThan(0)
  })

  it('só um planejamento fica ativo, e o novo guarda modo, conteúdo, matérias e início', async () => {
    await cronograma('mentor')
    const p = await ciclo('livre', ['informatica', 'contabilidade'])
    expect(await planejamentoAtivo(b)).toMatchObject({ id: p.id, modo: 'ciclo', conteudo: 'livre', disciplinas: ['informatica', 'contabilidade'], inicio: HOJE, voltaAtual: 1 })
    expect((b.raw.prepare('select count(*) as n from planejamentos where ativo = 1').get() as { n: number }).n).toBe(1)
  })

  it('exige ao menos uma matéria conhecida', async () => {
    await expect(criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [] }, AGORA)).rejects.toThrow()
    await expect(criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['xyz'] }, AGORA)).rejects.toThrow()
  })

  it('trocar de planejamento refaz os cards pendentes, mas mantém reforços e o que já foi feito', async () => {
    await cronograma('mentor')
    const feito = primeiroDeContabilidade()
    await registrarBloco(b, { itemId: feito.id, minutos: 60, terminou: true }, AGORA)
    const r = await aplicarReforco(b, { disciplinaId: 'rlm', topicoId: null, nivel: 'medio', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
    await ciclo('mentor')
    expect(itens(`id = '${feito.id}'`)[0]!.status).toBe('concluido')
    expect(itens(`id = '${r.id}'`)[0]!.status).toBe('pendente')
    expect(itens("kind = 'activity' and status = 'pendente' and volta is null")).toEqual([])
  })

  it('a prévia do ciclo traz a volta por matéria sem gravar nada', async () => {
    const p = await previaPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ATIVAS4 }, AGORA)
    expect(p.volta.map((v) => v.id)[0]).toBe(INF)
    expect(p.volta.every((v) => v.minutos >= 30 && v.minutos % 30 === 0)).toBe(true)
    expect(p.volta.reduce((a, v) => a + v.sessoes, 0)).toBeGreaterThan(0)
    expect(itens("volta is not null")).toEqual([])
    expect(await planejamentoAtivo(b)).toBeNull()
  })

  it('a prévia conta os cards pendentes que saem', async () => {
    await cronograma('mentor')
    const total = itens("kind in ('activity','deepening') and status = 'pendente'").length
    const p = await previaPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ATIVAS4 }, AGORA)
    expect(p.cardsQueSaem).toBe(total)
  })
})

describe('SPEC 6.15 — registrar o bloco', () => {
  beforeEach(async () => {
    await cronograma('mentor')
  })

  it('EX-20: Teoria 60, registra 45 e "parei no meio" → concluído com 45 e sobra de 15 na bandeja', async () => {
    const it0 = primeiroDeContabilidade()
    const r = await registrarBloco(b, { itemId: it0.id, minutos: 45, terminou: false }, AGORA)
    expect(r).toMatchObject({ concluido: true, sobraMin: 15, pendenteMin: 0 })
    const depois = itens(`id = '${it0.id}'`)[0]!
    expect(depois).toMatchObject({ status: 'concluido', concluido_min: 45, parcial: 1 })
    const sobra = itens(`origem_item_id = '${it0.id}'`)
    expect(sobra).toHaveLength(1)
    expect(sobra[0]).toMatchObject({ kind: 'activity', activity_type: 'teoria', topic_id: 'cont-1', duration_min: 15, scheduled_date: null, status: 'pendente', meta_id: it0.meta_id })
    const s = sessoes(`meta_item_id = '${it0.id}'`)
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ duration_min: 45, topic_id: 'cont-1', discipline_id: CONT })
  })

  it('EX-21: Teoria 60, registra 50 e "parei no meio" → sem sobra, mas o tópico continua não visto', async () => {
    const it0 = primeiroDeContabilidade()
    const r = await registrarBloco(b, { itemId: it0.id, minutos: 50, terminou: false }, AGORA)
    expect(r.sobraMin).toBe(0)
    expect(r.sobraId).toBeNull()
    expect(itens(`origem_item_id = '${it0.id}'`)).toEqual([])
    await gerarMetaSemanal(b, AGORA, true)
    expect(estudoPendente('cont-1').length).toBeGreaterThan(0)
  })

  it('"terminei o conteúdo": concluído com o tempo real, sem sobra, e o tópico passa a visto', async () => {
    const it0 = primeiroDeContabilidade()
    const r = await registrarBloco(b, { itemId: it0.id, minutos: 30, terminou: true }, AGORA)
    expect(r).toMatchObject({ concluido: true, sobraMin: 0, contaComoVisto: true })
    expect(itens(`id = '${it0.id}'`)[0]).toMatchObject({ status: 'concluido', concluido_min: 30, parcial: 0 })
    await gerarMetaSemanal(b, AGORA, true)
    expect(estudoPendente('cont-1')).toEqual([])
  })

  it('a sobra pendente impede que o tópico ganhe outro bloco de estudo ao regerar a meta, e ela sobrevive', async () => {
    const it0 = primeiroDeContabilidade()
    await registrarBloco(b, { itemId: it0.id, minutos: 30, terminou: false }, AGORA)
    await gerarMetaSemanal(b, AGORA, true)
    const pendentes = estudoPendente('cont-1')
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]!.origem_item_id).toBe(it0.id)
  })

  it('EX-22: reforço de 30, registra 20 → continua pendente com 10, no mesmo prazo; mais 10 conclui', async () => {
    const r = await aplicarReforco(b, { disciplinaId: 'rlm', topicoId: null, nivel: 'intenso', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
    const prazo = itens(`id = '${r.id}'`)[0]!
    const e = b.raw.prepare('select expires_at as e from meta_items where id = ?').get(r.id) as { e: string }
    const a = await registrarBloco(b, { itemId: r.id, minutos: 20, terminou: false }, AGORA)
    expect(a).toMatchObject({ concluido: false, pendenteMin: 10 })
    expect(itens(`id = '${r.id}'`)[0]).toMatchObject({ status: 'pendente', concluido_min: 20, duration_min: prazo.duration_min })
    expect((b.raw.prepare('select expires_at as e from meta_items where id = ?').get(r.id) as { e: string }).e).toBe(e.e)
    const c = await registrarBloco(b, { itemId: r.id, minutos: 10, terminou: false }, AGORA)
    expect(c.concluido).toBe(true)
    expect(itens(`id = '${r.id}'`)[0]).toMatchObject({ status: 'concluido', concluido_min: 30 })
  })

  it('a conclusão leva o fim da sessão (início + tempo) quando o estudo foi no passado', async () => {
    const it0 = primeiroDeContabilidade()
    await registrarBloco(b, { itemId: it0.id, minutos: 60, terminou: true, iniciadaEm: '2026-12-13T14:00:00.000Z' }, AGORA)
    expect(itens(`id = '${it0.id}'`)[0]!.completed_at).toBe('2026-12-13T15:00:00.000Z')
    expect(sessoes(`meta_item_id = '${it0.id}'`)[0]!.started_at).toBe('2026-12-13T14:00:00.000Z')
  })

  it('recusa estudo no futuro, tempo zero e item já concluído', async () => {
    const it0 = primeiroDeContabilidade()
    await expect(registrarBloco(b, { itemId: it0.id, minutos: 30, terminou: true, iniciadaEm: '2026-12-15T13:00:00.000Z' }, AGORA)).rejects.toThrow(/futuro/)
    await expect(registrarBloco(b, { itemId: it0.id, minutos: 0, terminou: true }, AGORA)).rejects.toThrow()
    await registrarBloco(b, { itemId: it0.id, minutos: 60, terminou: true }, AGORA)
    await expect(registrarBloco(b, { itemId: it0.id, minutos: 10, terminou: true }, AGORA)).rejects.toThrow(/já/)
  })

  it('bateria já gravada pode concluir o card sem criar outra sessão', async () => {
    const q = itens("kind = 'activity' and activity_type = 'questoes' and status = 'pendente'")[0]
    const alvo = q ?? primeiroDeContabilidade()
    const bat = await registrarBateria(b, { disciplinaId: alvo.discipline_id ?? CONT, topicoId: alvo.topic_id, certas: 8, erradas: 2, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: 25, iniciadaEm: '2026-12-14T11:00:00.000Z' }, AGORA)
    await registrarBloco(b, { itemId: alvo.id, minutos: 25, terminou: true, sessaoId: bat.id }, AGORA)
    expect(sessoes()).toHaveLength(1)
    expect(sessoes()[0]!.meta_item_id).toBe(alvo.id)
    expect(itens(`id = '${alvo.id}'`)[0]!.status).toBe('concluido')
  })

  it('bloco livre: ao registrar, escolhe tópico e tipo', async () => {
    await cronograma('livre')
    const livre = itens("kind = 'activity' and activity_type = 'livre' and status = 'pendente'")[0]!
    await registrarBloco(b, { itemId: livre.id, minutos: 40, terminou: true, topicoId: 'inf-1', tipo: 'teoria', disciplinaId: livre.discipline_id! }, AGORA)
    expect(itens(`id = '${livre.id}'`)[0]).toMatchObject({ topic_id: 'inf-1', activity_type: 'teoria', status: 'concluido' })
    expect(sessoes(`meta_item_id = '${livre.id}'`)[0]!.topic_id).toBe('inf-1')
  })

  describe('desfazer', () => {
    it('apaga a sessão e a sobra e devolve o card a pendente', async () => {
      const it0 = primeiroDeContabilidade()
      await registrarBloco(b, { itemId: it0.id, minutos: 45, terminou: false }, AGORA)
      await desfazerRegistroBloco(b, it0.id, AGORA)
      expect(itens(`id = '${it0.id}'`)[0]).toMatchObject({ status: 'pendente', concluido_min: null, parcial: 0, completed_at: null })
      expect(itens(`origem_item_id = '${it0.id}'`)).toEqual([])
      expect(sessoes(`meta_item_id = '${it0.id}'`)).toEqual([])
    })

    it('recusa se a sobra já foi movida para um dia', async () => {
      const it0 = primeiroDeContabilidade()
      const r = await registrarBloco(b, { itemId: it0.id, minutos: 45, terminou: false }, AGORA)
      const mv = await moverItem(b, r.sobraId!, '2026-12-19', 0, AGORA)
      expect(mv.ok).toBe(true)
      await expect(desfazerRegistroBloco(b, it0.id, AGORA)).rejects.toThrow(/sobra/)
    })

    it('desfazer parcial de reforço volta o prazo todo', async () => {
      const r = await aplicarReforco(b, { disciplinaId: 'rlm', topicoId: null, nivel: 'intenso', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
      await registrarBloco(b, { itemId: r.id, minutos: 20, terminou: false }, AGORA)
      await desfazerRegistroBloco(b, r.id, AGORA)
      expect(itens(`id = '${r.id}'`)[0]).toMatchObject({ status: 'pendente', concluido_min: null })
    })
  })

  describe('detalhe e edição', () => {
    it('o detalhe traz motivos, incidência, tempo registrado e se dá para desfazer', async () => {
      const it0 = primeiroDeContabilidade()
      const d = await detalheDoBloco(b, it0.id, AGORA)
      expect(d.item).toMatchObject({ id: it0.id, kind: 'activity', activityType: 'teoria', disciplina: 'Contabilidade', topico: 'Escrituração', duracaoMin: 60, status: 'pendente' })
      expect(d.motivos).toEqual(['Incidência alta nos dossiês', 'Ainda não visto'])
      expect(d.incidencia).toMatchObject({ nivel: 'alta', origem: 'dossie', fonte: 'Dossiê Contabilidade, p. 1' })
      expect(d.registradoMin).toBe(0)
      expect(d.podeDesfazer).toBe(false)
      await registrarBloco(b, { itemId: it0.id, minutos: 45, terminou: false }, AGORA)
      const d2 = await detalheDoBloco(b, it0.id, AGORA)
      expect(d2).toMatchObject({ registradoMin: 45, podeDesfazer: true })
      expect(d2.sessoes).toHaveLength(1)
    })

    it('o detalhe da continuação diz que é continuação', async () => {
      const it0 = primeiroDeContabilidade()
      const r = await registrarBloco(b, { itemId: it0.id, minutos: 45, terminou: false }, AGORA)
      expect((await detalheDoBloco(b, r.sobraId!, AGORA)).motivos[0]).toBe('Continuação do bloco anterior')
    })

    it('editar muda duração, tópico e tipo de um card pendente', async () => {
      const it0 = primeiroDeContabilidade()
      const r = await editarItem(b, it0.id, { duracaoMin: 90, topicoId: 'cont-2', tipo: 'questoes' }, AGORA)
      expect(r).toEqual({ ok: true })
      expect(itens(`id = '${it0.id}'`)[0]).toMatchObject({ duration_min: 90, topic_id: 'cont-2', activity_type: 'questoes' })
    })

    it('editar recusa duração inválida e card concluído', async () => {
      const it0 = primeiroDeContabilidade()
      await expect(editarItem(b, it0.id, { duracaoMin: 0 }, AGORA)).rejects.toThrow()
      await registrarBloco(b, { itemId: it0.id, minutos: 60, terminou: true }, AGORA)
      await expect(editarItem(b, it0.id, { duracaoMin: 30 }, AGORA)).rejects.toThrow(/concluído/)
    })

    it('excluir remove o card do Mentor, mas não o reforço', async () => {
      const it0 = primeiroDeContabilidade()
      await excluirItem(b, it0.id, AGORA)
      expect(itens(`id = '${it0.id}'`)).toEqual([])
      const r = await aplicarReforco(b, { disciplinaId: 'rlm', topicoId: null, nivel: 'leve', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
      await expect(excluirItem(b, r.id, AGORA)).rejects.toThrow(/reforço/i)
    })
  })
})

describe('SPEC 6.17 — Ciclo', () => {
  const pendentes = () => itens('volta is not null and status = \'pendente\'')
  const minutosPor = (lista: Linha[]) => {
    const m: Record<string, number> = {}
    for (const x of lista) m[x.discipline_id!] = (m[x.discipline_id!] ?? 0) + x.duration_min
    return m
  }

  it('criar o ciclo gera a volta 1: sessões de até 60 min, só das matérias ativas, na ordem da sequência', async () => {
    await ciclo('mentor')
    const v = pendentes()
    expect(v.length).toBeGreaterThan(3)
    expect(v.every((x) => x.volta === 1 && x.duration_min <= 60 && x.meta_id === null && x.scheduled_date === null)).toBe(true)
    expect(new Set(v.map((x) => x.discipline_id))).toEqual(new Set(ATIVAS4))
    expect(v[0]!.discipline_id).toBe(INF)
    expect(v.map((x) => x.day_order)).toEqual(v.map((_, i) => i))
  })

  it('a volta soma o tempo semanal disponível (sem a Arena), em múltiplos de 30 por matéria', async () => {
    await ciclo('mentor')
    const m = minutosPor(pendentes())
    expect(Object.values(m).every((x) => x >= 30 && x % 30 === 0)).toBe(true)
    const total = Object.values(m).reduce((a, x) => a + x, 0)
    expect(total).toBeGreaterThan(600)
    expect(total).toBeLessThanOrEqual(150 * 5 + 270 + 180)
  })

  it('Mentor: as sessões de Contabilidade seguem a incidência (Escrituração, DRE, Balanço), estudo e depois questões', async () => {
    await ciclo('mentor', [CONT, INF])
    const c = pendentes().filter((x) => x.discipline_id === CONT)
    expect(c.slice(0, 4).map((x) => [x.topic_id, x.activity_type])).toEqual([['cont-1', 'teoria'], ['cont-1', 'questoes'], ['cont-3', 'teoria'], ['cont-3', 'questoes']])
  })

  it('Livre: sessões livres, sem tópico', async () => {
    await ciclo('livre')
    expect(pendentes().every((x) => x.activity_type === 'livre' && x.topic_id === null)).toBe(true)
  })

  it('a leitura do ciclo traz a volta por matéria, a sequência, a sugestão de hoje e a projeção dos dias seguintes', async () => {
    await ciclo('mentor')
    const c = (await lerCiclo(b, AGORA))!
    expect(c.volta).toBe(1)
    expect(c.resumo.map((r) => r.disciplinaId)).toEqual(expect.arrayContaining(ATIVAS4))
    expect(c.resumo.every((r) => r.feitoMin === 0 && r.previstoMin > 0)).toBe(true)
    expect(c.sequencia.filter((s) => s.status === 'proxima')).toHaveLength(1)
    // hoje: 150 − 15 (Arena) = 135 → 2 sessões de 60 + 15 que não cabem como sessão parcial
    expect(c.hoje.reduce((a, s) => a + s.minutos, 0)).toBeLessThanOrEqual(135)
    expect(c.hoje.length).toBeGreaterThanOrEqual(2)
    expect(c.hoje.every((s) => !!s.itemId)).toBe(true)
    expect(c.hoje[0]!.itemId).toBe(pendentes()[0]!.id)
    expect(c.futuro.map((d) => d.data)).toEqual(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(c.futuro[0]!.sessoes.length).toBeGreaterThan(0)
  })

  it('a semana completa em modo Ciclo traz o ciclo; em cronograma, não', async () => {
    await ciclo('mentor')
    const s = await lerSemanaCompleta(b, AGORA)
    expect(s.ciclo).not.toBeNull()
    expect(s.planejamento).toMatchObject({ modo: 'ciclo', conteudo: 'mentor' })
    await cronograma('mentor')
    expect((await lerSemanaCompleta(b, AGORA)).ciclo).toBeNull()
  })

  it('EX-25: registrar a primeira sessão conclui, aparece no dia de hoje e a próxima passa a ser a seguinte', async () => {
    await ciclo('mentor')
    const [a, c] = pendentes()
    await registrarBloco(b, { itemId: a!.id, minutos: a!.duration_min, terminou: false }, AGORA)
    expect(itens(`id = '${a!.id}'`)[0]).toMatchObject({ status: 'concluido', scheduled_date: HOJE })
    expect(pendentes()[0]!.id).toBe(c!.id)
    const s = await lerSemanaCompleta(b, AGORA)
    expect(s.itens.some((x) => x.id === a!.id && x.data === HOJE && x.status === 'concluido')).toBe(true)
  })

  it('EX-25: "parei no meio" deixa a mesma sessão como a próxima, com o saldo', async () => {
    await ciclo('mentor')
    const [a] = pendentes()
    await registrarBloco(b, { itemId: a!.id, minutos: 40, terminou: false }, AGORA)
    expect(pendentes()[0]).toMatchObject({ id: a!.id, concluido_min: 40, status: 'pendente' })
    const c = (await lerCiclo(b, AGORA))!
    expect(c.hoje[0]).toMatchObject({ itemId: a!.id, minutos: a!.duration_min - 40 })
  })

  it('"terminei" fecha a sessão com menos tempo', async () => {
    await ciclo('mentor')
    const [a, c] = pendentes()
    const r = await registrarBloco(b, { itemId: a!.id, minutos: 30, terminou: true }, AGORA)
    expect(r.concluido).toBe(true)
    expect(itens(`id = '${a!.id}'`)[0]).toMatchObject({ status: 'concluido', concluido_min: 30, parcial: 0 })
    expect(pendentes()[0]!.id).toBe(c!.id)
  })

  it('tempo além da sessão transborda para a próxima sessão da mesma matéria, com uma sessão de estudo por card', async () => {
    await ciclo('mentor', [CONT, INF])
    const cont = pendentes().filter((x) => x.discipline_id === CONT)
    await registrarBloco(b, { itemId: cont[0]!.id, minutos: 90, terminou: false }, AGORA)
    expect(itens(`id = '${cont[0]!.id}'`)[0]!.status).toBe('concluido')
    expect(itens(`id = '${cont[1]!.id}'`)[0]).toMatchObject({ status: 'pendente', concluido_min: 30 })
    expect(sessoes().map((s) => s.duration_min).sort((x, y) => x - y)).toEqual([30, 60])
  })

  it('fechar a volta inteira abre a volta 2', async () => {
    await ciclo('mentor', [CONT, INF])
    for (const x of pendentes()) await registrarBloco(b, { itemId: x.id, minutos: x.duration_min, terminou: false }, AGORA)
    expect((await planejamentoAtivo(b))!.voltaAtual).toBe(2)
    const v2 = pendentes()
    expect(v2.length).toBeGreaterThan(0)
    expect(v2.every((x) => x.volta === 2)).toBe(true)
  })

  it('as sessões da volta 2 não repetem o tópico já estudado', async () => {
    await ciclo('mentor', [CONT])
    for (const x of pendentes()) await registrarBloco(b, { itemId: x.id, minutos: x.duration_min, terminou: true }, AGORA)
    const estudo = pendentes().filter((x) => x.activity_type === 'teoria').map((x) => x.topic_id)
    expect(estudo).not.toContain('cont-1')
  })

  it('desfazer um registro do ciclo devolve a sessão a pendente', async () => {
    await ciclo('mentor')
    const [a] = pendentes()
    await registrarBloco(b, { itemId: a!.id, minutos: a!.duration_min, terminou: false }, AGORA)
    await desfazerRegistroBloco(b, a!.id, AGORA)
    expect(itens(`id = '${a!.id}'`)[0]).toMatchObject({ status: 'pendente', concluido_min: null, scheduled_date: null })
    expect(pendentes()[0]!.id).toBe(a!.id)
  })

  it('ajustar o ciclo refaz as sessões pendentes com os novos minutos, descontando o que já foi feito', async () => {
    await ciclo('mentor', [CONT, INF])
    const [a] = pendentes()
    await registrarBloco(b, { itemId: a!.id, minutos: 60, terminou: false }, AGORA)
    await ajustarCiclo(b, { [CONT]: 120, [INF]: 90 }, AGORA)
    const total = Object.fromEntries(
      [CONT, INF].map((d) => [d, itens(`volta = 1 and discipline_id = '${d}'`).reduce((s, x) => s + (x.status === 'concluido' ? (x.concluido_min ?? 0) : x.duration_min), 0)])
    )
    expect(total).toEqual({ [CONT]: 120, [INF]: 90 })
  })

  it('no ciclo não dá para arrastar sessões para datas', async () => {
    await ciclo('mentor')
    const [a] = pendentes()
    await expect(moverItem(b, a!.id, '2026-12-16', 0, AGORA)).rejects.toThrow(/ciclo/i)
  })

  it('reforço novo no ciclo continua com prazo e entra na semana', async () => {
    await ciclo('mentor')
    await gerarMetaSemanal(b, AGORA, true)
    const r = await aplicarReforco(b, { disciplinaId: 'rlm', topicoId: null, nivel: 'medio', inicioPrazo: AGORA, sessionId: null, agendar: HOJE }, AGORA)
    const s = await lerSemanaCompleta(b, AGORA)
    expect(s.itens.some((x) => x.id === r.id)).toBe(true)
  })
})

describe('SPEC 6.20 — blocos do planejamento no banco', () => {
  const comGrupo = (onde: string) => b.raw.prepare(`select * from meta_items where kind = 'activity' and ${onde} order by scheduled_date, day_order`).all() as (Linha & { grupo: number | null })[]

  it('Cronograma com blocos de 2h: teoria e questões do mesmo tópico no mesmo grupo, até 2 matérias por dia', async () => {
    await salvarDisponibilidade(b, [255, 255, 255, 255, 255, 255, 255])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, blocoMin: 120, maxMateriasDia: 2 }, AGORA)
    expect(await planejamentoAtivo(b)).toMatchObject({ blocoMin: 120, maxMateriasDia: 2 })
    const cards = comGrupo("scheduled_date is not null and meta_id is not null")
    const porDia = new Map<string, Set<string>>()
    for (const c of cards) (porDia.get(c.scheduled_date!) ?? porDia.set(c.scheduled_date!, new Set()).get(c.scheduled_date!)!).add(c.discipline_id!)
    expect(Math.max(...[...porDia.values()].map((s) => s.size))).toBeLessThanOrEqual(2)
    const cont = cards.filter((c) => c.discipline_id === CONT)
    expect(cont[0]).toMatchObject({ activity_type: 'teoria', duration_min: 80 })
    expect(cont[1]).toMatchObject({ activity_type: 'questoes', duration_min: 40, topic_id: cont[0]!.topic_id, grupo: cont[0]!.grupo })
    const s = await lerSemanaCompleta(b, AGORA)
    expect(s.planejamento).toMatchObject({ blocoMin: 120, maxMateriasDia: 2 })
    expect(s.itens.find((x) => x.id === cont[0]!.id)?.grupo).toBe(cont[0]!.grupo)
  })

  it('criado numa quinta-feira, o limite de matérias vale também com Mapeamento de falso domínio já na semana', async () => {
    const QUINTA = '2026-12-17T13:00:00.000Z'
    await salvarDisponibilidade(b, [255, 255, 255, 255, 255, 255, 255])
    await gerarMetaSemanal(b, QUINTA)
    const meta = b.raw.prepare('select id from weekly_metas').get() as { id: string }
    b.raw.prepare("insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, created_at) values ('sessao-fd', 'manual', ?, ?, '2026-12-17', 30, ?)").run(INF, QUINTA, QUINTA)
    // um Mapeamento (origem_session_id) por dia restante, cada um de uma matéria: a regeração os mantém
    const fixos: [string, string][] = [['2026-12-17', INF], ['2026-12-18', 'portugues'], ['2026-12-19', 'direito-penal'], ['2026-12-20', CONT]]
    for (const [i, [dia, disc]] of fixos.entries())
      b.raw
        .prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, duration_min, scheduled_date, day_order, priority_delay, created_at, origem_session_id) values (?, ?, 'activity', 'mapeamento', ?, 60, ?, 999, 'indispensavel', ?, 'sessao-fd')")
        .run(`fixo-${i}`, meta.id, disc, dia, QUINTA)
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, blocoMin: 120, maxMateriasDia: 2 }, QUINTA)
    const porDia = new Map<string, Set<string>>()
    for (const c of comGrupo("status = 'pendente' and origem_item_id is null and scheduled_date is not null")) (porDia.get(c.scheduled_date!) ?? porDia.set(c.scheduled_date!, new Set()).get(c.scheduled_date!)!).add(c.discipline_id!)
    expect(fixos.every(([dia]) => porDia.has(dia))).toBe(true)
    expect(Math.max(...[...porDia.values()].map((s) => s.size))).toBeLessThanOrEqual(2)
  })

  it('teoria terminada antes passa o tempo para as questões do bloco; desfazer devolve', async () => {
    await salvarDisponibilidade(b, [255, 255, 255, 255, 255, 255, 255])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: [CONT], blocoMin: 120 }, AGORA)
    const [teoria, questoes] = comGrupo(`discipline_id = '${CONT}' and meta_id is not null`)
    await registrarBloco(b, { itemId: teoria!.id, minutos: 60, terminou: true }, AGORA)
    expect(itens(`id = '${questoes!.id}'`)[0]!.duration_min).toBe(60)
    await desfazerRegistroBloco(b, teoria!.id, AGORA)
    expect(itens(`id = '${questoes!.id}'`)[0]!.duration_min).toBe(40)
  })

  it('Cronograma: a semana seguinte não repete os números de bloco da anterior', async () => {
    await salvarDisponibilidade(b, [255, 255, 255, 255, 255, 255, 255])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, blocoMin: 120 }, AGORA)
    await gerarMetaSemanal(b, '2026-12-21T13:00:00.000Z')
    const metasDoBloco = b.raw.prepare('select grupo, count(distinct meta_id) as metas from meta_items where grupo is not null group by grupo').all() as { grupo: number; metas: number }[]
    expect(new Set(metasDoBloco.map((g) => g.metas))).toEqual(new Set([1]))
    expect((b.raw.prepare('select count(distinct meta_id) as n from meta_items where grupo is not null').get() as { n: number }).n).toBe(2)
  })

  it('Ciclo com blocos de 2h: cada sessão vira teoria + questões, com o mesmo grupo', async () => {
    await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: [CONT, INF], blocoMin: 120 }, AGORA)
    const cards = comGrupo('volta is not null')
    const [a, q] = cards.filter((c) => c.discipline_id === CONT)
    expect(a).toMatchObject({ activity_type: 'teoria', duration_min: 80 })
    expect(q).toMatchObject({ activity_type: 'questoes', topic_id: a!.topic_id, grupo: a!.grupo })
    expect(a!.grupo).not.toBeNull()
  })

  it('sem duração definida o planejamento segue como antes: sem grupo', async () => {
    await cronograma()
    expect(comGrupo('grupo is not null')).toHaveLength(0)
  })

  it('rejeita duração e limite fora das opções', async () => {
    await expect(criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, blocoMin: 100 }, AGORA)).rejects.toThrow('Duração do bloco')
    await expect(criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, maxMateriasDia: 9 }, AGORA)).rejects.toThrow('limite de matérias')
  })
})
