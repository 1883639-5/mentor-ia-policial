import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  acrescentarExtras,
  aplicarReforco,
  aplicarSeed,
  ajustarCiclo,
  criarPlanejamento,
  definirIncidencia,
  desfazerRegistroBloco,
  detalheDoBloco,
  editarItem,
  encerrarEComecar,
  excluirExtra,
  excluirItem,
  gerarMetaSemanal,
  lerCalendario,
  lerCiclo,
  lerConfig,
  lerPlanejamento,
  lerSemanaCompleta,
  migrar,
  moverItem,
  planejamentoAtivo,
  previaPlanejamento,
  registrarBateria,
  registrarBloco,
  resumoArena,
  salvarDisponibilidade,
  salvarNiveis,
  salvarConfig,
  type Banco,
  type EntradaPlanejamento,
  type Edital
} from '../src/index'

const EDITAL: Edital = {
  ...(edital as Edital),
  topicos: [
    { id: 'cont-1', disciplina: 'contabilidade', numero: '1', titulo: 'Escrituração', incidencia: 'alta', incidenciaFonte: 'Dossiê Exemplo, p. 1' },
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
    expect(t).toEqual({ incidencia: 'alta', fonte: 'Dossiê Exemplo, p. 1' })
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
      expect(d.incidencia).toMatchObject({ nivel: 'alta', origem: 'dossie', fonte: 'Dossiê Exemplo, p. 1' })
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

  it('EX-211 aceita bloco de 4h: teoria e questões do mesmo tópico somam o bloco, sem passar do dia', async () => {
    await salvarDisponibilidade(b, [300, 300, 300, 300, 300, 300, 300])
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, blocoMin: 240 }, AGORA)
    const grupos = b.raw.prepare("select grupo, count(distinct discipline_id) as materias, sum(duration_min) as min from meta_items where grupo is not null and scheduled_date is not null and kind = 'activity' group by grupo").all() as { grupo: number; materias: number; min: number }[]
    expect(grupos.some((g) => g.min === 240)).toBe(true)
    expect(grupos.every((g) => g.materias === 1 && g.min <= 240)).toBe(true)
  })

  it('EX-210 rejeita duração fora de 30 min a 24h, e limite fora das opções', async () => {
    for (const blocoMin of [20, 62, 1500]) await expect(criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, blocoMin }, AGORA)).rejects.toThrow('O bloco vai de 30 min a 24h')
    await expect(criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ATIVAS4, maxMateriasDia: 9 }, AGORA)).rejects.toThrow('limite de matérias')
  })
})

