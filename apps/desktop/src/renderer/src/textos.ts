// Rótulos que mudam com o concurso (docs/plano-perfis.md, Etapa 2). Sem React: o que varia vem do perfil.json.
import type { Perfil } from '@pf/database'

export const NOME_DO_APP = 'Mentor-IA Policial'

/** "I · Gerais e Direitos" quando o perfil dá nome ao bloco; senão "Bloco I". */
export const nomeDoBloco = (p: Perfil, id: string): string => (p.blocos?.[id] ? `${id} · ${p.blocos[id]}` : `Bloco ${id}`)

export const exemploDeSimulado = (p: Perfil): string => `Ex.: Simulado 4 · ${p.cargo} ${p.sigla}`

/** Banca dona da nota líquida (Certo ou Errado): só a de um perfil de Certo ou Errado. FGV e AOCP não descontam erro. */
export const bancaDoCertoOuErrado = (p: Perfil): string | null => (p.formato === 'ce' ? p.banca : null)

export const nomeDaCalculadora = (p: Perfil): string => `Calculadora ${bancaDoCertoOuErrado(p) ?? 'de nota líquida'}`
