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