describe('Matérias extras: a fatia no planejamento', () => {
  const FIM = '2026-12-27' // 14 dias
  const FORA_DA_FAIXA = 'O tempo para as extras vai de 5% a 50%, de 5 em 5.'
  let adm: string // sem assuntos, nível 1
  let trib: string // com assuntos, nível 3
  beforeEach(async () => {
    const lista = [
      { nome: 'Administração Pública', nivel: 1, assuntos: [] },
      { nome: 'Direito Tributário', nivel: 3, assuntos: ['Tributos', 'Competência'].map((titulo) => ({ titulo, leiSeca: false })) }
    ]
    ;[adm, trib] = (await acrescentarExtras(b, lista, AGORA)) as [string, string]
  })

  const entrada = (modo: 'cronograma' | 'ciclo', extras: string[], fatiaExtras?: number, dias = 14) => ({ modo, conteudo: 'mentor' as const, disciplinas: [...ATIVAS4, ...extras], dias, ...(fatiaExtras === undefined ? {} : { fatiaExtras }) })
  /** blocos pendentes por matéria nas datas: sem duração definida, cada card é um bloco */
  const criados = (de: string, ate: string) =>
    Object.fromEntries(
      (b.raw.prepare("select discipline_id as d, count(*) as n from meta_items where kind = 'activity' and status = 'pendente' and scheduled_date between ? and ? group by 1").all(de, ate) as { d: string; n: number }[]).map((x) => [x.d, x.n])
    )
  const somar = (v: number[]) => v.reduce((a, x) => a + x, 0)
  const dasExtras = (r: Record<string, number>) => (r[adm] ?? 0) + (r[trib] ?? 0)

  it.each([
    [20, 6],
    [40, 13]
  ])('a prévia e o cronograma criado dão os mesmos blocos por matéria: 14 dias, fatia %i, extras com %i', async (fatiaExtras, blocosDasExtras) => {
    const e = entrada('cronograma', [adm, trib], fatiaExtras)
    const p = await previaPlanejamento(b, e, AGORA)
    const daPrevia = Object.fromEntries(p.blocosPorDisciplina.map((d) => [d.id, d.blocos]))
    expect(somar(Object.values(daPrevia))).toBe(32) // 16 por semana
    expect(dasExtras(daPrevia)).toBe(blocosDasExtras)
    expect(p.semDia).toEqual([])
    await criarPlanejamento(b, e, AGORA)
    expect(criados(HOJE, FIM)).toEqual(daPrevia)
  })

  it('sem escolher a fatia, vale 20%', async () => {
    const e = entrada('cronograma', [adm, trib])
    expect(await previaPlanejamento(b, e, AGORA)).toEqual(await previaPlanejamento(b, { ...e, fatiaExtras: 20 }, AGORA))
    expect((await criarPlanejamento(b, e, AGORA)).fatiaExtras).toBe(20)
  })

  it('a fatia fica guardada: refazer, encerrar e começar outro e virar o período dividem de novo com ela', async () => {
    expect((await criarPlanejamento(b, entrada('cronograma', [adm, trib], 40), AGORA)).fatiaExtras).toBe(40)
    const primeiro = criados(HOJE, FIM)
    await gerarMetaSemanal(b, AGORA, true)
    expect(criados(HOJE, FIM)).toEqual(primeiro)
    await encerrarEComecar(b, 7, '2026-12-21T13:00:00.000Z')
    expect(dasExtras(criados('2026-12-21', FIM))).toBe(6) // 40% de 16
    await gerarMetaSemanal(b, '2026-12-28T13:00:00.000Z')
    expect(dasExtras(criados('2026-12-28', '2027-01-03'))).toBe(6)
    expect((await planejamentoAtivo(b))!.fatiaExtras).toBe(40)
    expect((await lerPlanejamento(b, AGORA)).ativo!.fatiaExtras).toBe(40)
  })

  it('planejamento antigo, sem a fatia guardada: 20%', async () => {
    await criarPlanejamento(b, entrada('cronograma', [adm, trib], 40), AGORA)
    b.raw.prepare('update planejamentos set fatia_extras = null').run()
    expect((await planejamentoAtivo(b))!.fatiaExtras).toBe(20)
    await gerarMetaSemanal(b, AGORA, true)
    expect(dasExtras(criados(HOJE, FIM))).toBe(6)
  })

  it.each([20, 40])('no Ciclo, a soma das extras fica a até meia hora por matéria extra da fatia pedida (%i), e o resumo usa os mesmos pesos', async (fatiaExtras) => {
    const e = entrada('ciclo', [adm, trib], fatiaExtras)
    const p = await previaPlanejamento(b, e, AGORA)
    const minutos = Object.fromEntries(p.volta.map((v) => [v.id, v.minutos]))
    expect(Math.abs(dasExtras(minutos) - (p.totalSemanalMin * fatiaExtras) / 100)).toBeLessThanOrEqual(2 * 30)
    await criarPlanejamento(b, e, AGORA)
    const { resumo } = (await lerCiclo(b, AGORA))!
    expect(Object.fromEntries(resumo.map((r) => [r.disciplinaId, r.previstoMin]))).toEqual(minutos)
    const pesos = Object.fromEntries(resumo.map((r) => [r.disciplinaId, r.s]))
    expect(pesos).toEqual(Object.fromEntries(p.volta.map((v) => [v.id, v.s])))
    expect(dasExtras(pesos) / somar(Object.values(pesos))).toBeCloseTo(fatiaExtras / 100)
  })

  it('a leitura traz a marca, os assuntos e os pesos do planejamento; fora dele, a prioridade', async () => {
    await criarPlanejamento(b, entrada('ciclo', [adm], 50), AGORA)
    const ds = (await lerPlanejamento(b, AGORA)).disciplinas
    const de = (id: string) => ds.find((d) => d.id === id)!
    expect(de(adm)).toMatchObject({ extra: true, assuntos: 0, ativa: true })
    expect(de(trib)).toMatchObject({ extra: true, assuntos: 2, ativa: false })
    expect(de(CONT)).toMatchObject({ extra: false, assuntos: 3, ativa: true })
    // metade para a extra: o peso dela é a soma dos quatro do edital
    expect(de(adm).s).toBeCloseTo(somar(ATIVAS4.map((d) => de(d).s)))
    // mesmo nível e peso emprestado da menor do edital
    expect(de(trib).s).toBeCloseTo(de('direitos-humanos').s)
  })

  it('extra sem assuntos alterna estudo e Questões no Cronograma', async () => {
    await criarPlanejamento(b, entrada('cronograma', [adm], 40, 7), AGORA)
    const cards = itens(`discipline_id = '${adm}'`).sort((x, y) => x.scheduled_date!.localeCompare(y.scheduled_date!) || x.day_order - y.day_order)
    expect(cards.map((x) => x.activity_type)).toEqual(['teoria', 'questoes', 'teoria', 'questoes', 'teoria', 'questoes'])
  })

  describe('extra sem assuntos com um bloco por semana: cada cronograma continua do último bloco feito', () => {
    const SEMANAS = [AGORA, '2026-12-21T13:00:00.000Z', '2026-12-28T13:00:00.000Z', '2027-01-04T13:00:00.000Z'] as const
    const pendentes = (id: string) => itens(`discipline_id = '${id}' and status = 'pendente'`).sort((x, y) => x.scheduled_date!.localeCompare(y.scheduled_date!) || x.day_order - y.day_order)
    const tipos = (id: string) => pendentes(id).map((x) => x.activity_type)
    const fazer = (id: string, agora: string) => registrarBloco(b, { itemId: pendentes(id)[0]!.id, minutos: 60, terminou: true }, agora)
    beforeEach(async () => {
      // 5 blocos por semana: 1 da extra e 4 de Português, que é do edital e também não tem tópicos
      await salvarDisponibilidade(b, [90, 90, 90, 90, 90, 0, 0])
      await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'mentor', disciplinas: ['portugues', adm], dias: 7, fatiaExtras: 20 }, AGORA)
    })

    it('estudo, Questões, estudo; refazer sem ter feito nada não troca o tipo', async () => {
      expect(tipos(adm)).toEqual(['teoria'])
      await gerarMetaSemanal(b, SEMANAS[0], true)
      expect(tipos(adm)).toEqual(['teoria'])
      await fazer(adm, SEMANAS[0])

      await gerarMetaSemanal(b, SEMANAS[1])
      expect(tipos(adm)).toEqual(['questoes'])
      await gerarMetaSemanal(b, SEMANAS[1], true)
      expect(tipos(adm)).toEqual(['questoes'])
      await fazer(adm, SEMANAS[1])

      await encerrarEComecar(b, 7, SEMANAS[2])
      expect(tipos(adm)).toEqual(['teoria'])
      // não fez: o próximo pede estudo de novo
      await encerrarEComecar(b, 7, SEMANAS[3])
      expect(tipos(adm)).toEqual(['teoria'])
    })

    it('a do edital recomeça pelo estudo, como sempre', async () => {
      expect(tipos('portugues')).toEqual(['mapeamento', 'questoes', 'mapeamento', 'questoes'])
      await fazer('portugues', SEMANAS[0])
      await gerarMetaSemanal(b, SEMANAS[1])
      expect(tipos('portugues')).toEqual(['mapeamento', 'questoes', 'mapeamento', 'questoes'])
    })

    it('trocar para o Ciclo também continua do último bloco feito', async () => {
      await fazer(adm, SEMANAS[0])
      await criarPlanejamento(b, { modo: 'ciclo', conteudo: 'mentor', disciplinas: ['portugues', adm], fatiaExtras: 20 }, AGORA)
      expect(tiposDaVolta(adm)[0]).toBe('questoes')
    })

    const tiposDaVolta = (id: string) => itens(`discipline_id = '${id}' and volta = 1`).map((x) => x.activity_type)
  })

  describe('extra sem assuntos alterna estudo e Questões no Ciclo', () => {
    const tipos = (id: string, volta: number) => itens(`discipline_id = '${id}' and volta = ${volta}`).map((x) => x.activity_type)

    it.each([null, 120])('duração do bloco: %s', async (blocoMin) => {
      await criarPlanejamento(b, { ...entrada('ciclo', [adm], 40), blocoMin }, AGORA)
      expect(tipos(adm, 1).slice(0, 4)).toEqual(['teoria', 'questoes', 'teoria', 'questoes'])
      // a do edital sem tópicos continua como era
      expect(new Set(tipos('portugues', 1))).toEqual(new Set(['questoes']))
    })

    it('com uma sessão por volta, a volta seguinte troca o tipo', async () => {
      await criarPlanejamento(b, entrada('ciclo', [adm], 5), AGORA)
      expect(tipos(adm, 1)).toEqual(['teoria'])
      for (const volta of [1, 2]) for (const c of itens(`volta = ${volta} and status = 'pendente'`)) await registrarBloco(b, { itemId: c.id, minutos: c.duration_min, terminou: true }, AGORA)
      expect(tipos(adm, 2)).toEqual(['questoes'])
      expect(tipos(adm, 3)).toEqual(['teoria'])
    })
  })

  it('recusa a fatia fora de 5% a 50% ou fora do passo', async () => {
    for (const modo of ['cronograma', 'ciclo'] as const)
      for (const fatiaExtras of [7, 0, 55, 12.5, 100, NaN]) {
        await expect(previaPlanejamento(b, entrada(modo, [adm], fatiaExtras), AGORA)).rejects.toThrow(FORA_DA_FAIXA)
        await expect(criarPlanejamento(b, entrada(modo, [adm], fatiaExtras), AGORA)).rejects.toThrow(FORA_DA_FAIXA)
      }
    expect(await planejamentoAtivo(b)).toBeNull()
  })

  it('nas linhas da prévia, as do edital vêm primeiro e as extras depois, cada grupo por s', async () => {
    const cronograma = (await previaPlanejamento(b, entrada('cronograma', [trib, adm], 50), AGORA)).blocosPorDisciplina
    const ciclo = (await previaPlanejamento(b, entrada('ciclo', [trib, adm], 50), AGORA)).volta
    for (const linhas of [cronograma, ciclo]) {
      expect(linhas.map((l) => l.id)).toEqual([INF, CONT, 'portugues', 'direito-penal', adm, trib])
      expect(linhas.map((l) => l.extra)).toEqual([false, false, false, false, true, true])
      expect(linhas[4]!.s).toBeGreaterThan(linhas[0]!.s) // só por s, a extra viria na frente
    }
  })

  it('só com extras, ou com todas excluídas, o planejamento continua a funcionar', async () => {
    const semExtra = Object.fromEntries((await previaPlanejamento(b, entrada('cronograma', []), AGORA)).blocosPorDisciplina.map((d) => [d.id, d.blocos]))
    const soExtras = await previaPlanejamento(b, { ...entrada('cronograma', [], 5), disciplinas: [adm, trib] }, AGORA)
    expect(somar(soExtras.blocosPorDisciplina.map((d) => d.blocos))).toBe(32)
    await criarPlanejamento(b, entrada('cronograma', [adm, trib], 40), AGORA)
    await excluirExtra(b, trib, AGORA)
    await gerarMetaSemanal(b, AGORA, true)
    expect(criados(HOJE, FIM)[adm]).toBe(13) // a fatia inteira para a que ficou
    await excluirExtra(b, adm, AGORA)
    await gerarMetaSemanal(b, AGORA, true)
    expect(criados(HOJE, FIM)).toEqual(semExtra)
  })
})

