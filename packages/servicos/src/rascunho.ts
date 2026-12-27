// O edital da pessoa e o rascunho dele chegam da página ou do armazém do navegador: o formato é conferido aqui.
import { LIMITES_EDITAL, type EditalDaPessoa } from '@pf/core-engine'
import { z } from 'zod'
import type { Rascunho } from './canais'

const texto = z.string().max(100_000)
const situacao = z.enum(['confere', 'conferir', 'pessoa'])
const pagina = z.number().int().min(1)
const numero = z.object({ valor: z.number().nullable(), pagina: pagina.nullable(), situacao })

const assunto = z.object({
  id: z.string().regex(/^a\d{1,6}$/),
  titulo: texto,
  pagina: pagina.nullable(),
  leiSeca: z.boolean(),
  situacao,
  motivo: z.enum(['nao-achei', 'cortado']).optional()
})
const materia = z.object({
  id: z.string().regex(/^m\d{1,6}$/),
  nome: texto,
  questoes: numero,
  situacao,
  assuntos: z.array(assunto),
  sobras: z.array(z.object({ texto, pagina, ignorada: z.boolean() }))
})
const bloco = z.object({ id: z.string().regex(/^[IVXLC]{1,8}$/), nome: texto, questoes: numero, materias: z.array(materia) })

const edital = z
  .object({
    cargo: texto,
    instituicao: texto,
    banca: texto.nullable(),
    formato: z.enum(['ce', 'me']).nullable(),
    total: numero,
    pesos: z.object({ pagina, trecho: texto }).nullable(),
    blocos: z.array(bloco),
    proximo: z.number().int().min(1)
  })
  .refine((e) => {
    const materias = e.blocos.flatMap((b) => b.materias)
    const ids = [...e.blocos.map((b) => b.id), ...materias.flatMap((m) => [m.id, ...m.assuntos.map((a) => a.id)])]
    return new Set(ids).size === ids.length && materias.every((m) => [m.id, ...m.assuntos.map((a) => a.id)].every((id) => Number(id.slice(1)) < e.proximo))
  })

const rascunho = z.object({
  arquivo: texto,
  paginas: z.array(z.object({ numero: pagina, texto: z.string() })).max(LIMITES_EDITAL.paginas),
  digitalizado: z.boolean(),
  cargos: z
    .object({
      instituicao: texto,
      banca: texto,
      cargos: z.array(z.object({ nome: texto, paginasDoQuadroDeProvas: z.array(z.number()), paginasDoConteudo: z.array(z.number()), tituloDoConteudo: texto, tituloSeguinte: texto }))
    })
    .nullable(),
  cargo: texto.nullable(),
  edital: edital.nullable()
})

export function conferirEditalDaPessoa(v: unknown): EditalDaPessoa {
  const r = edital.safeParse(v)
  if (!r.success) throw new Error('Não consegui ler este edital. Recarregue a página e tente de novo.')
  return r.data
}

/** null: não é um rascunho deste app. */
export function abrirRascunho(v: unknown): Rascunho | null {
  const r = rascunho.safeParse(v)
  return r.success ? r.data : null
}
