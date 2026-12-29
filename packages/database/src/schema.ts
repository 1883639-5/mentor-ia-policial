// SPEC 7 — tabelas da Fase 1. As demais entram por migração nas fases seguintes.
import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/** SPEC 6.21 — formato de questão (o mesmo de @pf/core-engine; repetido aqui para o drizzle-kit ler o esquema sozinho) */
export const FORMATOS = ['ce', 'me'] as const

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull()
})

export const blocks = sqliteTable('blocks', {
  id: text('id').primaryKey(),
  itens: integer('itens').notNull(),
  minimoLiquido: integer('minimo_liquido')
})

/** Matérias extras: o bloco reservado, com 0 itens. É a única marca de que uma matéria é extra. */
export const BLOCO_EXTRAS = 'extras'

/** Os assuntos das extras, em SQL. Só pelo bloco: vale também num banco sem a migração que criou `excluida`. */
export const TOPICOS_DAS_EXTRAS = `select id from topics where discipline_id in (select id from disciplines where block_id = '${BLOCO_EXTRAS}')`

export const disciplines = sqliteTable(
  'disciplines',
  {
    id: text('id').primaryKey(),
    blockId: text('block_id').notNull().references(() => blocks.id),
    nome: text('nome').notNull(),
    ordem: integer('ordem').notNull(),
    itensEstimados: integer('itens_estimados').notNull(),
    nivelDeclarado: integer('nivel_declarado'),
    nivelEfetivo: integer('nivel_efetivo'),
    /** nome da pasta da disciplina nos materiais e nos flashcards (SPEC 6.9) */
    pasta: text('pasta'),
    /** extra que a pessoa excluiu, mas tem registro: fica só para o histórico, fora das listas e do plano */
    excluida: integer('excluida', { mode: 'boolean' }).notNull().default(false)
  },
  (t) => [
    check('nivel_declarado_1_4', sql`${t.nivelDeclarado} is null or ${t.nivelDeclarado} between 1 and 4`),
    check('nivel_efetivo_1_4', sql`${t.nivelEfetivo} is null or ${t.nivelEfetivo} between 1 and 4`)
  ]
)

export const INCIDENCIAS = ['alta', 'media', 'baixa'] as const
/** SPEC 6.40 (o mesmo de @pf/core-engine, repetido como os formatos) */
const SITUACOES = ['nao_iniciado', 'iniciado', 'finalizado'] as const
export const MODOS_PLANO = ['cronograma', 'ciclo'] as const
export const CONTEUDOS_PLANO = ['mentor', 'livre'] as const

export const topics = sqliteTable('topics', {
  id: text('id').primaryKey(),
  disciplineId: text('discipline_id').notNull().references(() => disciplines.id),
  ordem: integer('ordem').notNull(),
  titulo: text('titulo').notNull(),
  leiSeca: integer('lei_seca', { mode: 'boolean' }).notNull().default(false),
  conclPct: real('concl_pct').notNull().default(0),
  /** Bizu antigo, em Markdown (até a 0.5.0). Hoje o Bizu fica em `bizus` e `bizu_paginas` (SPEC 4.8). */
  bizuMd: text('bizu_md'),
  /** SPEC 6.18: incidência na prova, do dossiê importado (6.26) */
  incidencia: text('incidencia', { enum: INCIDENCIAS }),
  incidenciaFonte: text('incidencia_fonte'),
  /** ajuste do usuário; prevalece sobre `incidencia` */
  incidenciaUsuario: text('incidencia_usuario', { enum: INCIDENCIAS }),
  /** SPEC 6.40: situação marcada pela pessoa, e quando; nulas = vale a automática */
  situacaoUsuario: text('situacao_usuario', { enum: SITUACOES }),
  situacaoEm: text('situacao_em'),
  /** assunto que a pessoa acrescentou a uma matéria do edital */
  daPessoa: integer('da_pessoa', { mode: 'boolean' }).notNull().default(false),
  /** excluído pela pessoa: fora da tela, da % e do Mentor, com o histórico guardado */
  excluidoEm: text('excluido_em')
})

/** SPEC 6.26: o dossiê importado neste concurso. Uma linha só (id 1); fora de `settings`, que vai inteira para as telas. */
export const dossie = sqliteTable('dossie', {
  id: integer('id').primaryKey(),
  dadosJson: text('dados_json').notNull(),
  guardadoEm: text('guardado_em').notNull()
})

