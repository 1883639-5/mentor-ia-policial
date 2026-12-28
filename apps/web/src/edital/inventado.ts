// O edital inventado dos testes e das fumaças. Fica sem importar nada: a fumaça lê este arquivo direto pelo Node, para montar o PDF.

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

/** Escritas no texto do PDF de teste, fazem a leitura dar errado. */
export const COTA_ESGOTADA = '[teste: cota do dia]'
export const SEMPRE_CORTADA = '[teste: resposta cortada]'
