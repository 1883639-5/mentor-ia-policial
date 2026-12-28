// O que a IA devolveu é dado de fora: só passa daqui o que tem o formato pedido (desenho de 2026-12-27, seção 5).
import type { LeituraDoEdital, LeituraDosCargos } from '@pf/core-engine'
import { z } from 'zod'

const texto = z.string()
const inteiro = z.number().int()
const numero = z.object({ valor: inteiro, pagina: inteiro, trecho: texto }).nullable()

const cargos = z.object({
  instituicao: texto,
  banca: texto,
  cargos: z.array(z.object({ nome: texto, paginasDoQuadroDeProvas: z.array(inteiro), paginasDoConteudo: z.array(inteiro), tituloDoConteudo: texto, tituloSeguinte: texto }))
})
const conteudo = z.object({
  totalDeQuestoes: numero,
  formato: texto,
  pesosDiferentes: z.object({ pagina: inteiro, trecho: texto }).nullable(),
  blocos: z.array(
    z.object({
      nome: texto,
      questoes: numero,
      materias: z.array(z.object({ nome: texto, pagina: inteiro, questoes: numero, assuntos: z.array(z.object({ numero: texto, grupo: texto, titulo: texto, pagina: inteiro })) }))
    })
  )
})

function abrir<T>(esquema: z.ZodType<T>, json: string): T | null {
  try {
    return esquema.safeParse(JSON.parse(json)).data ?? null
  } catch {
    return null // cortado no meio
  }
}

/** null: cortada ou fora do formato. */
export const abrirLeituraDosCargos = (json: string): LeituraDosCargos | null => abrir(cargos, json)
export const abrirLeituraDoEdital = (json: string): LeituraDoEdital | null => abrir(conteudo, json)
