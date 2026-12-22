// SPEC 4.16 — o arquivo escolhido vira o que vai ser publicado: sempre o dossiê já lido, nunca o texto bruto.
import { lerDossie, type Dossie } from '@pf/core-engine'
import type { Edital } from '@pf/database/web'
import type { ConferenciaDoDossie } from '@pf/servicos/canais'
import { conferirDossie } from '@pf/servicos/dossie'

export type Preparado = { conferencia: ConferenciaDoDossie; /** null: arquivo recusado, nada a publicar */ arquivo: string | null }

/** `publicado` é o dossiê no ar, com que o arquivo é comparado. Não grava nada. */
export function prepararPublicacao(texto: string, concurso: { id: string; edital: Edital }, publicado: Dossie | null): Preparado {
  const conferencia = conferirDossie(texto, concurso, publicado)
  const lido = lerDossie(texto, concurso.id, concurso.edital)
  return { conferencia, arquivo: lido.ok ? JSON.stringify(lido.dossie) : null }
}
