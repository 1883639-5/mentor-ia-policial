// Rótulos que mudam com o concurso (docs/plano-perfis.md, Etapa 2). Sem React: o que varia vem do perfil.json.
import type { Perfil } from '@pf/database'

export const NOME_DO_APP = 'Mentor-IA Policial'

/** "I · Gerais e Direitos" quando o perfil dá nome ao bloco; senão "Bloco I". */
export const nomeDoBloco = (p: Perfil, id: string): string => (p.blocos?.[id] ? `${id} · ${p.blocos[id]}` : `Bloco ${id}`)

export const exemploDeSimulado = (p: Perfil): string => `Ex.: Simulado 4 · ${p.cargo} ${p.sigla}`

export const nomeDaCalculadora = (p: Perfil): string => `Calculadora ${p.banca ?? 'de nota líquida'}`
