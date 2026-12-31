// Os canais entre a tela e o app: no Windows, pelo IPC (CLAUDE.md: o renderer só fala com o main por aqui); na web, pelo Worker.
import type { ResumoDaExclusao } from '@pf/database'
import type { Anotacao, AnotacaoGravada, Certeza, DocBizu, EditalDaPessoa, LeituraDosCargos, LinhaDoBackup, MudancasDoDossie, Pagina, PedidoRevisoes, TipoNoBaralho, NumerosDaFicha } from '@pf/core-engine'
import type {
  Bizu,
  FiltroBizus,
  ResumoBizu,
  PaginaBizu,
  Bloco,
  Config,
  Disciplina,
  EntradaBateria,
  EntradaSimulado,
  Alerta,
  Briefing2,
  ItemSemana,
  ReforcoCriado,
  ResumoBriefing,
  SessaoListada,
  Semana,
  SimuladoListado,
  AlteracaoCard,
  Card,
  CardFila,
  DisciplinaEdital,
  EntradaCard,
  EntradaResposta,
  FalsoDominio,
  MudancaNivel,
  ResultadoImportacao,
  TopicoEdital,
  ResultadoResposta,
  ResumoArena,
  AssuntoVisao,
  BaralhoVisao,
  Correcao,
  EstatisticaDaArena,
  Ligacao,
  MotivoSaida,
  PeriodoDaArena,
  DocumentoIndexado,
  EntradaCaderno,
  DadosErro,
  ErroCaderno,
  FiltroErros,
  ListaErros,
  MotivoErro,
  EstadoIndice,
  Favorita,
  NotaCorte,
  PainelBenchmark,
  PainelDesempenho,
  PainelErros,
  PainelJornada,
  ResultadoBusca,
  AlteracaoSessao,
  UltimaAnotacao,
  FiltroHistorico,
  ItemHistorico,
  PreviaEdicao,
  EfeitoNoCard,
  ResultadoEdicao,
  AlteracaoItem,
  Baixa,
  EdicaoDaVolta,
  NovoEstudo,
  Recusa,
  Calendario,
  CicloVisao,
  DetalheBloco,
  EntradaBloco,
  EntradaPlanejamento,
  AgendaDoBanco,
  ConfigAgenda,
  Tempo,
  Planejamento,
  PlanejamentoLido,
  DetalhesCronograma,
  DadosDoMural,
  PreviaPlanejamento,
  ResultadoBloco,
  SemanaCompleta,
  SessaoVisao,
  AvaliacaoGravada,
  AvaliacaoResumo,
  PreviaDaTroca,
  ResumoMentor,
  Perfil,
  ConquistasVisao,
  DesafiosVisao,
  DesafioVisao,
  LendarioVisao,
  PainelTipos,
  PeriodoTipos,
  ReforcoAberto,
  ExclusaoExtra
} from '@pf/database/web'
import type { CatalogoVisao } from './catalogo'
import type { OpcoesAgenda, SituacaoAgenda, NivelMentor, Avaliacao, Incidencia, ResumoConcurso, TomAvaliacao, ResultadoBateria, ResultadoSimulado, ResumoHistorico, TipoAtividade, TipoSessao, EstadoAtualizacao, VersaoListada, SituacaoTopico } from '@pf/core-engine'

