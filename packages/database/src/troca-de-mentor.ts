// SPEC 6.23 — trocar de mentor agora, com as baterias do planejamento atual conferidas pela regra dele, ou quando ele terminar.
import {
  avaliarReforco,
  calcularBateria,
  diaDeEstudo,
  fundirReforco,
  inicioDaProximaSemanaUTC,
  juntarReforcos,
  regrasDoReforco,
  type Formato,
  type NivelMentor,
  type NivelReforco,
  type Reforco
} from '@pf/core-engine'
import { refazerAvaliacao } from './avaliacao'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { encaixarNoDia } from './horarios'
import { aplicarReforco, COLUNAS_REFORCO, disciplinasComPeso, parametrosDe, pedidosDe, pesoNoReforco, tempoLivreDoMentor, TROCA_NO_FIM, type LinhaReforco, type Pedido } from './motor'
import { lerConfig, salvarConfig } from './repositorios'

export type PreviaDaTroca = {
  /** último dia do planejamento em andamento; null = nenhum, e a troca vale na hora */
  fim: string | null
  novos: { disciplina: string; topico: string | null; desempenho: number; nivel: NivelReforco }[]
  mudam: { disciplina: string; topico: string | null; deQuestoes: number; paraQuestoes: number; expiraEm: string }[]
  saem: { disciplina: string; topico: string | null }[]
}

type Bateria = { id: string; d: string; t: string | null; c: number; e: number; bl: number; f: Formato; simulado: string | null; criada: string; inicio: string }
type Aberto = LinhaReforco & { d: string; t: string | null; feito: number | null; dia: string | null }
type Plano = {
  novos: { s: Bateria; nivel: NivelReforco; desempenho: number; inicioPrazo: string }[]
  mudam: { r: Aberto; pedidos: Pedido[]; fica: Reforco }[]
  saem: Aberto[]
}

const chave = (x: { d: string; t: string | null }): string => `${x.d}|${x.t ?? ''}`

/** O que o nível faz com o que está aberto e com as baterias desde `inicio`. Só lê. */
async function planejar(b: Banco, nivel: NivelMentor, inicio: string, agora: string): Promise<Plano> {
  const p = { ...(await parametrosDe(b)), mentor: nivel }
  const ds = await disciplinasComPeso(b)
  const lerBaterias = (onde: string, ...v: string[]) =>
    b.raw
      .prepare(
        `select id, discipline_id as d, topic_id as t, correct as c, coalesce(wrong, 0) as e, coalesce(blank, 0) as bl, formato as f, simulado_id as simulado, created_at as criada, started_at as inicio
         from study_sessions where correct is not null and ${onde} order by started_at desc, created_at desc`
      )
      .all(...v) as Bateria[]
  const avaliar = (s: Bateria) => {
    if (!ds.some((d) => d.id === s.d)) return null
    const r = calcularBateria({ certas: s.c, erradas: s.e, brancos: s.bl }, undefined, s.f)
    const a = avaliarReforco({ N: r.N, AL: r.AL, w: pesoNoReforco(ds, s.d), formato: s.f }, p, s.simulado ? p.nMinSimuladoDisciplina : p.nMinBateria)
    return a && { nivel: a.nivel, desempenho: r.AL }
  }
  // 6.8: o prazo do reforço do simulado não começa antes do domingo depois dele
  const inicioDoPrazo = (s: Bateria): string => {
    const domingo = s.simulado ? inicioDaProximaSemanaUTC(s.criada) : agora
    return domingo > agora ? domingo : agora
  }

  const todos = b.raw
    .prepare(`select ${COLUNAS_REFORCO}, discipline_id as d, topic_id as t, coalesce(concluido_min, 0) as feito, scheduled_date as dia, completed_at as concluidoEm from meta_items where kind = 'reinforcement'`)
    .all() as (Aberto & { concluidoEm: string | null })[]
  const pendentes = todos.filter((r) => r.status === 'pendente' && r.expiresAt > agora)
  const abertos = new Map(pendentes.filter((r) => !r.feito).map((r) => [chave(r), r]))
  const atendidas = new Set(todos.flatMap((r) => [r.origem, ...pedidosDe(b, r).map((x) => x.sessao)]))

  // só a última bateria de cada assunto conta, e só se nenhum reforço nasceu dela nem foi feito depois
  const ultimas = new Map<string, Bateria>()
  for (const s of lerBaterias('dia_estudo between ? and ?', inicio, diaDeEstudo(agora))) if (!ultimas.has(chave(s))) ultimas.set(chave(s), s)
  const candidatas = new Map<string, Plano['novos'][number]>()
  for (const [k, s] of ultimas) {
    if (atendidas.has(s.id)) continue
    if (todos.some((r) => chave(r) === k && ((r.concluidoEm ?? '') > s.inicio || (r.status === 'pendente' && r.expiresAt > agora && r.feito)))) continue
    const a = avaliar(s)
    if (a) candidatas.set(k, { s, ...a, inicioPrazo: inicioDoPrazo(s) })
  }

  const plano: Plano = { novos: [], mudam: [], saem: [] }
  for (const [k, r] of abertos) {
    const pedidos = pedidosDe(b, r).flatMap((x): Pedido[] => {
      const s = x.sessao ? lerBaterias('id = ?', x.sessao)[0] : undefined
      // sem a bateria não há o que reavaliar: o pedido fica, com as regras do nível novo
      if (!s) return [{ sessao: x.sessao, ...fundirReforco(null, x.nivel, agora, nivel) }]
      const a = avaliar(s)
      return a ? [{ sessao: s.id, ...fundirReforco(null, a.nivel, inicioDoPrazo(s), nivel) }] : []
    })
    const nova = candidatas.get(k)
    if (nova) pedidos.push({ sessao: nova.s.id, ...fundirReforco(null, nova.nivel, nova.inicioPrazo, nivel) })
    if (pedidos.length) plano.mudam.push({ r, pedidos, fica: juntarReforcos(pedidos) })
    else plano.saem.push(r)
  }
  plano.novos = [...candidatas].filter(([k]) => !abertos.has(k)).map(([, x]) => x)
  return plano
}