/** Subir edital: o edital que a pessoa enviou, já conferido. Uma linha só (id 1), e só no banco do concurso dela; sem linha, a vaga está vazia. */
export const concursoDaPessoa = sqliteTable('concurso_da_pessoa', {
  id: integer('id').primaryKey(),
  dadosJson: text('dados_json').notNull(),
  criadoEm: text('criado_em').notNull(),
  atualizadoEm: text('atualizado_em').notNull()
})

export const topicPrereqs = sqliteTable(
  'topic_prereqs',
  {
    topicId: text('topic_id').notNull().references(() => topics.id),
    prereqId: text('prereq_id').notNull().references(() => topics.id)
  },
  (t) => [primaryKey({ columns: [t.topicId, t.prereqId] })]
)

/** weekday: 0 = segunda … 6 = domingo */
export const availability = sqliteTable(
  'availability',
  {
    weekday: integer('weekday').primaryKey(),
    minutos: integer('minutos').notNull()
  },
  (t) => [check('weekday_0_6', sql`${t.weekday} between 0 and 6`), check('minutos_pos', sql`${t.minutos} >= 0`)]
)

export const simulados = sqliteTable('simulados', {
  id: text('id').primaryKey(),
  titulo: text('titulo').notNull(),
  data: text('data').notNull(),
  durationMin: integer('duration_min'),
  filePath: text('file_path'),
  /** 6.21: Certo ou Errado (ce) ou múltipla escolha (me); vale para todas as disciplinas do simulado */
  formato: text('formato', { enum: FORMATOS }).notNull().default('ce'),
  createdAt: text('created_at').notNull()
})

/** arena: tempo de revisão na Arena, uma linha por disciplina e dia (6.13: a Arena conta no dia estudado) */
export const SOURCES = ['cronometro', 'manual', 'simulado', 'arena'] as const
/** mesma lista de TIPOS_SESSAO do core: os tipos de atividade e o reforço */
const TIPOS_DE_SESSAO = ['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre', 'reforco'] as const
export const GABARITO_TIMINGS = ['apos_cada', 'ao_final', 'nao_consultou'] as const

/** Sessão de estudo. Com C/E/B é uma bateria; sem (todos nulos) é só tempo de estudo (ex.: Teoria no cronômetro). */
export const studySessions = sqliteTable(
  'study_sessions',
  {
    id: text('id').primaryKey(),
    source: text('source', { enum: SOURCES }).notNull(),
    disciplineId: text('discipline_id').notNull().references(() => disciplines.id),
    topicId: text('topic_id').references(() => topics.id),
    metaItemId: text('meta_item_id'),
    simuladoId: text('simulado_id').references(() => simulados.id),
    /** tipo de estudo; nulo nas sessões antigas sem card, em simulado e na Arena */
    tipo: text('tipo', { enum: TIPOS_DE_SESSAO }),
    startedAt: text('started_at').notNull(),
    diaEstudo: text('dia_estudo').notNull(),
    durationMin: integer('duration_min').notNull(),
    correct: integer('correct'),
    wrong: integer('wrong'),
    blank: integer('blank'),
    /** 6.21: formato da bateria; registros antigos e sessões só de tempo ficam 'ce' */
    formato: text('formato', { enum: FORMATOS }).notNull().default('ce'),
    reviewedBefore: integer('reviewed_before', { mode: 'boolean' }),
    gabaritoTiming: text('gabarito_timing', { enum: GABARITO_TIMINGS }),
    createdAt: text('created_at').notNull(),
    /** 6.39: anotação opcional; com intervalo, page_count é calculado */
    pageFrom: integer('page_from'),
    pageTo: integer('page_to'),
    pageCount: integer('page_count'),
    note: text('note')
  },
  (t) => [
    index('study_sessions_dia').on(t.diaEstudo),
    index('study_sessions_disciplina').on(t.disciplineId),
    check('duracao_pos', sql`${t.durationMin} >= 0`),
    check(
      'placar_valido',
      sql`(${t.correct} is null and ${t.wrong} is null and ${t.blank} is null) or (${t.correct} >= 0 and ${t.wrong} >= 0 and ${t.blank} >= 0 and ${t.correct} + ${t.wrong} + ${t.blank} > 0)`
    )
  ]
)