export const CANAIS = {
  configLer: 'config:ler',
  configSalvar: 'config:salvar',
  editalLer: 'edital:ler',
  onboardingConcluir: 'onboarding:concluir',
  disponibilidadeLer: 'disponibilidade:ler',
  disponibilidadeSalvar: 'disponibilidade:salvar',
  tempoLer: 'tempo:ler',
  tempoSalvar: 'tempo:salvar',
  niveisSalvar: 'niveis:salvar',
  bateriaRegistrar: 'bateria:registrar',
  tempoRegistrar: 'tempo:registrar',
  revisoesMarcar: 'revisoes:marcar',
  sessaoAnotar: 'sessao:anotar',
  anotacaoUltima: 'anotacao:ultima',
  revisoesDoAssunto: 'revisoes:assunto',
  sessaoExcluir: 'sessao:excluir',
  ultimaDisciplina: 'sessao:ultima-disciplina',
  simuladoLancar: 'simulado:lancar',
  simuladoListar: 'simulado:listar',
  simuladoExcluir: 'simulado:excluir',
  briefing: 'briefing:resumo',
  backupAgora: 'backup:agora',
  escolherPasta: 'sistema:escolher-pasta',
  escolherArquivo: 'sistema:escolher-arquivo',
  abrirArquivo: 'sistema:abrir-arquivo',
  // Fase 2 — motor da mentoria
  semanaLer: 'semana:ler',
  calendarioLer: 'calendario:ler',
  metaRegerar: 'semana:regerar',
  itemMover: 'item:mover',
  itensTrocar: 'itens:trocar',
  itensTrocaveis: 'itens:trocaveis',
  itemConcluir: 'item:concluir',
  itemAdiar: 'item:adiar',
  briefingMotor: 'briefing:motor',
  alertasListar: 'alertas:listar',
  alertaCiente: 'alertas:ciente',
  dispensaveisAdiar: 'semana:adiar-dispensaveis',
  // Fase 3 — Arena, Falso Domínio, edital e Bizu
  arenaResumo: 'arena:resumo',
  arenaFila: 'arena:fila',
  arenaResponder: 'arena:responder',
  // Baralho do Anki (SPEC 6.36)
  arenaTirar: 'arena:tirar',
  arenaDevolver: 'arena:devolver',
  arenaEstatistica: 'arena:estatistica',
  cardCorrigir: 'cards:corrigir',
  baralhosLer: 'baralhos:ler',
  baralhoLigar: 'baralhos:ligar',
  baralhoLiberar: 'baralhos:liberar',
  cardsListar: 'cards:listar',
  cardCriar: 'cards:criar',
  cardEditar: 'cards:editar',
  cardStatus: 'cards:status',
  cardExcluir: 'cards:excluir',
  flashcardsImportar: 'cards:importar',
  flashcardsPasta: 'cards:pasta',
  editalProgresso: 'edital:progresso',
  mudancasNivel: 'edital:mudancas-nivel',
  bizuListar: 'bizu:listar',
  bizuExportarPdf: 'bizu:exportar-pdf',
  bizuAbrir: 'bizu:abrir',
  bizuPaginaCriar: 'bizu:pagina:criar',
  bizuPaginaSalvar: 'bizu:pagina:salvar',
  bizuPaginaDuplicar: 'bizu:pagina:duplicar',
  bizuPaginaExcluir: 'bizu:pagina:excluir',
  bizuPaginasOrdenar: 'bizu:pagina:ordenar',
  bizuAntigoDoBloco: 'bizu:bloco:antigo',
  bizuAdotarDoBloco: 'bizu:bloco:adotar',
  // Fase 4 — painéis e materiais
  painelBenchmark: 'paineis:benchmark',
  painelDesempenho: 'paineis:desempenho',
  painelErros: 'paineis:erros',
  painelJornada: 'paineis:jornada',
  painelTipos: 'paineis:tipos',
  reforcosAbertos: 'reforcos:abertos',
  notasCorteListar: 'corte:listar',
  notaCorteSalvar: 'corte:salvar',
  notaCorteExcluir: 'corte:excluir',
  favoritasListar: 'favoritas:listar',
  favoritaMarcar: 'favoritas:marcar',
  favoritaEtiquetas: 'favoritas:etiquetas',
  materiaisBuscar: 'materiais:buscar',
  materiaisEstado: 'materiais:estado-ler',
  materiaisReindexar: 'materiais:reindexar',
  cadernoListar: 'caderno:listar',
  cadernoRascunho: 'caderno:rascunho',
  // Caderno de erros do app
  errosExportarPdf: 'erros:exportar-pdf',
  errosListar: 'erros:listar',
  erroRegistrar: 'erros:registrar',
  erroEditar: 'erros:editar',
  erroExcluir: 'erros:excluir',
  // Histórico de estudos
  historicoListar: 'historico:listar',
  sessaoEditar: 'sessao:editar',
  sessaoPrever: 'sessao:prever',
  sessaoPreverEstorno: 'sessao:prever-estorno',
  // Planejamento (SPEC 6.15 a 6.18)
  planejamentoLer: 'planejamento:ler',
  planejamentoPrevia: 'planejamento:previa',
  planejamentoCriar: 'planejamento:criar',
  cronogramaDuracao: 'cronograma:duracao',
  cronogramaEncerrar: 'cronograma:encerrar',
  cicloAjustar: 'ciclo:ajustar',
  cronogramaDetalhes: 'cronograma:detalhes',
  muralLer: 'mural:ler',
  blocoRegistrar: 'bloco:registrar',
  blocoDesfazer: 'bloco:desfazer',
  blocoDetalhe: 'bloco:detalhe',
  itemEditar: 'item:editar',
  itemExcluir: 'item:excluir',
  estudoAdicionar: 'estudo:adicionar',
  voltaSalvar: 'volta:salvar',
  baixaDesfazer: 'baixa:desfazer',
  baixaRetroativaVista: 'baixa:retroativaVista',
  incidenciaDefinir: 'edital:incidencia',
  // Avaliação ao fim do cronograma (SPEC 6.19)
  mentorResumo: 'mentor:resumo',
  avaliacaoLer: 'avaliacao:ler',
  avaliacaoListar: 'avaliacao:listar',
  avaliacaoLida: 'avaliacao:lida',
  avaliacaoRefazer: 'avaliacao:refazer',
  avaliacaoPorNaSemana: 'avaliacao:por-na-semana',
  // Mentor, conquistas, desafios e perfil (SPEC 6.23 a 6.25)
  mentorEscolher: 'mentor:escolher',
  mentorPrevia: 'mentor:previa',
  conquistasConferir: 'conquistas:conferir',
  desafiosLer: 'desafios:ler',
  desafioAceitar: 'desafios:aceitar',
  desafioTrocar: 'desafios:trocar',
  desafioRecusar: 'desafios:recusar',
  desafioCelebrar: 'desafios:celebrar',
  fotoEscolher: 'perfil:foto',
  // Perfis por concurso (docs/plano-perfis.md)
  perfisLer: 'perfis:ler',
  perfilTrocar: 'perfis:trocar',
  /** Página Concurso: resumo do perfil aberto, a partir de perfil.json, edital.json, concurso.json e do dossiê importado */
  concursoLer: 'concurso:ler',
  // Dossiê do concurso (SPEC 6.26): conferir não grava
  dossieEscolher: 'dossie:escolher',
  dossieConferir: 'dossie:conferir',
  dossieGuardar: 'dossie:guardar',
  dossieRetirar: 'dossie:retirar',
  // Matérias extras: as que o edital não tem
  catalogoLer: 'extras:catalogo',
  extrasAcrescentar: 'extras:acrescentar',
  extraRenomear: 'extras:renomear',
  extraExclusao: 'extras:exclusao',
  extraExcluir: 'extras:excluir',
  assuntosAcrescentar: 'extras:assuntos',
  assuntoRenomear: 'extras:assunto-renomear',
  assuntoExcluir: 'extras:assunto-excluir',
  /** SPEC 6.40: assuntos de qualquer matéria */
  situacaoDefinir: 'edital:situacao',
  assuntoRestaurar: 'edital:assunto-restaurar',
  // Google Agenda (SPEC 6.32): o que mandar e o que ficou guardado. Quem fala com o Google é a página, na web
  agendaLer: 'agenda:ler',
  agendaGravar: 'agenda:gravar',
  // Atualizações
  atualizacaoLer: 'atualizacao:ler',
  atualizacaoProcurar: 'atualizacao:procurar',
  atualizacaoInstalar: 'atualizacao:instalar'
} as const

export type Canal = (typeof CANAIS)[keyof typeof CANAIS]
export type Tratador = (...args: unknown[]) => unknown
export type Tratadores = Partial<Record<Canal, Tratador>>

/** Dependem de janela, pasta ou arquivo: cada app atende do seu jeito. Os demais ficam em tratadores.ts. */
export const CANAIS_DO_WINDOWS = [
  CANAIS.backupAgora,
  CANAIS.escolherPasta,
  CANAIS.escolherArquivo,
  CANAIS.dossieEscolher,
  CANAIS.abrirArquivo,
  CANAIS.flashcardsImportar,
  CANAIS.flashcardsPasta,
  CANAIS.bizuExportarPdf,
  CANAIS.errosExportarPdf,
  CANAIS.fotoEscolher,
  CANAIS.materiaisBuscar,
  CANAIS.materiaisEstado,
  CANAIS.materiaisReindexar,
  CANAIS.cadernoListar,
  CANAIS.cadernoRascunho
] as const satisfies readonly Canal[]

/** Valem para o app inteiro, e não para o banco do concurso aberto. */
export const CANAIS_DO_APP = [CANAIS.perfisLer, CANAIS.concursoLer, CANAIS.perfilTrocar, CANAIS.atualizacaoLer, CANAIS.atualizacaoProcurar, CANAIS.atualizacaoInstalar] as const satisfies readonly Canal[]

