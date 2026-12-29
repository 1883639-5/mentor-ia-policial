// O que só existe em um de dois bancos do mesmo concurso (SPEC 6.28), para a pessoa escolher qual lado vale.
// Os bancos chegam já migrados. São dois arquivos em memória, sem ATTACH: lê os dois e compara aqui.
import { BLOCO_EXTRAS } from './schema'
import type { SqliteBruto } from './sqlite'

export type EstudoDeUmLado = {
  /** início do estudo (ISO, UTC) */
  em: string
  /** a matéria, ou o título do simulado */
  titulo: string
  tipo: 'bateria' | 'simulado' | 'tempo'
  /** certas + erradas + brancos; nulo quando é só tempo */
  questoes: number | null
  minutos: number
  tipoDeEstudo: string | null
}
export type SoDeUmLado = {
  /** do mais novo para o mais antigo */
  estudos: EstudoDeUmLado[]
  flashcards: number
  erros: number
  /** título do assunto */
  bizus: string[]
  /** revisões marcadas: o app não as refaz sozinho */
  revisoes: number
  /** 6.33: acrescentadas ou renomeadas, em uso neste lado */
  extras: number
  /** excluídas neste lado, com registro. A excluída sem registro some do banco: só o outro lado a mostra, em `extras` */
  extrasExcluidas: number
  /** assuntos das extras em uso neste lado */
  assuntosDeExtras: number
  /** 6.40: assuntos com a situação marcada pela pessoa */
  marcas: number
  /** 6.40: assuntos que a pessoa acrescentou a matérias do edital, em uso neste lado */
  assuntosAcrescentados: number
  assuntosExcluidos: number
}

type Sessao = {
  id: string
  simuladoId: string | null
  simulado: string | null
  simuladoMin: number | null
  disciplina: string
  topicoId: string | null
  tipo: string | null
  em: string
  minutos: number
  questoes: number | null
  certas: number | null
  erradas: number | null
  formato: string
}

/** Só o que a pessoa vê e edita: o bloco do cronograma ligado à sessão, por exemplo, o app refaz sozinho. As revisões marcadas, não: contam à parte. */
const conteudo = ({ id, ...s }: Sessao): string => JSON.stringify(s)

/** Por id (do simulado inteiro, quando for um): o estudo e o que nele foi registrado. */
function estudosDe(b: SqliteBruto): Map<string, { estudo: EstudoDeUmLado; conteudo: string }> {
  const sessoes = b
    .prepare(
      `select s.id, s.simulado_id as simuladoId, m.titulo as simulado, m.duration_min as simuladoMin, d.nome as disciplina, s.topic_id as topicoId, s.tipo,
              s.started_at as em, s.duration_min as minutos, s.correct + s.wrong + s.blank as questoes, s.correct as certas, s.wrong as erradas, s.formato
       from study_sessions s join disciplines d on d.id = s.discipline_id left join simulados m on m.id = s.simulado_id
       where s.source <> 'arena' order by s.id`
    )
    .all() as Sessao[]
  const r = new Map<string, { estudo: EstudoDeUmLado; conteudo: string }>()
  for (const s of sessoes) {
    if (!s.simuladoId) {
      const tipo = s.questoes === null ? 'tempo' : 'bateria'
      r.set(s.id, { estudo: { em: s.em, titulo: s.disciplina, tipo, questoes: s.questoes, minutos: s.minutos, tipoDeEstudo: s.tipo }, conteudo: conteudo(s) })
      continue
    }
    const ja = r.get(s.simuladoId)
    if (ja) {
      ja.estudo.questoes! += s.questoes ?? 0
      ja.estudo.minutos += s.minutos
      ja.conteudo += conteudo(s)
    } else {
      const estudo: EstudoDeUmLado = { em: s.em, titulo: s.simulado ?? s.disciplina, tipo: 'simulado', questoes: s.questoes ?? 0, minutos: s.minutos, tipoDeEstudo: null }
      r.set(s.simuladoId, { estudo, conteudo: conteudo(s) })
    }
  }
  return r
}

/** Quantas linhas de `este` não estão iguais em `outro`. A primeira coluna é o id. */
function contar(este: SqliteBruto, outro: SqliteBruto, sql: string): number {
  const de = (b: SqliteBruto) => (b.prepare(sql).all() as Record<string, unknown>[]).map((l) => JSON.stringify(Object.values(l)))
  const la = new Set(de(outro))
  return de(este).filter((l) => !la.has(l)).length
}

function bizusDe(b: SqliteBruto): { id: string; titulo: string; em: string }[] {
  return b.prepare('select z.topic_id as id, t.titulo, z.editado_em as em from bizus z join topics t on t.id = z.topic_id order by z.editado_em desc, z.topic_id').all() as { id: string; titulo: string; em: string }[]
}

const EM_USO = `block_id = '${BLOCO_EXTRAS}' and excluida = 0`

/** O que `este` tem e `outro` não tem igual. Um registro editado em um lado aparece nos dois, cada um com o seu. */
export function soDesteLado(este: SqliteBruto, outro: SqliteBruto): SoDeUmLado {
  const estudosDoOutro = estudosDe(outro)
  const bizusDoOutro = new Map(bizusDe(outro).map((z) => [z.id, z.em]))
  return {
    estudos: [...estudosDe(este)]
      .filter(([id, e]) => estudosDoOutro.get(id)?.conteudo !== e.conteudo)
      .map(([, e]) => e.estudo)
      .sort((x, y) => (x.em < y.em ? 1 : x.em > y.em ? -1 : 0)),
    flashcards: contar(este, outro, 'select id from arena_reviews'),
    erros: contar(este, outro, 'select id, discipline_id, topic_id, motivo, enunciado, resposta_certa, anotacao from caderno_erros'),
    bizus: bizusDe(este)
      .filter((z) => z.em > (bizusDoOutro.get(z.id) ?? ''))
      .map((z) => z.titulo),
    revisoes: contar(este, outro, 'select id, discipline_id, topic_id, scheduled_date, duration_min, status from meta_items where revisao_marcada = 1'),
    extras: contar(este, outro, `select id, nome from disciplines where ${EM_USO}`),
    extrasExcluidas: contar(este, outro, `select id from disciplines where block_id = '${BLOCO_EXTRAS}' and excluida = 1`),
    assuntosDeExtras: contar(este, outro, `select id, titulo from topics where discipline_id in (select id from disciplines where ${EM_USO})`),
    marcas: contar(este, outro, 'select id, situacao_usuario, situacao_em from topics where situacao_usuario is not null'),
    assuntosAcrescentados: contar(este, outro, `select id, titulo from topics where da_pessoa = 1 and excluido_em is null and discipline_id in (select id from disciplines where block_id <> '${BLOCO_EXTRAS}')`),
    assuntosExcluidos: contar(este, outro, 'select id from topics where excluido_em is not null')
  }
}
