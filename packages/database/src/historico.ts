// SPEC 4.10 — Histórico de estudos: listagem com filtros e edição de baterias e tempos.
import { avaliarReforco, calcularBateria, desempenho, diaDeEstudo, normalizarAnotacao, resumirHistorico, validarCausas, type Anotacao, type AnotacaoGravada, type Causa, type Formato, type NivelReforco, type ResumoHistorico } from '@pf/core-engine'
import { anotarSessao } from './anotacao'
import type { Banco } from './conexao'
import { disciplinasComPeso, fecharReforcos, parametrosDe, pesoNoReforco, reforcoDaBateria, retirarPedidos, type ReforcoCriado } from './motor'
import { falsoDominioDaBateria, type FalsoDominio } from './dominio'
import { baixarEstudo } from './baixa'
import { depoisDoEstorno, estornarSessao, veioDaBaixa } from './planejamento'
import { desfazerMudancaDaSessao, validarDuracao, type Gabarito } from './repositorios'
import { levarRevisoes } from './revisoes'

export type TipoHistorico = 'bateria' | 'tempo' | 'simulado'
export type FiltroHistorico = { de: string; ate: string; disciplinaId?: string; tipo?: TipoHistorico }

export type ItemHistorico = {
  id: string
  tipo: TipoHistorico
  dia: string
  iniciadaEm: string
  disciplinaId: string | null
  disciplina: string
  topicoId: string | null
  topico: string | null
  duracaoMin: number
  certas: number | null
  erradas: number | null
  brancos: number | null
  /** 6.21: formato da bateria ou do simulado (tempo de estudo fica 'ce') */
  formato: Formato
  /** desempenho como fração: (C − E) ÷ N no Certo ou Errado, C ÷ N na múltipla escolha; null sem placar */
  al: number | null
  causas: Partial<Record<Causa, number>>
  revisouAntes: boolean | null
  gabarito: Gabarito | null
  titulo: string | null
  /** nível do reforço pendente que esta bateria gerou */
  geraReforco: NivelReforco | null
  /** a bateria participou de um rebaixamento ou da recuperação de nível */
  geraFalsoDominio: boolean
  /** 6.39: o tipo do estudo (nulo no simulado e nos registros antigos) e a anotação dele */
  estudo: string | null
  paginaDe: number | null
  paginaAte: number | null
  paginas: number | null
  observacao: string | null
}

const ORDEM_NIVEL: NivelReforco[] = ['leve', 'medio', 'intenso']

type Linha = {
  id: string
  disciplinaId: string
  disciplina: string
  topicoId: string | null
  topico: string | null
  simuladoId: string | null
  titulo: string | null
  simDuracao: number | null
  iniciadaEm: string
  dia: string
  duracaoMin: number
  c: number | null
  e: number | null
  bl: number | null
  rev: number | null
  gab: Gabarito | null
  f: Formato
  estudo: string | null
  paginaDe: number | null
  paginaAte: number | null
  paginas: number | null
  observacao: string | null
}