/** `daPessoa`: veio de um edital que ela enviou */
export type PerfilVisao = Perfil & { diasDeEstudo: number; daPessoa?: boolean }

export type PerfisVisao = {
  ativo: string
  /** só os que já têm edital */
  disponiveis: PerfilVisao[]
  /** todas, para o aviso de app independente */
  instituicoes: string[]
}

export type AtualizacaoVisao = {
  versaoAtual: string
  estado: EstadoAtualizacao
  versoes: VersaoListada[]
}

/** 6.26: o que o arquivo escolhido mudaria no concurso aberto, ou por que ele não serve. */
export type ConferenciaDoDossie =
  | { ok: false; erros: string[] }
  | { ok: true; topicos: number; /** ids fora do edital, que ficam de fora */ semCorrespondencia: string[]; editalDiferente: boolean; mudancas: MudancasDoDossie }

export type Onboarding = {
  pastaMateriais: string
  pastaBackup: string
  regua: number
  /** 6.21: num perfil de múltipla escolha, a régua dela */
  reguaMe?: number
  niveis: Record<string, number>
  disponibilidade: number[]
}

export type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: string }

/** Canais que só a web usa, atendidos pela sessão do Worker e fora de `ApiPf`: a página escolhe o arquivo e manda o conteúdo. */
export const INTERNOS = {
  foto: 'web:foto',
  cards: 'web:cards',
  bizu: 'web:bizu-doc',
  erros: 'web:erros-doc',
  dossie: 'web:dossie',
  proprioCriar: 'web:proprio-criar',
  proprioLer: 'web:proprio-ler',
  proprioCorrigir: 'web:proprio-corrigir',
  proprioExclusao: 'web:proprio-exclusao',
  proprioExcluir: 'web:proprio-excluir',
  rascunhoLer: 'web:rascunho-ler',
  rascunhoGravar: 'web:rascunho-gravar'
} as const

/**
 * O edital que a pessoa está enviando. `paginas`: todas até a leitura do cargo; depois, só as usadas, já sem cabeçalho e
 * rodapé. Fica só neste navegador.
 */
export type Rascunho = {
  arquivo: string
  paginas: Pagina[]
  digitalizado: boolean
  cargos: LeituraDosCargos | null
  cargo: string | null
  edital: EditalDaPessoa | null
}

/**
 * Por que a leitura do edital parou. `sem-arquivo`: a página foi recarregada, e este passo precisa do PDF de novo.
 * `outro-arquivo`: o PDF escolhido de novo não é o do rascunho.
 */
export type FalhaDaLeitura =
  | 'sem-internet'
  | 'cota-do-dia'
  | 'ocupado'
  | 'incompleta'
  | 'nao-e-pdf'
  | 'com-senha'
  | 'grande'
  | 'sem-conteudo'
  | 'sem-arquivo'
  | 'outro-arquivo'
export type RespostaDaLeitura = { ok: true; valor: Rascunho } | { ok: false; falha: FalhaDaLeitura }

/** O que existe só em um dos apps. As telas leem daqui o que mostrar; nenhuma pergunta "é web?". */
export type Recursos = {
  /** Materiais, busca nos PDFs e caderno em .docx */
  materiais: boolean
  /** escolher pastas, e o backup nelas */
  pastas: boolean
  abrirArquivo: boolean
  /** procurar e instalar versão nova */
  atualizacao: boolean
  /** a tela pode fechar o app com window.close(); no navegador, isso fecharia a aba da pessoa */
  fechaJanela: boolean
  /** importar um dossiê de um arquivo (SPEC 6.26) */
  importarDossie: boolean
  /** os registros ficam também na nuvem, na conta da pessoa (SPEC 6.28) */
  nuvem: boolean
  /** mandar o cronograma para o Google Agenda (SPEC 6.32) */
  agenda?: boolean
  /** matérias que o edital não tem; só na web */
  extras?: boolean
  /** marcar a situação e acrescentar ou excluir assuntos do edital (SPEC 6.40); só na web */
  assuntos?: boolean
  /** a janela Detalhes do cronograma (SPEC 6.41); só na web */
  detalhesCronograma?: boolean
  /** criar um concurso a partir de um edital em PDF; só na web */
  outroConcurso?: boolean
  /** baixar e carregar os registros num arquivo (SPEC 6.35); só na web */
  backupEmArquivo?: boolean
  /** trazer o próprio baralho do Anki para a Arena (SPEC 6.36); só na web */
  baralhoAnki?: boolean
  /** ver o perfil de quem escolheu aparecer e trocar recados (SPEC 6.37); só na web */
  colegas?: boolean
  /** o botão Tela cheia do Bizu (SPEC 4.8); só na web */
  bizuCheia?: boolean
  /** a visão Mural do Cronograma (SPEC 6.43); só na web */
  mural?: boolean
  /** quem entrou com Google; null onde não há login */
  conta: { nome: string; email: string } | null
  /** Pessoas e Dossiês: só para o administrador, na web */
  administracao: boolean
  /** começo das chaves do localStorage */
  prefixoLocal: string
}

/** Situação dos registros na nuvem (SPEC 6.28), para a barra do topo e o cartão Conta. */
export type EstadoDaNuvem = {
  fase: 'salvo' | 'falta' | 'enviando' | 'offline' | 'recusado'
  /** último envio confirmado */
  salvoEm: string | null
  /** o lado que não ficou valendo na última escolha, do concurso aberto */
  guardada: { nome: string; alteradoEm: string; guardadaEm: string } | null
}

/** SPEC 6.35: por que um arquivo não serve como backup. */
export type MotivoDaRecusa = 'incompleto' | 'outro-arquivo' | 'versao-nova'
/** `guardadaDe`: a cópia guardada que a troca substitui (instante). */
export type LinhaDoArquivo = LinhaDoBackup & { guardadaDe: string | null }
/** `ficam`: os concursos do app que o arquivo não tem. */
export type BackupEscolhido = { recusa: MotivoDaRecusa } | { recusa: null; feitoEm: string; outraConta: boolean; linhas: LinhaDoArquivo[]; ficam: string[] }
export type BackupFeito = { nome: string; tamanho: number; feitoEm: string }
export type BackupEmArquivo = {
  /** null: a pessoa desistiu de salvar */
  baixar(): Promise<Resposta<BackupFeito | null>>
  /** Só dentro do clique: abre o seletor. null: a pessoa desistiu. */
  escolher(): Promise<Resposta<BackupEscolhido | null>>
  /** Põe na nuvem o que falta, antes de trocar. false: não deu, e nada mudou. */
  guardar(): Promise<Resposta<{ guardou: boolean }>>
  /** Os `id` das linhas do último arquivo escolhido. Dando certo, o app fecha, abre de novo e avisa. */
  carregar(ids: string[]): Promise<Resposta<null>>
}

