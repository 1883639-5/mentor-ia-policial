// SPEC 6.24 e 6.25 — conquistas (somando os concursos) e desafios do concurso aberto.
import { eq } from 'drizzle-orm'
import {
  FUSO,
  LENDARIOS,
  PARAMETROS_PADRAO,
  avaliarDesafio,
  blocosDoDesafio,
  candidatosDaVaga,
  candidatosDesafio,
  desempenho,
  datasEntre,
  diaDeEstudo,
  disponibilidadeDasDatas,
  divisasNovas,
  emDescanso,
  inicioDaSemana,
  maiorSequencia,
  reguaDoFormato,
  resumoConquistas,
  somarDias,
  sortearDesafio,
  TIPOS_NOVOS,
  type Candidato,
  type ChaveDivisa,
  type Desafio,
  type EntradaDesafios,
  type Formato,
  type IdLendario,
  type Parte,
  type ResumoConquistas,
  type ResumoDoBackup,
  type Totais,
  type Vaga
} from '@pf/core-engine'
import { resumoArena } from './arena'
import type { Banco } from './conexao'
import { criarLendarios, idDoLendario, medirNoBanco } from './desafios-lendarios'
import { assuntosAbertos, blocosAFazer, entradaNovos, medirNovo } from './desafios-medidas'
import type { SqliteBruto } from './sqlite'
import { uuidv7 } from './ids'
import { cronogramaEm } from './cronograma'
import { encaixarNoDia } from './horarios'
import { disciplinasComPeso, parametrosDe, tempoLivreDoMentor } from './motor'
import { lerConfig, lerDisponibilidade, salvarConfig } from './repositorios'
import { desafios, metaItems, TOPICOS_DAS_EXTRAS } from './schema'

// ---------- conquistas ----------

export type Medidas = {
  minutosPorDia: Record<string, number>
  questoes: number
  pontaria: number
  edital: number
  reforcos: number
  arena: number
  simulados: number
}

/** Só leitura, direto no SQLite: serve para o banco aberto e para os dos outros concursos. */
export function medidasDoBanco(raw: SqliteBruto): Medidas {
  const config = (chave: string, padrao: number): number => {
    const l = raw.prepare('select value_json as v from settings where key = ?').get(chave) as { v: string } | undefined
    return l ? (JSON.parse(l.v) as number) : padrao
  }
  const regua = { ce: config('regua', PARAMETROS_PADRAO.regua), me: config('reguaMe', PARAMETROS_PADRAO.reguaMe) }
  const um = (sql: string): number => (raw.prepare(sql).get() as { n: number }).n
  const baterias = raw.prepare("select correct as c, wrong as e, blank as bl, formato as f from study_sessions where correct is not null and source <> 'simulado'").all() as { c: number; e: number; bl: number; f: Formato }[]
  const nMin = config('nMinBateria', PARAMETROS_PADRAO.nMinBateria)
  return {
    minutosPorDia: Object.fromEntries((raw.prepare('select dia_estudo as d, sum(duration_min) as m from study_sessions group by dia_estudo').all() as { d: string; m: number }[]).map((r) => [r.d, r.m])),
    questoes: um('select coalesce(sum(correct + wrong + blank), 0) as n from study_sessions where correct is not null'),
    pontaria: baterias.filter((s) => s.c + s.e + s.bl >= nMin && (desempenho({ certas: s.c, erradas: s.e, brancos: s.bl }, s.f) ?? 0) >= regua[s.f]).length,
    edital: um(`select count(distinct topic_id) as n from meta_items where status = 'concluido' and parcial = 0 and kind = 'activity' and activity_type in ('teoria','mapeamento','lei_seca') and topic_id not in (${TOPICOS_DAS_EXTRAS})`),
    reforcos: um("select count(*) as n from meta_items where kind = 'reinforcement' and status = 'concluido' and completed_at <= expires_at"),
    arena: um('select count(*) as n from arena_reviews'),
    simulados: um('select count(*) as n from simulados')
  }
}