/** Linhas de tempo de revisão da Arena não entram: são automáticas e ficam nos painéis. */
export async function listarHistorico(b: Banco, f: FiltroHistorico): Promise<{ itens: ItemHistorico[]; resumo: ResumoHistorico }> {
  const filtros = ["s.dia_estudo between ? and ?", "s.source <> 'arena'"]
  const args: string[] = [f.de, f.ate]
  if (f.disciplinaId) {
    filtros.push('s.discipline_id = ?')
    args.push(f.disciplinaId)
  }
  const linhas = b.raw
    .prepare(
      `select s.id, s.discipline_id as disciplinaId, d.nome as disciplina, s.topic_id as topicoId, t.titulo as topico, s.simulado_id as simuladoId,
              m.titulo as titulo, m.duration_min as simDuracao, s.started_at as iniciadaEm, s.dia_estudo as dia, s.duration_min as duracaoMin,
              s.correct as c, s.wrong as e, s.blank as bl, s.reviewed_before as rev, s.gabarito_timing as gab, s.formato as f,
              s.tipo as estudo, s.page_from as paginaDe, s.page_to as paginaAte, s.page_count as paginas, s.note as observacao
       from study_sessions s join disciplines d on d.id = s.discipline_id
       left join topics t on t.id = s.topic_id left join simulados m on m.id = s.simulado_id
       where ${filtros.join(' and ')} order by s.started_at desc, s.created_at desc`
    )
    .all(...args) as Linha[]

  const ids = linhas.map((l) => l.id)
  const causasPor = new Map<string, Partial<Record<Causa, number>>>()
  if (ids.length) {
    const marcas = ids.map(() => '?').join(',')
    for (const c of b.raw.prepare(`select session_id as sid, cause, count from session_error_causes where session_id in (${marcas})`).all(...ids) as { sid: string; cause: Causa; count: number }[]) {
      causasPor.set(c.sid, { ...causasPor.get(c.sid), [c.cause]: c.count })
    }
  }
  const reforcoPor = new Map<string, NivelReforco>()
  for (const r of b.raw.prepare("select origem_session_id as sid, reinforcement_level as nivel from meta_items where kind = 'reinforcement' and status = 'pendente' and origem_session_id is not null").all() as { sid: string; nivel: NivelReforco }[]) {
    reforcoPor.set(r.sid, r.nivel)
  }
  const gatilhos = new Set<string>()
  for (const l of b.raw.prepare('select sessions_json as s from level_changes').all() as { s: string }[]) for (const sid of JSON.parse(l.s) as string[]) gatilhos.add(sid)

  const itens: ItemHistorico[] = []
  const simulados = new Map<string, Linha[]>()
  for (const l of linhas) {
    if (l.simuladoId) {
      simulados.set(l.simuladoId, [...(simulados.get(l.simuladoId) ?? []), l])
      continue
    }
    const bateria = l.c !== null
    const n = bateria ? l.c! + l.e! + l.bl! : 0
    itens.push({
      id: l.id,
      tipo: bateria ? 'bateria' : 'tempo',
      dia: l.dia,
      iniciadaEm: l.iniciadaEm,
      disciplinaId: l.disciplinaId,
      disciplina: l.disciplina,
      topicoId: l.topicoId,
      topico: l.topico,
      duracaoMin: l.duracaoMin,
      certas: l.c,
      erradas: l.e,
      brancos: l.bl,
      formato: l.f,
      al: bateria && n ? desempenho({ certas: l.c!, erradas: l.e!, brancos: l.bl! }, l.f) : null,
      causas: causasPor.get(l.id) ?? {},
      revisouAntes: l.rev === null ? null : !!l.rev,
      gabarito: l.gab,
      titulo: null,
      geraReforco: reforcoPor.get(l.id) ?? null,
      geraFalsoDominio: gatilhos.has(l.id),
      estudo: l.estudo,
      paginaDe: l.paginaDe,
      paginaAte: l.paginaAte,
      paginas: l.paginas,
      observacao: l.observacao
    })
  }
  for (const [simuladoId, ls] of simulados) {
    const c = ls.reduce((a, l) => a + (l.c ?? 0), 0)
    const e = ls.reduce((a, l) => a + (l.e ?? 0), 0)
    const bl = ls.reduce((a, l) => a + (l.bl ?? 0), 0)
    const n = c + e + bl
    const niveis = ls.map((l) => reforcoPor.get(l.id)).filter((x): x is NivelReforco => !!x)
    const um = ls.length === 1 ? ls[0]! : null
    itens.push({
      id: simuladoId,
      tipo: 'simulado',
      dia: ls[0]!.dia,
      iniciadaEm: ls.map((l) => l.iniciadaEm).sort()[0]!,
      disciplinaId: um?.disciplinaId ?? null,
      disciplina: um?.disciplina ?? 'Todas as disciplinas',
      topicoId: null,
      topico: null,
      // com filtro de disciplina o simulado mostra só a duração da linha daquela disciplina
      duracaoMin: f.disciplinaId ? ls.reduce((a, l) => a + l.duracaoMin, 0) : (ls[0]!.simDuracao ?? ls.reduce((a, l) => a + l.duracaoMin, 0)),
      certas: c,
      erradas: e,
      brancos: bl,
      formato: ls[0]!.f,
      al: n ? desempenho({ certas: c, erradas: e, brancos: bl }, ls[0]!.f) : null,
      causas: {},
      revisouAntes: null,
      gabarito: null,
      titulo: ls[0]!.titulo,
      geraReforco: niveis.sort((x, y) => ORDEM_NIVEL.indexOf(y) - ORDEM_NIVEL.indexOf(x))[0] ?? null,
      geraFalsoDominio: false,
      estudo: null,
      paginaDe: null,
      paginaAte: null,
      paginas: null,
      observacao: null
    })
  }
  itens.sort((a, c) => (a.iniciadaEm < c.iniciadaEm ? 1 : a.iniciadaEm > c.iniciadaEm ? -1 : 0))
  const filtrados = f.tipo ? itens.filter((i) => i.tipo === f.tipo) : itens
  return { itens: filtrados, resumo: resumirHistorico(filtrados) }
}

