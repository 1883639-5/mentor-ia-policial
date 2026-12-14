// SPEC 6.8 — Simulado: lançamento do placar por disciplina (sem gabarito).

export type LinhaPlacar = { disciplinaId: string; bloco: string; certas: number; erradas: number; brancos: number }
export type Agregado = { certas: number; erradas: number; brancos: number; N: number; L: number; AL: number | null }
export type ResultadoBloco = Agregado & { id: string; itens: number; excedeu: boolean }
export type ResultadoSimulado = {
  porDisciplina: (LinhaPlacar & Agregado)[]
  porBloco: ResultadoBloco[]
  total: Agregado & { itens: number }
  erros: string[]
}

function agregar(linhas: { certas: number; erradas: number; brancos: number }[]): Agregado {
  const certas = linhas.reduce((a, l) => a + l.certas, 0)
  const erradas = linhas.reduce((a, l) => a + l.erradas, 0)
  const brancos = linhas.reduce((a, l) => a + l.brancos, 0)
  const N = certas + erradas + brancos
  return { certas, erradas, brancos, N, L: certas - erradas, AL: N ? (certas - erradas) / N : null }
}

export function calcularSimulado(linhas: LinhaPlacar[], blocos: { id: string; itens: number }[], itensProva: number): ResultadoSimulado {
  const erros: string[] = []
  for (const l of linhas) {
    for (const v of [l.certas, l.erradas, l.brancos]) {
      if (!Number.isInteger(v) || v < 0) {
        erros.push(`Valores inválidos em ${l.disciplinaId}: use números inteiros a partir de zero.`)
        break
      }
    }
  }

  const validas = linhas.filter((l) => l.certas + l.erradas + l.brancos > 0)
  const porDisciplina = validas.map((l) => ({ ...l, ...agregar([l]) }))

  const porBloco = blocos.map((b) => {
    const ag = agregar(validas.filter((l) => l.bloco === b.id))
    const excedeu = ag.N > b.itens
    if (excedeu) erros.push(`Bloco ${b.id} tem ${ag.N} itens lançados; o máximo é ${b.itens}.`)
    return { id: b.id, itens: b.itens, excedeu, ...ag }
  })

  const total = { itens: itensProva, ...agregar(validas) }
  if (total.N > itensProva) erros.push(`O simulado tem ${total.N} itens lançados; a prova tem ${itensProva}.`)
  if (total.N === 0) erros.push('Lance o placar de pelo menos uma disciplina.')

  return { porDisciplina, porBloco, total, erros }
}
