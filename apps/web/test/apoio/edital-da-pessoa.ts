import type { EditalDaPessoa } from '@pf/core-engine'
import type { Rascunho } from '@pf/servicos'

const num = (valor: number | null) => ({ valor, pagina: null, situacao: 'confere' as const })

/** Um edital inventado, já conferido: m1 (a2, a3) e m4 (a5), 60 questões. */
export function editalDaPessoa(cargo = 'Perito Criminal'): EditalDaPessoa {
  const materia = (id: string, nome: string, assuntos: [string, string][]) => ({
    id,
    nome,
    questoes: num(null),
    situacao: 'confere' as const,
    sobras: [],
    assuntos: assuntos.map(([a, titulo]) => ({ id: a, titulo, pagina: 2, leiSeca: false, situacao: 'confere' as const }))
  })
  return {
    cargo,
    instituicao: 'Polícia Científica',
    banca: 'Banca Inventada',
    formato: 'me',
    total: num(60),
    pesos: null,
    blocos: [
      {
        id: 'I',
        nome: '',
        questoes: num(null),
        materias: [
          materia('m1', 'Criminalística', [
            ['a2', 'Local de crime'],
            ['a3', 'Balística forense']
          ]),
          materia('m4', 'Direito Penal', [['a5', 'Crimes contra a pessoa']])
        ]
      }
    ],
    proximo: 6
  }
}

export const rascunhoPronto = (cargo?: string): Rascunho => ({
  arquivo: 'edital.pdf',
  paginas: [{ numero: 2, texto: 'CRIMINALÍSTICA: 1 Local de crime.' }],
  digitalizado: false,
  cargos: { instituicao: 'Polícia Científica', banca: 'Banca Inventada', cargos: [] },
  cargo: 'Perito Criminal',
  edital: editalDaPessoa(cargo)
})
