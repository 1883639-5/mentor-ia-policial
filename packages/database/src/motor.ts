// Fase 2 — motor da mentoria: reforços (6.2/6.8), meta semanal (6.4), trava (6.5), Modo Atraso (6.6), alertas (6.7).
import { and, eq, inArray, isNull } from 'drizzle-orm'
import {
  juntarFaixas,
  diaDaSemana,
  MENTORES,
  PARAMETROS_PADRAO,
  REGRAS_REFORCO,
  avaliarReforco,
  calcularBateria,
  capacidadeRestante,
  desempenho,
  classificarAtraso,
  datasEntre,
  diaDeEstudo,
  situacaoDoAssunto,
  type SituacaoTopico,
  diaDoReforco,
  disponibilidadeDasDatas,
  domingoSeguinte,
  estadoReforco,
  fundirReforco,
  juntarReforcos,
  gerarCronograma,
  inicioDaProximaSemanaUTC,
  inicioDaSemana,
  inicioDoDiaUTC,
  minutoDoDia,
  ordenarBriefing,
  reforcosDoSimulado,
  somarDias,
  textoPrazo,
  trechoDe,
  verificarTrava,
  type Formato,
  type Horario,
  type NivelMentor,
  type NivelReforco,
  type Reforco,
  type Parametros,
  type PrioridadeAtraso,
  type TipoAtividade,
  type TopicoMeta
} from '@pf/core-engine'
import { evidenciasDosAssuntos } from './assuntos'
import type { Banco } from './conexao'
import { cronogramaEm, FICA_AO_REFAZER, horariosLigados, ordemDepoisDosDoDia, PROTEGIDO, statusReaberto } from './cronograma'
import { encaixarNoDia, horasDosCards, ordemDoDia, registrarChegada, livresDasDatas } from './horarios'
import { uuidv7 } from './ids'
import { arenaDoPlano, lerConfig, lerDisponibilidade, listarDisciplinas, salvarConfig } from './repositorios'
import { alerts, metaItems, weeklyMetas, type ITEM_STATUS } from './schema'
import { resumoArena } from './arena'
import { planejamentoAtivo } from './plano'
import { darBaixa, desfazerBaixa, ehMarcada, moverRevisao, recusarMarcada } from './revisoes'

