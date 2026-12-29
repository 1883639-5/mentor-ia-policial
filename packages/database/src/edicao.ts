// SPEC 6.17 e 6.16: o que a pessoa muda no próprio cronograma: editar a volta do Ciclo e adicionar um estudo.
import { diaDeEstudo, duracoesDoBloco, type TipoAtividade } from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { uuidv7 } from './ids'
import { avaliarModoAtraso, moverItem, type Recusa } from './motor'
import { avancarSeFechada, exigirMateria, exigirTopicoDa, temEstudo, type Linha } from './planejamento'
import { atualizarOrdemGuardada, guardarOrdem, linhasDaVolta, planejamentoAtivo } from './plano'
import { metaItems } from './schema'

const validarMinutos = (min: number): void => {
  if (!Number.isInteger(min) || min < 5 || min > 24 * 60) throw new Error('A duração vai de 5 min a 24h, em minutos inteiros.')
}

const gravarOrdem = (b: Banco, ids: string[]): void => {
  const st = b.raw.prepare('update meta_items set day_order = ? where id = ?')
  ids.forEach((id, i) => st.run(i, id))
}

type Novo = { disciplinaId: string; topicoId: string | null; tipo: TipoAtividade; duracaoMin: number }

async function inserir(b: Banco, e: Novo, onde: { metaId: string | null; volta: number | null }, agora: string): Promise<string> {
  const id = uuidv7(Date.parse(agora))
  await b.orm.insert(metaItems).values({
    id,
    metaId: onde.metaId,
    volta: onde.volta,
    kind: 'activity',
    activityType: e.tipo,
    disciplineId: e.disciplinaId,
    topicId: e.topicoId,
    durationMin: e.duracaoMin,
    scheduledDate: null,
    dayOrder: 0,
    createdAt: agora,
    daPessoa: true
  })
  return id
}

// ───────────────────────── Adicionar estudo ─────────────────────────

/** `depoisDe`: um card da volta; nulo = a próxima sessão. */
export type LugarDoEstudo = { em: 'dia'; data: string } | { em: 'bandeja' } | { em: 'volta'; depoisDe: string | null }
/** `confirmado`: seguir mesmo contra a trava didática (6.5). */
export type NovoEstudo = Novo & { lugar: LugarDoEstudo; confirmado?: boolean }

export async function adicionarEstudo(b: Banco, e: NovoEstudo, agora: string): Promise<{ ok: true; id: string } | Recusa> {
  validarMinutos(e.duracaoMin)
  exigirMateria(b, e.disciplinaId)
  if (e.topicoId) exigirTopicoDa(b, e.topicoId, e.disciplinaId)
  const plano = await planejamentoAtivo(b)
  const { lugar } = e

  if (lugar.em === 'volta') {
    if (plano?.modo !== 'ciclo') throw new Error('Só no Ciclo o estudo entra na volta: escolha um dia.')
    const linhas = b.raw.prepare('select id, status, grupo from meta_items where volta = ? order by day_order').all(plano.voltaAtual) as Pick<Linha, 'id' | 'status' | 'grupo'>[]
    const alvo = linhas.find((l) => l.id === lugar.depoisDe)
    if (lugar.depoisDe && !alvo) throw new Error('Sessão não encontrada nesta volta.')
    let id = ''
    await b.transacao(async () => {
      id = await inserir(b, e, { metaId: null, volta: plano.voltaAtual }, agora)
      const ultima = alvo ? linhas.findLastIndex((l) => l === alvo || (alvo.grupo !== null && l.grupo === alvo.grupo)) : linhas.findLastIndex((l) => l.status !== 'pendente')
      const ids = linhas.map((l) => l.id)
      gravarOrdem(b, [...ids.slice(0, ultima + 1), id, ...ids.slice(ultima + 1)])
      await atualizarOrdemGuardada(b)
    })
    await avaliarModoAtraso(b, agora)
    return { ok: true, id }
  }

  if (plano?.modo === 'ciclo') throw new Error('No Ciclo o estudo entra na volta, e não num dia.')
  const meta = await cronogramaEm(b, diaDeEstudo(agora))
  if (!meta) throw new Error('Não há cronograma em curso.')
  const id = await inserir(b, e, { metaId: meta.id, volta: null }, agora)
  if (lugar.em === 'dia') {
    // pelo mesmo caminho de Mover para: a matéria fica em sequência (6.20) e o dia passa pela trava
    const desistir = (): void => void b.raw.prepare('delete from meta_items where id = ?').run(id)
    try {
      const r = await moverItem(b, id, lugar.data, 999, agora, e.confirmado)
      if (!r.ok) {
        desistir()
        return r
      }
    } catch (erro) {
      desistir()
      throw erro
    }
  } else await avaliarModoAtraso(b, agora)
  return { ok: true, id }
}

// ───────────────────────── Editar a volta ─────────────────────────

/** `ids`: os cards da sessão (teoria e questões do mesmo bloco); vazio = sessão nova. */
export type SessaoEditada = { ids: string[]; disciplinaId: string; minutos: number }
/**
 * Todo card que falta na volta vem em `sessoes` ou em `excluidos`: se algum ficou de fora, a volta mudou enquanto a janela
 * estava aberta. `repetir`: usar esta ordem nas próximas voltas; ausente = a escolha não muda.
 */
