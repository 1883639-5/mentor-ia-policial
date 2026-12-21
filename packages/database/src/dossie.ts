// SPEC 6.26 — o dossiê importado fica no banco do concurso; o edital embutido continua sem incidência.
import { aplicarDossie, type Dossie } from '@pf/core-engine'
import type { Banco } from './banco'
import { dossie as tabela } from './schema'
import { semear, type Edital } from './seed'

export type DossieGuardado = { dossie: Dossie; guardadoEm: string }

/** null se não há dossiê, ou se o guardado está estragado: o concurso abre sem ele. */
export function lerDossieGuardado(b: Banco): DossieGuardado | null {
  const l = b.raw.prepare('select dados_json as dados, guardado_em as em from dossie where id = 1').get() as { dados: string; em: string } | undefined
  if (!l) return null
  try {
    const dossie = JSON.parse(l.dados) as Dossie | null
    return Array.isArray(dossie?.topicos) ? { dossie, guardadoEm: l.em } : null
  } catch {
    return null
  }
}

/** Troca o dossiê do concurso. O ajuste da pessoa (`incidencia_usuario`) não muda. */
export function guardarDossie(b: Banco, edital: Edital, dossie: Dossie, agora: string): Promise<void> {
  const linha = { dadosJson: JSON.stringify(dossie), guardadoEm: agora }
  return b.transacao(async () => {
    await b.orm.insert(tabela).values({ id: 1, ...linha }).onConflictDoUpdate({ target: tabela.id, set: linha })
    await semear(b, aplicarDossie(edital, dossie))
  })
}

export function retirarDossie(b: Banco, edital: Edital): Promise<void> {
  return b.transacao(async () => {
    await b.orm.delete(tabela)
    await semear(b, edital)
  })
}