/** SPEC 6.35: o que o backup em arquivo diz de um banco. Pede um banco já migrado. */
export function resumoDoBackup(raw: SqliteBruto): ResumoDoBackup {
  return raw.prepare('select count(distinct dia_estudo) as dias, coalesce(sum(case when correct is not null then correct + wrong + blank end), 0) as questoes, max(dia_estudo) as ate from study_sessions').get() as ResumoDoBackup
}

export function totaisDasMedidas(lista: Medidas[]): Totais & { diasNaSequencia: number; minutos: number } {
  const dias: Record<string, number> = {}
  for (const m of lista) for (const [d, min] of Object.entries(m.minutosPorDia)) dias[d] = (dias[d] ?? 0) + min
  const soma = (k: 'questoes' | 'pontaria' | 'edital' | 'reforcos' | 'arena' | 'simulados') => lista.reduce((a, m) => a + m[k], 0)
  const minutos = Object.values(dias).reduce((a, m) => a + m, 0)
  const sequencia = maiorSequencia(dias).dias
  return { constancia: sequencia, horas: Math.floor(minutos / 60), questoes: soma('questoes'), pontaria: soma('pontaria'), edital: soma('edital'), reforcos: soma('reforcos'), arena: soma('arena'), simulados: soma('simulados'), diasNaSequencia: sequencia, minutos }
}

export type ConquistasVisao = ResumoConquistas & { totais: ReturnType<typeof totaisDasMedidas>; novas: ChaveDivisa[]; desde: string; gravadas: Record<string, string> }

/** Grava as divisas novas e as devolve uma única vez, para a janela de conquista. */
export async function conferirConquistas(b: Banco, medidas: Medidas[], agora: string): Promise<ConquistasVisao> {
  const totais = totaisDasMedidas(medidas)
  const { divisas } = await lerConfig(b)
  const novas = divisasNovas(totais, Object.keys(divisas))
  const gravadas = { ...divisas, ...Object.fromEntries(novas.map((c) => [c, agora])) }
  if (novas.length) await salvarConfig(b, { divisas: gravadas })
  const primeiro = medidas.flatMap((m) => Object.keys(m.minutosPorDia)).sort()[0] ?? ''
  return { ...resumoConquistas(totais, Object.keys(gravadas)), totais, novas, desde: primeiro, gravadas }
}

// ---------- desafios ----------

export type DesafioVisao = {
  id: string
  semana: string
  vaga: Vaga
  /** as metas do lendário, cada uma com o seu feito */
  partes?: Parte[]
  status: 'oferta' | 'aceito' | 'cumprido' | 'recusado' | 'falhou'
  desafio: Desafio
  trocou: boolean
  feito: number
  /** acerto até agora, nos desafios de questões */
  acerto: number | null
  terminaEm: string | null
  diasRestantes: number | null
  encerradoEm: string | null
  celebrado: boolean
}
export type LendarioVisao = { id: IdLendario; nome: string; inicio: string; fim: string; texto: string; meta: string; estado: 'por_abrir' | 'aberto' | 'ganho' | 'encerrado'; partes: Parte[]; ganhoEm: string | null }
/** `atual` é a vaga da semana; `queda`, a segunda oferta. */
export type DesafiosVisao = { atual: DesafioVisao | null; queda: DesafioVisao | null; lendarios: LendarioVisao[]; cumpridos: DesafioVisao[] }

type Linha = { id: string; semana: string; vaga: Vaga; dados: string; status: DesafioVisao['status']; trocou: number; aceitoEm: string | null; terminaEm: string | null; encerradoEm: string | null; celebradoEm: string | null }
const SELECT = 'select id, semana, vaga, dados_json as dados, status, trocou, aceito_em as aceitoEm, termina_em as terminaEm, encerrado_em as encerradoEm, celebrado_em as celebradoEm from desafios'