const ESTUDO = ['teoria', 'mapeamento', 'lei_seca']
/** 95 → "1h35"; 40 → "40 min" */
const horasTexto = (min: number): string => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`)

export async function parametrosDe(b: Banco): Promise<Parametros> {
  const c = await lerConfig(b)
  return { ...PARAMETROS_PADRAO, regua: c.regua, reguaFalsoDominio: c.reguaFalsoDominio, reguaMe: c.reguaMe, nMinBateria: c.nMinBateria, nMinSimuladoDisciplina: c.nMinSimuladoDisciplina, arenaMinDia: arenaDoPlano(c), pesoAlto: c.pesoAlto, mentor: c.nivelMentor }
}

// ---------- nível de mentoria (6.23) ----------

/** A troca escolhida vale a partir do domingo seguinte; escolher o nível atual cancela a troca. */
export async function escolherNivel(b: Banco, nivel: NivelMentor, agora: string): Promise<void> {
  const c = await lerConfig(b)
  const igual = nivel === c.nivelMentor
  await salvarConfig(b, { nivelMentorProximo: igual ? '' : nivel, nivelMentorDesde: igual ? '' : domingoSeguinte(diaDeEstudo(agora)) })
}

export async function promoverNivel(b: Banco, agora: string): Promise<void> {
  const c = await lerConfig(b)
  if (c.nivelMentorProximo && diaDeEstudo(agora) >= c.nivelMentorDesde) await salvarConfig(b, { nivelMentor: c.nivelMentorProximo, nivelMentorProximo: '', nivelMentorDesde: '' })
}

/** Minutos que o mentor ainda pode somar no trecho de 7 dias da data, pelo nível; com Modo Atraso ou sem cronograma, nada. */
export async function tempoLivreDoMentor(b: Banco, data: string): Promise<number> {
  const c = await cronogramaEm(b, data)
  const t = c && trechoDe(c.inicio, c.fim, data)
  if (!t || c.modoAtraso) return 0
  const usado = (b.raw.prepare('select coalesce(sum(duration_min), 0) as m from meta_items where meta_id = ? and extra = 1 and scheduled_date between ? and ?').get(c.id, t.inicio, t.fim) as { m: number }).m
  return Math.max(0, Math.round((MENTORES[(await lerConfig(b)).nivelMentor].extraMin * datasEntre(t.inicio, t.fim).length) / 7) - usado)
}

/**
 * w(d) = itens estimados / itens da prova; ℓ = nível efetivo (ou declarado; 3 se nenhum). A extra não tem itens na prova:
 * usa o menor peso do edital, para nunca passar na frente dele com o mesmo nível.
 */
export async function disciplinasComPeso(b: Banco): Promise<{ id: string; nome: string; w: number; nivel: number; extra: boolean }[]> {
  const cfg = await lerConfig(b)
  const ds = await listarDisciplinas(b)
  const menor = Math.min(...ds.filter((d) => !d.extra).map((d) => d.itensEstimados))
  return ds.map((d) => ({ id: d.id, nome: d.nome, w: (d.extra ? menor : d.itensEstimados) / cfg.itensProva, nivel: d.nivelEfetivo ?? d.nivelDeclarado ?? 3, extra: d.extra }))
}

/** A extra sem assuntos continua a alternância do último bloco feito, no Ciclo ou no Cronograma; sem nenhum, começa pelo estudo. */
export function proximoSemAssunto(b: Banco, disciplinaId: string): 'estudo' | 'questoes' {
  const ultimo = b.raw
    .prepare("select activity_type as tipo from meta_items where discipline_id = ? and kind = 'activity' and status = 'concluido' order by completed_at desc, volta desc, scheduled_date desc, day_order desc limit 1")
    .get(disciplinaId) as { tipo: string } | undefined
  return ultimo && ultimo.tipo !== 'questoes' ? 'questoes' : 'estudo'
}

/** 6.40: matérias em que a pessoa excluiu todos os assuntos; são estudadas inteiras, como a extra sem assunto. */
export const semAssuntoAtivo = (b: Banco): Set<string> =>
  new Set((b.raw.prepare('select discipline_id as d from topics group by 1 having sum(excluido_em is null) = 0').all() as { d: string }[]).map((x) => x.d))

/** As matérias para o cronograma, com o ponto de partida da alternância das sem assunto. A prévia e a criação usam a mesma. */
export const comAlternancia = <T extends { id: string; extra: boolean }>(b: Banco, ds: T[]): (T & { blocosAntes?: number })[] => {
  const inteiras = semAssuntoAtivo(b)
  return ds.map((d) => (d.extra || inteiras.has(d.id) ? { ...d, blocosAntes: proximoSemAssunto(b, d.id) === 'questoes' ? 1 : 0 } : d))
}

/** 6.2: o peso que pode subir o nível do reforço. O da extra é emprestado do edital e não conta como peso alto. */
export function pesoNoReforco(ds: { id: string; w: number; extra: boolean }[], id: string): number {
  const d = ds.find((x) => x.id === id)
  return d && !d.extra ? d.w : 0
}

export async function criarAlerta(b: Banco, tipo: (typeof alerts.$inferInsert)['tipo'], refId: string | null, texto: string, agora: string): Promise<string> {
  const id = uuidv7(Date.parse(agora))
  await b.orm.insert(alerts).values({ id, tipo, refId, texto, createdAt: agora })
  return id
}

// ---------- reforços ----------

export type ReforcoCriado = { id: string; disciplinaId: string; nivel: NivelReforco; expiresAt: string; novo: boolean }

/**
 * Cria ou funde o reforço aberto do tópico (ou da disciplina, sem tópico). `agendar` é o dia em que ele entra, ou
 * `{ de }` para procurar lugar dali até o prazo; sem dia no cronograma, fica na bandeja.
 */
export async function aplicarReforco(
  b: Banco,
  e: { disciplinaId: string; topicoId: string | null; nivel: NivelReforco; inicioPrazo: string; sessionId: string | null; agendar: string | { de: string } },
  agora: string
): Promise<ReforcoCriado> {
  const abertos = await b.orm
    .select()
    .from(metaItems)
    .where(
      and(
        eq(metaItems.kind, 'reinforcement'),
        eq(metaItems.status, 'pendente'),
        eq(metaItems.disciplineId, e.disciplinaId),
        e.topicoId ? eq(metaItems.topicId, e.topicoId) : isNull(metaItems.topicId)
      )
    )
  const aberto = abertos[0]
  const mentor = (await lerConfig(b)).nivelMentor
  const anteriores = aberto ? pedidosDe(b, lerReforco(b, aberto.id)!) : []
  // sem pedido nenhum, a bateria que o sustentava está sendo refeita: vale só o que ela pede agora
  const atual = aberto && anteriores.length ? { nivel: aberto.reinforcementLevel!, duracaoMin: aberto.durationMin, expiresAt: aberto.expiresAt! } : null
  const f = fundirReforco(atual, e.nivel, e.inicioPrazo, mentor)
  const dia = typeof e.agendar === 'string' ? e.agendar : await procurarDia(b, { de: e.agendar.de, expiresAt: f.expiresAt, duracaoMin: f.duracaoMin }, agora)
  const meta = dia ? await cronogramaEm(b, dia) : null
  const gatilhosJson = JSON.stringify([...anteriores, { sessao: e.sessionId, ...fundirReforco(null, e.nivel, e.inicioPrazo, mentor) }])
  if (aberto) {
    // Prazo encurtado: se o reforço estava sem dia (ex.: do simulado) ou agendado depois do novo prazo, vai para hoje.
    const reagendar = !!meta && (!aberto.scheduledDate || aberto.scheduledDate > diaDeEstudo(f.expiresAt))
    await b.orm
      .update(metaItems)
      .set({
        reinforcementLevel: f.nivel,
        durationMin: f.duracaoMin,
        expiresAt: f.expiresAt,
        origemSessionId: e.sessionId ?? aberto.origemSessionId,
        gatilhosJson,
        ...(reagendar ? { metaId: meta!.id } : {})
      })
      .where(eq(metaItems.id, aberto.id))
    if (reagendar) await encaixarNoDia(b, aberto.id, dia!, agora)
    return { id: aberto.id, disciplinaId: e.disciplinaId, nivel: f.nivel, expiresAt: f.expiresAt, novo: false }
  }
  const id = uuidv7(Date.parse(agora))
  const extra = !!meta && f.duracaoMin <= (await tempoLivreDoMentor(b, dia!))
  await b.orm.insert(metaItems).values({
    id,
    extra,
    metaId: meta?.id ?? null,
    kind: 'reinforcement',
    reinforcementLevel: f.nivel,
    disciplineId: e.disciplinaId,
    topicId: e.topicoId,
    durationMin: f.duracaoMin,
    scheduledDate: null,
    createdAt: agora,
    expiresAt: f.expiresAt,
    origemSessionId: e.sessionId,
    gatilhosJson
  })
  if (meta) await encaixarNoDia(b, id, dia!, agora)
  return { id, disciplinaId: e.disciplinaId, nivel: f.nivel, expiresAt: f.expiresAt, novo: true }
}

/** 6.8: onde cabe um reforço no cronograma em curso, até o último dia inteiro antes de vencer. */
async function procurarDia(b: Banco, e: { de: string; expiresAt: string; duracaoMin: number }, agora: string): Promise<string | null> {
  const s = await lerSemana(b, agora)
  if (!s.metaId) return null
  // o tempo do mentor também conta: os reforços do mesmo simulado se espalham
  const dias = s.dias.map((d) => ({ data: d.data, disponivel: d.disponivel, agendado: d.agendado + d.mentor }))
  return diaDoReforco(dias, { de: e.de, ate: diaDeEstudo(new Date(Date.parse(e.expiresAt) - 1)), duracaoMin: e.duracaoMin })
}

// ---------- pedidos de cada bateria (6.2 / 6.15) ----------

/** O que uma bateria pediu a um reforço, como se fosse o único pedido. */
type Pedido = Reforco & { sessao: string | null }

type LinhaReforco = { id: string; nivel: NivelReforco; duracaoMin: number; expiresAt: string; origem: string | null; status: string; criadoEm: string; gatilhos: string | null }

const COLUNAS_REFORCO = 'id, reinforcement_level as nivel, duration_min as duracaoMin, expires_at as expiresAt, origem_session_id as origem, status, created_at as criadoEm, gatilhos_json as gatilhos'

const lerReforco = (b: Banco, id: string): LinhaReforco | undefined =>
  b.raw.prepare(`select ${COLUNAS_REFORCO} from meta_items where id = ? and kind = 'reinforcement'`).get(id) as LinhaReforco | undefined

function pedidosDe(b: Banco, r: LinhaReforco): Pedido[] {
  if (r.gatilhos !== null) return JSON.parse(r.gatilhos) as Pedido[]
  // anterior à coluna: card que já existia antes da bateria de origem foi fundido, e não dá para separar o que era dela
  const origem = r.origem ? (b.raw.prepare('select created_at as criadoEm from study_sessions where id = ?').get(r.origem) as { criadoEm: string } | undefined) : undefined
  const fundido = !!origem && r.criadoEm < origem.criadoEm
  return [{ sessao: fundido ? null : r.origem, nivel: r.nivel, duracaoMin: r.duracaoMin, expiresAt: r.expiresAt }]
}

/** Se o reforço se sustenta sem a sessão, e com que prazo. */
export function semASessao(b: Banco, id: string, sessaoId: string): { resta: boolean; expiresAt: string | null } {
  const r = lerReforco(b, id)!
  const antes = pedidosDe(b, r)
  const depois = antes.filter((p) => p.sessao !== sessaoId)
  if (!depois.length) return { resta: false, expiresAt: r.expiresAt }
  const novo = juntarReforcos(depois).expiresAt
  return { resta: true, expiresAt: novo === juntarReforcos(antes).expiresAt ? r.expiresAt : novo }
}

/**
 * A bateria vai ser excluída ou refeita: o que ela pediu sai dos reforços. Roda dentro da transação, antes de apagar a sessão.
 * Reforço feito ou expirado fica como está. Devolve os cards mexidos, para `fecharReforcos`.
 */
export function retirarPedidos(b: Banco, sessaoId: string, agora: string): string[] {
  const linhas = b.raw
    .prepare(`select ${COLUNAS_REFORCO} from meta_items where kind = 'reinforcement' and (origem_session_id = ? or gatilhos_json like ?)`)
    .all(sessaoId, `%"${sessaoId}"%`) as LinhaReforco[]
  for (const r of linhas) {
    const antes = pedidosDe(b, r)
    const depois = antes.filter((p) => p.sessao !== sessaoId)
    const origem = r.origem === sessaoId ? (depois.findLast((p) => p.sessao)?.sessao ?? null) : r.origem
    b.raw.prepare('update meta_items set gatilhos_json = ?, origem_session_id = ? where id = ?').run(JSON.stringify(depois), origem, r.id)
    if (r.status !== 'pendente' || depois.length === antes.length) continue
    if (!depois.length) {
      // vencido não serve para a reavaliação: sai já, sem infração
      if (estadoReforco(r.expiresAt, agora).expirado) b.raw.prepare('delete from meta_items where id = ?').run(r.id)
      continue
    }
    // só muda o que era da bateria retirada: o que o usuário ajustou no card fica
    const a = juntarReforcos(antes)
    const d = juntarReforcos(depois)
    b.raw
      .prepare('update meta_items set reinforcement_level = ?, duration_min = ?, expires_at = ? where id = ?')
      .run(a.nivel === d.nivel ? r.nivel : d.nivel, a.duracaoMin === d.duracaoMin ? r.duracaoMin : d.duracaoMin, a.expiresAt === d.expiresAt ? r.expiresAt : d.expiresAt, r.id)
  }
  return linhas.map((r) => r.id)
}

/** Depois de retirar (e, na edição, reavaliar): sai o reforço que ficou sem pedido e conclui o que o tempo registrado já cobre. */
export function fecharReforcos(b: Banco, ids: string[], agora: string): void {
  for (const id of new Set(ids)) {
    const r = b.raw
      .prepare("select gatilhos_json as gatilhos, duration_min as previsto, concluido_min as feito, expires_at as expiresAt from meta_items where id = ? and kind = 'reinforcement' and status = 'pendente'")
      .get(id) as { gatilhos: string | null; previsto: number; feito: number | null; expiresAt: string | null } | undefined
    if (!r) continue
    if (r.gatilhos === '[]') {
      b.raw.prepare('delete from meta_items where id = ?').run(id)
      continue
    }
    if ((r.feito ?? 0) < r.previsto) continue
    const sessoes = b.raw.prepare('select started_at as inicio, duration_min as min from study_sessions where meta_item_id = ?').all(id) as { inicio: string; min: number }[]
    const fim = new Date(Math.min(Date.parse(agora), ...(sessoes.length ? [Math.max(...sessoes.map((s) => Date.parse(s.inicio) + s.min * 60_000))] : []))).toISOString()
    if (r.expiresAt !== null && fim > r.expiresAt) continue
    const dia = diaDeEstudo(fim)
    b.raw
      .prepare("update meta_items set status = 'concluido', completed_at = ?, day_order = case when scheduled_date is null then coalesce(?, day_order) else day_order end, scheduled_date = coalesce(scheduled_date, ?) where id = ?")
      .run(fim, ordemDepoisDosDoDia(b, dia), dia, id)
  }
}

/** 6.2: avaliado depois de gravar uma bateria. Matéria excluída (editada no Histórico) não ganha reforço. */
export async function reforcoDaBateria(b: Banco, sessionId: string, agora: string): Promise<ReforcoCriado | null> {
  const s = b.raw.prepare('select discipline_id as d, topic_id as t, correct as c, wrong as e, blank as bl, formato as f from study_sessions where id = ?').get(sessionId) as
    | { d: string; t: string | null; c: number | null; e: number; bl: number; f: Formato }
    | undefined
  if (!s || s.c === null) return null
  const ds = await disciplinasComPeso(b)
  if (!ds.some((d) => d.id === s.d)) return null
  const p = await parametrosDe(b)
  // 6.21: desempenho e régua do formato da bateria
  const r = calcularBateria({ certas: s.c, erradas: s.e, brancos: s.bl }, undefined, s.f)
  const a = avaliarReforco({ N: r.N, AL: r.AL, w: pesoNoReforco(ds, s.d), formato: s.f }, p)
  if (!a) return null
  return b.transacao(() => aplicarReforco(b, { disciplinaId: s.d, topicoId: s.t, nivel: a.nivel, inicioPrazo: agora, sessionId, agendar: diaDeEstudo(agora) }, agora))
}

/** 6.8: reforços do simulado entram a partir do domingo seguinte, de onde o prazo conta. */
export async function reforcosDoSimuladoGravado(b: Banco, simuladoId: string, agora: string): Promise<ReforcoCriado[]> {
  const linhas = b.raw.prepare('select id, discipline_id as d, correct as c, wrong as e, blank as bl, formato as f from study_sessions where simulado_id = ?').all(simuladoId) as { id: string; d: string; c: number; e: number; bl: number; f: Formato }[]
  const p = await parametrosDe(b)
  const ds = await disciplinasComPeso(b)
  const avaliados = reforcosDoSimulado(
    linhas.map((l) => ({ disciplinaId: l.d, N: l.c + l.e + l.bl, AL: desempenho({ certas: l.c, erradas: l.e, brancos: l.bl }, l.f) ?? 0, w: pesoNoReforco(ds, l.d), formato: l.f })),
    p
  )
  const inicio = inicioDaProximaSemanaUTC(agora)
  return b.transacao(async () => {
    const r: ReforcoCriado[] = []
    for (const a of avaliados) {
      const sessao = linhas.find((l) => l.d === a.disciplinaId)!
      r.push(await aplicarReforco(b, { disciplinaId: a.disciplinaId, topicoId: null, nivel: a.nivel, inicioPrazo: inicio, sessionId: sessao.id, agendar: { de: diaDeEstudo(inicio) } }, agora))
    }
    return r
  })
}

// ---------- cronograma ----------

export async function topicosParaMeta(b: Banco, p: Parametros): Promise<TopicoMeta[]> {
  const ts = b.raw
    .prepare('select id, discipline_id as d, ordem, lei_seca as ls, coalesce(incidencia_usuario, incidencia) as inc, situacao_usuario as situacao, situacao_em as situacaoEm from topics where excluido_em is null')
    .all() as { id: string; d: string; ordem: number; ls: number; inc: 'alta' | 'media' | 'baixa' | null; situacao: SituacaoTopico | null; situacaoEm: string | null }[]
  if (ts.length === 0) return []
  // o excluído não trava o assunto que dependia dele
  const ativos = new Set(ts.map((t) => t.id))
  const prereqs = (b.raw.prepare('select topic_id as t, prereq_id as r from topic_prereqs').all() as { t: string; r: string }[]).filter((x) => ativos.has(x.r))
  const evidencias = evidenciasDosAssuntos(b)
  const feitos = b.raw.prepare("select topic_id as t, activity_type as tipo, max(completed_at) as em from meta_items where status = 'concluido' and parcial = 0 and topic_id is not null and kind = 'activity' group by topic_id, activity_type").all() as { t: string; tipo: string; em: string }[]
  // 6.15: tópico com continuação pendente não ganha outro bloco de estudo
  const emAndamento = new Set(
    (b.raw.prepare("select distinct topic_id as t from meta_items where status = 'pendente' and (origem_item_id is not null or da_pessoa = 1 or coalesce(concluido_min, 0) > 0) and volta is null and topic_id is not null and activity_type in ('teoria','mapeamento','lei_seca')").all() as { t: string }[]).map((x) => x.t)
  )
  // 6.4: tópico com revisão marcada pendente não ganha a automática
  const marcados = new Set(
    (b.raw.prepare("select distinct topic_id as t from meta_items where revisao_marcada = 1 and status = 'pendente' and topic_id is not null").all() as { t: string }[]).map((x) => x.t)
  )
  const comBateria = new Set(
    (b.raw.prepare('select distinct topic_id as t from study_sessions where topic_id is not null and correct is not null and correct + wrong + blank >= ?').all(p.nMinBateria) as { t: string }[]).map((x) => x.t)
  )
  const infracoes = new Set(
    (
      b.raw
        .prepare(
          `select distinct r.topic_id as t from meta_items r
           where r.kind = 'reinforcement' and r.status = 'expirado' and r.topic_id is not null
             and not exists (select 1 from meta_items q where q.topic_id = r.topic_id and q.activity_type = 'questoes' and q.status = 'concluido' and q.completed_at > r.expires_at)`
        )
        .all() as { t: string }[]
    ).map((x) => x.t)
  )
  const ultimo = (t: string, tipos: string[]) => {
    const em = feitos.filter((f) => f.t === t && tipos.includes(f.tipo)).map((f) => f.em).sort().at(-1)
    return em ? diaDeEstudo(em) : null
  }
  // 6.40: com marca, o que vale é a situação; a lei seca de antes dela não conta
  const vistoEm = (t: (typeof ts)[number]): string | null => {
    if (!t.situacao || !t.situacaoEm) return ultimo(t.id, ESTUDO)
    const em = t.situacaoEm
    const { vistoEm } = situacaoDoAssunto(evidencias.get(t.id) ?? { teorias: [], registros: [] }, { situacao: t.situacao, em })
    const leiSeca = feitos.filter((f) => f.t === t.id && f.tipo === 'lei_seca' && f.em > em).map((f) => f.em)
    const ultima = [...leiSeca, ...(vistoEm ? [vistoEm] : [])].sort().at(-1)
    return ultima ? diaDeEstudo(ultima) : null
  }
  return ts.map((t) => ({
    id: t.id,
    disciplinaId: t.d,
    ordem: t.ordem,
    leiSeca: !!t.ls,
    prereqs: prereqs.filter((x) => x.t === t.id).map((x) => x.r),
    teoriaConcluidaEm: vistoEm(t),
    revisaoEm: ultimo(t.id, ['revisao']),
    temBateria: comBateria.has(t.id),
    infracao: infracoes.has(t.id),
    incidencia: t.inc,
    emAndamento: emAndamento.has(t.id),
    revisaoMarcada: marcados.has(t.id)
  }))
}

const ABERTO = "status = 'pendente' and kind in ('activity', 'deepening') and volta is null and revisao_marcada = 0"

/**
 * 6.16: garante o cronograma de hoje. Sem nenhum, cria um que começa hoje; com `forcar`, refaz o atual de hoje em diante.
 * O passado não muda: o que ficou sem fazer vira "não cumprido". Concluídos e reforços são preservados.
 */
export async function gerarMetaSemanal(b: Banco, agora: string, forcar = false): Promise<{ id: string; gerada: boolean }> {
  const hoje = diaDeEstudo(agora)
  await promoverNivel(b, agora)
  const atual = await cronogramaEm(b, hoje)
  if (atual && !forcar) return { id: atual.id, gerada: false }

  const p = await parametrosDe(b)
  const cfg = await lerConfig(b)
  const plano = await planejamentoAtivo(b)
  const ativas = plano ? new Set(plano.disciplinas) : null
  // 6.16: só as matérias ativas entram; no Ciclo (6.17) o cronograma só aloca reforços
  const disciplinas = plano?.modo === 'ciclo' ? [] : comAlternancia(b, (await disciplinasComPeso(b)).filter((d) => !ativas || ativas.has(d.id)))
  const disponibilidade = await lerDisponibilidade(b)
  const inicio = atual?.inicio ?? hoje
  const fim = atual?.fim ?? somarDias(hoje, cfg.diasCronograma - 1)
  // encerrado no mesmo dia em que começou: a linha é reaproveitada (o primeiro dia é único)
  const encerradoHoje = atual ? undefined : (b.raw.prepare('select id from weekly_metas where week_start = ?').get(hoje) as { id: string } | undefined)
  const id = atual?.id ?? encerradoHoje?.id ?? uuidv7(Date.parse(agora))

  await b.transacao(async () => {
    if (atual) {
      await b.orm.update(weeklyMetas).set({ geradaEm: agora }).where(eq(weeklyMetas.id, id))
      b.raw.prepare(`update meta_items set status = 'nao_cumprido', priority_delay = null where meta_id = ? and ${ABERTO} and scheduled_date < ? and not ${PROTEGIDO}`).run(id, hoje)
    } else {
      const novo = { fim, legado: false, modoAtraso: false, geradaEm: agora }
      await b.orm.insert(weeklyMetas).values({ id, weekStart: hoje, ...novo }).onConflictDoUpdate({ target: weeklyMetas.weekStart, set: novo })
      // dos cronogramas anteriores: o passado vira não cumprido e as continuações seguem com a pessoa; o que estava
      // programado de hoje em diante (só num encerrado antes da hora) é refeito, menos o que a regeração não refaz
      b.raw.prepare(`update meta_items set status = 'nao_cumprido', priority_delay = null where meta_id is not null and ${ABERTO} and scheduled_date < ?`).run(hoje)
      b.raw.prepare(`update meta_items set meta_id = ? where ${ABERTO} and ((scheduled_date is null and (origem_item_id is not null or da_pessoa = 1 or coalesce(concluido_min, 0) > 0)) or (scheduled_date >= ? and ${FICA_AO_REFAZER}))`).run(id, hoje)
      b.raw.prepare(`update meta_items set scheduled_date = null where meta_id = ? and ${ABERTO} and scheduled_date > ?`).run(id, fim)
      b.raw.prepare(`delete from meta_items where ${ABERTO} and scheduled_date >= ? and not ${FICA_AO_REFAZER}`).run(hoje)
    }
    b.raw.prepare(`delete from meta_items where meta_id = ? and ${ABERTO} and (scheduled_date is null or scheduled_date >= ?) and not ${FICA_AO_REFAZER}`).run(id, hoje)

    // 6.31: com horários fixos, os cards que ficaram guardam a hora, e os novos usam o que resta das faixas
    const livres = plano?.modo === 'ciclo' ? undefined : await livresDasDatas(b, datasEntre(hoje, fim), agora)
    const topicos = await topicosParaMeta(b, p)
    const infracoes = new Set(topicos.filter((t) => t.infracao).map((t) => t.id))
    const reforcos = (await b.orm.select().from(metaItems).where(and(eq(metaItems.kind, 'reinforcement'), eq(metaItems.status, 'pendente')))).map((r) => ({
      id: r.id,
      disciplinaId: r.disciplineId!,
      topicoId: r.topicId,
      nivel: r.reinforcementLevel!,
      // a hora do reforço conta a duração inteira (6.31): reservar só o que falta deixaria um bloco sem lugar
      duracaoMin: livres ? r.durationMin : Math.max(1, r.durationMin - (r.concluidoMin ?? 0)),
      expiresAt: r.expiresAt!
    }))
    // 6.16: o que é da pessoa, e o que falta do que ela já começou, toma o tempo do dia (com horários fixos, `livres` já desconta)
    const ocupados = livres
      ? []
      : (b.raw
          .prepare(`select scheduled_date as data, max(0, duration_min - coalesce(concluido_min, 0)) as minutos from meta_items where meta_id = ? and ${ABERTO} and scheduled_date >= ? and not ${PROTEGIDO}`)
          .all(id, hoje) as { data: string; minutos: number }[])
    // 6.20: ficam no dia os cards pendentes com origem em uma sessão (ex.: Mapeamento de falso domínio); a matéria deles conta no limite do dia
    const fixos = b.raw
      .prepare("select scheduled_date as data, discipline_id as disciplinaId from meta_items where meta_id = ? and kind = 'activity' and status = 'pendente' and scheduled_date is not null and discipline_id is not null and origem_item_id is null and (origem_session_id is not null or da_pessoa = 1 or coalesce(concluido_min, 0) > 0)")
      .all(id) as { data: string; disciplinaId: string }[]
    // 6.23: o que o mentor já somou e não volta a ser planejado continua contando no teto
    const extraUsado = b.raw
      .prepare("select scheduled_date as data, duration_min as minutos from meta_items where meta_id = ? and extra = 1 and scheduled_date is not null and (status <> 'pendente' or desafio_id is not null)")
      .all(id) as { data: string; minutos: number }[]

    const m = gerarCronograma(
      {
        inicio,
        fim,
        aPartirDe: hoje,
        inicioUso: cfg.inicioUso || hoje,
        disponibilidade,
        ...(livres ? { livres } : {}),
        disciplinas,
        reforcos,
        topicos,
        extraSemanal: atual?.modoAtraso ? 0 : MENTORES[cfg.nivelMentor].extraMin,
        extraUsado,
        conteudo: plano?.conteudo,
        modo: plano?.modo,
        ...(plano?.blocoMin ? { blocoMin: plano.blocoMin } : {}),
        ...(plano && Object.keys(plano.blocos).length ? { pesosBlocos: plano.blocos } : {}),
        maxMateriasDia: plano?.maxMateriasDia ?? null,
        ...(plano ? { fatiaExtras: plano.fatiaExtras } : {}),
        fixos,
        ocupados
      },
      p
    )

    // 6.20: o número do bloco é único no banco; o motor numera cada cronograma a partir do zero
    const grupoBase = ((b.raw.prepare('select max(grupo) as g from meta_items').get() as { g: number | null }).g ?? 0) + 1
    // a hora segue a ordem do dia: com horários fixos, os novos vêm depois dos que ficaram
    const depoisDe = new Map<string, number>()
    if (livres)
      for (const x of b.raw
        .prepare("select scheduled_date as data, max(day_order) as o from meta_items where scheduled_date between ? and ? and volta is null and revisao_marcada = 0 and not (kind = 'reinforcement' and status = 'pendente') group by scheduled_date")
        .all(hoje, fim) as { data: string; o: number }[])
        depoisDe.set(x.data, x.o + 1)
    const ordemDe = (it: { data: string | null; ordem: number }) => it.ordem + ((it.data && depoisDe.get(it.data)) || 0)
    for (const it of [...m.itens, ...m.bandeja]) {
      if (it.kind === 'reinforcement') {
        await b.orm.update(metaItems).set({ metaId: id, scheduledDate: it.data, dayOrder: ordemDe(it), extra: !!it.extra }).where(eq(metaItems.id, it.reforcoId!))
        continue
      }
      await b.orm.insert(metaItems).values({
        id: uuidv7(Date.parse(agora)),
        metaId: id,
        kind: it.kind,
        activityType: it.activityType,
        disciplineId: it.disciplinaId || null,
        topicId: it.topicoId,
        durationMin: it.duracaoMin,
        scheduledDate: it.data,
        dayOrder: ordemDe(it),
        createdAt: agora,
        grupo: it.bloco === undefined ? null : grupoBase + it.bloco,
        infracao: !!(it.topicoId && it.activityType === 'questoes' && infracoes.has(it.topicoId))
      })
    }
  })
  await avaliarModoAtraso(b, agora)
  return { id, gerada: true }
}

// ---------- leitura da semana ----------

export type StatusItem = (typeof ITEM_STATUS)[number]

export type ItemSemana = {
  id: string
  kind: 'activity' | 'reinforcement' | 'deepening'
  activityType: TipoAtividade | null
  nivelReforco: NivelReforco | null
  disciplinaId: string | null
  disciplina: string | null
  bloco: string | null
  topicoId: string | null
  topico: string | null
  duracaoMin: number
  data: string | null
  ordem: number
  status: StatusItem
  prioridade: PrioridadeAtraso | null
  expiresAt: string | null
  infracao: boolean
  materialPath: string | null
  favorita: boolean
  /** minutos já estudados no card (registro parcial ou concluído) */
  concluidoMin: number | null
  /** concluído com "parei no meio": o tópico ainda não conta como visto */
  parcial: boolean
  /** card de continuação de outro bloco */
  continuacao: boolean
  /** volta do ciclo (null fora do ciclo) */
  volta: number | null
  /** 6.20: cards do mesmo bloco de estudo (teoria + questões) */
  grupo: number | null
  /** 6.23: somado pelo mentor, fora do limite da semana */
  extra: boolean
  /** 6.16: posto ou trocado pela pessoa */
  daPessoa: boolean
  /** 6.4: revisão marcada pela pessoa */
  revisaoMarcada: boolean
  /** 6.31: ausente sem horários fixos e nos dias passados; null = não cabe nas faixas do dia */
  horario?: Horario | null
}

/** O cronograma em curso inteiro, de `semanaInicio` a `fim`. */
export type Semana = {
  semanaInicio: string
  fim: string
  hoje: string
  metaId: string | null
  modoAtraso: boolean
  /** minutos pendentes até sábado (ou até o fim do cronograma), com os atrasados, e a capacidade de hoje até lá (6.6) */
  pendenteMin: number
  capacidadeMin: number
  /** 6.23: minutos somados pelo mentor, fora de `agendado` e `pendenteMin` */
  mentorMin: number
  dias: { data: string; disponivel: number; agendado: number; mentor: number; concluido: number }[]
  itens: ItemSemana[]
  bandeja: ItemSemana[]
}

const SELECT_ITENS = `
  select m.id, m.kind, m.activity_type as activityType, m.reinforcement_level as nivelReforco, m.discipline_id as disciplinaId,
         d.nome as disciplina, d.block_id as bloco, m.topic_id as topicoId, t.titulo as topico, m.duration_min as duracaoMin,
         m.scheduled_date as data, m.day_order as ordem, m.status, m.priority_delay as prioridade, m.expires_at as expiresAt,
         m.infracao, m.material_path as materialPath, m.is_favorite as favorita,
         m.concluido_min as concluidoMin, m.parcial, m.origem_item_id is not null as continuacao, m.volta, m.grupo, m.extra, m.revisao_marcada as revisaoMarcada, m.da_pessoa as daPessoa
  from meta_items m
  left join disciplines d on d.id = m.discipline_id
  left join topics t on t.id = m.topic_id`

const normalizar = (x: Record<string, unknown>): ItemSemana => ({ ...(x as unknown as ItemSemana), infracao: !!x.infracao, favorita: !!x.favorita, parcial: !!x.parcial, continuacao: !!x.continuacao, extra: !!x.extra, revisaoMarcada: !!x.revisaoMarcada, daPessoa: !!x.daPessoa })

/** Um card (da semana, da bandeja ou de uma volta do ciclo) com os nomes da disciplina e do tópico. */
export function lerItemSemana(b: Banco, id: string): ItemSemana | null {
  const r = b.raw.prepare(`${SELECT_ITENS} where m.id = ?`).get(id) as Record<string, unknown> | undefined
  return r ? normalizar(r) : null
}

/** 6.31: o card com a hora dele, quando há uma conta de horas para o dia. */
export const comHorario = <T extends { id: string }>(x: T, horas: Map<string, Horario | null> | undefined): T & { horario?: Horario | null } => (horas?.has(x.id) ? { ...x, horario: horas.get(x.id)! } : x)

/** Minutos estudados hoje que gastam o limite: o tempo do mentor (6.23) e o das revisões marcadas (6.4) não contam. */
export function minutosDoLimite(b: Banco, hoje: string, desde = ''): number {
  const estudado = (b.raw.prepare("select coalesce(sum(duration_min), 0) as m from study_sessions where dia_estudo = ? and source <> 'arena' and coalesce(meta_item_id, '') not in (select id from meta_items where revisao_marcada = 1) and created_at >= ?").get(hoje, desde) as { m: number }).m
  const doMentor = (b.raw.prepare("select coalesce(sum(coalesce(concluido_min, duration_min)), 0) as m from meta_items where extra = 1 and status = 'concluido' and completed_at >= ?").get([inicioDoDiaUTC(hoje), desde].sort()[1]!) as { m: number }).m
  return Math.max(0, estudado - doMentor)
}

/**
 * 6.6: os minutos de hoje que gastam a capacidade do cronograma. No que começou hoje, só os lançados depois dele: ele
 * nasceu com o dia inteiro, e o estudo da manhã era do cronograma anterior.
 */
function minutosDoCronograma(b: Banco, hoje: string, metaId: string | undefined): number {
  const novo = metaId ? (b.raw.prepare('select gerada_em as desde from weekly_metas where id = ? and week_start = ?').get(metaId, hoje) as { desde: string | null } | undefined) : undefined
  return minutosDoLimite(b, hoje, novo?.desde ?? '')
}

/** 6.6: o Modo Atraso olha de hoje até sábado, ou até o fim do cronograma se ele acaba antes. */
const limiteDoAtraso = (hoje: string, fim: string): string => [somarDias(inicioDaSemana(hoje), 6), fim].sort()[0]!

export async function lerSemana(b: Banco, agora: string): Promise<Semana> {
  const hoje = diaDeEstudo(agora)
  const meta = await cronogramaEm(b, hoje)
  const inicio = meta?.inicio ?? inicioDaSemana(hoje)
  const fim = meta?.fim ?? somarDias(inicio, 6)
  const disp = await lerDisponibilidade(b)
  const p = await parametrosDe(b)
  const daMeta = meta ? (b.raw.prepare(`${SELECT_ITENS} where m.meta_id = ? order by m.scheduled_date, m.day_order`).all(meta.id) as Record<string, unknown>[]).map(normalizar) : []
  // 6.17: sessões do Ciclo já feitas aparecem no dia em que foram estudadas
  const doCiclo = (b.raw.prepare(`${SELECT_ITENS} where m.volta is not null and m.status = 'concluido' and m.scheduled_date between ? and ? order by m.scheduled_date, m.day_order`).all(inicio, fim) as Record<string, unknown>[]).map(normalizar)
  const horas = (await horasDosCards(b, inicio, fim, agora))?.cards
  const itens = [...daMeta, ...doCiclo].map((i) => comHorario(i, horas))
  // Reforços abertos sem meta (ex.: do simulado, para a próxima semana) aparecem na bandeja.
  const soltos = (b.raw.prepare(`${SELECT_ITENS} where m.meta_id is null and m.kind = 'reinforcement' and m.status = 'pendente' order by m.expires_at`).all() as Record<string, unknown>[]).map(normalizar)
  const agendados = itens.filter((i) => i.data)
  const dias = datasEntre(inicio, fim).map((data) => {
    const d = disponibilidadeDasDatas(disp, [data])[0]!
    const doDia = agendados.filter((x) => x.data === data && x.status !== 'adiado')
    return {
      data,
      disponivel: Math.max(0, d - p.arenaMinDia),
      agendado: doDia.filter((x) => !x.extra).reduce((a, x) => a + x.duracaoMin, 0),
      mentor: doDia.filter((x) => x.extra).reduce((a, x) => a + x.duracaoMin, 0),
      concluido: doDia.filter((x) => x.status === 'concluido').reduce((a, x) => a + (x.concluidoMin ?? x.duracaoMin), 0)
    }
  })
  const minutosHoje = minutosDoCronograma(b, hoje, meta?.id)
  const ate = limiteDoAtraso(hoje, fim)
  const pendenteMin = agendados.filter((x) => x.status === 'pendente' && !x.extra && x.data! <= ate).reduce((a, x) => a + x.duracaoMin - (x.concluidoMin ?? 0), 0)
  const capacidadeMin = capacidadeRestante(disponibilidadeDasDatas(disp, datasEntre(hoje, ate)), minutosHoje, p)
  return { semanaInicio: inicio, fim, hoje, metaId: meta?.id ?? null, modoAtraso: meta?.modoAtraso ?? false, pendenteMin, capacidadeMin, mentorMin: dias.reduce((a, d) => a + d.mentor, 0), dias, itens: agendados, bandeja: [...itens.filter((i) => !i.data), ...soltos] }
}

// ---------- mover (6.5), concluir, adiar ----------

/** Pré-requisitos, tópicos já estudados e nomes: o contexto da trava didática (6.5). */
export function contextoTrava(b: Banco): { prereqs: Record<string, string[]>; concluidos: string[]; nomes: Record<string, string> } {
  const nomes: Record<string, string> = Object.fromEntries((b.raw.prepare('select id, titulo from topics').all() as { id: string; titulo: string }[]).map((t) => [t.id, t.titulo]))
  const prereqs: Record<string, string[]> = {}
  for (const r of b.raw.prepare('select topic_id as t, prereq_id as r from topic_prereqs').all() as { t: string; r: string }[]) (prereqs[r.t] ??= []).push(r.r)
  const concluidos = (b.raw.prepare(`select distinct topic_id as t from meta_items where status = 'concluido' and parcial = 0 and activity_type in ('teoria','mapeamento','lei_seca') and topic_id is not null`).all() as { t: string }[]).map((x) => x.t)
  return { prereqs, concluidos, nomes }
}

/** Card que conta como agendado na trava didática (6.5): o não cumprido não foi estudado nem vai ser. */
export const valeNaTrava = (i: { status: StatusItem }): boolean => i.status !== 'adiado' && i.status !== 'nao_cumprido'

/** `trava`: a trava didática (6.5). A pessoa pode confirmar e seguir. */
export type Recusa = { ok: false; mensagem: string; trava?: true }

/**
 * 6.5: o dia inteiro na ordem nova. Nos `movidos`, barra qualquer quebra; nos outros cards do dia, só o que a mudança estragou.
 */
function travaDoDia(b: Banco, itens: ItemSemana[], doDia: ItemSemana[], data: string, movidos: Set<string>): Recusa | null {
  const ctx = contextoTrava(b)
  const paraTrava = (x: ItemSemana) => ({ id: x.id, topicoId: x.topicoId, activityType: x.activityType, data: x.data!, ordem: x.ordem })
  const antes = itens.filter(valeNaTrava).map(paraTrava)
  const noDia = new Set(doDia.map((x) => x.id))
  const depois = [...antes.filter((x) => !noDia.has(x.id)), ...doDia.map((x, i) => ({ ...paraTrava(x), data, ordem: i }))]
  for (const x of depois.filter((x) => noDia.has(x.id)).sort((x, y) => Number(movidos.has(y.id)) - Number(movidos.has(x.id)))) {
    const r = verificarTrava(x, depois, ctx)
    if (!r.ok && (movidos.has(x.id) || verificarTrava(antes.find((y) => y.id === x.id) ?? x, antes, ctx).ok)) return r
  }
  return null
}

const ehDoCiclo = (b: Banco, id: string): boolean => (b.raw.prepare('select volta from meta_items where id = ?').get(id) as { volta: number | null } | undefined)?.volta != null

const recusarCiclo = (b: Banco, id: string): void => {
  if (ehDoCiclo(b, id)) throw new Error('No ciclo a ordem manda: as sessões não vão para datas. Registre o estudo ou ajuste o ciclo.')
}

export async function moverItem(b: Banco, id: string, data: string | null, ordem: number, agora: string, confirmado = false): Promise<{ ok: true } | Recusa> {
  // 6.4: a revisão marcada vai para qualquer dia até um ano, sem trava didática nem cronograma
  if (ehMarcada(b, id)) {
    if (data === null) throw new Error('Revisão marcada não vai para a bandeja.')
    await moverRevisao(b, id, data, agora)
    return { ok: true }
  }
  recusarCiclo(b, id)
  const semana = await lerSemana(b, agora)
  const item = [...semana.itens, ...semana.bandeja].find((x) => x.id === id)
  if (!item) throw new Error('Item não encontrado neste cronograma.')
  if (item.status === 'nao_cumprido') throw new Error('Card não cumprido fica no dia dele, como histórico. Se você estudou, registre o estudo no próprio card.')
  if (data !== null && (data < semana.hoje || data > semana.fim)) throw new Error(`Escolha uma data de hoje até o fim do cronograma (${semana.fim.slice(8)}/${semana.fim.slice(5, 7)}).`)

  // 6.20: a matéria fica em sequência; o dia novo inteiro passa pela trava, porque outros cards podem mudar de lugar junto
  const doDia = data === null ? [] : await ordemDoDia(b, { dia: semana.itens.filter((x) => x.data === data && x.volta === null).sort((a, c) => a.ordem - c.ordem), item, pos: ordem, data, agora })
  if (data !== null && !confirmado) {
    const recusa = travaDoDia(b, semana.itens, doDia, data, new Set([id]))
    if (recusa) return { ...recusa, trava: true }
  }

  await b.transacao(async () => {
    if (data !== null) {
      for (const [i, x] of doDia.entries()) await b.orm.update(metaItems).set({ scheduledDate: data, dayOrder: i, metaId: semana.metaId ?? undefined }).where(eq(metaItems.id, x.id))
    } else {
      await b.orm.update(metaItems).set({ scheduledDate: null }).where(eq(metaItems.id, id))
    }
    if (data !== null && data !== item.data) registrarChegada(b, id, data, agora)
  })
  await avaliarModoAtraso(b, agora)
  return { ok: true }
}

/** 6.31: questões e revisões que passaram para antes do estudo do mesmo tópico, no mesmo dia. */
function questoesAntesDaTeoria(b: Banco, antes: ItemSemana[], depois: ItemSemana[]): Recusa | null {
  const { concluidos, nomes } = contextoTrava(b)
  const ehEstudo = (x: ItemSemana) => !!x.activityType && ESTUDO.includes(x.activityType)
  const quebra = (dia: ItemSemana[], x: ItemSemana) => dia.slice(dia.indexOf(x) + 1).some((y) => y.topicoId === x.topicoId && ehEstudo(y))
  const x = depois.find((x) => x.kind === 'activity' && x.topicoId && !ehEstudo(x) && !concluidos.includes(x.topicoId) && quebra(depois, x) && !quebra(antes, x))
  return x ? { ok: false, mensagem: `Trava didática: as questões de ${nomes[x.topicoId!] ?? x.topicoId} exigem a teoria antes.` } : null
}

/** A troca de dois blocos: a ordem que o dia teria. */
type Troca = { data: string; um: ItemSemana; outro: ItemSemana; doDia: ItemSemana[]; novo: ItemSemana[]; movidos: Set<string> }

const recusa = (mensagem: string): Recusa => ({ ok: false, mensagem })

/** 6.31: o que a troca pede dos dois cards. Cada bloco vai inteiro (o que falta dele). */
function montarTroca(semana: Semana, um: ItemSemana, outro: ItemSemana, agora: string): Troca | Recusa {
  const { data } = um
  if (!data || data !== outro.data || data < semana.hoje) return recusa('Só dá para trocar blocos do mesmo dia.')
  if (um.status !== 'pendente' || outro.status !== 'pendente') return recusa('Só blocos por fazer trocam de horário.')
  if (um.extra || outro.extra) return recusa('Os blocos do tempo do mentor não trocam de horário.')

  // na ordem das horas, que é a que se vê: um bloco curto pode ter ocupado um vão antes de um que vinha na frente
  const inicio = (x: ItemSemana) => x.horario?.ini ?? Number.MAX_SAFE_INTEGER
  const doDia = semana.itens.filter((x) => x.data === data && x.volta === null).sort((x, y) => inicio(x) - inicio(y) || x.ordem - y.ordem)
  const blocoDe = (x: ItemSemana) => (x.grupo === null ? [x] : doDia.filter((y) => y.grupo === x.grupo && y.status === 'pendente'))
  const [a, c] = [blocoDe(um), blocoDe(outro)]
  if (a.includes(outro) || um === outro) return recusa('Os dois cards são do mesmo bloco.')
  const fim = Math.max(...c.map((x) => x.horario?.fim ?? 0))
  if (fim === 0) return recusa('Esse bloco está sem horário.')
  if (data === semana.hoje && fim <= minutoDoDia(agora)) return recusa('Esse horário já passou.')

  const novo = doDia.flatMap((x) => (x === a[0] ? c : x === c[0] ? a : a.includes(x) || c.includes(x) ? [] : [x]))
  return { data, um, outro, doDia, novo, movidos: new Set([...a, ...c].map((x) => x.id)) }
}

/** 6.31: a ordem didática vale na troca; vem antes de `cabeNaTroca`, porque a conta das horas também a respeita. */
const travaNaTroca = (b: Banco, semana: Semana, t: Troca): Recusa | null => travaDoDia(b, semana.itens, t.novo, t.data, t.movidos) ?? questoesAntesDaTeoria(b, t.doDia, t.novo)

/**
 * 6.31: na ordem nova, ninguém perde a hora, cada um dos dois vai para a faixa em que o outro estava, os demais ficam na
 * sua e o bloco escolhido muda de hora. Sem isso, a conta das horas acabaria trocando com um terceiro, ou com ninguém.
 */
async function cabeNaTroca(b: Banco, t: Troca, agora: string): Promise<boolean> {
  const horas = (await horasDosCards(b, t.data, t.data, agora, { ids: t.novo.map((x) => x.id) }))!.cards
  const faixas = juntarFaixas((await lerConfig(b)).horarios.faixas[diaDaSemana(t.data)] ?? [])
  const faixaDe = (h: Horario | null | undefined) => (h ? faixas.findIndex(([ini, fim]) => h.ini >= ini && h.ini < fim) : -1)
  const ficam = t.doDia.every((x) => !x.horario || x.extra || (horas.get(x.id) && (t.movidos.has(x.id) || faixaDe(horas.get(x.id)) === faixaDe(x.horario))))
  const trocaram = faixaDe(horas.get(t.um.id)) === faixaDe(t.outro.horario) && (!t.um.horario || faixaDe(horas.get(t.outro.id)) === faixaDe(t.um.horario))
  return ficam && trocaram && horas.get(t.um.id)?.ini !== t.um.horario?.ini
}

/**
 * 6.31: dois blocos do dia trocam de lugar. Ao contrário de mover, não reagrupa por matéria: a escolha é da pessoa.
 */
export async function trocarItens(b: Banco, id: string, comId: string, agora: string): Promise<{ ok: true } | Recusa> {
  for (const x of [id, comId]) {
    recusarMarcada(b, x)
    recusarCiclo(b, x)
  }
  const semana = await lerSemana(b, agora)
  const achar = (x: string): ItemSemana => {
    const item = [...semana.itens, ...semana.bandeja].find((i) => i.id === x)
    if (!item) throw new Error('Item não encontrado neste cronograma.')
    return item
  }
  const [um, outro] = [achar(id), achar(comId)]
  if (!(await horasDosCards(b, semana.hoje, semana.hoje, agora))) return recusa('Os horários fixos estão desligados.')

  const troca = montarTroca(semana, um, outro, agora)
  if ('ok' in troca) return troca
  const barrado = travaNaTroca(b, semana, troca)
  if (barrado) return barrado
  if (!(await cabeNaTroca(b, troca, agora))) return recusa('Esses blocos não cabem um no horário do outro.')

  await b.transacao(async () => {
    for (const [i, x] of troca.novo.entries()) await b.orm.update(metaItems).set({ dayOrder: i }).where(eq(metaItems.id, x.id))
  })
  await avaliarModoAtraso(b, agora)
  return { ok: true }
}

/** 6.31: os cards com que cabe trocar este de horário. A trava didática não tira da lista: ela explica na hora. */
export async function trocaveisCom(b: Banco, id: string, agora: string): Promise<string[]> {
  if (ehMarcada(b, id) || ehDoCiclo(b, id)) return []
  const semana = await lerSemana(b, agora)
  const um = semana.itens.find((x) => x.id === id)
  if (!um || !(await horasDosCards(b, semana.hoje, semana.hoje, agora))) return []
  const cabem: string[] = []
  for (const outro of semana.itens.filter((x) => x.data === um.data && x.volta === null && !x.revisaoMarcada)) {
    const troca = montarTroca(semana, um, outro, agora)
    if (!('ok' in troca) && (travaNaTroca(b, semana, troca) || (await cabeNaTroca(b, troca, agora)))) cabem.push(outro.id)
  }
  return cabem
}

export async function concluirItem(b: Banco, id: string, agora: string, concluido = true): Promise<void> {
  const marcada = b.raw.prepare('select id, discipline_id, topic_id, status from meta_items where id = ? and revisao_marcada = 1').get(id) as { id: string; discipline_id: string | null; topic_id: string | null; status: string } | undefined
  await b.orm
    .update(metaItems)
    .set(concluido ? { status: 'concluido', completedAt: agora } : { status: statusReaberto(b, id, agora), completedAt: null })
    .where(and(eq(metaItems.id, id), inArray(metaItems.status, concluido ? ['pendente', 'adiado', 'nao_cumprido'] : ['concluido'])))
  if (marcada && concluido && marcada.status === 'pendente') darBaixa(b, marcada, agora, agora)
  if (marcada && !concluido) desfazerBaixa(b, id)
  await avaliarModoAtraso(b, agora)
}

/** Adiar devolve o item para a bandeja. Reforço não pode ser adiado. */
export async function adiarItem(b: Banco, id: string, agora: string): Promise<void> {
  recusarMarcada(b, id)
  const r = await b.orm.select({ kind: metaItems.kind, status: metaItems.status }).from(metaItems).where(eq(metaItems.id, id))
  if (r[0]?.kind === 'reinforcement') throw new Error('Reforço não pode ser adiado: ele tem prazo.')
  if (r[0]?.status === 'nao_cumprido') throw new Error('Card não cumprido fica no dia dele, como histórico.')
  await b.orm.update(metaItems).set({ scheduledDate: null }).where(eq(metaItems.id, id))
  await avaliarModoAtraso(b, agora)
}

/** Modo Atraso: manda os itens Dispensáveis pendentes para a bandeja. Devolve quantos. */
export async function adiarDispensaveis(b: Banco, agora: string): Promise<number> {
  const meta = await cronogramaEm(b, diaDeEstudo(agora))
  if (!meta) return 0
  const r = b.raw
    .prepare("update meta_items set scheduled_date = null where meta_id = ? and status = 'pendente' and priority_delay = 'dispensavel' and kind <> 'reinforcement' and scheduled_date is not null")
    .run(meta.id)
  await avaliarModoAtraso(b, agora)
  return Number(r.changes)
}

// ---------- expiração e alertas de tempo (6.2 / 6.7) ----------

export type Aviso = { tipo: 'reforco_expirando' | 'infracao'; refId: string; texto: string }

/** Marca reforços vencidos como infração e cria os alertas de "últimas 24 h" (uma vez por reforço). */
export async function verificarPrazos(b: Banco, agora: string): Promise<Aviso[]> {
  const abertos = b.raw
    .prepare(`select m.id, m.reinforcement_level as nivel, m.expires_at as expiresAt, d.nome as disciplina from meta_items m join disciplines d on d.id = m.discipline_id where m.kind = 'reinforcement' and m.status = 'pendente'`)
    .all() as { id: string; nivel: NivelReforco; expiresAt: string; disciplina: string }[]
  const avisos: Aviso[] = []
  await b.transacao(async () => {
    for (const r of abertos) {
      const e = estadoReforco(r.expiresAt, agora)
      const nome = `Reforço ${REGRAS_REFORCO[r.nivel].nome} de ${r.disciplina}`
      if (e.expirado) {
        await b.orm.update(metaItems).set({ status: 'expirado', infracao: true }).where(eq(metaItems.id, r.id))
        const texto = `${nome} expirou sem ser feito. Infração: o tópico entra como Indispensável na próxima meta.`
        await criarAlerta(b, 'infracao', r.id, texto, agora)
        avisos.push({ tipo: 'infracao', refId: r.id, texto })
      } else if (e.expirando) {
        const ja = b.raw.prepare("select 1 from alerts where tipo = 'reforco_expirando' and ref_id = ?").get(r.id)
        if (ja) continue
        const texto = `${nome} ${textoPrazo(r.expiresAt, agora)}.`
        await criarAlerta(b, 'reforco_expirando', r.id, texto, agora)
        avisos.push({ tipo: 'reforco_expirando', refId: r.id, texto })
      }
    }
  })
  return avisos
}

export type Alerta = { id: string; tipo: string; refId: string | null; texto: string; criadoEm: string; ciente: boolean }

export async function listarAlertas(b: Banco, apenasNaoCientes = true): Promise<Alerta[]> {
  return (
    b.raw.prepare(`select id, tipo, ref_id as refId, texto, created_at as criadoEm, ack_at is not null as ciente from alerts ${apenasNaoCientes ? 'where ack_at is null' : ''} order by created_at desc limit 50`).all() as (Omit<Alerta, 'ciente'> & {
      ciente: number
    })[]
  ).map((a) => ({ ...a, ciente: !!a.ciente }))
}

export async function marcarCiente(b: Banco, id: string, agora: string): Promise<void> {
  await b.orm.update(alerts).set({ ackAt: agora }).where(and(eq(alerts.id, id), isNull(alerts.ackAt)))
}

// ---------- Modo Atraso (6.6) ----------

export async function avaliarModoAtraso(b: Banco, agora: string): Promise<{ ativo: boolean; pendente: number; capacidade: number }> {
  const hoje = diaDeEstudo(agora)
  const meta = await cronogramaEm(b, hoje)
  if (!meta) return { ativo: false, pendente: 0, capacidade: 0 }
  const ate = limiteDoAtraso(hoje, meta.fim)
  const p = await parametrosDe(b)
  const pesos = new Map((await disciplinasComPeso(b)).map((d) => [d.id, d]))
  const itens = b.raw
    .prepare(`select id, kind, activity_type as tipo, discipline_id as d, topic_id as t, case when kind = 'activity' then max(1, duration_min - coalesce(concluido_min, 0)) else duration_min end as dur, scheduled_date as data, infracao, origem_session_id as origem, extra from meta_items where meta_id = ? and status = 'pendente' and scheduled_date <= ?`)
    .all(meta.id, ate) as { id: string; kind: 'activity' | 'reinforcement' | 'deepening'; tipo: TipoAtividade | null; d: string | null; t: string | null; dur: number; data: string; infracao: number; origem: string | null; extra: number }[]
  const prereqs = b.raw.prepare('select topic_id as t, prereq_id as r from topic_prereqs').all() as { t: string; r: string }[]
  const topicosPendentes = new Set(itens.map((i) => i.t).filter(Boolean))
  const ehPrereq = (t: string | null) => !!t && prereqs.some((x) => x.r === t && topicosPendentes.has(x.t))
  const capacidade = capacidadeRestante(disponibilidadeDasDatas(await lerDisponibilidade(b), datasEntre(hoje, ate)), minutosDoCronograma(b, hoje, meta.id), p)
  const classificar = (semExtra: boolean) => classificarAtraso(
    itens.map((i) => ({
      extra: !semExtra && !!i.extra,
      id: i.id,
      kind: i.kind,
      activityType: i.tipo,
      duracaoMin: i.dur,
      w: pesos.get(i.d ?? '')?.w ?? 0,
      nivel: pesos.get(i.d ?? '')?.nivel ?? 3,
      data: i.data,
      prereqDePendente: !!i.tipo && ESTUDO.includes(i.tipo) && ehPrereq(i.t),
      infracao: !!i.infracao,
      falsoDominio: i.kind === 'activity' && !!i.origem
    })),
    capacidade,
    p
  )
  let r = classificar(false)
  // 6.23: em Modo Atraso o mentor não soma nada
  if (r.ativo) r = classificar(true)
  await b.transacao(async () => {
    if (r.ativo) b.raw.prepare("update meta_items set extra = 0 where meta_id = ? and status = 'pendente' and (scheduled_date is null or scheduled_date <= ?)").run(meta.id, ate)
    await b.orm.update(metaItems).set({ priorityDelay: null }).where(eq(metaItems.metaId, meta.id))
    for (const [id, prio] of Object.entries(r.prioridade)) await b.orm.update(metaItems).set({ priorityDelay: prio }).where(eq(metaItems.id, id))
    // o aviso guarda os números da hora em que foi criado: sai quando o modo desliga e quando outro cronograma começa
    if (!r.ativo || !meta.modoAtraso) await b.orm.update(alerts).set({ ackAt: agora }).where(and(eq(alerts.tipo, 'modo_atraso'), isNull(alerts.ackAt)))
    if (r.ativo !== meta.modoAtraso) {
      await b.orm.update(weeklyMetas).set({ modoAtraso: r.ativo }).where(eq(weeklyMetas.id, meta.id))
      if (r.ativo) await criarAlerta(b, 'modo_atraso', meta.id, `Modo Atraso ligado: faltam ${horasTexto(r.pendente)} desta semana e você tem ${horasTexto(r.capacidade)} até sábado.`, agora)
    }
  })
  return { ativo: r.ativo, pendente: r.pendente, capacidade: r.capacidade }
}

// ---------- Briefing (6.11) ----------

export type Briefing2 = {
  /** os 3 mais importantes; com horários fixos (6.31), todos os de hoje na ordem da hora, com os aprofundamentos */
  blocosHoje: ItemSemana[]
  /** concluídos hoje, na ordem em que foram feitos */
  feitosHoje: ItemSemana[]
  totalHoje: number
  /** minutos dos blocos de hoje, feitos e por fazer, sem o aprofundamento e sem as revisões */
  minutosDosBlocos: number
  aprofundamentoHoje: boolean
  reforcosProximos: ItemSemana[]
  /** 6.4: pendentes até hoje, as atrasadas primeiro (`eraDe`), e depois as feitas hoje */
  revisoesHoje: (ItemSemana & { eraDe: string | null })[]
  modoAtraso: boolean
  alertas: Alerta[]
  metaGerada: boolean
  /** 4.2 item 2: flashcards que vencem hoje */
  arena: { devidos: number; minutosHoje: number; metaMin: number; ativos: number }
}

function revisoesDeHoje(b: Banco, hoje: string): Briefing2['revisoesHoje'] {
  const ler = (filtro: string, ...args: string[]) => (b.raw.prepare(`${SELECT_ITENS} where m.revisao_marcada = 1 and ${filtro}`).all(...args) as Record<string, unknown>[]).map(normalizar)
  const abertas = ler("m.status = 'pendente' and m.scheduled_date <= ? order by m.scheduled_date, m.created_at, m.id", hoje)
  const feitas = ler("m.status = 'concluido' and m.baixa_por is null and m.completed_at >= ? order by m.completed_at", inicioDoDiaUTC(hoje))
  return [...abertas, ...feitas].map((i) => ({ ...i, eraDe: i.status === 'pendente' && i.data! < hoje ? i.data : null }))
}

export async function briefingDoMotor(b: Banco, agora: string): Promise<Briefing2> {
  const semana = await lerSemana(b, agora)
  const p = await parametrosDe(b)
  const emCiclo = (await planejamentoAtivo(b))?.modo === 'ciclo'
  const pesos = new Map((await disciplinasComPeso(b)).map((d) => [d.id, d]))
  const deHoje = semana.itens.filter((i) => i.data === semana.hoje && i.status === 'pendente')
  const horas = (await horasDosCards(b, semana.hoje, semana.hoje, agora))?.cards
  const porHora = (x: ItemSemana, y: ItemSemana) => (x.horario?.ini ?? Infinity) - (y.horario?.ini ?? Infinity) || x.ordem - y.ordem
  const comPeso = deHoje.map((i) => ({ ...i, w: pesos.get(i.disciplinaId ?? '')?.w ?? 0, nivel: pesos.get(i.disciplinaId ?? '')?.nivel ?? 3 }))
  const reforcosProximos = [...semana.itens, ...semana.bandeja]
    .filter((i) => i.kind === 'reinforcement' && i.status === 'pendente' && i.expiresAt && estadoReforco(i.expiresAt, agora).noBriefing)
    .sort((a, c) => Date.parse(a.expiresAt!) - Date.parse(c.expiresAt!))
  return {
    blocosHoje: horas ? [...deHoje].sort(porHora) : ordenarBriefing(comPeso, p),
    feitosHoje: (b.raw.prepare(`${SELECT_ITENS} where m.status = 'concluido' and m.kind <> 'deepening' and m.revisao_marcada = 0 and m.completed_at >= ? order by m.completed_at`).all(inicioDoDiaUTC(semana.hoje)) as Record<string, unknown>[]).map((r) => comHorario(normalizar(r), horas)),
    totalHoje: deHoje.filter((i) => i.kind !== 'deepening').length,
    // no Ciclo, Hoje não lista as sessões da volta: sem total, para não dizer um que não é o do dia
    minutosDosBlocos: emCiclo ? 0 : semana.itens.filter((i) => i.data === semana.hoje && i.kind !== 'deepening' && !i.revisaoMarcada).reduce((a, i) => a + i.duracaoMin, 0),
    aprofundamentoHoje: deHoje.some((i) => i.kind === 'deepening'),
    reforcosProximos,
    revisoesHoje: revisoesDeHoje(b, semana.hoje),
    modoAtraso: semana.modoAtraso,
    alertas: await listarAlertas(b),
    metaGerada: semana.metaId !== null,
    arena: await (async () => {
      const a = await resumoArena(b, agora)
      return { devidos: a.devidos, minutosHoje: a.minutosHoje, metaMin: a.metaMin, ativos: a.ativos }
    })()
  }
}