/** SPEC 6.36: o que um .apkg tem e não entra. */
export type ForaDoBaralho = { motivo: 'sem-frente-ou-verso' | 'imagem-tapada' | 'repetido'; quantos: number }
/** `certeza`: da ligação sugerida. A que a pessoa já tinha feito vem como `boa`. */
export type AssuntoNaConferencia = { caminho: string; nome: string; cards: number; disciplinaId: string | null; topicos: string[]; certeza: Certeza }
/** O arquivo lido, antes de importar. `jaExiste`: o id do baralho que ele atualiza. */
export type Conferencia = {
  nome: string
  jaExiste: string | null
  cards: number
  porTipo: Record<TipoNoBaralho, number>
  semGabarito: number
  imagensQueFaltam: number
  fora: ForaDoBaralho[]
  assuntos: AssuntoNaConferencia[]
  bytes: number
}

/**
 * - `guardado`: na conta. Com `feitas` menor que `total`, faltam imagens aqui, que vêm quando aparecerem.
 * - `enviando`, `chegando`: a caminho da conta, ou de outro aparelho.
 * - `parado`: a internet caiu; continua sozinho.
 * - `sem-espaco`: a conta encheu antes de ele ir; está só neste aparelho.
 * - `sem-lugar`: o navegador deste aparelho não tem onde guardar o que falta.
 * - `estragado`: alguma parte não abre ou sumiu; importar o arquivo de novo conserta.
 */
export type FaseDoBaralho = 'guardado' | 'enviando' | 'chegando' | 'parado' | 'sem-espaco' | 'sem-lugar' | 'estragado'
/** De todos os concursos. `lida`: a conta já respondeu; antes disso, pode haver baralho que não aparece. `usado` e `limite`, em bytes; `feitas` e `total`, em partes. */
export type SituacaoDosBaralhos = { lida: boolean; usado: number; limite: number; baralhos: { id: string; nome: string; concurso: string; fase: FaseDoBaralho; feitas: number; total: number }[] }
export type BaralhoAnki = {
  /** Só dentro do clique: abre o seletor. null: a pessoa desistiu. */
  escolher(): Promise<Resposta<(Conferencia & { cabe: boolean; faltamMb: number }) | null>>
  /** O último escolhido. */
  importar(ligacoes: Ligacao[]): Promise<Resposta<{ id: string }>>
  /** Desistiu na conferência: solta o arquivo da memória. */
  descartar(): Promise<void>
  /** Da conta e de todos os aparelhos, com os cards e as respostas. */
  remover(id: string): Promise<Resposta<null>>
  /** `m`: a imagem no texto do card. O endereço `data:`, ou null se não deu para trazê-la. */
  imagem(baralhoId: string, m: number): Promise<string | null>
  situacao(): SituacaoDosBaralhos
  /** Devolve a função que cancela. */
  aoMudar(fn: (s: SituacaoDosBaralhos) => void): () => void
}
/** O que a pessoa escolhe mostrar em Colegas (SPEC 6.37). */
export type CartaoDeColega = { apelido: string; frase: string; comFoto: boolean; comFoco: boolean }
/** O que vai na ficha e muda sozinho; quem calcula é a tela, com o mesmo que o Perfil mostra. */
export type ConteudoDaFicha = {
  /** o apelido usado se a ficha for criada sozinha */
  nome: string
  bicho: string; foto: string | null; foco: string | null; numeros: NumerosDaFicha }
export type PerfilDeColega = Omit<ConteudoDaFicha, 'nome'> & { uid: string; apelido: string; frase: string }
/** `perfil` nulo: a conversa ficou, mas a pessoa não aparece mais. */
export type LinhaDeColega = { uid: string; perfil: PerfilDeColega | null; novo: boolean; ultimoEm: string | null; recusado: boolean }
export type RecadoVisto = { n: number; meu: boolean; texto: string; em: string }
export type ConversaAberta = {
  outro: string
  fase: 'carregando' | 'pronta' | 'sem-resposta'
  recados: RecadoVisto[]
  temAnteriores: boolean
  /** a outra pessoa não recebe recados desta */
  meRecusou: boolean
}
/** `de` nulo: são de mais de um colega. `chave` muda quando o aviso é outro. */
export type AvisoDeRecado = { chave: string; de: string | null; titulo: string; /** o recado, ou os nomes de quem escreveu */ texto: string; bicho: string; foto: string | null }
export type EstadoDeColegas = {
  /** `fora`: a pessoa não aparece, e por isso não vê ninguém */
  fase: 'carregando' | 'sem-resposta' | 'fora' | 'dentro'
  meu: CartaoDeColega | null
  /** null até a tela pedir */
  lista: LinhaDeColega[] | null
  /** conversas com recado, para dizer quantas somem ao deixar de aparecer */
  conversas: number
  /** quantas têm recado novo */
  novos: number
  aviso: AvisoDeRecado | null
  avisarNaTela: boolean
  conversa: ConversaAberta | null
}
/** Fala direto com a nuvem: nada disto passa pelo banco do concurso nem fica no aparelho. */
export type Colegas = {
  ler(): EstadoDeColegas
  aoMudar(fn: () => void): () => void
  /** O que a ficha deve ter agora. Vai para a nuvem no máximo uma vez a cada 10 minutos. */
  oferecer(c: ConteudoDaFicha): void
  carregar(): Promise<Resposta<null>>
  /** Aparecer, e também mudar o cartão. */
  salvarCartao(c: CartaoDeColega): Promise<Resposta<null>>
  deixarDeAparecer(): Promise<Resposta<null>>
  /** null: a conversa saiu da tela. */
  abrir(outro: string | null): void
  anteriores(): Promise<Resposta<null>>
  enviar(texto: string): Promise<Resposta<null>>
  tirar(n: number): Promise<Resposta<null>>
  apagarConversa(): Promise<Resposta<null>>
  recusar(outro: string, sim: boolean): Promise<Resposta<null>>
  /** O aviso chegou à tela: aqueles recados não avisam de novo neste aparelho. */
  avisoMostrado(): void
  fecharAviso(): void
  avisarNaTela(sim: boolean): void
}

/** SPEC 6.32. `sigla`: do concurso, para o nome da agenda. */
export type AgendaLida = AgendaDoBanco & { sigla: string }

/** `vencida`: o acesso de 1 hora acabou; não é erro, a agenda só fica desatualizada até o próximo clique. */
export type FalhaDaAgenda = 'janela-fechada' | 'janela-bloqueada' | 'outra-conta' | 'permissao' | 'sem-internet' | 'vencida' | 'excluida' | 'devagar' | 'outra'

