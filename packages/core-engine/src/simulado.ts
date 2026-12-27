// SPEC 6.8 — Simulado: lançamento do placar por disciplina (sem gabarito); 6.21 — formato do simulado.
import { pontos, type Formato } from './formato'

export type LinhaPlacar = { disciplinaId: string; bloco: string; certas: number; erradas: number; brancos: number }
/** L = pontos e AL = desempenho do formato: líquido no Certo ou Errado, acerto na múltipla escolha (6.21). */
export type Agregado = { certas: number; erradas: number; brancos: number; N: number; L: number; AL: number | null }
export type ResultadoBloco = Agregado & { id: string; /** null: o edital não diz quantas questões tem o bloco */ itens: number | null; excedeu: boolean }
export type ResultadoSimulado = {
  porDisciplina: (LinhaPlacar & Agregado)[]
  porBloco: ResultadoBloco[]
  total: Agregado & { itens: number }
  erros: string[]
}

export function calcularSimulado(linhas: LinhaPlacar[], blocos: { id: string; itens: number | null }[], itensProva: number, formato: Formato = 'ce'): ResultadoSimulado {
  const agregar = (ls: { certas: number; erradas: number; brancos: number }[]): Agregado => {
    const certas = ls.reduce((a, l) => a + l.certas, 0)
    const erradas = ls.reduce((a, l) => a + l.erradas, 0)
    const brancos = ls.reduce((a, l) => a + l.brancos, 0)
    const N = certas + erradas + brancos
    const L = pontos({ certas, erradas }, formato)
    return { certas, erradas, brancos, N, L, AL: N ? L / N : null }
  }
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
    const excedeu = b.itens !== null && ag.N > b.itens
    if (excedeu) erros.push(`Bloco ${b.id} tem ${ag.N} itens lançados; o máximo é ${b.itens}.`)
    return { id: b.id, itens: b.itens, excedeu, ...ag }
  })

  const total = { itens: itensProva, ...agregar(validas) }
  if (total.N > itensProva) erros.push(`O simulado tem ${total.N} itens lançados; a prova tem ${itensProva}.`)
  if (total.N === 0) erros.push('Lance o placar de pelo menos uma disciplina.')

  return { porDisciplina, porBloco, total, erros }
}
