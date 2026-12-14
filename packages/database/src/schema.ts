// SPEC 7 — tabelas da Fase 1. As demais entram por migração nas fases seguintes.
import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull()
})

export const blocks = sqliteTable('blocks', {
  id: text('id').primaryKey(),
  itens: integer('itens').notNull(),
  minimoLiquido: integer('minimo_liquido')
})

export const disciplines = sqliteTable(
  'disciplines',
  {
    id: text('id').primaryKey(),
    blockId: text('block_id').notNull().references(() => blocks.id),
    nome: text('nome').notNull(),
    ordem: integer('ordem').notNull(),
    itensEstimados: integer('itens_estimados').notNull(),
    nivelDeclarado: integer('nivel_declarado'),
    nivelEfetivo: integer('nivel_efetivo')
  },
  (t) => [
    check('nivel_declarado_1_4', sql`${t.nivelDeclarado} is null or ${t.nivelDeclarado} between 1 and 4`),
    check('nivel_efetivo_1_4', sql`${t.nivelEfetivo} is null or ${t.nivelEfetivo} between 1 and 4`)
  ]
)

export const topics = sqliteTable('topics', {
  id: text('id').primaryKey(),
  disciplineId: text('discipline_id').notNull().references(() => disciplines.id),
  ordem: integer('ordem').notNull(),
  titulo: text('titulo').notNull(),
  leiSeca: integer('lei_seca', { mode: 'boolean' }).notNull().default(false),
  conclPct: real('concl_pct').notNull().default(0)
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
  createdAt: text('created_at').notNull()
})

export const SOURCES = ['cronometro', 'manual', 'simulado'] as const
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
    startedAt: text('started_at').notNull(),
    diaEstudo: text('dia_estudo').notNull(),
    durationMin: integer('duration_min').notNull(),
    correct: integer('correct'),
    wrong: integer('wrong'),
    blank: integer('blank'),
    reviewedBefore: integer('reviewed_before', { mode: 'boolean' }),
    gabaritoTiming: text('gabarito_timing', { enum: GABARITO_TIMINGS }),
    createdAt: text('created_at').notNull()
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

export const weeklyMetas = sqliteTable('weekly_metas', {
  id: text('id').primaryKey(),
  weekStart: text('week_start').notNull().unique(),
  geradaEm: text('gerada_em').notNull(),
  modoAtraso: integer('modo_atraso', { mode: 'boolean' }).notNull().default(false)
})

export const KINDS = ['activity', 'reinforcement', 'deepening'] as const
export const ACTIVITY_TYPES = ['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos'] as const
export const REINFORCEMENT_LEVELS = ['leve', 'medio', 'intenso'] as const
export const PRIORITY_DELAY = ['indispensavel', 'desejavel', 'dispensavel'] as const
export const ITEM_STATUS = ['pendente', 'concluido', 'adiado', 'expirado'] as const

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
    infracao: integer('infracao', { mode: 'boolean' }).notNull().default(false)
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
