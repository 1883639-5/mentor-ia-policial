// SPEC 5 — o edital é dado. O seed é idempotente: atualiza nomes e itens sem apagar níveis nem sessões.
import { sql } from 'drizzle-orm'
import { DIAS_CRONOGRAMA, type BichoAvatar, type Horarios } from '@pf/core-engine'
import type { ConfigAgenda } from './agenda'
import type { Banco } from './conexao'
import { availability, BLOCO_EXTRAS, blocks, disciplines, settings, topics } from './schema'

export type Edital = {
  versao: string
  itensProva: number
  duracaoMin: number
  blocos: { id: string; itens: number; minimoLiquido: number | null }[]
  disciplinas: { id: string; nome: string; bloco: string; itensEstimados: number; pasta?: string }[]
  topicos: { id: string; disciplina: string; numero?: string; titulo: string; leiSeca?: boolean; incidencia?: 'alta' | 'media' | 'baixa'; incidenciaFonte?: string }[]
  /** o que o edital da pessoa informa; sem isto, a prova é completa, como nos concursos do app */
  prova?: { total: boolean; porBloco: boolean }
}

export const CONFIG_PADRAO = {
  editalVersao: '',
  itensProva: 120,
  /** Subir edital: sem o total, ou sem o de cada bloco, não há nota projetada. Regravado a cada carga do edital */
  prova: { total: true, porBloco: true },
  pastaMateriais: '',
  pastaBackup: '',
  regua: 0.6,
  /** SPEC 6.21: régua da múltipla escolha (acerto), separada da de Certo ou Errado */
  reguaMe: 0.7,
  /** SPEC 6.21: formato padrão das questões, copiado do perfil ativo a cada abertura */
  formatoPadrao: 'ce' as 'ce' | 'me',
  tema:'escuro' as 'escuro' | 'claro',
  /** SPEC 8: cor da interface; vale nos dois temas e em todos os perfis */
  cor: 'amarelo' as 'amarelo' | 'azul',
  barraRecolhida: false,
  /** da pessoa: a palavra do Coruja no cronômetro também traz versículos (Bíblia Livre) */
  versiculos: true,
  // SPEC 4.14 e 4.15 — da pessoa: acompanham a troca de concurso
  nome: '',
  avatar: 'onca' as BichoAvatar | 'foto',
  /** data URL de uma imagem pequena; vazio = sem foto */
  fotoAvatar: '',
  /** 6.23 */
  nivelMentor: 'medio' as 'facil' | 'medio' | 'dificil',
  nivelMentorProximo: '' as '' | 'facil' | 'medio' | 'dificil',
  nivelMentorDesde: '',
  /** 6.24: divisas ganhas ("questoes:3" → instante) */
  divisas: {} as Record<string, string>,
  onboardingConcluido: false,
  ultimoBackupEm: '' as string,
  backupsMantidos: 14,
  // SPEC 6 — parâmetros das regras
  reguaFalsoDominio: 0.7,
  nMinBateria: 10,
  nMinSimuladoDisciplina: 8,
  arenaMinDia: 15,
  /** 6.31: sem a reserva, o tempo do dia é todo das matérias; os minutos ficam guardados e são a meta diária da Arena */
  arenaReserva: true,
  /** 6.36: cards novos por dia na Arena, somando os próprios e os do baralho */
  novosPorDia: 20,
  pesoAlto: 0.2,
  /** SPEC 6.15: sobra mínima (min) para o registro parcial gerar um card de continuação */
  sobraMinima: 15,
  /** 6.16: dias do próximo cronograma (7 a 30) */
  diasCronograma: DIAS_CRONOGRAMA.padrao as number,
  /** 6.31: faixas de estudo de cada dia, 0 = segunda; a soma delas fica em `availability` */
  horarios: { ativo: false, faixas: [[], [], [], [], [], [], []] } as Horarios,
  /** 6.32: a agenda deste concurso no Google; a chave de acesso nunca vem para cá */
  agenda: { calendario: null, opcoes: { cor: null, lembrete: 10, arena: true, revisoes: true }, enviado: null } as ConfigAgenda,
  /** SPEC 6.19: até quando fechar a primeira passada pelo edital */
  fimPrimeiraPassada: '2027-12-31',
  /** SPEC 6.19: rotina do usuário, levada em conta pelo Coruja */
  contextoPessoal: '',
  /** dia (AAAA-MM-DD) em que o onboarding foi concluído; conta as semanas de uso */
  inicioUso: '',
  /** dia da última notificação do Briefing das 8h */
  ultimaNotificacaoBriefing: '',
  /** SPEC 6.38: estudos de antes da baixa automática. null = ainda não conferidos; n > 0 = blocos concluídos, a mostrar; -1 = visto */
  baixaRetroativa: null as number | null,
  /** pasta dos CSVs de flashcards (SPEC 6.9); vazio = <materiais>/A - EXTRA/Flashcards */
  pastaFlashcards: '',
  /** SPEC 4.8: pasta dos PDFs exportados (Bizu e caderno de erros), em geral dentro do Drive */
  pastaExportacao: ''
}
export type Config = typeof CONFIG_PADRAO

