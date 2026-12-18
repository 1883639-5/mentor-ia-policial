// Fase 3 — Detector de Falso Domínio (6.3), rastreamento do edital (6.10) e Bizu (4.8).
import { eq } from 'drizzle-orm'
import {
  avaliarFalsoDominio,
  conclusaoDisciplina,
  conclusaoTopico,
  lugarDoMapeamento,
  diaDaSemana,
  diaDeEstudo,
  type DecisaoFD
} from '@pf/core-engine'
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { aplicarReforco, avaliarModoAtraso, criarAlerta, gerarMetaSemanal, lerSemana, parametrosDe, type ReforcoCriado } from './motor'
import { disciplines, levelChanges, metaItems, topics } from './schema'

// ---------- 6.3 Falso Domínio ----------

export type FalsoDominio = DecisaoFD & {
  disciplinaId: string
  disciplina: string
  /** só no rebaixamento */
  mapeamento?: { id: string; data: string | null }
  reforco?: ReforcoCriado
}

const MAPEAMENTO_MIN = 60
const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/** Avaliado depois de gravar uma bateria (não vale para as linhas de simulado). */
export async function falsoDominioDaBateria(b: Banco, sessionId: string, agora: string): Promise<FalsoDominio | null> {
  const s = b.raw.prepare("select discipline_id as d from study_sessions where id = ? and correct is not null and source <> 'simulado'").get(sessionId) as { d: string } | undefined
  if (!s) return null
  const d = b.raw.prepare('select nome, nivel_declarado as declarado, nivel_efetivo as efetivo from disciplines where id = ?').get(s.d) as {
    nome: string
    declarado: number | null
    efetivo: number | null
  }
  const baterias = (
    b.raw
      .prepare(
        `select id, correct as c, wrong as e, blank as bl, reviewed_before as rev, formato as f from study_sessions
         where discipline_id = ? and correct is not null and source <> 'simulado'
         order by started_at desc, created_at desc limit 10`
      )
      .all(s.d) as { id: string; c: number; e: number; bl: number; rev: number | null; f: 'ce' | 'me' }[]
  ).map((x) => ({ id: x.id, N: x.c + x.e + x.bl, certas: x.c, erradas: x.e, reviseiAntes: !!x.rev, formato: x.f }))
  const ultimo = b.raw.prepare('select sessions_json as s from level_changes where discipline_id = ? order by created_at desc, id desc limit 1').get(s.d) as { s: string } | undefined
  const p = await parametrosDe(b)
  const decisao = avaliarFalsoDominio({ nivelDeclarado: d.declarado, nivelEfetivo: d.efetivo, baterias, ultimoGatilho: ultimo ? JSON.parse(ultimo.s) : undefined }, p)
  if (!decisao) return null

  if (decisao.tipo === 'rebaixar') await gerarMetaSemanal(b, agora) // garante a meta da semana para o Mapeamento
  const hoje = diaDeEstudo(agora)
  const semana = decisao.tipo === 'rebaixar' ? await lerSemana(b, agora) : null

  const r = await b.transacao(async () => {
    await b.orm.update(disciplines).set({ nivelEfetivo: decisao.para }).where(eq(disciplines.id, s.d))
    await b.orm.insert(levelChanges).values({
      id: uuidv7(Date.parse(agora)),
      disciplineId: s.d,
      de: decisao.de,
      para: decisao.para,
      motivo: decisao.motivo,
      sessionsJson: JSON.stringify(decisao.sessoes),
      createdAt: agora
    })
    const out: FalsoDominio = { ...decisao, disciplinaId: s.d, disciplina: d.nome }
    if (decisao.tipo === 'rebaixar' && semana) {
      const lugar = lugarDoMapeamento(
        semana.dias,
        semana.itens.map((i) => ({ id: i.id, data: i.data!, kind: i.kind, disciplinaId: i.disciplinaId, status: i.status, duracaoMin: i.duracaoMin })),
        { hoje, disciplinaId: s.d, duracaoMin: MAPEAMENTO_MIN }
      )
      const data = lugar?.data ?? null
      for (const id of lugar?.liberar ?? []) await b.orm.update(metaItems).set({ scheduledDate: null }).where(eq(metaItems.id, id))
      const id = uuidv7(Date.parse(agora))
      await b.orm.insert(metaItems).values({
        id,
        metaId: semana.metaId,
        kind: 'activity',
        activityType: 'mapeamento',
        disciplineId: s.d,
        durationMin: MAPEAMENTO_MIN,
        scheduledDate: data,
        dayOrder: 999,
        priorityDelay: 'indispensavel',
        createdAt: agora,
        origemSessionId: sessionId
      })
      out.mapeamento = { id, data }
      out.reforco = await aplicarReforco(b, { disciplinaId: s.d, topicoId: null, nivel: 'intenso', inicioPrazo: agora, sessionId, agendar: hoje }, agora)
      const onde = data ? (data === hoje ? 'hoje' : `${diaDaSemana(data) >= 5 ? 'no' : 'na'} ${DIAS[diaDaSemana(data)]}`) : 'na bandeja (a semana está cheia)'
      await criarAlerta(
        b,
        'falso_dominio',
        s.d,
        `Falso domínio em ${d.nome}: nível ${decisao.de} → ${decisao.para}. Entrou um Mapeamento de 60 min ${onde} e um Reforço Intenso de 48 h.`,
        agora
      )
    }
    return out
  })
  await avaliarModoAtraso(b, agora)
  return r
}

