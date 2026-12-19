// Caderno de erros do app (prévia docs/design/previas/caderno-cronometro): cada erro anotado à mão, por matéria e tópico.
// Não confundir com os Cadernos de Erros em .docx de Materiais (SPEC 6.14, `error_notebook_entries`).
import type { Banco } from './conexao'
import { uuidv7 } from './ids'
import { MOTIVOS_ERRO } from './schema'

export { MOTIVOS_ERRO }

export type MotivoErro = (typeof MOTIVOS_ERRO)[number]

export type DadosErro = {
  disciplinaId: string
  topicoId?: string | null
  motivo: MotivoErro
  enunciado: string
  respostaCerta?: string | null
  anotacao?: string | null
}

export type ErroCaderno = {
  id: string
  disciplinaId: string
  disciplina: string
  topicoId: string | null
  topico: string | null
  motivo: MotivoErro
  enunciado: string
  respostaCerta: string | null
  anotacao: string | null
  criadoEm: string
}

export type FiltroErros = { disciplinaId?: string; topicoId?: string; motivo?: MotivoErro; ordem?: 'recentes' | 'antigos' }

export type ListaErros = {
  itens: ErroCaderno[]
  total: number
  /** registrados nos 7 dias antes de `agora` (com o filtro aplicado) */
  ultimos7Dias: number
  /** contagem por motivo com o filtro de matéria e tópico, sem o de motivo */
  porMotivo: Record<MotivoErro, number>
}

const LIMITE_TEXTO = 4000
const limpo = (s: string | null | undefined): string | null => {
  const t = (s ?? '').trim()
  return t ? t.slice(0, LIMITE_TEXTO) : null
}

function validar(b: Banco, d: DadosErro): { disciplinaId: string; topicoId: string | null; motivo: MotivoErro; enunciado: string; respostaCerta: string | null; anotacao: string | null } {
  if (!MOTIVOS_ERRO.includes(d.motivo)) throw new Error('Motivo do erro inválido.')
  const enunciado = limpo(d.enunciado)
  if (!enunciado) throw new Error('Escreva o enunciado (ou um resumo) da questão.')
  if (!b.raw.prepare('select 1 from disciplines where id = ?').get(d.disciplinaId)) throw new Error('Matéria não encontrada.')
  const topicoId = d.topicoId || null
  if (topicoId && !b.raw.prepare('select 1 from topics where id = ? and discipline_id = ?').get(topicoId, d.disciplinaId)) throw new Error('Esse tópico não é da matéria escolhida.')
  return { disciplinaId: d.disciplinaId, topicoId, motivo: d.motivo, enunciado, respostaCerta: limpo(d.respostaCerta), anotacao: limpo(d.anotacao) }
}

export async function registrarErro(b: Banco, d: DadosErro, agora: string): Promise<{ id: string }> {
  const v = validar(b, d)
  const id = uuidv7(Date.parse(agora))
  b.raw
    .prepare('insert into caderno_erros (id, discipline_id, topic_id, motivo, enunciado, resposta_certa, anotacao, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, v.disciplinaId, v.topicoId, v.motivo, v.enunciado, v.respostaCerta, v.anotacao, agora)
  return { id }
}

export async function editarErro(b: Banco, id: string, d: DadosErro): Promise<void> {
  const v = validar(b, d)
  const r = b.raw
    .prepare('update caderno_erros set discipline_id = ?, topic_id = ?, motivo = ?, enunciado = ?, resposta_certa = ?, anotacao = ? where id = ?')
    .run(v.disciplinaId, v.topicoId, v.motivo, v.enunciado, v.respostaCerta, v.anotacao, id)
  if (r.changes === 0) throw new Error('Erro não encontrado no caderno.')
}

export async function excluirErro(b: Banco, id: string): Promise<void> {
  const r = b.raw.prepare('delete from caderno_erros where id = ?').run(id)
  if (r.changes === 0) throw new Error('Erro não encontrado no caderno.')
}

export async function listarErros(b: Banco, f: FiltroErros, agora: string): Promise<ListaErros> {
  const onde: string[] = []
  const args: string[] = []
  if (f.disciplinaId) onde.push('e.discipline_id = ?'), args.push(f.disciplinaId)
  if (f.topicoId) onde.push('e.topic_id = ?'), args.push(f.topicoId)
  const base = onde.length ? `where ${onde.join(' and ')}` : ''

  const porMotivo = Object.fromEntries(MOTIVOS_ERRO.map((m) => [m, 0])) as Record<MotivoErro, number>
  for (const r of b.raw.prepare(`select motivo, count(*) as n from caderno_erros e ${base} group by motivo`).all(...args) as { motivo: MotivoErro; n: number }[]) porMotivo[r.motivo] = r.n

  if (f.motivo) onde.push('e.motivo = ?'), args.push(f.motivo)
  const where = onde.length ? `where ${onde.join(' and ')}` : ''
  const itens = b.raw
    .prepare(
      `select e.id, e.discipline_id as disciplinaId, d.nome as disciplina, e.topic_id as topicoId, t.titulo as topico, e.motivo, e.enunciado,
              e.resposta_certa as respostaCerta, e.anotacao, e.created_at as criadoEm
       from caderno_erros e join disciplines d on d.id = e.discipline_id left join topics t on t.id = e.topic_id
       ${where} order by e.created_at ${f.ordem === 'antigos' ? 'asc' : 'desc'}, e.id ${f.ordem === 'antigos' ? 'asc' : 'desc'}`
    )
    .all(...args) as ErroCaderno[]
  const corte = new Date(Date.parse(agora) - 7 * 86_400_000).toISOString()
  return { itens: itens.map((e) => ({ ...e })), total: itens.length, ultimos7Dias: itens.filter((e) => e.criadoEm >= corte).length, porMotivo }
}

export type ErrosPorAssunto = {
  materia: string
  /** na ordem do edital; o grupo sem assunto (`null`) vem por último */
  grupos: { assunto: string | null; erros: ErroCaderno[] }[]
}

/** Os erros de uma matéria (ou de um assunto dela), separados por assunto, para o PDF. */
export async function errosPorAssunto(b: Banco, disciplinaId: string, topicoId?: string | null): Promise<ErrosPorAssunto> {
  const { itens } = await listarErros(b, { disciplinaId, ...(topicoId && { topicoId }) }, new Date(0).toISOString())
  if (!itens.length) throw new Error('Nenhum erro anotado para exportar.')
  const ordem = new Map((b.raw.prepare('select id, ordem from topics where discipline_id = ?').all(disciplinaId) as { id: string; ordem: number }[]).map((t) => [t.id, t.ordem]))
  const grupos = new Map<string | null, ErroCaderno[]>()
  for (const e of itens) grupos.set(e.topicoId, [...(grupos.get(e.topicoId) ?? []), e])
  const posicao = (id: string | null) => (id === null ? Number.POSITIVE_INFINITY : (ordem.get(id) ?? 0))
  return {
    materia: itens[0]!.disciplina,
    grupos: [...grupos].sort(([x], [y]) => posicao(x) - posicao(y)).map(([, erros]) => ({ assunto: erros[0]!.topico, erros }))
  }
}
