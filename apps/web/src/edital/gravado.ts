// Respostas gravadas de um edital inventado: o Firebase não tem emulador para a IA. Só no modo emulador; não vai para o pacote de produção.
import type { CargoLido, LeituraDoEdital, LeituraDosCargos, MateriaLida } from '@pf/core-engine'
import { ErroDoMotor, type Motor } from './leitor'
import { SO_ESTAS } from './pedidos'

/** O texto do PDF de teste, página por página. A fumaça monta o PDF com ele. */
export const EDITAL_INVENTADO = [
  `ESTADO INVENTADO
POLÍCIA CIENTÍFICA DO ESTADO INVENTADO
EDITAL Nº 1, DE CONCURSO PÚBLICO
O concurso será organizado pelo Instituto Inventado de Seleção.
Cargos: Perito Criminal e Escrivão de Laboratório.`,
  `ESTADO INVENTADO
DAS PROVAS
A prova objetiva terá 60 questões de múltipla escolha, para todos os cargos.
Conhecimentos Básicos: 20 questões. Conhecimentos Específicos: 40 questões.`,
  `ESTADO INVENTADO
DAS INSCRIÇÕES
As inscrições serão feitas somente pela internet, no endereço do organizador, e valem para um cargo só.`,
  `ESTADO INVENTADO
CARGO 1: PERITO CRIMINAL
CONHECIMENTOS BÁSICOS
LÍNGUA PORTUGUESA: 1 Compreensão de textos. 2 Ortografia oficial. 3 Pontuação.
NOÇÕES DE DIREITO PENAL: 1 Crimes contra a pessoa. 2 Crimes contra o patrimônio.
CONHECIMENTOS ESPECÍFICOS
CRIMINALÍSTICA: 1 Local de crime. 1.1 Isolamento e preservação. 1.2 Cadeia de custódia. 2 Balística forense.`,
  `ESTADO INVENTADO
CARGO 2: ESCRIVÃO DE LABORATÓRIO
CONHECIMENTOS BÁSICOS
LÍNGUA PORTUGUESA: 1 Compreensão de textos. 2 Redação oficial.
CONHECIMENTOS ESPECÍFICOS
ARQUIVOLOGIA: 1 Gestão de documentos. 2 Tabela de temporalidade.`
]

const cargo = (nome: string, pagina: number, tituloDoConteudo: string, tituloSeguinte: string): CargoLido => ({
  nome,
  paginasDoQuadroDeProvas: [2],
  paginasDoConteudo: [pagina],
  tituloDoConteudo,
  tituloSeguinte
})
export const CARGOS_GRAVADOS: LeituraDosCargos = {
  instituicao: 'Polícia Científica do Estado Inventado',
  banca: 'Instituto Inventado de Seleção',
  cargos: [
    cargo('Perito Criminal', 4, 'CARGO 1: PERITO CRIMINAL', 'CARGO 2: ESCRIVÃO DE LABORATÓRIO'),
    cargo('Escrivão de Laboratório', 5, 'CARGO 2: ESCRIVÃO DE LABORATÓRIO', '')
  ]
}

const materia = (pagina: number, nome: string, assuntos: [numero: string, titulo: string, grupo?: string][]): MateriaLida => ({
  nome,
  pagina,
  questoes: null,
  assuntos: assuntos.map(([numero, titulo, grupo = '']) => ({ numero, grupo, titulo, pagina }))
})
const conteudo = (basicos: MateriaLida[], especificos: MateriaLida[]): LeituraDoEdital => ({
  totalDeQuestoes: { valor: 60, pagina: 2, trecho: 'A prova objetiva terá 60 questões de múltipla escolha' },
  formato: 'Múltipla escolha',
  pesosDiferentes: null,
  blocos: [
    { nome: 'Conhecimentos Básicos', questoes: { valor: 20, pagina: 2, trecho: 'Conhecimentos Básicos: 20 questões' }, materias: basicos },
    { nome: 'Conhecimentos Específicos', questoes: { valor: 40, pagina: 2, trecho: 'Conhecimentos Específicos: 40 questões' }, materias: especificos }
  ]
})
export const CONTEUDOS_GRAVADOS: Record<string, LeituraDoEdital> = {
  'Perito Criminal': conteudo(
    [
      materia(4, 'LÍNGUA PORTUGUESA', [['1', 'Compreensão de textos'], ['2', 'Ortografia oficial'], ['3', 'Pontuação']]),
      materia(4, 'NOÇÕES DE DIREITO PENAL', [['1', 'Crimes contra a pessoa'], ['2', 'Crimes contra o patrimônio']])
    ],
    [materia(4, 'CRIMINALÍSTICA', [['1.1', 'Isolamento e preservação', 'Local de crime'], ['1.2', 'Cadeia de custódia', 'Local de crime'], ['2', 'Balística forense']])]
  ),
  'Escrivão de Laboratório': conteudo(
    [materia(5, 'LÍNGUA PORTUGUESA', [['1', 'Compreensão de textos'], ['2', 'Redação oficial']])],
    [materia(5, 'ARQUIVOLOGIA', [['1', 'Gestão de documentos'], ['2', 'Tabela de temporalidade']])]
  )
}

/** Escritas no texto do PDF de teste, fazem a leitura dar errado. */
export const COTA_ESGOTADA = '[teste: cota do dia]'
export const SEMPRE_CORTADA = '[teste: resposta cortada]'

export function motorGravado(esperarMs = 300): Motor {
  return {
    async pedir({ instrucao, texto = '' }) {
      await new Promise((ok) => setTimeout(ok, esperarMs))
      if (texto.includes(COTA_ESGOTADA)) throw new ErroDoMotor('cota-do-dia')
      const quem = Object.keys(CONTEUDOS_GRAVADOS).find((nome) => instrucao.includes(`o cargo "${nome}"`))
      let resposta: LeituraDosCargos | LeituraDoEdital = quem ? CONTEUDOS_GRAVADOS[quem]! : CARGOS_GRAVADOS
      if (quem && instrucao.includes(SO_ESTAS)) {
        const pedidas = instrucao.slice(instrucao.indexOf(SO_ESTAS))
        const l = CONTEUDOS_GRAVADOS[quem]!
        resposta = { ...l, blocos: l.blocos.map((b) => ({ ...b, materias: b.materias.filter((m) => pedidas.includes(m.nome)) })) }
      }
      const json = JSON.stringify(resposta)
      return texto.includes(SEMPRE_CORTADA) ? { texto: json.slice(0, json.length / 2), terminou: false } : { texto: json, terminou: true }
    }
  }
}