export type MudancaNivel = { id: string; disciplinaId: string; disciplina: string; de: number; para: number; motivo: string; criadoEm: string }

export async function listarMudancasNivel(b: Banco, limite = 50): Promise<MudancaNivel[]> {
  return b.raw
    .prepare(
      `select l.id, l.discipline_id as disciplinaId, d.nome as disciplina, l.de, l.para, l.motivo, l.created_at as criadoEm
       from level_changes l join disciplines d on d.id = l.discipline_id order by l.created_at desc, l.id desc limit ?`
    )
    .all(limite) as MudancaNivel[]
}

// ---------- 6.10 Rastreamento do edital ----------

export type TopicoEdital = {
  id: string
  titulo: string
  ordem: number
  leiSeca: boolean
  pct: number
  estudo: boolean
  bateria: boolean
  revisao: boolean
  prereqs: string[]
  temBizu: boolean
  /** SPEC 6.18: incidência efetiva (ajuste do usuário, senão dossiê) */
  incidencia: 'alta' | 'media' | 'baixa' | null
  incidenciaDossie: 'alta' | 'media' | 'baixa' | null
  incidenciaUsuario: 'alta' | 'media' | 'baixa' | null
  incidenciaFonte: string | null
}
export type DisciplinaEdital = {
  id: string
  nome: string
  bloco: string
  nivelDeclarado: number | null
  nivelEfetivo: number | null
  pct: number | null
  topicos: TopicoEdital[]
}

