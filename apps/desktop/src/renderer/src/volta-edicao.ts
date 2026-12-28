// SPEC 6.17 — a lista da janela "Editar volta" e a posição de um card nela, sem React, para testar.
import type { CicloVisao, EdicaoDaVolta } from '../../shared/canais'

type Editavel = EdicaoDaVolta['sessoes'][number]

export const pendentesDaVolta = (c: CicloVisao): CicloVisao['sessoes'] => c.sessoes.filter((s) => !s.feita)

export function mudarDeLugar<T>(lista: T[], de: number, para: number): T[] {
  if (para < 0 || para >= lista.length) return lista
  const nova = [...lista]
  nova.splice(para, 0, ...nova.splice(de, 1))
  return nova
}

/** Sem `repetir`, a escolha de usar a ordem nas próximas voltas não muda. */
export function edicaoDaVolta(c: CicloVisao, lista: Editavel[], repetir?: boolean): EdicaoDaVolta {
  const ficam = new Set(lista.flatMap((s) => s.ids))
  return {
    volta: c.volta,
    sessoes: lista.map(({ ids, disciplinaId, minutos }) => ({ ids, disciplinaId, minutos })),
    excluidos: pendentesDaVolta(c)
      .flatMap((s) => s.ids)
      .filter((id) => !ficam.has(id)),
    ...(repetir === undefined ? {} : { repetir })
  }
}

export function vizinhasDaSessao(c: CicloVisao, itemId: string): { numero: number; total: number; posicao: number; faltam: number; texto: string } | null {
  const faltam = pendentesDaVolta(c)
  const posicao = faltam.findIndex((s) => s.ids.includes(itemId))
  if (posicao < 0) return null
  const antes = faltam[posicao - 1]
  const depois = faltam[posicao + 1]
  const texto = `${antes ? `Depois de ${antes.disciplina}` : 'Primeira das que faltam'}, ${depois ? `antes de ${depois.disciplina}` : 'no fim da volta'}.`
  return { numero: c.sessoes.indexOf(faltam[posicao]!) + 1, total: c.sessoes.length, posicao, faltam: faltam.length, texto }
}