export const sessionErrorCauses = sqliteTable(
  'session_error_causes',
  {
    sessionId: text('session_id').notNull().references(() => studySessions.id, { onDelete: 'cascade' }),
    cause: text('cause', { enum: ['desconhecimento', 'esquecimento', 'confusao_conceitual', 'interpretacao', 'falta_atencao', 'falta_tempo'] }).notNull(),
    count: integer('count').notNull()
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.cause] }), check('count_pos', sql`${t.count} > 0`)]
)

// ---------- Fase 2: meta semanal, reforços e alertas (SPEC 6.2, 6.4–6.7) ----------

/** Um cronograma (SPEC 6.16): de `weekStart` a `fim`, inclusive, de 7 a 30 dias. */
export const weeklyMetas = sqliteTable('weekly_metas', {
  id: text('id').primaryKey(),
  weekStart: text('week_start').notNull().unique(),
  fim: text('fim').notNull().default(''),
  /** meta de segunda a domingo, de antes dos cronogramas */
  legado: integer('legado', { mode: 'boolean' }).notNull().default(false),
  geradaEm: text('gerada_em').notNull(),
  modoAtraso: integer('modo_atraso', { mode: 'boolean' }).notNull().default(false)
})

export const KINDS = ['activity', 'reinforcement', 'deepening'] as const
export const ACTIVITY_TYPES = ['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre'] as const
export const REINFORCEMENT_LEVELS = ['leve', 'medio', 'intenso'] as const
export const PRIORITY_DELAY = ['indispensavel', 'desejavel', 'dispensavel'] as const
/** nao_cumprido: ficou para trás num cronograma refeito ou encerrado (6.16) */
export const ITEM_STATUS = ['pendente', 'concluido', 'adiado', 'expirado', 'nao_cumprido'] as const

/** Itens da meta. Reforço é um item com kind = reinforcement; pode existir sem meta (meta_id nulo) até a próxima geração. */
export const metaItems = sqliteTable(
  'meta_items',
  {
    id: text('id').primaryKey(),
    metaId: text('meta_id').references(() => weeklyMetas.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: KINDS }).notNull(),
    activityType: text('activity_type', { enum: ACTIVITY_TYPES }),
    reinforcementLevel: text('reinforcement_level', { enum: REINFORCEMENT_LEVELS }),
    disciplineId: text('discipline_id').references(() => disciplines.id),
    topicId: text('topic_id').references(() => topics.id),
    durationMin: integer('duration_min').notNull(),
    scheduledDate: text('scheduled_date'),
    dayOrder: integer('day_order').notNull().default(0),
    priorityDelay: text('priority_delay', { enum: PRIORITY_DELAY }),
    status: text('status', { enum: ITEM_STATUS }).notNull().default('pendente'),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at'),
    completedAt: text('completed_at'),
    materialPath: text('material_path'),
    bizuMd: text('bizu_md'),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    tagsJson: text('tags_json'),
    origemSessionId: text('origem_session_id').references(() => studySessions.id, { onDelete: 'set null' }),
    infracao: integer('infracao', { mode: 'boolean' }).notNull().default(false),
    /** SPEC 6.15: card de continuação nasce da sobra de outro card */
    origemItemId: text('origem_item_id'),
    /** minutos já estudados neste card (registro parcial) */
    concluidoMin: integer('concluido_min'),
    /** concluído com "parei no meio": o tópico ainda não conta como visto (6.15) */
    parcial: integer('parcial', { mode: 'boolean' }).notNull().default(false),
    /** SPEC 6.17: número da volta do ciclo a que a sessão pertence (null fora do ciclo) */
    volta: integer('volta'),
    /** SPEC 6.20: cards do mesmo bloco (teoria + questões) têm o mesmo número */
    grupo: integer('grupo'),
    /** SPEC 6.23: tempo somado pelo mentor, fora do limite da semana */
    extra: integer('extra', { mode: 'boolean' }).notNull().default(false),
    /** SPEC 6.25: bloco criado por um desafio */
    desafioId: text('desafio_id'),
    /** SPEC 6.2: reforço — o que cada bateria pediu; nulo nos criados antes desta coluna */
    gatilhosJson: text('gatilhos_json'),
    /** SPEC 6.4: revisão marcada pela pessoa; não pertence a cronograma (meta_id nulo) */
    revisaoMarcada: integer('revisao_marcada', { mode: 'boolean' }).notNull().default(false),
    /** id da revisão cujo registro deu baixa nesta */
    baixaPor: text('baixa_por'),
    /** SPEC 6.16: posto ou trocado pela pessoa: Refazer cronograma não tira */
    daPessoa: integer('da_pessoa', { mode: 'boolean' }).notNull().default(false),
    /** SPEC 6.38: concluído pela baixa automática; o tipo e o tópico de antes, para desfazer */
    antesDaBaixaJson: text('antes_da_baixa_json')
  },
  (t) => [
    index('meta_items_meta').on(t.metaId),
    index('meta_items_data').on(t.scheduledDate),
    check('reforco_tem_nivel', sql`(${t.kind} = 'reinforcement') = (${t.reinforcementLevel} is not null)`),
    check('atividade_tem_tipo', sql`(${t.kind} = 'activity') = (${t.activityType} is not null)`),
    check('duracao_item_pos', sql`${t.durationMin} > 0`)
  ]
)