/** Calcula a conclusão de cada tópico e disciplina; grava o cache topics.concl_pct. */
export async function progressoEdital(b: Banco): Promise<DisciplinaEdital[]> {
  const p = await parametrosDe(b)
  const ds = b.raw.prepare('select id, nome, block_id as bloco, nivel_declarado as nivelDeclarado, nivel_efetivo as nivelEfetivo from disciplines order by ordem').all() as Omit<
    DisciplinaEdital,
    'pct' | 'topicos'
  >[]
  const ts = b.raw.prepare(`select id, discipline_id as d, ordem, titulo, lei_seca as ls, concl_pct as cache, (trim(coalesce(bizu_md, '')) <> '' or id in (select topic_id from bizus)) as bizu, incidencia as inc, incidencia_usuario as incU, incidencia_fonte as fonte from topics order by ordem`).all() as {
    inc: 'alta' | 'media' | 'baixa' | null
    incU: 'alta' | 'media' | 'baixa' | null
    fonte: string | null
    id: string
    d: string
    ordem: number
    titulo: string
    ls: number
    cache: number
    bizu: number
  }[]
  const feitos = b.raw.prepare("select distinct topic_id as t, activity_type as tipo from meta_items where status = 'concluido' and parcial = 0 and kind = 'activity' and topic_id is not null").all() as {
    t: string
    tipo: string
  }[]
  const estudo = new Set(feitos.filter((f) => f.tipo === 'teoria' || f.tipo === 'mapeamento').map((f) => f.t))
  const revisao = new Set(feitos.filter((f) => f.tipo === 'revisao').map((f) => f.t))
  const bateria = new Set(
    (b.raw.prepare('select distinct topic_id as t from study_sessions where topic_id is not null and correct is not null and correct + wrong + blank >= ?').all(p.nMinBateria) as { t: string }[]).map(
      (x) => x.t
    )
  )
  const prereqs = b.raw.prepare('select topic_id as t, prereq_id as r from topic_prereqs').all() as { t: string; r: string }[]
  const atualizar = b.raw.prepare('update topics set concl_pct = ? where id = ?')

  return ds.map((d) => {
    const topicos = ts
      .filter((t) => t.d === d.id)
      .map((t) => {
        const prog = { estudo: estudo.has(t.id), bateria: bateria.has(t.id), revisao: revisao.has(t.id) }
        const pct = conclusaoTopico(prog)
        if (Math.abs(pct - t.cache) > 1e-9) atualizar.run(pct, t.id)
        return { id: t.id, titulo: t.titulo, ordem: t.ordem, leiSeca: !!t.ls, pct, ...prog, prereqs: prereqs.filter((x) => x.t === t.id).map((x) => x.r), temBizu: !!t.bizu, incidencia: t.incU ?? t.inc, incidenciaDossie: t.inc, incidenciaUsuario: t.incU, incidenciaFonte: t.fonte }
      })
    return { ...d, pct: conclusaoDisciplina(topicos.map((t) => t.pct)), topicos }
  })
}

// ---------- 4.8 Bizu ----------

export type AlvoBizu = { topicoId: string } | { metaItemId: string }

export async function lerBizu(b: Banco, alvo: AlvoBizu): Promise<string> {
  const r =
    'topicoId' in alvo
      ? await b.orm.select({ md: topics.bizuMd }).from(topics).where(eq(topics.id, alvo.topicoId))
      : await b.orm.select({ md: metaItems.bizuMd }).from(metaItems).where(eq(metaItems.id, alvo.metaItemId))
  if (!r[0]) throw new Error('Não encontrei onde guardar esse Bizu.')
  return r[0].md ?? ''
}

/** Grava o Bizu. Num bloco com tópico, o Bizu vai para o tópico (fica para as próximas semanas). */
export async function salvarBizu(b: Banco, alvo: AlvoBizu, markdown: string): Promise<void> {
  const md = markdown.trim() ? markdown : null
  if ('topicoId' in alvo) {
    const r = b.raw.prepare('update topics set bizu_md = ? where id = ?').run(md, alvo.topicoId)
    if (!r.changes) throw new Error('Tópico não encontrado.')
    return
  }
  const item = (await b.orm.select({ t: metaItems.topicId }).from(metaItems).where(eq(metaItems.id, alvo.metaItemId)))[0]
  if (!item) throw new Error('Bloco não encontrado.')
  if (item.t) return salvarBizu(b, { topicoId: item.t }, markdown)
  await b.orm.update(metaItems).set({ bizuMd: md }).where(eq(metaItems.id, alvo.metaItemId))
}

/** Bizu de um bloco: o do tópico, se houver; senão o do próprio bloco. */
export async function bizuDoItem(b: Banco, metaItemId: string): Promise<{ md: string; doTopico: boolean }> {
  const r = b.raw.prepare('select m.bizu_md as m, t.bizu_md as t, m.topic_id as tid from meta_items m left join topics t on t.id = m.topic_id where m.id = ?').get(metaItemId) as
    | { m: string | null; t: string | null; tid: string | null }
    | undefined
  if (!r) throw new Error('Bloco não encontrado.')
  return r.tid ? { md: r.t ?? '', doTopico: true } : { md: r.m ?? '', doTopico: false }
}