/** O que muda se a pessoa trocar agora. Não grava nada. */
export async function previaDaTroca(b: Banco, nivel: NivelMentor, agora: string): Promise<PreviaDaTroca> {
  const c = await cronogramaEm(b, diaDeEstudo(agora))
  if (!c) return { fim: null, novos: [], mudam: [], saem: [] }
  const atual = (await lerConfig(b)).nivelMentor
  const p = await planejar(b, nivel, c.inicio, agora)
  const nome = (x: { d: string; t: string | null }) => ({
    disciplina: (b.raw.prepare('select nome from disciplines where id = ?').get(x.d) as { nome: string }).nome,
    topico: x.t ? ((b.raw.prepare('select nome from topics where id = ?').get(x.t) as { nome: string } | undefined)?.nome ?? null) : null
  })
  return {
    fim: c.fim,
    novos: p.novos.map(({ s, nivel, desempenho }) => ({ ...nome(s), desempenho, nivel })),
    mudam: p.mudam.map(({ r, fica }) => ({ ...nome(r), deQuestoes: regrasDoReforco(atual)[r.nivel].questoes, paraQuestoes: regrasDoReforco(nivel)[fica.nivel].questoes, expiraEm: fica.expiresAt })),
    saem: p.saem.map(nome)
  }
}

/** Escolher o nível atual desfaz a troca marcada. Sem planejamento em andamento, vale na hora. */
export async function trocarMentor(b: Banco, nivel: NivelMentor, quando: 'agora' | 'fim', agora: string): Promise<void> {
  const { nivelMentor, nivelMentorProximo, nivelMentorDesde } = await lerConfig(b)
  const igual = nivel === nivelMentor
  const hoje = diaDeEstudo(agora)
  const c = await cronogramaEm(b, hoje)
  if (!igual && c && quando === 'fim') {
    await salvarConfig(b, { nivelMentorProximo: nivel, nivelMentorDesde: TROCA_NO_FIM })
    return
  }
  // calculado antes de gravar: a janela mostrou isto
  const plano = !igual && c ? await planejar(b, nivel, c.inicio, agora) : null
  // antes da transação dos reforços, que já usam o nível novo: `b.transacao` não aninha
  await salvarConfig(b, { nivelMentor: nivel, nivelMentorProximo: '', nivelMentorDesde: '' })
  if (!plano || !c) return
  const reforcos = async () => {
    for (const r of plano.saem) b.raw.prepare('delete from meta_items where id = ?').run(r.id)
    // o tempo que o mentor soma é o do nível novo: solta tudo e devolve por prazo, o mais urgente primeiro
    for (const { r } of plano.mudam) b.raw.prepare('update meta_items set extra = 0 where id = ?').run(r.id)
    for (const { r, pedidos, fica } of [...plano.mudam].sort((x, y) => x.fica.expiresAt.localeCompare(y.fica.expiresAt))) {
      b.raw
        .prepare('update meta_items set reinforcement_level = ?, duration_min = ?, expires_at = ?, gatilhos_json = ?, origem_session_id = ? where id = ?')
        .run(fica.nivel, fica.duracaoMin, fica.expiresAt, JSON.stringify(pedidos), pedidos.findLast((x) => x.sessao)?.sessao ?? r.origem, r.id)
      const dia = r.dia && r.dia > diaDeEstudo(fica.expiresAt) ? hoje : r.dia
      if (dia !== r.dia) await encaixarNoDia(b, r.id, dia!, agora)
      if (dia && fica.duracaoMin <= (await tempoLivreDoMentor(b, dia))) b.raw.prepare('update meta_items set extra = 1 where id = ?').run(r.id)
    }
    for (const { s, nivel: reforco, inicioPrazo } of plano.novos)
      await aplicarReforco(b, { disciplinaId: s.d, topicoId: s.t, nivel: reforco, inicioPrazo, sessionId: s.id, agendar: { de: diaDeEstudo(inicioPrazo) } }, agora)
  }
  try {
    await b.transacao(reforcos)
  } catch (e) {
    await salvarConfig(b, { nivelMentor, nivelMentorProximo, nivelMentorDesde })
    throw e
  }
  // os números não mudam com o nível; refaz a que alcança os dias do planejamento atual, para sair com o que mudou nos reforços
  for (const a of b.raw.prepare('select id from avaliacoes where fim >= ?').all(c.inicio) as { id: string }[]) await refazerAvaliacao(b, a.id, agora)
}