export const ALERT_TYPES = ['reforco_expirando', 'infracao', 'falso_dominio', 'modo_atraso', 'bloco_abaixo_minimo'] as const

export const alerts = sqliteTable(
  'alerts',
  {
    id: text('id').primaryKey(),
    tipo: text('tipo', { enum: ALERT_TYPES }).notNull(),
    refId: text('ref_id'),
    texto: text('texto').notNull(),
    createdAt: text('created_at').notNull(),
    ackAt: text('ack_at')
  },
  (t) => [index('alerts_ref').on(t.tipo, t.refId)]
)

// ---------- Desafios do Coruja (SPEC 6.25) ----------

export const DESAFIO_STATUS = ['oferta', 'aceito', 'cumprido', 'recusado', 'falhou'] as const
/** SPEC 6.25 — as vagas de desafio (as mesmas de @pf/core-engine, repetidas pelo mesmo motivo do formato) */
export const VAGAS = ['semana', 'queda', 'lendario'] as const

export const desafios = sqliteTable(
  'desafios',
  {
    id: text('id').primaryKey(),
    /** domingo da semana em que foi oferecido (segunda-feira nos anteriores à 0.10); no lendário, o dia em que abre */
    semana: text('semana').notNull(),
    /** um por vaga e por semana */
    vaga: text('vaga', { enum: VAGAS }).notNull().default('semana'),
    dadosJson: text('dados_json').notNull(),
    status: text('status', { enum: DESAFIO_STATUS }).notNull(),
    trocou: integer('trocou', { mode: 'boolean' }).notNull().default(false),
    criadoEm: text('criado_em').notNull(),
    aceitoEm: text('aceito_em'),
    /** último dia do prazo */
    terminaEm: text('termina_em'),
    encerradoEm: text('encerrado_em'),
    /** a janela do brasão já foi mostrada */
    celebradoEm: text('celebrado_em')
  },
  (t) => [uniqueIndex('desafios_vaga_semana').on(t.vaga, t.semana)]
)

// ---------- Fase 3: Falso Domínio (6.3) e Arena (6.9) ----------

export const levelChanges = sqliteTable(
  'level_changes',
  {
    id: text('id').primaryKey(),
    disciplineId: text('discipline_id').notNull().references(() => disciplines.id),
    de: integer('de').notNull(),
    para: integer('para').notNull(),
    motivo: text('motivo').notNull(),
    sessionsJson: text('sessions_json').notNull(),
    createdAt: text('created_at').notNull()
  },
  (t) => [index('level_changes_disciplina').on(t.disciplineId, t.createdAt), check('de_para_1_4', sql`${t.de} between 1 and 4 and ${t.para} between 1 and 4`)]
)

export const CARD_TIPOS = ['cebraspe', 'pergunta_resposta'] as const
export const CARD_STATUS = ['rascunho', 'ativo', 'suspenso', 'exportado_anki'] as const
export const CARD_AUTORES = ['ia', 'manual', 'importado'] as const
/** Por que o card saiu da fila (6.36). */
export const MOTIVOS_DE_SAIDA = ['suspenso', 'errado', 'desatualizado'] as const

