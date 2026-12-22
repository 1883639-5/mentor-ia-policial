// SPEC 6.26 — a conferência do dossiê antes de gravar: o Windows chama pelo canal, e a web, pela administração.
import { compararDossies, lerDossie, type Dossie } from '@pf/core-engine'
import type { Edital } from '@pf/database/web'
import type { ConferenciaDoDossie } from './canais'

/** `guardado` é o dossiê em uso, com que o arquivo é comparado. Não grava nada. */
export function conferirDossie(texto: string, concurso: { id: string; edital: Edital }, guardado: Dossie | null): ConferenciaDoDossie {
  const r = lerDossie(texto, concurso.id, concurso.edital)
  if (!r.ok) return r
  const { dossie, semCorrespondencia, editalDiferente } = r
  return { ok: true, topicos: dossie.topicos.length, semCorrespondencia, editalDiferente, mudancas: compararDossies(guardado, dossie, concurso.edital) }
}