const horaSP = (t: string): number => Number(new Intl.DateTimeFormat('en-US', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' }).format(new Date(t)))

/** O que foi feito do desafio depois do aceite. */
function medir(b: Banco, d: Desafio, desde: string, ate: string): { feito: number; acerto: number | null } {
  const contar = (sql: string, ...p: string[]): number => (b.raw.prepare(sql).get(...p) as { n: number }).n
  if ((TIPOS_NOVOS as readonly string[]).includes(d.tipo)) return medirNovo(b, d, desde, ate)
  // fim do último dia do prazo, para nada feito depois contar
  const limite = `${somarDias(ate, 1)}`
  if (d.tipo === 'questoes' || d.tipo === 'atencao') {
    const s = b.raw
      .prepare('select coalesce(sum(correct), 0) as c, coalesce(sum(wrong), 0) as e, coalesce(sum(blank), 0) as bl from study_sessions where discipline_id = ? and formato = ? and correct is not null and created_at >= ? and dia_estudo < ?')
      .get(d.disciplinaId, d.formato, desde, limite) as { c: number; e: number; bl: number }
    return { feito: s.c + s.e + s.bl, acerto: desempenho({ certas: s.c, erradas: s.e, brancos: s.bl }, d.formato) }
  }
  const sessoes = () => b.raw.prepare("select dia_estudo as dia, started_at as em, duration_min as min from study_sessions where created_at >= ? and dia_estudo < ? and source <> 'arena' order by started_at").all(desde, limite) as { dia: string; em: string; min: number }[]
  if (d.tipo === 'manha') {
    const primeiro = new Map<string, string>()
    for (const s of sessoes()) if (!primeiro.has(s.dia)) primeiro.set(s.dia, s.em)
    return { feito: [...primeiro.values()].filter((em) => horaSP(em) < d.hora!).length, acerto: null }
  }
  if (d.tipo === 'semana') {
    const min: Record<string, number> = {}
    for (const s of sessoes()) min[s.dia] = (min[s.dia] ?? 0) + s.min
    return { feito: Object.values(min).filter((m) => m >= 30).length, acerto: null }
  }
  if (d.tipo === 'reforcos') return { feito: contar("select count(*) as n from meta_items where kind = 'reinforcement' and status = 'concluido' and completed_at >= ? and completed_at <= expires_at", desde), acerto: null }
  if (d.tipo === 'arena') return { feito: contar('select count(*) as n from arena_reviews where reviewed_at >= ? and dia_estudo < ?', desde, limite), acerto: null }
  // tópicos novos: só os do edital
  const estudo = `status = 'concluido' and parcial = 0 and kind = 'activity' and activity_type in ('teoria','mapeamento','lei_seca') and topic_id is not null and topic_id not in (${TOPICOS_DAS_EXTRAS})`
  return { feito: contar(`select count(distinct topic_id) as n from meta_items where ${estudo} and completed_at >= ? and topic_id not in (select topic_id from meta_items where ${estudo} and completed_at < ?)`, desde, desde), acerto: null }
}

function visao(b: Banco, l: Linha, hoje: string): DesafioVisao {
  const desafio = JSON.parse(l.dados) as Desafio
  const lendario = desafio.tipo === 'lendario' ? LENDARIOS.find((x) => x.id === desafio.lendario) : undefined
  const partes = lendario && medirNoBanco(b, lendario).partes
  // o de um lendário que esta versão não tem não se mede
  const m = partes ? { feito: partes[0]!.feito, acerto: null } : l.aceitoEm && desafio.tipo !== 'lendario' ? medir(b, desafio, l.aceitoEm, l.terminaEm!) : { feito: 0, acerto: null }
  const dias = l.terminaEm ? Math.round((Date.parse(`${l.terminaEm}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000) + 1 : null
  return { id: l.id, semana: l.semana, vaga: l.vaga, status: l.status, desafio, trocou: !!l.trocou, feito: m.feito, acerto: m.acerto, terminaEm: l.terminaEm, diasRestantes: dias, encerradoEm: l.encerradoEm, celebrado: !!l.celebradoEm, ...(partes && { partes }) }
}

async function entradaDosDesafios(b: Banco, agora: string): Promise<EntradaDesafios> {
  const hoje = diaDeEstudo(agora)
  const cfg = await lerConfig(b)
  const p = await parametrosDe(b)
  const de28 = somarDias(hoje, -27)
  const de14 = somarDias(hoje, -13)
  const ds = new Map((await disciplinasComPeso(b)).map((d) => [d.id, d]))
  const formato = cfg.formatoPadrao

  const materias = (
    b.raw
      .prepare('select discipline_id as d, sum(correct) as c, sum(wrong) as e, sum(blank) as bl from study_sessions where correct is not null and formato = ? and dia_estudo >= ? group by discipline_id')
      .all(formato, de28) as { d: string; c: number; e: number; bl: number }[]
  )
    // a extra excluída continua com baterias, mas não vira desafio
    .filter((s) => ds.has(s.d))
    .map((s) => ({ id: s.d, nome: ds.get(s.d)!.nome, w: ds.get(s.d)!.w, N: s.c + s.e + s.bl, AL: desempenho({ certas: s.c, erradas: s.e, brancos: s.bl }, formato) ?? 0, regua: reguaDoFormato(formato, p), formato }))

  const descuidos = (
    b.raw
      .prepare(`select s.discipline_id as d, sum(case when e.cause in ('interpretacao','falta_atencao') then e.count else 0 end) as erros, sum(e.count) as total
        from session_error_causes e join study_sessions s on s.id = e.session_id where s.dia_estudo >= ? group by s.discipline_id`)
      .all(de28) as { d: string; erros: number; total: number }[]
  )
    .filter((x) => ds.has(x.d))
    .map((x) => ({ id: x.d, nome: ds.get(x.d)!.nome, erros: x.erros, total: x.total, formato }))

  const dias = b.raw.prepare("select dia_estudo as dia, min(started_at) as primeiro, sum(duration_min) as min from study_sessions where dia_estudo >= ? and source <> 'arena' group by dia_estudo").all(de14) as { dia: string; primeiro: string; min: number }[]
  const reforcosAbertos = (b.raw.prepare("select count(*) as n from meta_items where kind = 'reinforcement' and status = 'pendente'").get() as { n: number }).n
  const topicosNovos = (b.raw.prepare(`select count(*) as n from topics where excluido_em is null and coalesce(situacao_usuario, '') <> 'finalizado' and id not in (select topic_id from meta_items where status = 'concluido' and topic_id is not null) and id not in (${TOPICOS_DAS_EXTRAS})`).get() as { n: number }).n

  return {
    nivel: cfg.nivelMentor,
    materias,
    descuidos,
    diasTarde: dias.filter((d) => horaSP(d.primeiro) >= 12).length,
    diasMedidos: dias.length,
    reforcosAbertos,
    // quem começou há menos de duas semanas não é cobrado pelos dias de antes
    diasEstudados14: cfg.inicioUso && cfg.inicioUso <= de14 ? dias.filter((d) => d.min >= 30).length : 14,
    arenaVencidos: (await resumoArena(b, agora)).devidos,
    topicosNovos,
    novos: await entradaNovos(b, agora, { materias: ds, formato, inicioUso: cfg.inicioUso })
  }
}

const apagarBlocos = (b: Banco, id: string): void => void b.raw.prepare("delete from meta_items where desafio_id = ? and status = 'pendente'").run(id)

/** Encerra os aceitos que foram cumpridos ou venceram. */
export async function encerrarDesafios(b: Banco, agora: string): Promise<void> {
  const hoje = diaDeEstudo(agora)
  for (const l of b.raw.prepare(`${SELECT} where status = 'aceito'`).all() as Linha[]) {
    const v = visao(b, l, hoje)
    const cumprido = v.partes ? v.partes.every((p) => p.feito >= p.alvo) : avaliarDesafio(v.desafio, v).cumprido
    const status = cumprido ? 'cumprido' : hoje > l.terminaEm! ? 'falhou' : null
    if (!status) continue
    await b.orm.update(desafios).set({ status, encerradoEm: agora }).where(eq(desafios.id, l.id))
    apagarBlocos(b, l.id)
  }
}

/** As chaves que não podem ser oferecidas: as desta semana, em qualquer vaga, e as em descanso. `menos`: a linha que está sendo trocada. */
function chavesDeFora(b: Banco, semana: string, menos?: string): Set<string> {
  const linhas = b.raw.prepare("select id, semana, json_extract(dados_json, '$.chave') as chave from desafios").all() as { id: string; semana: string; chave: string }[]
  const outras = linhas.filter((l) => l.id !== menos)
  const fora = emDescanso(outras, semana)
  for (const l of outras) if (l.semana >= semana && l.semana <= somarDias(semana, 6)) fora.add(l.chave)
  return fora
}

const candidatosAgora = async (b: Banco, agora: string): Promise<Candidato[]> => candidatosDesafio(await entradaDosDesafios(b, agora))
const emModoAtraso = async (b: Banco, hoje: string): Promise<boolean> => !!(await cronogramaEm(b, hoje))?.modoAtraso

/** Os seis, ganhos ou não, pela linha gravada e, sem ela, pela data. */
function lendarios(b: Banco, hoje: string): LendarioVisao[] {
  return LENDARIOS.map((l) => {
    const linha = b.raw.prepare(`${SELECT} where id = ?`).get(idDoLendario(l)) as Linha | undefined
    const ganhoEm = linha?.status === 'cumprido' ? linha.encerradoEm : null
    const estado = ganhoEm ? 'ganho' : hoje < l.inicio ? 'por_abrir' : hoje <= l.fim ? 'aberto' : 'encerrado'
    return { id: l.id, nome: l.nome, inicio: l.inicio, fim: l.fim, texto: l.texto, meta: l.meta, estado, partes: medirNoBanco(b, l).partes, ganhoEm }
  })
}

/** Encerra o que foi cumprido ou venceu, faz as ofertas da semana e devolve o estado. */
export async function lerDesafios(b: Banco, agora: string): Promise<DesafiosVisao> {
  const hoje = diaDeEstudo(agora)
  const semana = inicioDaSemana(hoje)
  const onboarding = (await lerConfig(b)).onboardingConcluido
  // antes de encerrar: o que já foi cumprido é encerrado nesta mesma leitura
  if (onboarding) criarLendarios(b, agora)
  await encerrarDesafios(b, agora)

  // por intervalo: o que foi oferecido na segunda, antes de a semana começar no domingo, continua valendo
  const daVaga = (vaga: Vaga) =>
    (b.raw.prepare(`${SELECT} where vaga = ? and status = 'aceito' order by semana desc`).get(vaga) ??
      b.raw.prepare(`${SELECT} where vaga = ? and semana between ? and ? order by semana desc`).get(vaga, semana, somarDias(semana, 6))) as Linha | undefined
  const linhas = { semana: daVaga('semana'), queda: daVaga('queda') }

  if ((!linhas.semana || !linhas.queda) && onboarding) {
    const todos = await candidatosAgora(b, agora)
    const modoAtraso = await emModoAtraso(b, hoje)
    // a da semana primeiro: a da queda não repete a chave dela
    for (const vaga of ['semana', 'queda'] as const) {
      if (linhas[vaga]) continue
      const cs = candidatosDaVaga(todos, vaga, { modoAtraso, fora: chavesDeFora(b, semana) })
      const d = sortearDesafio(cs, vaga === 'semana' ? `${semana}:0` : `${semana}:${vaga}:0`, null)
      if (!d) continue
      await b.orm.insert(desafios).values({ id: uuidv7(Date.parse(agora)), semana, vaga, dadosJson: JSON.stringify(d), status: 'oferta', criadoEm: agora })
      linhas[vaga] = daVaga(vaga)
    }
  }

  return {
    atual: linhas.semana ? visao(b, linhas.semana, hoje) : null,
    queda: linhas.queda ? visao(b, linhas.queda, hoje) : null,
    lendarios: lendarios(b, hoje),
    cumpridos: (b.raw.prepare(`${SELECT} where status = 'cumprido' order by encerrado_em desc`).all() as Linha[]).map((l) => visao(b, l, hoje))
  }
}

function oferta(b: Banco, id: string): Linha {
  const l = b.raw.prepare(`${SELECT} where id = ?`).get(id) as Linha | undefined
  if (!l || l.status !== 'oferta') throw new Error('Este desafio não está mais em aberto.')
  return l
}

/** O que o aceite ajusta: o total de blocos é o de agora, e só se pede dos assuntos ainda abertos. */
function noAceite(b: Banco, d: Desafio, hoje: string): Desafio {
  if (d.tipo === 'ordem') {
    const n = blocosAFazer(b, hoje, somarDias(hoje, d.prazoDias - 1))
    // no fim da semana, sem a próxima gerada, sobra pouco: aí vale o total da oferta
    return n >= 3 ? { ...d, alvo: Math.ceil(n * d.pct! - 1e-9) } : d
  }
  if (d.tipo === 'bandeira') {
    const ids = assuntosAbertos(b, d.ids ?? [])
    if (!ids.length) throw new Error('Os assuntos deste desafio já foram finalizados.')
    if (ids.length >= d.alvo) return { ...d, ids }
    const um = ids.length === 1
    const unidade = um ? 'assunto' : 'assuntos'
    return { ...d, ids, alvo: ids.length, unidade, texto: `Finalizar ${ids.length} ${unidade} ${um ? 'iniciado' : 'iniciados'} em ${d.prazoDias} dias` }
  }
  return d
}

export async function aceitarDesafio(b: Banco, id: string, agora: string): Promise<void> {
  const hoje = diaDeEstudo(agora)
  const d = noAceite(b, JSON.parse(oferta(b, id).dados) as Desafio, hoje)
  const meta = await cronogramaEm(b, hoje)
  const datas = datasEntre(hoje, [somarDias(hoje, d.prazoDias - 1), somarDias(inicioDaSemana(hoje), 6), meta?.fim ?? hoje].sort()[0]!)
  const blocos =
    meta && d.disciplinaId && d.extraMin
      ? blocosDoDesafio({ extraMin: d.extraMin, restante: await tempoLivreDoMentor(b, hoje), datas, minutosPorDia: disponibilidadeDasDatas(await lerDisponibilidade(b), datas) })
      : []
  await b.transacao(async () => {
    await b.orm.update(desafios).set({ status: 'aceito', aceitoEm: agora, terminaEm: somarDias(hoje, d.prazoDias - 1), dadosJson: JSON.stringify(d) }).where(eq(desafios.id, id))
    for (const bl of blocos) {
      const bloco = uuidv7(Date.parse(agora))
      await b.orm.insert(metaItems).values({ id: bloco, metaId: meta!.id, kind: 'activity', activityType: 'questoes', disciplineId: d.disciplinaId, durationMin: bl.duracaoMin, createdAt: agora, extra: true, desafioId: id })
      await encaixarNoDia(b, bloco, bl.data, agora)
    }
  })
}

export async function trocarDesafio(b: Banco, id: string, agora: string): Promise<void> {
  const l = oferta(b, id)
  if (l.trocou) throw new Error('A troca desta semana já foi usada.')
  const atual = (JSON.parse(l.dados) as Desafio).chave
  const vaga = l.vaga === 'queda' ? 'queda' : 'semana'
  const cs = candidatosDaVaga(await candidatosAgora(b, agora), vaga, { modoAtraso: await emModoAtraso(b, diaDeEstudo(agora)), fora: chavesDeFora(b, inicioDaSemana(diaDeEstudo(agora)), id) })
  const novo = sortearDesafio(cs, vaga === 'semana' ? `${l.semana}:1` : `${l.semana}:${vaga}:1`, atual)
  if (!novo || novo.chave === atual) throw new Error('Não há outro desafio para os seus pontos fracos agora.')
  await b.orm.update(desafios).set({ dadosJson: JSON.stringify(novo), trocou: true }).where(eq(desafios.id, id))
}

export async function recusarDesafio(b: Banco, id: string, agora: string): Promise<void> {
  oferta(b, id)
  await b.orm.update(desafios).set({ status: 'recusado', encerradoEm: agora }).where(eq(desafios.id, id))
}

export async function celebrarDesafio(b: Banco, id: string, agora: string): Promise<void> {
  await b.orm.update(desafios).set({ celebradoEm: agora }).where(eq(desafios.id, id))
}