// ---------- edição ----------

export type AlteracaoSessao = Partial<{
  disciplinaId: string
  topicoId: string | null
  iniciadaEm: string
  duracaoMin: number
  certas: number
  erradas: number
  brancos: number
  revisouAntes: boolean
  gabarito: Gabarito
  causas: Partial<Record<Causa, number>>
  /** 6.21: corrigir o formato de uma bateria registrada no formato errado */
  formato: Formato
  /** 6.39: troca a anotação inteira ({} apaga) */
  anotacao: Anotacao
}>

export type ResultadoEdicao = {
  desfez: { reforco: boolean; falsoDominio: boolean }
  reforco: ReforcoCriado | null
  falsoDominio: FalsoDominio | null
}

type Sessao = { id: string; d: string; t: string | null; ini: string; dur: number; c: number | null; e: number | null; bl: number | null; rev: number | null; gab: Gabarito | null; sim: string | null; f: Formato; tipo: string | null }

const lerSessao = (b: Banco, id: string): Sessao => {
  const s = b.raw
    .prepare('select id, discipline_id as d, topic_id as t, started_at as ini, duration_min as dur, correct as c, wrong as e, blank as bl, reviewed_before as rev, gabarito_timing as gab, simulado_id as sim, formato as f, tipo from study_sessions where id = ?')
    .get(id) as Sessao | undefined
  if (!s) throw new Error('Sessão não encontrada.')
  if (s.sim) throw new Error('Linhas de simulado se corrigem na tela Simulados (exclua e lance o placar de novo).')
  return s
}

const causasDe = (b: Banco, id: string): Partial<Record<Causa, number>> =>
  Object.fromEntries((b.raw.prepare('select cause, count from session_error_causes where session_id = ?').all(id) as { cause: Causa; count: number }[]).map((c) => [c.cause, c.count]))

const inteiro = (x: number, nome: string) => {
  if (!Number.isInteger(x) || x < 0) throw new Error(`${nome}: informe um número inteiro, zero ou maior.`)
}

function conferir(b: Banco, s: Sessao, alt: AlteracaoSessao) {
  const bateria = s.c !== null
  if (!bateria && (alt.certas !== undefined || alt.erradas !== undefined || alt.brancos !== undefined || alt.causas !== undefined || alt.revisouAntes !== undefined || alt.gabarito !== undefined || alt.formato !== undefined)) {
    throw new Error('Esse registro é só tempo de estudo, sem placar.')
  }
  const disciplinaId = alt.disciplinaId ?? s.d
  if (alt.disciplinaId && !b.raw.prepare('select 1 from disciplines where id = ?').get(alt.disciplinaId)) throw new Error('Disciplina não encontrada.')
  const duracaoMin = alt.duracaoMin ?? s.dur
  validarDuracao(duracaoMin)
  if (!bateria && duracaoMin === 0) throw new Error('Tempo de estudo sem tempo: informe os minutos.')
  const iniciadaEm = alt.iniciadaEm ?? s.ini
  if (Number.isNaN(Date.parse(iniciadaEm))) throw new Error('Data e hora inválidas.')
  const topicoId = alt.topicoId !== undefined ? alt.topicoId : alt.disciplinaId && alt.disciplinaId !== s.d ? null : s.t
  if (topicoId && !b.raw.prepare('select 1 from topics where id = ? and discipline_id = ?').get(topicoId, disciplinaId)) throw new Error('O tópico não pertence a essa disciplina.')
  if (!bateria) return { bateria, disciplinaId, duracaoMin, iniciadaEm, topicoId }
  const certas = alt.certas ?? s.c!
  const erradas = alt.erradas ?? s.e!
  const brancos = alt.brancos ?? s.bl!
  inteiro(certas, 'Certas')
  inteiro(erradas, 'Erradas')
  inteiro(brancos, 'Em branco')
  const causas = alt.causas ?? causasDe(b, s.id)
  const v = validarCausas(erradas, causas)
  if (!v.ok) throw new Error(`Classifique as ${erradas} erradas: a soma das causas está em ${v.soma}.`)
  for (const n of Object.values(causas)) inteiro(n ?? 0, 'Causas')
  return { bateria, disciplinaId, duracaoMin, iniciadaEm, topicoId, certas, erradas, brancos, causas, revisouAntes: alt.revisouAntes ?? !!s.rev, gabarito: alt.gabarito ?? s.gab, formato: alt.formato ?? s.f }
}