export const arenaCards = sqliteTable(
  'arena_cards',
  {
    id: text('id').primaryKey(),
    tipo: text('tipo', { enum: CARD_TIPOS }).notNull(),
    disciplineId: text('discipline_id').notNull().references(() => disciplines.id),
    topicId: text('topic_id').references(() => topics.id),
    frente: text('frente').notNull(),
    verso: text('verso'),
    gabarito: text('gabarito', { enum: ['C', 'E'] }),
    pegadinha: text('pegadinha'),
    fundamento: text('fundamento'),
    fonteChunkId: text('fonte_chunk_id'),
    fonteTexto: text('fonte_texto'),
    status: text('status', { enum: CARD_STATUS }).notNull(),
    criadoPor: text('criado_por', { enum: CARD_AUTORES }).notNull(),
    /** arquivo de origem na importação (ex.: INFORMATICA/Redes e Internet I.csv) */
    origem: text('origem'),
    /** frente normalizada, para não importar o mesmo card duas vezes */
    chave: text('chave').notNull(),
    fsrsJson: text('fsrs_json').notNull(),
    dueAt: text('due_at').notNull(),
    /** nunca revisado: entra no limite de novos por dia */
    novo: integer('novo', { mode: 'boolean' }).notNull().default(true),
    ankiNoteId: text('anki_note_id'),
    createdAt: text('created_at').notNull(),
    saidaMotivo: text('saida_motivo', { enum: MOTIVOS_DE_SAIDA }),
    saidaNota: text('saida_nota'),
    saidaEm: text('saida_em'),
    /** a correção da pessoa vale sobre o que vier numa nova importação */
    corrigidoEm: text('corrigido_em')
  },
  (t) => [
    index('arena_cards_due').on(t.status, t.dueAt),
    index('arena_cards_chave').on(t.disciplineId, t.chave),
    check('tipo_campos', sql`(${t.tipo} = 'cebraspe' and ${t.gabarito} in ('C','E')) or (${t.tipo} = 'pergunta_resposta' and ${t.verso} is not null)`),
    check('ia_tem_fonte', sql`${t.criadoPor} <> 'ia' or ${t.fonteChunkId} is not null or ${t.fonteTexto} is not null`)
  ]
)

export const arenaReviews = sqliteTable(
  'arena_reviews',
  {
    id: text('id').primaryKey(),
    cardId: text('card_id').notNull().references(() => arenaCards.id, { onDelete: 'cascade' }),
    reviewedAt: text('reviewed_at').notNull(),
    diaEstudo: text('dia_estudo').notNull(),
    /** Certo ou Errado ou, na múltipla escolha, a letra */
    resposta: text('resposta', { enum: ['A', 'B', 'C', 'D', 'E'] }),
    rating: integer('rating').notNull(),
    elapsedMs: integer('elapsed_ms').notNull(),
    /** primeira revisão do card (conta no limite de novos do dia) */
    foiNovo: integer('foi_novo', { mode: 'boolean' }).notNull().default(false),
    /** null: pergunta e resposta, em que a própria pessoa se avalia */
    certa: integer('certa', { mode: 'boolean' }),
    /** o card saiu como errado ou desatualizado: a resposta não entra no acerto */
    foraDaConta: integer('fora_da_conta', { mode: 'boolean' }).notNull().default(false)
  },
  (t) => [index('arena_reviews_dia').on(t.diaEstudo), check('rating_1_4', sql`${t.rating} between 1 and 4`), check('elapsed_pos', sql`${t.elapsedMs} >= 0`)]
)

// ---------- Baralhos do Anki (SPEC 6.36) ----------
// O texto e as imagens do baralho ficam fora daqui: só o card já respondido, corrigido ou tirado da fila tem linha.

export const baralhos = sqliteTable('baralhos', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  importadoEm: text('importado_em').notNull()
})

export const baralhoAssuntos = sqliteTable(
  'baralho_assuntos',
  {
    id: text('id').primaryKey(),
    baralhoId: text('baralho_id').notNull().references(() => baralhos.id, { onDelete: 'cascade' }),
    ordem: integer('ordem').notNull(),
    /** os níveis do Anki: identifica o assunto entre uma importação e outra */
    caminho: text('caminho').notNull(),
    nome: text('nome').notNull(),
    disciplineId: text('discipline_id').references(() => disciplines.id, { onDelete: 'set null' }),
    /** cards no baralho, mais os vistos que saíram dele */
    total: integer('total').notNull(),
    /** a pessoa liberou sem ter registro de estudo */
    liberadoEm: text('liberado_em')
  },
  (t) => [uniqueIndex('baralho_assuntos_caminho').on(t.baralhoId, t.caminho)]
)

