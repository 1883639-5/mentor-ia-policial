// SPEC 5 — o edital é dado. O seed é idempotente: atualiza nomes e itens sem apagar níveis nem sessões.
import { sql } from 'drizzle-orm'
import type { Banco } from './conexao'
import { availability, blocks, disciplines, settings, topics } from './schema'

export type Edital = {
  versao: string
  itensProva: number
  duracaoMin: number
  blocos: { id: string; itens: number; minimoLiquido: number | null }[]
  disciplinas: { id: string; nome: string; bloco: string; itensEstimados: number; pasta?: string }[]
  topicos: { id: string; disciplina: string; titulo: string; leiSeca?: boolean }[]
}

export const CONFIG_PADRAO = {
  editalVersao: '',
  itensProva: 120,
  pastaMateriais: '',
  pastaBackup: '',
  regua: 0.6,
  tema: 'escuro' as 'escuro' | 'claro',
  barraRecolhida: false,
  onboardingConcluido: false,
  ultimoBackupEm: '' as string,
  backupsMantidos: 14,
  // SPEC 6 — parâmetros das regras
  reguaFalsoDominio: 0.7,
  nMinBateria: 10,
  nMinSimuladoDisciplina: 8,
  arenaMinDia: 15,
  pesoAlto: 0.2,
  /** dia (AAAA-MM-DD) em que o onboarding foi concluído; conta as semanas de uso */
  inicioUso: '',
  /** dia da última notificação do Briefing das 8h */
  ultimaNotificacaoBriefing: '',
  /** pasta dos CSVs de flashcards (SPEC 6.9); vazio = <materiais>/A - EXTRA/Flashcards */
  pastaFlashcards: ''
}
export type Config = typeof CONFIG_PADRAO

export async function aplicarSeed(b: Banco, edital: Edital): Promise<void> {
  await b.transacao(async () => {
    for (const bl of edital.blocos) {
      await b.orm
        .insert(blocks)
        .values({ id: bl.id, itens: bl.itens, minimoLiquido: bl.minimoLiquido })
        .onConflictDoUpdate({ target: blocks.id, set: { itens: bl.itens, minimoLiquido: bl.minimoLiquido } })
    }
    for (const [ordem, d] of edital.disciplinas.entries()) {
      await b.orm
        .insert(disciplines)
        .values({ id: d.id, blockId: d.bloco, nome: d.nome, ordem, itensEstimados: d.itensEstimados, pasta: d.pasta ?? null })
        .onConflictDoUpdate({ target: disciplines.id, set: { blockId: d.bloco, nome: d.nome, ordem, itensEstimados: d.itensEstimados, pasta: d.pasta ?? null } })
    }
    for (const [ordem, t] of edital.topicos.entries()) {
      await b.orm
        .insert(topics)
        .values({ id: t.id, disciplineId: t.disciplina, ordem, titulo: t.titulo, leiSeca: t.leiSeca ?? false })
        .onConflictDoUpdate({ target: topics.id, set: { disciplineId: t.disciplina, ordem, titulo: t.titulo, leiSeca: t.leiSeca ?? false } })
    }
    for (let weekday = 0; weekday < 7; weekday++) {
      await b.orm.insert(availability).values({ weekday, minutos: 0 }).onConflictDoNothing()
    }
    for (const [key, valor] of Object.entries(CONFIG_PADRAO)) {
      await b.orm.insert(settings).values({ key, valueJson: JSON.stringify(valor) }).onConflictDoNothing()
    }
    await b.orm
      .insert(settings)
      .values([
        { key: 'editalVersao', valueJson: JSON.stringify(edital.versao) },
        { key: 'itensProva', valueJson: JSON.stringify(edital.itensProva) }
      ])
      .onConflictDoUpdate({ target: settings.key, set: { valueJson: sql`excluded.value_json` } })
  })
}