export type EstadoDaAgenda = {
  situacao: SituacaoAgenda
  opcoes: OpcoesAgenda
  /** "DelogoCon · PF" */
  nome: string
  semHorario: number
  enviado: { em: string; ate: string } | null
  /** sem horários fixos: ainda há eventos de hoje em diante para tirar do Google */
  aRetirar: boolean
  /** durante um envio */
  andamento: { feitos: number; total: number } | null
  /** do último envio; `faltam` só quando ele parou no meio */
  falha: { tipo: FalhaDaAgenda; faltam: number | null; total: number | null } | null
}

/** O Google Agenda da pessoa. `ligar` e `atualizar` abrem a janela do Google: chame dentro do clique. A falha também aparece no estado. */
export type AgendaDaPessoa = {
  /** null até a primeira leitura */
  estado(): EstadoDaAgenda | null
  /** Devolve a função que cancela. */
  aoMudar(fn: (e: EstadoDaAgenda) => void): () => void
  /** Cria a agenda e manda os blocos. Também é o "Criar de novo". */
  ligar(o: OpcoesAgenda): Promise<Resposta<null>>
  atualizar(): Promise<Resposta<null>>
  opcoes(o: OpcoesAgenda): Promise<Resposta<null>>
  desligar(excluir: boolean): Promise<Resposta<null>>
}

/** O app da web como programa do computador (SPEC 4.17). */
export type EstadoDaInstalacao = { plataforma: 'computador' | 'android' | 'apple' } & (
  | { fase: 'oferecida' | 'instalada' | 'na-janela' }
  | { fase: 'sem-oferta'; navegador: 'Chrome' | 'Edge' | 'outro' }
)

/** API exposta em window.pf: pelo preload no Windows, pela ponte na web. */
/** Subir edital: a leitura do PDF e o concurso criado a partir dele. Cada passo da leitura que dá certo já fica no rascunho. */
export type ConcursoDaPessoa = {
  rascunho(): Promise<Rascunho | null>
  /** null descarta */
  guardarRascunho(r: Rascunho | null): Promise<void>
  /** Chame dentro do clique. null: cancelou. Com `de`, só devolve à memória o PDF daquele rascunho, que a página recarregada perdeu. `solto`: o arquivo que a pessoa soltou na tela, sem abrir a janela de escolha. `aoEscolher`: já há arquivo, e a leitura dele começou. */
  escolherPdf(o?: { de?: Rascunho; solto?: File; aoEscolher?(): void }): Promise<RespostaDaLeitura | null>
  /** Com um cargo só, já volta com `cargo`. null: cancelada. */
  lerCargos(r: Rascunho): Promise<RespostaDaLeitura | null>
  lerConteudo(r: Rascunho, cargo: string): Promise<RespostaDaLeitura | null>
  /** Em outra aba. Chame dentro do clique. false: o arquivo não está mais na memória. */
  abrirPdf(pagina: number): boolean
  cancelar(): void
  /** Dando certo, o app abre de novo, já no concurso criado. O que a tela anota vai em `antesDeAbrir`: depois disso, a página já saiu. */
  criar(e: EditalDaPessoa, antesDeAbrir?: (id: string) => void): Promise<Resposta<{ id: string }>>
  /** `presos`: o que já tem estudo e não pode sair do edital, com o motivo. */
  ler(): Promise<Resposta<{ edital: EditalDaPessoa; presos: Record<string, string> }>>
  corrigir(e: EditalDaPessoa): Promise<Resposta<null>>
  exclusao(): Promise<Resposta<ResumoDaExclusao>>
  /** Dando certo, o app abre de novo, em outro concurso. */
  excluir(antesDeAbrir?: () => void): Promise<Resposta<null>>
}