export const baralhoAssuntoTopicos = sqliteTable(
  'baralho_assunto_topicos',
  {
    assuntoId: text('assunto_id').notNull().references(() => baralhoAssuntos.id, { onDelete: 'cascade' }),
    topicId: text('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' })
  },
  (t) => [primaryKey({ columns: [t.assuntoId, t.topicId] })]
)

/** O que um card do baralho tem a mais que os outros. Em arena_cards, a múltipla escolha é gravada como pergunta_resposta. */
export const baralhoCards = sqliteTable(
  'baralho_cards',
  {
    cardId: text('card_id').primaryKey().references(() => arenaCards.id, { onDelete: 'cascade' }),
    baralhoId: text('baralho_id').notNull().references(() => baralhos.id, { onDelete: 'cascade' }),
    assuntoId: text('assunto_id').notNull().references(() => baralhoAssuntos.id, { onDelete: 'cascade' }),
    codigo: text('codigo').notNull(),
    tipo: text('tipo', { enum: ['cebraspe', 'multipla_escolha', 'pergunta_resposta'] }).notNull(),
    letra: text('letra', { enum: ['A', 'B', 'C', 'D', 'E'] }),
    /** as alternativas, juntas: ABCD */
    letras: text('letras').notNull().default(''),
    frenteJson: text('frente_json').notNull(),
    versoJson: text('verso_json').notNull()
  },
  (t) => [index('baralho_cards_assunto').on(t.assuntoId), index('baralho_cards_baralho').on(t.baralhoId)]
)

// ---------- Fase 4: notas de corte, materiais indexados e Caderno de Erros (SPEC 6.12, 6.14) ----------

export const cutScores = sqliteTable('cut_scores', {
  id: text('id').primaryKey(),
  ano: integer('ano').notNull(),
  cargo: text('cargo').notNull(),
  /** nota líquida de corte (C − E), cadastrada pelo usuário; o app não inventa */
  notaLiquida: real('nota_liquida').notNull(),
  obs: text('obs'),
  createdAt: text('created_at').notNull()
})

export const DOC_TIPOS = ['pdf', 'docx', 'gdoc'] as const
export const DOC_STATUS = ['ok', 'sem_texto', 'erro', 'pendente_export'] as const

export const driveDocuments = sqliteTable(
  'drive_documents',
  {
    id: text('id').primaryKey(),
    /** caminho relativo à pasta de materiais, com barras normais */
    path: text('path').notNull().unique(),
    tipo: text('tipo', { enum: DOC_TIPOS }).notNull(),
    sha256: text('sha256'),
    mtimeMs: integer('mtime_ms').notNull(),
    tamanho: integer('tamanho').notNull(),
    disciplineId: text('discipline_id').references(() => disciplines.id),
    status: text('status', { enum: DOC_STATUS }).notNull(),
    paginas: integer('paginas'),
    erro: text('erro'),
    indexadoEm: text('indexado_em').notNull()
  },
  (t) => [index('drive_documents_disciplina').on(t.disciplineId)]
)

export const driveChunks = sqliteTable(
  'drive_chunks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    documentId: text('document_id').notNull().references(() => driveDocuments.id, { onDelete: 'cascade' }),
    paginaIni: integer('pagina_ini').notNull(),
    paginaFim: integer('pagina_fim').notNull(),
    titulo: text('titulo'),
    texto: text('texto').notNull()
  },
  (t) => [index('drive_chunks_documento').on(t.documentId)]
)

export const errorNotebookEntries = sqliteTable(
  'error_notebook_entries',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id').notNull().references(() => driveDocuments.id, { onDelete: 'cascade' }),
    numero: integer('numero').notNull(),
    banca: text('banca').notNull(),
    orgao: text('orgao').notNull(),
    cargo: text('cargo').notNull(),
    ano: integer('ano').notNull(),
    enunciado: text('enunciado').notNull(),
    disciplineId: text('discipline_id').references(() => disciplines.id),
    cardId: text('card_id').references(() => arenaCards.id, { onDelete: 'set null' })
  },
  (t) => [index('error_notebook_documento').on(t.documentId)]
)

/** Por que a questão foi errada (caderno de erros do app). */
export const MOTIVOS_ERRO = ['nao_sabia', 'confundi', 'li_errado', 'falta_tempo', 'chute'] as const

