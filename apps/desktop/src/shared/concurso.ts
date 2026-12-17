// data/perfis/<id>/concurso.json (docs/plano-perfis.md, Etapa 4): o que o edital diz fora da lista de matérias.
// Toda entrada traz a fonte (documento e página); sem fonte, o arquivo é recusado e nada é mostrado.
import { z } from 'zod'
import type { ComplementoDoConcurso } from '@pf/core-engine'

const texto = z.string().trim().min(1)

/** AAAA-MM-DD que existe no calendário (recusa 2026-02-30). */
const dataDeCalendario = z.string().refine((s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}, 'data inválida (use AAAA-MM-DD)')

const complemento = z.object({
  etapas: z.array(z.object({ nome: texto, descricao: texto.optional(), fonte: texto })).optional(),
  datas: z.array(z.object({ rotulo: texto, data: dataDeCalendario, fonte: texto })).optional(),
  observacoes: z.array(z.object({ texto, fonte: texto })).optional()
})

/** Lê o conteúdo já convertido de um concurso.json. Lança se faltar fonte ou a data não existir. */
export function lerComplemento(json: unknown): ComplementoDoConcurso {
  return complemento.parse(json)
}