const ultimaBateriaDa = (b: Banco, disciplinaId: string): string | null =>
  (b.raw.prepare("select id from study_sessions where discipline_id = ? and correct is not null and source <> 'simulado' order by started_at desc, created_at desc limit 1").get(disciplinaId) as { id: string } | undefined)?.id ?? null

/**
 * Edita uma bateria ou um tempo de estudo. Ao salvar, o que a bateria tinha gerado é desfeito (reforço pendente, rebaixamento
 * de nível e o Mapeamento dele) e avaliado de novo com os números novos. Mudar a duração estorna o card ligado (6.15).
 */
export async function editarSessao(b: Banco, id: string, alt: AlteracaoSessao, agora: string): Promise<ResultadoEdicao> {
  const s = lerSessao(b, id)
  const n = conferir(b, s, alt)
  if (alt.anotacao) {
    normalizarAnotacao(alt.anotacao, s.tipo) // anotação inválida não grava nada
    // 6.39: mudar só a anotação não reavalia reforço nem Falso Domínio
    if (!mudouOEstudo(b, s, n)) {
      anotarSessao(b, id, alt.anotacao)
      return { desfez: { reforco: false, falsoDominio: false }, reforco: null, falsoDominio: null }
    }
  }
  const geradoReforco = !!b.raw.prepare("select 1 from meta_items where kind = 'reinforcement' and status = 'pendente' and origem_session_id = ?").get(id)
  const geradoFD = (b.raw.prepare('select sessions_json as s from level_changes where discipline_id = ?').all(s.d) as { s: string }[]).some((l) => (JSON.parse(l.s) as string[]).includes(id))

  // 6.38: a pessoa não escolheu esse bloco; com outra matéria ou outro dia, o estudo sai dele e procura o certo
  const trocaDeBloco = (n.disciplinaId !== s.d || diaDeEstudo(n.iniciadaEm) !== diaDeEstudo(s.ini)) && veioDaBaixa(b, id)
  let card: { volta: number | null } | null = null
  const reforcos: string[] = []
  await b.transacao(async () => {
    if (n.bateria) desfazerMudancaDaSessao(b, [id])
    card = estornarSessao(b, id, trocaDeBloco ? null : { duracaoMin: n.duracaoMin, iniciadaEm: n.iniciadaEm }, agora)
    if (trocaDeBloco) b.raw.prepare('update study_sessions set meta_item_id = null where id = ?').run(id)
    if (n.bateria) {
      reforcos.push(...retirarPedidos(b, id, agora))
      const ligado = b.raw.prepare('select meta_item_id as item from study_sessions where id = ?').get(id) as { item: string | null }
      if (ligado.item) reforcos.push(ligado.item)
    }
    b.raw
      .prepare('update study_sessions set discipline_id = ?, topic_id = ?, started_at = ?, dia_estudo = ?, duration_min = ? where id = ?')
      .run(n.disciplinaId, n.topicoId, n.iniciadaEm, diaDeEstudo(n.iniciadaEm), n.duracaoMin, id)
    if (n.disciplinaId !== s.d || n.topicoId !== s.t) levarRevisoes(b, id, { disciplinaId: n.disciplinaId, topicoId: n.topicoId })
    if (n.bateria) {
      b.raw
        .prepare('update study_sessions set correct = ?, wrong = ?, blank = ?, reviewed_before = ?, gabarito_timing = ?, formato = ? where id = ?')
        .run(n.certas!, n.erradas!, n.brancos!, n.revisouAntes ? 1 : 0, n.gabarito, n.formato!, id)
      b.raw.prepare('delete from session_error_causes where session_id = ?').run(id)
      const ins = b.raw.prepare('insert into session_error_causes (session_id, cause, count) values (?, ?, ?)')
      for (const [cause, count] of Object.entries(n.causas!)) if (count) ins.run(id, cause, count)
    }
    if (alt.anotacao) anotarSessao(b, id, alt.anotacao)
  })

  // antes de reavaliar a bateria: um reforço que voltou vencido não recebe o gatilho novo
  // a correção já está gravada: se a baixa falhar, o estudo fica avulso
  if (trocaDeBloco) await baixarEstudo(b, id, agora).catch((e: unknown) => console.error('baixa automática', e))
  if (card) await depoisDoEstorno(b, card, agora)

  if (!n.bateria) return { desfez: { reforco: false, falsoDominio: false }, reforco: null, falsoDominio: null }
  const reforco = await reforcoDaBateria(b, id, agora)
  // O Falso Domínio olha a sequência das últimas baterias: reavalia na mais recente de cada disciplina mexida.
  let falsoDominio: FalsoDominio | null = null
  for (const d of new Set([s.d, n.disciplinaId])) {
    const ultima = ultimaBateriaDa(b, d)
    const fd = ultima ? await falsoDominioDaBateria(b, ultima, agora) : null
    if (d === n.disciplinaId) falsoDominio = fd
  }
  // só agora: o reforço que a bateria ainda pede foi reaproveitado, com o tempo que já tinha
  await b.transacao(async () => fecharReforcos(b, reforcos, agora))
  return { desfez: { reforco: geradoReforco, falsoDominio: geradoFD }, reforco: falsoDominio?.reforco ?? reforco, falsoDominio }
}