describe('SPEC 6.36: minutos da Arena trocados nas Configurações', () => {
  it('de 15 para 30, amanhã tem 15 minutos a menos para o plano; o concluído e os blocos de hoje não mudam', async () => {
    await cronograma()
    const AMANHA = '2026-12-15'
    const bloco = itens(`kind = 'activity' and status = 'pendente' and scheduled_date = '${HOJE}'`)[0]!
    await registrarBloco(b, { itemId: bloco.id, minutos: bloco.duration_min, terminou: true }, AGORA)
    const amanha = async () => (await lerCalendario(b, AMANHA, AMANHA, AGORA)).dias[0]!.disponivelMin
    const deHoje = () => itens(`scheduled_date = '${HOJE}' or status = 'concluido'`)
    const [antes, blocos] = [await amanha(), deHoje()]

    await salvarConfig(b, { arenaMinDia: 30 })

    expect(await amanha()).toBe(antes - 15)
    expect(deHoje()).toEqual(blocos)
  })
})

describe('6.31: reservar ou não o tempo da Arena', () => {
  const QUATRO = { ativo: false, faixas: [[], [], [], [], [], [], []], minutos: [240, 240, 240, 240, 240, 240, 240] }
  const entrada = (modo: 'ciclo' | 'cronograma', arena?: { reserva: boolean; minutos: number }): EntradaPlanejamento => ({ modo, conteudo: 'mentor', disciplinas: ATIVAS4, tempo: QUATRO, ...(arena ? { arena } : {}) })
  const deAmanha = async () => (await lerCalendario(b, '2026-12-15', '2026-12-15', AGORA)).dias[0]!.disponivelMin

  it('EX-378 4h por dia: com 15 min de Arena, 26h15 na semana; sem reserva, as 28h exatas', async () => {
    for (const modo of ['ciclo', 'cronograma'] as const) {
      expect((await previaPlanejamento(b, entrada(modo), AGORA)).totalSemanalMin).toBe(7 * 225)
      const sem = await previaPlanejamento(b, entrada(modo, { reserva: false, minutos: 15 }), AGORA)
      expect(sem).toMatchObject({ totalSemanalMin: 7 * 240, arenaSemanalMin: 0 })
      const trinta = await previaPlanejamento(b, entrada(modo, { reserva: true, minutos: 30 }), AGORA)
      expect(trinta).toMatchObject({ totalSemanalMin: 7 * 210, arenaSemanalMin: 210 })
    }
    // a prévia não grava nada
    expect(await lerConfig(b)).toMatchObject({ arenaReserva: true, arenaMinDia: 15 })
  })

  it('EX-378 no ciclo, a volta fecha as 28h; no Por dia, o dia tem 4h de matérias', async () => {
    await criarPlanejamento(b, entrada('ciclo', { reserva: false, minutos: 15 }), AGORA)
    expect(itens("volta is not null").reduce((a, i) => a + i.duration_min, 0)).toBe(7 * 240)
    await criarPlanejamento(b, entrada('cronograma', { reserva: false, minutos: 15 }), AGORA)
    expect(await deAmanha()).toBe(240)
  })

  it('EX-379 sem reserva, os minutos antigos e a meta diária da Arena ficam', async () => {
    await salvarConfig(b, { arenaMinDia: 25 })
    await criarPlanejamento(b, entrada('ciclo', { reserva: false, minutos: 25 }), AGORA)
    expect(await lerConfig(b)).toMatchObject({ arenaReserva: false, arenaMinDia: 25 })
    expect((await resumoArena(b, AGORA)).metaMin).toBe(25)
    expect(await lerPlanejamento(b, AGORA)).toMatchObject({ arenaReserva: false, arenaMinDia: 25 })
  })

  it('EX-380 criar com reserva de 40 min grava a escolha; sem dizer nada, vale a guardada', async () => {
    await criarPlanejamento(b, entrada('cronograma', { reserva: true, minutos: 40 }), AGORA)
    expect(await lerConfig(b)).toMatchObject({ arenaReserva: true, arenaMinDia: 40 })
    await criarPlanejamento(b, entrada('cronograma'), AGORA)
    expect(await deAmanha()).toBe(200)
  })

  it('EX-381 mudar em Configurações vale a partir de amanhã, sem mexer nos blocos', async () => {
    await cronograma()
    const [antes, blocos] = [await deAmanha(), itens()]
    await salvarConfig(b, { arenaReserva: false })
    expect(await deAmanha()).toBe(antes + 15)
    expect(itens()).toEqual(blocos)
  })

  it('minutos da reserva fora de 5 a 120: recusa', async () => {
    for (const minutos of [4, 121, 7.5]) await expect(previaPlanejamento(b, entrada('ciclo', { reserva: true, minutos }), AGORA)).rejects.toThrow('O tempo da Arena vai de 5 a 120 min.')
  })
})