export type ApiPf = {
  recursos: Recursos
  /**
   * Envia o que falta, apaga os registros deste computador e volta para a tela Entrar. No Windows não há conta.
   * `saiu: false`: não deu para enviar, e nada mudou. Com `mesmoAssim`, sai sem enviar, e os registros ficam no computador.
   * `aviso`: o baralho que ainda está a caminho da conta.
   */
  contaSair(mesmoAssim?: boolean): Promise<Resposta<{ saiu: boolean; aviso?: string }>>
  /** só com `recursos.agenda` */
  agenda?: AgendaDaPessoa
  /** só com `recursos.backupEmArquivo` */
  backupEmArquivo?: BackupEmArquivo
  /** só com `recursos.baralhoAnki` */
  baralhoAnki?: BaralhoAnki
  /** só com `recursos.colegas` */
  colegas?: Colegas
  /** Só na web. Sem `recursos.outroConcurso`, não dá para ler edital novo; corrigir e excluir continuam. */
  concursoDaPessoa?: ConcursoDaPessoa
  agendaLer(endereco: string): Promise<Resposta<AgendaLida>>
  agendaGravar(m: Partial<ConfigAgenda>): Promise<Resposta<ConfigAgenda>>
  /** null onde não há o que instalar (Windows) */
  instalacaoLer(): EstadoDaInstalacao | null
  /** Devolve a função que cancela. */
  aoMudarInstalacao(fn: (e: EstadoDaInstalacao) => void): () => void
  /** Abre a janela do navegador. Chame dentro do clique. Cancelar não é erro. */
  instalar(): Promise<Resposta<null>>
  /** null onde não há nuvem */
  nuvemLer(): EstadoDaNuvem | null
  /** Devolve a função que cancela. */
  aoMudarNuvem(fn: (e: EstadoDaNuvem) => void): () => void
  /** "Tentar agora". Como terminou, quem diz é `nuvemLer`. */
  nuvemEnviar(): Promise<Resposta<null>>
  /** Troca a cópia atual com a guardada. Dando certo, o app fecha e abre de novo. */
  nuvemVoltarCopia(): Promise<Resposta<null>>
  perfisLer(): Promise<Resposta<PerfisVisao>>
  concursoLer(): Promise<Resposta<ResumoConcurso>>
  /** Só no Windows; null se a pessoa cancelar. */
  dossieEscolher(): Promise<Resposta<{ nome: string; texto: string } | null>>
  dossieConferir(texto: string): Promise<Resposta<ConferenciaDoDossie>>
  dossieGuardar(texto: string): Promise<Resposta<null>>
  dossieRetirar(): Promise<Resposta<null>>
  atualizacaoLer(): Promise<Resposta<AtualizacaoVisao>>
  atualizacaoProcurar(): Promise<Resposta<null>>
  /** Faz o backup, fecha o app, instala a versão baixada e abre de novo. */
  atualizacaoInstalar(): Promise<Resposta<null>>
  /** Fecha o banco atual, abre o do outro perfil e recarrega a janela. */
  perfilTrocar(id: string): Promise<Resposta<null>>
  configLer(): Promise<Resposta<Config>>
  configSalvar(parcial: Partial<Config>): Promise<Resposta<Config>>
  editalLer(): Promise<Resposta<{ blocos: Bloco[]; disciplinas: Disciplina[] }>>
  onboardingConcluir(dados: Onboarding): Promise<Resposta<Config>>
  disponibilidadeLer(): Promise<Resposta<number[]>>
  /** desliga os horários fixos */
  disponibilidadeSalvar(minutos: number[]): Promise<Resposta<null>>
  /** 6.31: os minutos de cada dia e, com horários fixos, as faixas (0 = segunda) */
  tempoLer(): Promise<Resposta<Tempo>>
  /** `semHorario`: blocos por fazer que não cabem nas faixas novas, de hoje até o fim do cronograma */
  tempoSalvar(t: Tempo): Promise<Resposta<{ semHorario: number }>>
  niveisSalvar(niveis: Record<string, number>): Promise<Resposta<null>>
  /** Com `metaItemId`, a bateria também conclui o card do calendário (Questões e Teste). */
  bateriaRegistrar(e: EntradaBateria & { metaItemId?: string | null; blocoId?: string | null; teoriaMin?: number }): Promise<Resposta<{ id: string; baixa: Baixa | null; resultado: ResultadoBateria; reforco: ReforcoCriado | null; falsoDominio: FalsoDominio | null; blocoErro?: string }>>
  tempoRegistrar(e: { disciplinaId: string; topicoId?: string | null; duracaoMin: number; iniciadaEm: string; source?: 'cronometro' | 'manual'; tipo?: TipoSessao; revisoes?: PedidoRevisoes; blocoId?: string | null }): Promise<Resposta<{ id: string; baixa: Baixa | null }>>
  sessaoExcluir(id: string): Promise<Resposta<null>>
  ultimaDisciplina(): Promise<Resposta<string | null>>
  simuladoLancar(e: EntradaSimulado): Promise<Resposta<{ id: string; resultado: ResultadoSimulado; reforcos: ReforcoCriado[] }>>
  simuladoListar(): Promise<Resposta<SimuladoListado[]>>
  simuladoExcluir(id: string): Promise<Resposta<null>>
  briefing(): Promise<Resposta<ResumoBriefing>>
  backupAgora(): Promise<Resposta<{ arquivo: string }>>
  escolherPasta(titulo: string): Promise<Resposta<string | null>>
  escolherArquivo(titulo: string): Promise<Resposta<string | null>>
  abrirArquivo(caminho: string): Promise<Resposta<null>>
  semanaLer(): Promise<Resposta<SemanaCompleta>>
  /** SPEC 4.4: os dias de `de` a `ate` (até 42), com o que foi feito e o que está programado */
  calendarioLer(de: string, ate: string): Promise<Resposta<Calendario>>
  metaRegerar(): Promise<Resposta<SemanaCompleta>>
  /** data null devolve o item para a bandeja. Recusa com a mensagem da trava didática. */
  itemMover(id: string, data: string | null, ordem: number, confirmado?: boolean): Promise<Resposta<{ ok: true } | Recusa>>
  /** 6.31: dois blocos do mesmo dia trocam de horário */
  itensTrocar(id: string, comId: string): Promise<Resposta<{ ok: true } | { ok: false; mensagem: string }>>
  /** 6.31: os cards com que cabe trocar este de horário */
  itensTrocaveis(id: string): Promise<Resposta<string[]>>
  itemConcluir(id: string, concluido: boolean): Promise<Resposta<null>>
  itemAdiar(id: string): Promise<Resposta<null>>
  briefingMotor(): Promise<Resposta<Briefing2>>
  alertasListar(): Promise<Resposta<Alerta[]>>
  alertaCiente(id: string): Promise<Resposta<null>>
  dispensaveisAdiar(): Promise<Resposta<number>>
  arenaResumo(): Promise<Resposta<ResumoArena>>
  arenaFila(): Promise<Resposta<CardFila[]>>
  arenaResponder(e: EntradaResposta): Promise<Resposta<ResultadoResposta>>
  /** SPEC 6.36: suspenso, errado ou desatualizado; a anotação tem até 500 caracteres */
  arenaTirar(cardId: string, s: { motivo: MotivoSaida; nota?: string }): Promise<Resposta<null>>
  arenaDevolver(cardId: string): Promise<Resposta<null>>
  /** null: tudo */
  arenaEstatistica(periodo: PeriodoDaArena): Promise<Resposta<EstatisticaDaArena>>
  cardCorrigir(cardId: string, c: Correcao): Promise<Resposta<null>>
  /** os do concurso aberto, inclusive o que perdeu o pacote */
  baralhosLer(): Promise<Resposta<BaralhoVisao[]>>
  baralhoLigar(assuntoId: string, l: Omit<Ligacao, 'caminho'>): Promise<Resposta<null>>
  baralhoLiberar(assuntoId: string): Promise<Resposta<null>>
  cardsListar(f: { status?: Card['status']; disciplinaId?: string; busca?: string }): Promise<Resposta<Card[]>>
  /** Card criado na tela é sempre manual. */
  cardCriar(e: Omit<EntradaCard, 'criadoPor'>): Promise<Resposta<{ id: string }>>
  cardEditar(id: string, alt: AlteracaoCard): Promise<Resposta<null>>
  cardStatus(id: string, status: 'ativo' | 'suspenso'): Promise<Resposta<null>>
  cardExcluir(id: string): Promise<Resposta<null>>
  /** `disciplinaId`: a matéria dos CSVs escolhidos. Só a web usa; o Windows lê as pastas e ignora o argumento. */
  flashcardsImportar(disciplinaId?: string | null): Promise<Resposta<{ pasta: string; resultados: ResultadoImportacao[] }>>
  flashcardsPasta(): Promise<Resposta<string | null>>
  editalProgresso(): Promise<Resposta<DisciplinaEdital[]>>
  mudancasNivel(): Promise<Resposta<MudancaNivel[]>>
  /** SPEC 4.8: um Bizu por assunto. Sem páginas = ainda não existe. */
  bizuListar(filtro: FiltroBizus): Promise<Resposta<ResumoBizu[]>>
  bizuExportarPdf(topicoId: string, opcoes: OpcoesExportarBizu): Promise<Resposta<{ arquivo: string }>>
  bizuAbrir(topicoId: string): Promise<Resposta<Bizu>>
  bizuPaginaCriar(topicoId: string, d: { titulo?: string }): Promise<Resposta<{ id: string }>>
  bizuPaginaSalvar(id: string, d: { titulo: string; conteudo: DocBizu }): Promise<Resposta<null>>
  bizuPaginaDuplicar(id: string): Promise<Resposta<{ id: string }>>
  bizuPaginaExcluir(id: string): Promise<Resposta<null>>
  bizuPaginasOrdenar(topicoId: string, ids: string[]): Promise<Resposta<null>>
  /** Texto antigo (Markdown) de um bloco sem assunto, à espera de um. */
  bizuAntigoDoBloco(metaItemId: string): Promise<Resposta<string>>
  bizuAdotarDoBloco(metaItemId: string, topicoId: string): Promise<Resposta<null>>
  painelBenchmark(): Promise<Resposta<PainelBenchmark>>
  /** 6.21: sem formato, o padrão do perfil */
  painelDesempenho(formato?: 'ce' | 'me'): Promise<Resposta<PainelDesempenho>>
  painelErros(): Promise<Resposta<PainelErros>>
  painelJornada(): Promise<Resposta<PainelJornada>>
  painelTipos(periodo: PeriodoTipos): Promise<Resposta<PainelTipos>>
  /** Reforços que ainda podem receber tempo, o que vence primeiro na frente. */
  reforcosAbertos(): Promise<Resposta<ReforcoAberto[]>>
  notasCorteListar(): Promise<Resposta<NotaCorte[]>>
  notaCorteSalvar(e: { ano: number; cargo: string; notaLiquida: number; obs?: string | null }): Promise<Resposta<{ id: string }>>
  notaCorteExcluir(id: string): Promise<Resposta<null>>
  favoritasListar(etiqueta?: string): Promise<Resposta<Favorita[]>>
  favoritaMarcar(metaItemId: string, favorita: boolean): Promise<Resposta<null>>
  favoritaEtiquetas(metaItemId: string, etiquetas: string[]): Promise<Resposta<string[]>>
  materiaisBuscar(texto: string, disciplinaId?: string): Promise<Resposta<{ resultados: ResultadoBusca[]; total: number; documentos: number; ms: number }>>
  materiaisEstado(): Promise<Resposta<{ indice: EstadoIndice; indexador: EstadoIndexador }>>
  materiaisReindexar(): Promise<Resposta<EstadoIndexador>>
  cadernoListar(disciplinaId?: string): Promise<Resposta<EntradaCaderno[]>>
  cadernoRascunho(entradaId: string): Promise<Resposta<{ cardId: string }>>
  errosListar(f: FiltroErros): Promise<Resposta<ListaErros>>
  /** `topicoId` null = a matéria inteira. */
  errosExportarPdf(disciplinaId: string, topicoId: string | null): Promise<Resposta<{ arquivo: string }>>
  erroRegistrar(d: DadosErro): Promise<Resposta<{ id: string }>>
  erroEditar(id: string, d: DadosErro): Promise<Resposta<null>>
  erroExcluir(id: string): Promise<Resposta<null>>
  historicoListar(f: FiltroHistorico): Promise<Resposta<{ itens: ItemHistorico[]; resumo: ResumoHistorico }>>
  /** Edita bateria ou tempo; devolve o que foi desfeito e o que foi gerado de novo. */
  sessaoEditar(id: string, alt: AlteracaoSessao): Promise<Resposta<ResultadoEdicao>>
  sessaoPrever(id: string, alt: AlteracaoSessao): Promise<Resposta<PreviaEdicao>>
  /** o que acontece com o card da sessão (6.15); `duracaoMin` nula = excluir */
  sessaoPreverEstorno(id: string, duracaoMin: number | null): Promise<Resposta<{ efeito: EfeitoNoCard; revisoes: number }>>
  /** 6.4: marcar depois de gravar (cronômetro) e as datas já marcadas do assunto */
  revisoesMarcar(e: { sessaoId: string; topicoId?: string | null; pedido: PedidoRevisoes }): Promise<Resposta<{ marcadas: number }>>
  /** 6.39: troca as páginas e a observação de um estudo gravado */
  /** `topicoId`: o assunto escolhido junto; vai para o estudo se ele não tem um. */
  sessaoAnotar(sessaoId: string, anotacao: Anotacao, topicoId?: string | null): Promise<Resposta<AnotacaoGravada>>
  anotacaoUltima(disciplinaId: string, topicoId: string | null): Promise<Resposta<UltimaAnotacao | null>>
  revisoesDoAssunto(disciplinaId: string, topicoId: string | null): Promise<Resposta<string[]>>
  planejamentoLer(): Promise<Resposta<PlanejamentoLido>>
  planejamentoPrevia(e: EntradaPlanejamento): Promise<Resposta<PreviaPlanejamento>>
  planejamentoCriar(e: EntradaPlanejamento): Promise<Resposta<Planejamento>>
  /** 6.16: dias do próximo cronograma (7 a 30); o atual não muda */
  cronogramaDuracao(dias: number): Promise<Resposta<void>>
  /** encerra o cronograma em curso e começa outro hoje, com `dias` dias */
  cronogramaEncerrar(dias: number): Promise<Resposta<SemanaCompleta>>
  /** 6.41: o cronograma atual, para consulta; só lê. */
  cronogramaDetalhes(): Promise<Resposta<DetalhesCronograma>>
  /** os cards do Mural (SPEC 6.43) */
  muralLer(): Promise<Resposta<DadosDoMural>>
  /** Minutos por matéria na volta do ciclo; refaz as sessões pendentes. */
  cicloAjustar(voltaMin: Record<string, number>): Promise<Resposta<null>>
  blocoRegistrar(e: EntradaBloco): Promise<Resposta<ResultadoBloco>>
  blocoDesfazer(itemId: string): Promise<Resposta<null>>
  blocoDetalhe(itemId: string): Promise<Resposta<DetalheBloco>>
  itemEditar(id: string, alt: AlteracaoItem): Promise<Resposta<{ ok: true } | Recusa>>
  itemExcluir(id: string): Promise<Resposta<null>>
  /** SPEC 6.16 e 6.17: um estudo da pessoa, num dia, na bandeja ou na volta */
  estudoAdicionar(e: NovoEstudo): Promise<Resposta<{ ok: true; id: string } | Recusa>>
  voltaSalvar(e: EdicaoDaVolta): Promise<Resposta<{ ok: true; voltaFechada: boolean } | { ok: false; mensagem: string }>>
  /** SPEC 6.38: "Não era esse": o estudo fica avulso e o bloco volta a aberto */
  baixaDesfazer(sessaoIds: string[]): Promise<Resposta<null>>
  baixaRetroativaVista(): Promise<Resposta<null>>
  /** null volta a valer a incidência do dossiê. */
  incidenciaDefinir(topicoId: string, nivel: Incidencia | null): Promise<Resposta<null>>
  /** As telas das matérias extras só aparecem com `recursos.extras`. */
  catalogoLer(): Promise<Resposta<CatalogoVisao>>
  /** `fonte`: o concurso de onde copiar os assuntos; null = sem assuntos. Todas ou nenhuma; devolve os ids, na ordem. */
  extrasAcrescentar(lista: { nome: string; nivel: number; fonte: string | null }[]): Promise<Resposta<string[]>>
  extraRenomear(id: string, nome: string): Promise<Resposta<null>>
  /** o que sai e o que fica, para a janela de confirmação */
  extraExclusao(id: string): Promise<Resposta<ExclusaoExtra>>
  extraExcluir(id: string): Promise<Resposta<{ blocos: number }>>
  /** um assunto por linha */
  assuntosAcrescentar(disciplinaId: string, texto: string): Promise<Resposta<{ entraram: number; repetidos: number }>>
  assuntoRenomear(topicoId: string, titulo: string): Promise<Resposta<null>>
  assuntoExcluir(topicoId: string): Promise<Resposta<{ guardado: boolean }>>
  situacaoDefinir(topicoId: string, situacao: SituacaoTopico): Promise<Resposta<null>>
  assuntoRestaurar(topicoId: string): Promise<Resposta<null>>
  mentorResumo(): Promise<Resposta<ResumoMentor>>
  /** 6.23: agora, ou quando o planejamento atual terminar; o nível atual desfaz a troca marcada. */
  mentorEscolher(nivel: NivelMentor, quando: 'agora' | 'fim'): Promise<Resposta<Config>>
  /** O que muda ao trocar agora; não grava nada. */
  mentorPrevia(nivel: NivelMentor): Promise<Resposta<PreviaDaTroca>>
  /** Somam todos os concursos; `novas` vem preenchido uma única vez. */
  conquistasConferir(): Promise<Resposta<ConquistasVisao>>
  desafiosLer(): Promise<Resposta<DesafiosVisao>>
  desafioAceitar(id: string): Promise<Resposta<null>>
  desafioTrocar(id: string): Promise<Resposta<null>>
  desafioRecusar(id: string): Promise<Resposta<null>>
  desafioCelebrar(id: string): Promise<Resposta<null>>
  /** Abre a escolha de imagem; a foto fica só neste computador. */
  fotoEscolher(): Promise<Resposta<Config>>
  /** sem id, a mais recente */
  avaliacaoLer(id?: string): Promise<Resposta<AvaliacaoGravada | null>>
  avaliacaoListar(): Promise<Resposta<AvaliacaoResumo[]>>
  avaliacaoLida(id: string): Promise<Resposta<null>>
  avaliacaoRefazer(id: string): Promise<Resposta<null>>
  avaliacaoPorNaSemana(id: string, chave: string): Promise<Resposta<{ itemId: string; criado: boolean }>>
  /** Progresso da indexação dos materiais (utility process). Devolve a função que cancela. */
  aoMudarMateriais(fn: (e: EstadoIndexador) => void): () => void
  /** Chamado quando o motor muda algo (prazo, meta, alerta). Devolve a função que cancela. */
  aoMudarMotor(fn: () => void): () => void
  /** A atualização mudou de fase ou avançou no download. */
  aoMudarAtualizacao(fn: () => void): () => void
  /** Ajusta a moldura nativa da janela ao tema. */
  temaMudou(tema: 'escuro' | 'claro'): void
}

