// Os textos do backup em arquivo (SPEC 6.35). Sem React, para testar à parte.
import type { LinhaDoBackup, ResumoDoBackup } from '@pf/core-engine'
import type { MotivoDaRecusa } from '../../shared/canais'
import { dataBR } from './formato'
import { dataDaCopia } from './nuvem-textos'

const contar = (n: number, um: string, varios: string): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

function juntar(itens: string[]): string {
  return itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`
}

/** `hoje`: AAAA-MM-DD. O ano só aparece quando não é o de hoje. */
export function estudoAte({ dias, questoes, ate }: ResumoDoBackup, hoje: string): { dias: string; resto: string } {
  if (ate === null) return { dias: 'Nenhum estudo registrado', resto: '' }
  const dia = ate === hoje ? 'hoje' : ate.slice(0, 4) === hoje.slice(0, 4) ? dataBR(ate).slice(0, 5) : dataBR(ate)
  return { dias: contar(dias, 'dia de estudo', 'dias de estudo'), resto: `${contar(questoes, 'questão', 'questões')}, até ${dia}` }
}

export const tamanhoEmMB = (bytes: number): string => `${Math.max(0.1, bytes / 1_048_576).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`

export const botaoDeCarregar = (n: number): string => (n === 0 ? 'Marque um concurso' : `Carregar ${contar(n, 'concurso', 'concursos')}`)

export function avisoDaSubstituicao(linhas: { nome: string; guardadaDe: string }[]): string | null {
  const [primeira] = linhas
  if (!primeira) return null
  if (linhas.length === 1) return `${primeira.nome} já tem uma cópia guardada, de ${dataDaCopia(primeira.guardadaDe).dia}. Ela será substituída.`
  return `${juntar(linhas.map((l) => `${l.nome} (de ${dataDaCopia(l.guardadaDe).dia})`))} já têm uma cópia guardada. Elas serão substituídas.`
}

export function ficamComoEstao(nomes: string[]): string | null {
  if (!nomes.length) return null
  return nomes.length === 1 ? `${nomes[0]} não está no arquivo e fica como está.` : `${juntar(nomes)} não estão no arquivo e ficam como estão.`
}

export const MOTIVOS: Record<NonNullable<LinhaDoBackup['motivo']>, string> = {
  'sem-vaga': 'Você já tem 5 concursos seus. Exclua um para carregar este.',
  desconhecido: 'Este concurso não existe mais no app.'
}

export const RECUSAS: Record<MotivoDaRecusa, { titulo: string; texto: string }> = {
  incompleto: { titulo: 'Este arquivo está incompleto', texto: 'Ele pode ter sido cortado ao baixar ou ao copiar. Nada foi trocado.' },
  'outro-arquivo': { titulo: 'Este arquivo não é um backup do DelogoCon', texto: 'O nome dele costuma começar com “DelogoCon-backup”. Nada foi trocado.' },
  'versao-nova': { titulo: 'Este backup é de uma versão mais nova do app', texto: 'Recarregue a página para atualizar e escolha o arquivo de novo.' }
}
