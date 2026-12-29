// SPEC 6.25 — os 12 desafios novos: os números que fazem cada um aparecer e o que já foi feito dele.
import { desempenho, diaDeEstudo, situacaoDoAssunto, somarDias, type Desafio, type EntradaNovos, type Formato, type SituacaoTopico } from '@pf/core-engine'
import { evidenciasDosAssuntos } from './assuntos'
import type { Banco } from './conexao'
import { planejamentoAtivo } from './plano'
import { TOPICOS_DAS_EXTRAS } from './schema'

/** Sem nada marcado como concluído no dia: os blocos que o mentor ou a pessoa puseram, menos os de desafio. */
const BLOCOS_A_FAZER = "select count(*) as n from meta_items where kind = 'activity' and desafio_id is null and status <> 'concluido' and scheduled_date between ? and ?"

const contar = (b: Banco, sql: string, ...p: string[]): number => (b.raw.prepare(sql).get(...p) as { n: number }).n
const entre = (de: string, ate: string): number => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000)

export const blocosAFazer = (b: Banco, de: string, ate: string): number => contar(b, BLOCOS_A_FAZER, de, ate)

type Sessao = { d: string; t: string | null; tipo: string | null; dia: string; min: number; c: number | null; e: number | null; bl: number | null; f: Formato; pag: number | null }
const SESSOES = 'select discipline_id as d, topic_id as t, tipo, dia_estudo as dia, duration_min as min, correct as c, wrong as e, blank as bl, formato as f, page_count as pag from study_sessions'
const minutos = (s: Sessao[]): number => s.reduce((a, x) => a + x.min, 0)
const questoes = (s: Sessao[]): number => s.reduce((a, x) => a + (x.c ?? 0) + (x.e ?? 0) + (x.bl ?? 0), 0)
const paginas = (s: Sessao[]): number => s.reduce((a, x) => a + (x.pag ?? 0), 0)
function porDia(s: Sessao[]): Record<string, number> {
  const r: Record<string, number> = {}
  for (const x of s) r[x.dia] = (r[x.dia] ?? 0) + x.min
  return r
}

type Assunto = { id: string; marca: SituacaoTopico | null; em: string | null }
/** A primeira resposta de cada card no dia; `fora`: o card saiu da conta. */
type Resposta = { em: string; certa: number | null; rating: number; fora: number }
const RESPOSTAS = 'select card_id, dia_estudo, min(reviewed_at) as em, certa, rating, fora_da_conta as fora from arena_reviews where dia_estudo >= ? group by card_id, dia_estudo'
const acertou = (r: Resposta): boolean => (r.certa === null ? r.rating > 1 : !!r.certa)

function situacoes(b: Banco, assuntos: Assunto[]) {
  const evidencias = evidenciasDosAssuntos(b)
  return assuntos.map((a) => {
    const ev = evidencias.get(a.id) ?? { teorias: [], registros: [] }
    const marca = a.marca && a.em ? { situacao: a.marca, em: a.em } : null
    return { ...a, ev, ...situacaoDoAssunto(ev, marca) }
  })
}
const ASSUNTOS = 'select id, situacao_usuario as marca, situacao_em as em from topics where excluido_em is null'

/** Os assuntos da lista que ainda não estão Finalizados. */
export function assuntosAbertos(b: Banco, ids: string[]): string[] {
  const linhas = b.raw.prepare(`${ASSUNTOS} and id in (select value from json_each(?))`).all(JSON.stringify(ids)) as Assunto[]
  return situacoes(b, linhas).filter((a) => a.situacao !== 'finalizado').map((a) => a.id)
}