export type EstadoIndexador = {
  rodando: boolean
  progresso: { fase: 'varrendo' | 'indexando' | 'pronto'; feitos: number; total: number; atual?: string } | null
  ultimoResumo: { documentos: number; novos: number; atualizados: number; removidos: number; semTexto: number; erros: number; pendentesExport: number; ms: number } | null
  erro: string | null
}

export type {
  CatalogoVisao,
  ExclusaoExtra,
  ResumoDaExclusao,
  ConfigAgenda,
  OpcoesAgenda,
  SituacaoAgenda,
  NivelMentor,
  ConquistasVisao,
  DesafiosVisao,
  DesafioVisao,
  LendarioVisao,
  Bizu,
  FiltroBizus,
  ResumoBizu,
  PaginaBizu,
  AlteracaoCard,
  Card,
  CardFila,
  DisciplinaEdital,
  EntradaCard,
  EntradaResposta,
  FalsoDominio,
  MudancaNivel,
  ResultadoImportacao,
  ResultadoResposta,
  ResumoArena,
  AssuntoVisao,
  BaralhoVisao,
  Correcao,
  EstatisticaDaArena,
  Ligacao,
  MotivoSaida,
  PeriodoDaArena,
  TopicoEdital,
  DocumentoIndexado,
  EntradaCaderno,
  DadosErro,
  ErroCaderno,
  FiltroErros,
  ListaErros,
  MotivoErro,
  EstadoIndice,
  Favorita,
  NotaCorte,
  PainelBenchmark,
  PainelDesempenho,
  PainelErros,
  PainelJornada,
  PainelTipos,
  PeriodoTipos,
  ReforcoAberto,
  TipoSessao,
  ResultadoBusca,
  AlteracaoSessao,
  UltimaAnotacao,
  FiltroHistorico,
  ItemHistorico,
  PreviaEdicao,
  EfeitoNoCard,
  ResultadoEdicao,
  ResumoHistorico,
  AlteracaoItem,
  Baixa,
  EdicaoDaVolta,
  NovoEstudo,
  Recusa,
  Calendario,
  CicloVisao,
  DetalheBloco,
  EntradaBloco,
  EntradaPlanejamento,
  Tempo,
  Incidencia,
  Planejamento,
  PlanejamentoLido,
  DetalhesCronograma,
  DadosDoMural,
  PreviaPlanejamento,
  ResultadoBloco,
  SemanaCompleta,
  SessaoVisao,
  TipoAtividade,
  Avaliacao,
  AvaliacaoGravada,
  AvaliacaoResumo,
  PreviaDaTroca,
  ResumoMentor,
  TomAvaliacao,
  Alerta, Briefing2, ItemSemana, ReforcoCriado, Semana, Bloco, Config, Disciplina, EntradaBateria, EntradaSimulado, ResumoBriefing, SessaoListada, SimuladoListado, ResultadoBateria, ResultadoSimulado }

/** SPEC 4.8: o que vai no PDF do Bizu. */
export type OpcoesExportarBizu = { paginas: string[]; folhaNova: boolean }