/** Caderno de erros do app: cada erro anotado à mão (o `error_notebook_entries` acima é o dos .docx importados). */
export const cadernoErros = sqliteTable(
  'caderno_erros',
  {
    id: text('id').primaryKey(),
    disciplineId: text('discipline_id').notNull().references(() => disciplines.id),
    topicId: text('topic_id').references(() => topics.id, { onDelete: 'set null' }),
    motivo: text('motivo', { enum: MOTIVOS_ERRO }).notNull(),
    enunciado: text('enunciado').notNull(),
    respostaCerta: text('resposta_certa'),
    anotacao: text('anotacao'),
    createdAt: text('created_at').notNull()
  },
  (t) => [index('caderno_erros_disciplina').on(t.disciplineId), index('caderno_erros_topico').on(t.topicId), check('enunciado_nao_vazio', sql`length(trim(${t.enunciado})) > 0`)]
)

/** SPEC 4.8: um Bizu por assunto. Sem cascata: o tópico não pode sumir enquanto houver Bizu. */
export const bizus = sqliteTable('bizus', {
  topicId: text('topic_id').primaryKey().references(() => topics.id),
  editadoEm: text('editado_em').notNull()
})

export const bizuPaginas = sqliteTable(
  'bizu_paginas',
  {
    id: text('id').primaryKey(),
    topicId: text('topic_id').notNull().references(() => bizus.topicId, { onDelete: 'cascade' }),
    ordem: integer('ordem').notNull(),
    /** vazio = "Página N", pela posição */
    titulo: text('titulo').notNull().default(''),
    /** DocBizu do core-engine */
    conteudoJson: text('conteudo_json').notNull(),
    /** texto puro, para a busca */
    texto: text('texto').notNull().default('')
  },
  (t) => [index('bizu_paginas_topico').on(t.topicId, t.ordem)]
)

/** SPEC 6.16: o planejamento ativo (modo, matérias, conteúdo). Só um com ativo = true. */
export const planejamentos = sqliteTable('planejamentos', {
  id: text('id').primaryKey(),
  modo: text('modo', { enum: MODOS_PLANO }).notNull(),
  conteudo: text('conteudo', { enum: CONTEUDOS_PLANO }).notNull(),
  /** ids das disciplinas ativas (as outras ficam em espera) */
  disciplinasJson: text('disciplinas_json').notNull(),
  /** ajustes manuais da volta do ciclo: { disciplinaId: minutos } */
  voltaMinJson: text('volta_min_json'),
  /** SPEC 6.17: a ordem que a pessoa guardou para as próximas voltas; [] = desligada */
  voltaPessoaJson: text('volta_pessoa_json'),
  /** SPEC 6.16: blocos por matéria ajustados no Resumo do cronograma: { disciplinaId: blocos } */
  blocosJson: text('blocos_json'),
  voltaAtual: integer('volta_atual').notNull().default(1),
  /** SPEC 6.20: duração do bloco (min); null = blocos de 60 como antes */
  blocoMin: integer('bloco_min'),
  /** SPEC 6.20: máximo de matérias diferentes por dia; null = sem limite */
  maxMateriasDia: integer('max_materias_dia'),
  /** Matérias extras: % do tempo que vai para elas; null = 20 */
  fatiaExtras: integer('fatia_extras'),
  inicio: text('inicio').notNull(),
  ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
  criadoEm: text('criado_em').notNull()
})

// ---------- Avaliação do cronograma (SPEC 6.19); até a etapa B era quinzenal ----------

/** Retrato de um período avaliado: o texto e os números ficam como eram no dia. */
export const avaliacoes = sqliteTable('avaliacoes', {
  id: text('id').primaryKey(),
  inicio: text('inicio').notNull().unique(),
  fim: text('fim').notNull(),
  tom: text('tom', { enum: ['reconhecimento', 'ajuste', 'alerta', 'bronca'] }).notNull(),
  dadosJson: text('dados_json').notNull(),
  criadaEm: text('criada_em').notNull(),
  lidaEm: text('lida_em')
})

/** Compromissos assumidos numa avaliação; a seguinte mede o resultado de cada um. */
export const compromissos = sqliteTable('compromissos', {
  id: text('id').primaryKey(),
  avaliacaoId: text('avaliacao_id').notNull().references(() => avaliacoes.id, { onDelete: 'cascade' }),
  /** id da orientação ("al:informatica", "horas"...) */
  chave: text('chave').notNull(),
  ordem: integer('ordem').notNull(),
  compromissoJson: text('compromisso_json').notNull(),
  /** card criado pelo "Pôr na semana" */
  metaItemId: text('meta_item_id')
})