/** `materias`: as não excluídas, com as extras. */
export async function entradaNovos(b: Banco, agora: string, e: { materias: Map<string, { nome: string }>; formato: Formato; inicioUso: string }): Promise<EntradaNovos> {
  const hoje = diaDeEstudo(agora)
  const ha = (n: number): string => somarDias(hoje, -n)
  const todas = b.raw.prepare(`${SESSOES} where dia_estudo >= ? and dia_estudo <= ?`).all(ha(55), hoje) as Sessao[]
  const janela = (de: number, ate: number) => todas.filter((s) => s.dia >= ha(de) && s.dia <= ha(ate))
  const usa = e.inicioUso ? entre(e.inicioUso, hoje) : 0

  // Rota de volta: o último dia com registro antes de hoje, e quanto se estudava até ele
  const ultimo = (b.raw.prepare('select max(dia_estudo) as d from study_sessions where dia_estudo < ?').get(hoje) as { d: string | null }).d
  const ate = ultimo ? (b.raw.prepare(`${SESSOES} where dia_estudo between ? and ?`).all(somarDias(ultimo, -13), ultimo) as Sessao[]) : []

  const acertos = (s: Sessao[]) => ({ n: questoes(s), al: desempenho({ certas: s.reduce((a, x) => a + (x.c ?? 0), 0), erradas: s.reduce((a, x) => a + (x.e ?? 0), 0), brancos: s.reduce((a, x) => a + (x.bl ?? 0), 0) }, e.formato) ?? 0 })
  const comPlacar = todas.filter((s) => s.c !== null && s.f === e.formato)
  const quedas = [...e.materias].flatMap(([id, m]) => {
    const da = comPlacar.filter((s) => s.d === id)
    const [agora28, antes28] = [acertos(da.filter((s) => s.dia >= ha(27))), acertos(da.filter((s) => s.dia < ha(27)))]
    return agora28.n >= 10 && antes28.n >= 10 ? [{ id, nome: m.nome, formato: e.formato, antes: antes28.al, agora: agora28.al }] : []
  })

  const plano = await planejamentoAtivo(b)
  const em14 = janela(13, 0)
  const paradas = plano && e.inicioUso && e.inicioUso <= ha(13) ? plano.disciplinas.flatMap((id) => (e.materias.has(id) && !em14.some((s) => s.d === id) ? [{ id, nome: e.materias.get(id)!.nome }] : [])) : []

  const erros = new Map<string, { topicoId: string; disciplinaId: string; titulo: string; erros: number; formato: Formato }>()
  const caderno = b.raw.prepare('select t.id as id, t.discipline_id as d, t.titulo as titulo, c.created_at as em from caderno_erros c join topics t on t.id = c.topic_id where t.excluido_em is null').all() as { id: string; d: string; titulo: string; em: string }[]
  for (const c of caderno) {
    if (!e.materias.has(c.d) || diaDeEstudo(c.em) < ha(27)) continue
    const a = erros.get(c.id) ?? { topicoId: c.id, disciplinaId: c.d, titulo: c.titulo, erros: 0, formato: e.formato }
    a.erros++
    erros.set(c.id, a)
  }

  const respostas = (b.raw.prepare(RESPOSTAS).all(ha(13)) as Resposta[]).filter((r) => !r.fora)

  const ultimoSimulado = (b.raw.prepare('select max(data) as d from simulados').get() as { d: string | null }).d
  const doEdital = situacoes(b, b.raw.prepare(`${ASSUNTOS} and id not in (${TOPICOS_DAS_EXTRAS})`).all() as Assunto[])
  const abertos = doEdital.filter((a) => {
    if (a.situacao !== 'iniciado') return false
    const desde = a.ev.registros.reduce<string | null>((m, i) => (m === null || i < m ? i : m), null) ?? a.em
    return !!desde && diaDeEstudo(desde) <= ha(14)
  })

  return {
    retorno: { diasParado: ultimo ? entre(ultimo, hoje) - 1 : 0, estudouAntes: Object.values(porDia(ate)).filter((m) => m >= 30).length },
    quedas,
    ritmo: { semana: minutos(janela(7, 1)), media: minutos(janela(35, 8)) / 4, diasDeUso: usa },
    blocos: plano?.modo === 'ciclo' ? null : { atrasados: blocosAFazer(b, ha(7), ha(1)), proximos: blocosAFazer(b, hoje, somarDias(hoje, 6)) },
    errosPorAssunto: [...erros.values()],
    tempo14: { total: minutos(em14), questoes: minutos(em14.filter((s) => s.c !== null || s.tipo === 'questoes' || s.tipo === 'teste')) },
    paradas,
    revisoes: {
      atrasadas: contar(b, "select count(*) as n from meta_items where revisao_marcada = 1 and status = 'pendente' and scheduled_date < ?", hoje),
      ateOFim: contar(b, "select count(*) as n from meta_items where revisao_marcada = 1 and status = 'pendente' and scheduled_date <= ?", somarDias(hoje, 6))
    },
    cards14: { respondidos: respostas.length, certos: respostas.filter(acertou).length },
    simulado: { diasSem: ultimoSimulado ? entre(ultimoSimulado, hoje) : usa, editalVisto: doEdital.length ? doEdital.filter((a) => a.situacao !== 'nao_iniciado').length / doEdital.length : 0, semNenhum: !ultimoSimulado },
    paginas: { semana: paginas(janela(7, 1)), anterior: paginas(janela(14, 8)) },
    abertos: abertos.map((a) => a.id)
  }
}