export type EdicaoDaVolta = { volta: number; sessoes: SessaoEditada[]; excluidos: string[]; repetir?: boolean }

/** O tempo novo da sessão entre as partes dela, sem deixar nenhuma abaixo do que já foi estudado. */
function repartirMinutos(linhas: Linha[], minutos: number): number[] {
  const total = linhas.reduce((a, l) => a + l.duration_min, 0)
  const durs = duracoesDoBloco(minutos, linhas.map((l) => ({ activityType: l.activity_type!, topicoId: l.topic_id, frac: l.duration_min / total })))
  const feito = linhas.map((l) => l.concluido_min ?? 0)
  for (const i of durs.keys())
    for (let j = 0; durs[i]! < feito[i]! && j < durs.length; j++) {
      const passa = j === i ? 0 : Math.min(feito[i]! - durs[i]!, Math.max(0, durs[j]! - feito[j]!))
      durs[i]! += passa
      durs[j]! -= passa
    }
  return durs
}

function editarSessao(b: Banco, linhas: Linha[], s: SessaoEditada): string[] {
  const [primeira, ...outras] = linhas as [Linha, ...Linha[]]
  const comEstudo = linhas.some((l) => (l.concluido_min ?? 0) > 0 || temEstudo(b, l.id))
  if (s.disciplinaId !== primeira.discipline_id) {
    if (comEstudo) throw new Error('Este card tem estudo registrado: desfaça o registro antes de trocar a matéria.')
    exigirMateria(b, s.disciplinaId)
    for (const l of outras) b.raw.prepare('delete from meta_items where id = ?').run(l.id)
    b.raw
      .prepare("update meta_items set discipline_id = ?, activity_type = 'livre', topic_id = null, material_path = null, grupo = null, da_pessoa = 1, duration_min = ? where id = ?")
      .run(s.disciplinaId, s.minutos, primeira.id)
    return [primeira.id]
  }
  if (s.minutos === linhas.reduce((a, l) => a + l.duration_min, 0)) return linhas.map((l) => l.id)
  if (s.minutos < linhas.reduce((a, l) => a + (l.concluido_min ?? 0), 0)) throw new Error('A sessão não pode ter menos que o já estudado nela.')
  const durs = repartirMinutos(linhas, s.minutos)
  return linhas.flatMap((l, i) => {
    if (durs[i]! > 0) b.raw.prepare('update meta_items set duration_min = ? where id = ?').run(durs[i]!, l.id)
    else b.raw.prepare('delete from meta_items where id = ?').run(l.id)
    return durs[i]! > 0 ? [l.id] : []
  })
}

export async function salvarVolta(b: Banco, e: EdicaoDaVolta, agora: string): Promise<{ ok: true; voltaFechada: boolean } | { ok: false; mensagem: string }> {
  const plano = await planejamentoAtivo(b)
  if (plano?.modo !== 'ciclo') throw new Error('Editar a volta vale só para o planejamento em Ciclo.')
  const linhas = b.raw.prepare('select * from meta_items where volta = ? order by day_order').all(plano.voltaAtual) as Linha[]
  const pendentes = new Map(linhas.filter((l) => l.status === 'pendente').map((l) => [l.id, l]))
  const citados = [...e.sessoes.flatMap((s) => s.ids), ...e.excluidos]
  if (e.volta !== plano.voltaAtual || citados.length !== pendentes.size || new Set(citados).size !== citados.length || citados.some((id) => !pendentes.has(id)))
    return { ok: false, mensagem: 'A volta mudou enquanto você editava. Abra de novo para ver como ficou.' }
  for (const s of e.sessoes) validarMinutos(s.minutos)

  await b.transacao(async () => {
    for (const id of e.excluidos) {
      if ((pendentes.get(id)!.concluido_min ?? 0) > 0 || temEstudo(b, id)) throw new Error('Este card tem estudo registrado: desfaça o registro antes de excluir.')
      b.raw.prepare('delete from meta_items where id = ?').run(id)
    }
    const ordem = linhas.filter((l) => l.status !== 'pendente').map((l) => l.id)
    for (const s of e.sessoes) {
      if (s.ids.length > 0) ordem.push(...editarSessao(b, s.ids.map((id) => pendentes.get(id)!), s))
      else {
        exigirMateria(b, s.disciplinaId)
        ordem.push(await inserir(b, { disciplinaId: s.disciplinaId, topicoId: null, tipo: 'livre', duracaoMin: s.minutos }, { metaId: null, volta: plano.voltaAtual }, agora))
      }
    }
    gravarOrdem(b, ordem)
    if (e.repetir === undefined) await atualizarOrdemGuardada(b)
    else guardarOrdem(b, plano.id, e.repetir ? linhasDaVolta(b, plano.voltaAtual) : [])
  })
  const voltaFechada = e.sessoes.length === 0 && (await avancarSeFechada(b, agora))
  await avaliarModoAtraso(b, agora)
  return { ok: true, voltaFechada }
}
