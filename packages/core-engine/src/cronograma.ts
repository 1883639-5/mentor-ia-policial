// SPEC 6.4, 6.16 e 6.20 — cronograma de 7 a 30 dias: matéria em sequência no dia.
import type { KindItem } from './parametros'

export type ItemDeMateria = { disciplinaId: string | null; kind: KindItem }

/**
 * Cards de uma matéria em sequência: primeiro as matérias com reforço, na ordem em que os reforços chegam; depois as
 * outras, pela primeira aparição. Dentro da matéria, os reforços na frente. Sem matéria (aprofundamento) fica no fim.
 */
export function agruparPorMateria<T extends ItemDeMateria>(itens: T[]): T[] {
  const reforcos = itens.filter((i) => i.kind === 'reinforcement')
  const materias = new Set([...reforcos, ...itens].flatMap((i) => (i.disciplinaId ? [i.disciplinaId] : [])))
  return [
    ...[...materias].flatMap((m) => [...reforcos.filter((i) => i.disciplinaId === m), ...itens.filter((i) => i.disciplinaId === m && i.kind !== 'reinforcement')]),
    ...itens.filter((i) => !i.disciplinaId)
  ]
}

/**
 * O dia com o item na posição pedida (contada sem ele), já agrupado por matéria. Fora do grupo da própria matéria, o
 * card que chega de outro dia vai para o fim do grupo, e o que já era do dia leva a matéria inteira.
 */
export function reordenarDia<T extends ItemDeMateria & { id: string }>(dia: T[], item: T, ordem: number): T[] {
  const resto = dia.filter((x) => x.id !== item.id)
  const pos = Math.max(0, Math.min(ordem, resto.length))
  const daMateria = item.disciplinaId ? resto.flatMap((x, i) => (x.disciplinaId === item.disciplinaId ? [i] : [])) : []
  const inserir = (lista: T[], em: number, novos: T[]) => [...lista.slice(0, em), ...novos, ...lista.slice(em)]
  const noGrupo = daMateria.length === 0 || (pos >= daMateria[0]! && pos <= daMateria.at(-1)! + 1)
  if (noGrupo) return agruparPorMateria(inserir(resto, pos, [item]))
  if (!dia.some((x) => x.id === item.id)) return agruparPorMateria(inserir(resto, daMateria.at(-1)! + 1, [item]))
  const outras = resto.filter((x) => x.disciplinaId !== item.disciplinaId)
  const em = resto.slice(0, pos).filter((x) => x.disciplinaId !== item.disciplinaId).length
  return agruparPorMateria(inserir(outras, em, dia.filter((x) => x.disciplinaId === item.disciplinaId)))
}
