// Subir edital (desenho de 2026-12-27, seções 6 e 8): o edital da pessoa mora no banco do próprio concurso, numa tabela de uma linha.
import { chaveDoNome, montarConcurso, pendencias, type EditalDaPessoa } from '@pf/core-engine'
import type { Banco } from './banco'
import { apagar, apagarAssunto, ASSUNTO_COM_REGISTRO, comRegistro, retirarDesafios, tirarDoPlano } from './extras'
import { encerrarDesafios } from './mentoria'
import { avaliarModoAtraso } from './motor'
import { avancarSeFechada } from './planejamento'
import { planejamentoAtivo } from './plano'
import { gravarConfig, lerConfig } from './repositorios'
import { BLOCO_EXTRAS, concursoDaPessoa } from './schema'
import { semear } from './seed'
import type { SqliteBruto } from './sqlite'

export type Guardado = { edital: EditalDaPessoa; criadoEm: string; atualizadoEm: string }

const comRegistroNaMateria = (nome: string) => `${nome} já tem registro. Você pode renomear.`
const materiasDe = (e: EditalDaPessoa) => e.blocos.flatMap((b) => b.materias)

/** null: vaga vazia, banco de concurso do app ou banco sem a migração. Nunca lança. */
export function lerConcursoDaPessoa(raw: SqliteBruto): Guardado | null {
  try {
    const l = raw.prepare('select dados_json as dados, criado_em as criadoEm, atualizado_em as atualizadoEm from concurso_da_pessoa where id = 1').get() as
      | { dados: string; criadoEm: string; atualizadoEm: string }
      | undefined
    return l ? { edital: JSON.parse(l.dados) as EditalDaPessoa, criadoEm: l.criadoEm, atualizadoEm: l.atualizadoEm } : null
  } catch {
    return null
  }
}

/** Roda DENTRO de uma transação do chamador. */
async function gravar(b: Banco, e: EditalDaPessoa, agora: string): Promise<void> {
  const { quantos, textos } = pendencias(e)
  if (quantos > 0) throw new Error(textos[0])
  const linha = { dadosJson: JSON.stringify(e), atualizadoEm: agora }
  await b.orm.insert(concursoDaPessoa).values({ id: 1, criadoEm: agora, ...linha }).onConflictDoUpdate({ target: concursoDaPessoa.id, set: linha })
  const { edital, perfil } = montarConcurso(e, agora)
  await semear(b, edital)
  await gravarConfig(b, { formatoPadrao: perfil.formato })
  // o bloco que saiu do edital; `semear` só atualiza e acrescenta
  b.raw
    .prepare('delete from blocks where id <> ? and id not in (select value from json_each(?)) and id not in (select block_id from disciplines)')
    .run(BLOCO_EXTRAS, JSON.stringify(edital.blocos.map((x) => x.id)))
}

export function guardarConcursoDaPessoa(b: Banco, e: EditalDaPessoa, agora: string): Promise<void> {
  return b.transacao(() => gravar(b, e, agora))
}

/** id da matéria ou do assunto → por que não pode sair */
export async function presosAoEstudo(b: Banco): Promise<Record<string, string>> {
  const guardado = lerConcursoDaPessoa(b.raw)
  if (!guardado) return {}
  const [materias, assuntos] = [comRegistro(b, 'discipline_id'), comRegistro(b, 'topic_id')]
  const plano = await planejamentoAtivo(b)
  const presos: Record<string, string> = {}
  for (const m of materiasDe(guardado.edital)) {
    if (materias.has(m.id)) presos[m.id] = comRegistroNaMateria(m.nome)
    else if (plano?.disciplinas.length === 1 && plano.disciplinas[0] === m.id) presos[m.id] = 'É a única matéria do planejamento em uso. Crie outro planejamento antes de tirar.'
    for (const a of m.assuntos) if (assuntos.has(a.id)) presos[a.id] = ASSUNTO_COM_REGISTRO
  }
  return presos
}