export const aplicarSeed = (b: Banco, edital: Edital): Promise<void> => b.transacao(() => semear(b, edital))

/** O trabalho de `aplicarSeed`, para quem já está numa transação: `b.transacao` é uma fila, e uma dentro da outra espera para sempre. */
export async function semear(b: Banco, edital: Edital): Promise<void> {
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
      .values({ id: t.id, disciplineId: t.disciplina, ordem, titulo: t.titulo, leiSeca: t.leiSeca ?? false, incidencia: t.incidencia ?? null, incidenciaFonte: t.incidenciaFonte ?? null })
      .onConflictDoUpdate({ target: topics.id, set: { disciplineId: t.disciplina, ordem, titulo: t.titulo, leiSeca: t.leiSeca ?? false, incidencia: t.incidencia ?? null, incidenciaFonte: t.incidenciaFonte ?? null } })
  }
  // Tópicos que saíram do edital: os blocos pendentes perdem o tópico; o tópico some se nada mais o usa
  // (bateria, bloco feito, card, Bizu ou erro anotado ficam com o tópico antigo, para não perder histórico nem material).
  // Os das matérias extras são da pessoa: nunca vieram do edital; os que ela acrescentou numa matéria dele também não (6.40).
  const ids = JSON.stringify(edital.topicos.map((t) => t.id))
  const fora = `select id from topics where id not in (select value from json_each(?)) and da_pessoa = 0 and discipline_id not in (select id from disciplines where block_id = '${BLOCO_EXTRAS}')`
  b.raw.prepare(`update meta_items set topic_id = null where status = 'pendente' and topic_id in (${fora})`).run(ids)
  const sobra = `${fora}
    and id not in (select topic_id from study_sessions where topic_id is not null)
    and id not in (select topic_id from meta_items where topic_id is not null)
    and id not in (select topic_id from arena_cards where topic_id is not null)
    and id not in (select topic_id from caderno_erros where topic_id is not null)
    and id not in (select topic_id from bizus)
    and trim(coalesce(bizu_md, '')) = ''`
  b.raw.prepare(`delete from topic_prereqs where topic_id in (${sobra}) or prereq_id in (${sobra})`).run(ids, ids)
  b.raw.prepare(`delete from topics where id in (${sobra})`).run(ids)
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
      { key: 'itensProva', valueJson: JSON.stringify(edital.itensProva) },
      { key: 'prova', valueJson: JSON.stringify(edital.prova ?? CONFIG_PADRAO.prova) }
    ])
    .onConflictDoUpdate({ target: settings.key, set: { valueJson: sql`excluded.value_json` } })
}