/** O que foi feito depois do aceite (`desde`, instante) e até o último dia do prazo (`ate`). */
export function medirNovo(b: Banco, d: Desafio, desde: string, ate: string): { feito: number; acerto: number | null } {
  const inicio = diaDeEstudo(desde)
  const noPrazo = (instante: string): boolean => instante >= desde && diaDeEstudo(instante) <= ate
  const so = (feito: number) => ({ feito, acerto: null })
  const sessoes = () => b.raw.prepare(`${SESSOES} where created_at >= ? and dia_estudo between ? and ?`).all(desde, inicio, ate) as Sessao[]
  const concluidos = (onde: string) => (b.raw.prepare(`select completed_at as em, scheduled_date as data from meta_items where status = 'concluido' and completed_at >= ? and ${onde}`).all(desde) as { em: string; data: string | null }[]).filter((i) => noPrazo(i.em))

  if (d.tipo === 'retorno') {
    let [atual, maior] = [0, 0]
    const dias = porDia(sessoes())
    for (let dia = inicio; dia <= ate; dia = somarDias(dia, 1)) maior = Math.max(maior, (atual = (dias[dia] ?? 0) >= 30 ? atual + 1 : 0))
    return so(maior)
  }
  if (d.tipo === 'mira' || d.tipo === 'pontocego') {
    const s = sessoes().filter((x) => x.c !== null && x.f === d.formato && (d.tipo === 'mira' ? x.d === d.disciplinaId : x.t === d.topicoId))
    const soma = (k: 'c' | 'e' | 'bl') => s.reduce((a, x) => a + x[k]!, 0)
    return { feito: questoes(s), acerto: desempenho({ certas: soma('c'), erradas: soma('e'), brancos: soma('bl') }, d.formato) }
  }
  if (d.tipo === 'marcha') return so(minutos(sessoes()))
  if (d.tipo === 'ordem') return so(concluidos("kind = 'activity' and desafio_id is null").filter((i) => i.data! >= inicio && i.data! <= ate).length)
  if (d.tipo === 'volume') return so(questoes(sessoes()))
  if (d.tipo === 'varredura') {
    const s = sessoes()
    return so((d.ids ?? []).filter((id) => minutos(s.filter((x) => x.d === id)) >= d.porItemMin!).length)
  }
  if (d.tipo === 'ronda') return so(concluidos('revisao_marcada = 1').length)
  if (d.tipo === 'memoria') {
    const r = (b.raw.prepare(RESPOSTAS).all(inicio) as Resposta[]).filter((x) => !x.fora && noPrazo(x.em))
    return { feito: r.length, acerto: r.length ? r.filter(acertou).length / r.length : null }
  }
  if (d.tipo === 'prova') return so((b.raw.prepare('select created_at as em from simulados where created_at >= ?').all(desde) as { em: string }[]).filter((x) => noPrazo(x.em)).length)
  if (d.tipo === 'leitura') return so(paginas(sessoes()))
  // bandeira: o que passou a Finalizado depois do aceite
  const linhas = b.raw.prepare(`${ASSUNTOS} and id in (select value from json_each(?))`).all(JSON.stringify(d.ids ?? [])) as Assunto[]
  return so(situacoes(b, linhas).filter((a) => a.situacao === 'finalizado' && !!a.vistoEm && noPrazo(a.vistoEm)).length)
}