/** Troca o edital, sem mexer no estudo. Matéria ou assunto com registro não sai. */
export async function corrigirConcursoDaPessoa(b: Banco, e: EditalDaPessoa, agora: string): Promise<void> {
  // antes de retirar o desafio de uma matéria que sai: o que já foi cumprido rende o brasão
  await encerrarDesafios(b, agora)
  const tirouMateria = await b.transacao(async () => {
    const antes = lerConcursoDaPessoa(b.raw)?.edital
    if (!antes) throw new Error('Este concurso não veio de um edital seu.')
    if (e.proximo < antes.proximo) throw new Error('O edital mudou depois que esta tela abriu. Abra "Corrigir edital" de novo.')

    const ficam = new Map(materiasDe(e).map((m) => [m.id, m]))
    const assuntosQueFicam = new Set(materiasDe(e).flatMap((m) => m.assuntos.map((a) => a.id)))
    const saem = materiasDe(antes).filter((m) => !ficam.has(m.id))
    const [comEstudo, assuntosComEstudo] = [comRegistro(b, 'discipline_id'), comRegistro(b, 'topic_id')]
    for (const m of saem) if (comEstudo.has(m.id)) throw new Error(comRegistroNaMateria(m.nome))
    const assuntosQueSaem = materiasDe(antes).flatMap((m) => m.assuntos.filter((a) => !assuntosQueFicam.has(a.id)))
    if (assuntosQueSaem.some((a) => assuntosComEstudo.has(a.id))) throw new Error(ASSUNTO_COM_REGISTRO)

    const nomesAntes = new Map(materiasDe(antes).map((m) => [m.id, chaveDoNome(m.nome)]))
    const extras = new Map((b.raw.prepare('select nome from disciplines where block_id = ? and excluida = 0').all(BLOCO_EXTRAS) as { nome: string }[]).map((x) => [chaveDoNome(x.nome), x.nome]))
    for (const m of ficam.values()) {
      const extra = extras.get(chaveDoNome(m.nome))
      if (extra && nomesAntes.get(m.id) !== chaveDoNome(m.nome)) throw new Error(`${extra} já está nas matérias extras. Exclua a extra antes.`)
    }

    const plano = await planejamentoAtivo(b)
    const doPlano = saem.filter((m) => plano?.disciplinas.includes(m.id))
    if (plano && doPlano.length > 0 && doPlano.length === plano.disciplinas.length)
      throw new Error(`O planejamento em uso ficaria sem matéria. Crie outro planejamento antes de tirar ${doPlano.map((m) => m.nome).join(', ')}.`)

    for (const a of assuntosQueSaem) {
      retirarDesafios(b, a.id, agora)
      apagarAssunto(b, a.id)
    }
    for (const m of saem) {
      await tirarDoPlano(b, m.id)
      retirarDesafios(b, m.id, agora)
      apagar(b, m.id)
    }
    await gravar(b, e, agora)
    return saem.length > 0
  })
  if (!tirouMateria) return
  await avancarSeFechada(b, agora)
  await avaliarModoAtraso(b, agora)
}

export type ResumoDaExclusao = { nome: string; minutos: number; questoes: number; erros: number; cards: number; bizus: number; simulados: number; agendaLigada: boolean }

/** O que some com o concurso, para a janela de confirmação. */
export async function resumoDaExclusao(b: Banco): Promise<ResumoDaExclusao> {
  const guardado = lerConcursoDaPessoa(b.raw)
  if (!guardado) throw new Error('Este concurso não veio de um edital seu.')
  const um = (sql: string): number => (b.raw.prepare(sql).get() as { n: number }).n
  return {
    nome: guardado.edital.cargo,
    minutos: um('select coalesce(sum(duration_min), 0) as n from study_sessions'),
    questoes: um('select coalesce(sum(correct + wrong + blank), 0) as n from study_sessions where correct is not null'),
    erros: um('select count(*) as n from caderno_erros'),
    cards: um('select count(*) as n from arena_cards'),
    bizus: um("select count(*) as n from topics where trim(coalesce(bizu_md, '')) <> '' or id in (select topic_id from bizus)"),
    simulados: um('select count(*) as n from simulados'),
    agendaLigada: (await lerConfig(b)).agenda.calendario !== null
  }
}
