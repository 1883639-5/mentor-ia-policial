// Matérias extras (desenho de 2026-12-26): o que a janela lista e o que o Resumo avisa. Sem React.
import { chaveDoNome, type Partes } from '@pf/core-engine'
import type { CatalogoVisao } from '../../../../shared/canais'
import { percentuais, type Conta } from '../../divisao-tempo'

export type Fontes = CatalogoVisao[number]['materias'][number]['fontes']
export type LinhaDaBusca = { nome: string; fora: 'já está no seu edital' | 'já acrescentada' | null; fontes: Fontes }

export type Busca = {
  /** fora do catálogo: as marcadas agora e, quando procuradas, as que já são extras */
  digitadas: LinhaDaBusca[]
  areas: { nome: string; materias: LinhaDaBusca[] }[]
  /** o nome a oferecer em "Adicionar …"; null quando não cabe oferecer */
  oferecer: string | null
  /** o digitado é uma matéria do edital que o catálogo chama de outro jeito (ou não tem): o nome dela */
  noEdital: string | null
}

/** `extras`: os nomes já acrescentados. `digitadas`: os nomes marcados que não são do catálogo. `edital`: os das matérias do edital. */
export function buscarMaterias(catalogo: CatalogoVisao, busca: string, extras: string[], digitadas: string[], edital: string[] = []): Busca {
  const q = chaveDoNome(busca)
  const casa = (nome: string) => chaveDoNome(nome).includes(q)
  const acrescentadas = new Set(extras.map(chaveDoNome))
  const doCatalogo = new Set(catalogo.flatMap((a) => a.materias.map((m) => chaveDoNome(m.nome))))
  const fora = [
    ...digitadas.filter(casa).map((nome): LinhaDaBusca => ({ nome, fora: null, fontes: [] })),
    ...(q ? extras.filter((n) => casa(n) && !doCatalogo.has(chaveDoNome(n))) : []).map((nome): LinhaDaBusca => ({ nome, fora: 'já acrescentada', fontes: [] }))
  ]
  const areas = catalogo.flatMap((a) => {
    const materias = a.materias
      .filter((m) => casa(m.nome))
      .map((m): LinhaDaBusca => ({ nome: m.nome, fora: m.noEdital ? 'já está no seu edital' : acrescentadas.has(chaveDoNome(m.nome)) ? 'já acrescentada' : null, fontes: m.fontes }))
    return materias.length ? [{ nome: a.nome, materias }] : []
  })
  const existe = doCatalogo.has(q) || acrescentadas.has(q) || digitadas.some((n) => chaveDoNome(n) === q)
  const noEdital = doCatalogo.has(q) ? null : (edital.find((n) => chaveDoNome(n) === q) ?? null)
  return { digitadas: fora, areas, oferecer: q.length > 1 && !existe && !noEdital ? busca.replace(/\s+/g, ' ').trim() : null, noEdital }
}

/**
 * "Você pediu N% para as extras…": o resultado anda em blocos inteiros (ou meias horas) e pode não dar o pedido.
 * Nada a dizer quando a pessoa já ajustou alguma linha, ou quando o plano é só de um dos dois grupos.
 */
export function avisoDaFatia(conta: Conta, partes: Partes, fatia: number): string | null {
  const extras = conta.linhas.filter((l) => l.extra)
  if (partes.ajustadas.length || !extras.length || extras.length === conta.linhas.length) return null
  const pcts = percentuais(conta, partes)
  const ficou = extras.reduce((a, l) => a + pcts[l.id]!, 0)
  if (ficou === fatia) return null
  return `Você pediu ${fatia}% para as extras. ${conta.modo === 'ciclo' ? 'O ciclo anda de meia em meia hora' : 'O cronograma anda em blocos inteiros'}, e ficaram ${ficou}%.`
}