/** O que foi pedido difere do que está gravado? A anotação fica de fora. */
function mudouOEstudo(b: Banco, s: Sessao, n: ReturnType<typeof conferir>): boolean {
  if (n.disciplinaId !== s.d || n.topicoId !== s.t || n.duracaoMin !== s.dur || n.iniciadaEm !== s.ini) return true
  if (!n.bateria) return false
  const marcadas = (c: Partial<Record<Causa, number>>) => Object.entries(c).filter(([, v]) => v).sort().join()
  return n.certas !== s.c || n.erradas !== s.e || n.brancos !== s.bl || n.revisouAntes !== !!s.rev || n.gabarito !== s.gab || n.formato !== s.f || marcadas(n.causas!) !== marcadas(causasDe(b, s.id))
}

export type PreviaEdicao = {
  antes: { questoes: number; formato: Formato; al: number | null; reforco: NivelReforco | null; falsoDominio: boolean }
  depois: { questoes: number; formato: Formato; al: number | null; reforco: NivelReforco | null }
}

/** "O que muda ao salvar": acerto (líquido no Certo ou Errado) e reforço antes e depois, sem gravar nada. */
export async function preverEdicao(b: Banco, id: string, alt: AlteracaoSessao): Promise<PreviaEdicao> {
  const s = lerSessao(b, id)
  if (s.c === null) throw new Error('Esse registro é só tempo de estudo, sem placar.')
  const certas = alt.certas ?? s.c
  const erradas = alt.erradas ?? s.e!
  const brancos = alt.brancos ?? s.bl!
  const formato = alt.formato ?? s.f
  const antes = calcularBateria({ certas: s.c, erradas: s.e!, brancos: s.bl! }, undefined, s.f)
  const depois = calcularBateria({ certas, erradas, brancos }, undefined, formato)
  const disciplinaId = alt.disciplinaId ?? s.d
  const ds = await disciplinasComPeso(b)
  const p = await parametrosDe(b)
  const pendente = b.raw.prepare("select reinforcement_level as n from meta_items where kind = 'reinforcement' and status = 'pendente' and origem_session_id = ?").get(id) as { n: NivelReforco } | undefined
  // como em reforcoDaBateria: matéria excluída não ganha reforço
  const novo = ds.some((d) => d.id === disciplinaId) ? avaliarReforco({ N: depois.N, AL: depois.AL, w: pesoNoReforco(ds, disciplinaId), formato }, p) : null
  const geradoFD = (b.raw.prepare('select sessions_json as s from level_changes where discipline_id = ?').all(s.d) as { s: string }[]).some((l) => (JSON.parse(l.s) as string[]).includes(id))
  return {
    antes: { questoes: antes.N, formato: s.f, al: antes.N ? antes.AL : null, reforco: pendente?.n ?? null, falsoDominio: geradoFD },
    depois: { questoes: depois.N, formato, al: depois.N ? depois.AL : null, reforco: novo?.nivel ?? null }
  }
}
