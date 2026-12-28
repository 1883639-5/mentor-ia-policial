// SPEC 6.16 — leitura do planejamento ativo (modo, matérias, conteúdo). Fica separado para o motor e o módulo de planejamento
// poderem importá-lo sem dependência circular.
import { eq } from 'drizzle-orm'
import { FATIA_EXTRAS, ordemDaVolta, type ConteudoPlano, type ModoPlano, type SessaoGuardada } from '@pf/core-engine'
import type { Banco } from './conexao'
import { planejamentos } from './schema'

export type Planejamento = {
  id: string
  modo: ModoPlano
  conteudo: ConteudoPlano
  /** ids das disciplinas ativas; as demais ficam em espera */
  disciplinas: string[]
  /** ajustes manuais da volta do ciclo (minutos por disciplina) */
  voltaMin: Record<string, number>
  /** 6.17: a ordem que a pessoa guardou para as próximas voltas; null = nunca guardou, [] = desligada */
  voltaPessoa: SessaoGuardada[] | null
  /** 6.16: blocos por matéria ajustados no Resumo do cronograma; {} sem ajuste */
  blocos: Record<string, number>
  voltaAtual: number
  inicio: string
  /** 6.20: null = blocos de 60 como antes */
  blocoMin: number | null
  maxMateriasDia: number | null
  /** % do tempo que vai para todas as matérias extras juntas; sem extra no planejamento, não entra em conta nenhuma */
  fatiaExtras: number
}

/** O planejamento ativo, ou null quando nunca foi criado um (vale o comportamento anterior: cronograma com todas as matérias). */
export async function planejamentoAtivo(b: Banco): Promise<Planejamento | null> {
  const r = (await b.orm.select().from(planejamentos).where(eq(planejamentos.ativo, true)))[0]
  if (!r) return null
  return {
    id: r.id,
    modo: r.modo,
    conteudo: r.conteudo,
    disciplinas: JSON.parse(r.disciplinasJson) as string[],
    voltaMin: r.voltaMinJson ? (JSON.parse(r.voltaMinJson) as Record<string, number>) : {},
    voltaPessoa: r.voltaPessoaJson ? (JSON.parse(r.voltaPessoaJson) as SessaoGuardada[]) : null,
    blocos: r.blocosJson ? (JSON.parse(r.blocosJson) as Record<string, number>) : {},
    voltaAtual: r.voltaAtual,
    inicio: r.inicio,
    blocoMin: r.blocoMin ?? null,
    maxMateriasDia: r.maxMateriasDia ?? null,
    fatiaExtras: r.fatiaExtras ?? FATIA_EXTRAS.padrao
  }
}

/** As sessões da volta como estão agora, feitas e por fazer, para repetir nas próximas. */
export function linhasDaVolta(b: Banco, volta: number): SessaoGuardada[] {
  // 6.20: a teoria que terminou antes já passou o que sobrou para as questões do bloco: conta só o que foi feito
  const linhas = b.raw
    .prepare(
      `select m.discipline_id as disciplinaId, m.grupo,
              case when m.status = 'concluido' and m.parcial = 0 and m.concluido_min is not null and m.activity_type in ('teoria', 'mapeamento', 'lei_seca')
                        and exists (select 1 from meta_items q where q.volta = m.volta and q.grupo = m.grupo and q.activity_type = 'questoes')
                   then min(m.duration_min, m.concluido_min) else m.duration_min end as minutos
         from meta_items m where m.volta = ? order by m.day_order`
    )
    .all(volta) as { disciplinaId: string; minutos: number; grupo: number | null }[]
  return ordemDaVolta(linhas)
}

export const guardarOrdem = (b: Banco, planoId: string, ordem: SessaoGuardada[]): void => void b.raw.prepare('update planejamentos set volta_pessoa_json = ? where id = ?').run(JSON.stringify(ordem), planoId)

/** Com a ordem ligada, o que a pessoa mudou nesta volta vale também para as próximas. */
export async function atualizarOrdemGuardada(b: Banco): Promise<void> {
  const plano = await planejamentoAtivo(b)
  if (plano?.voltaPessoa?.length) guardarOrdem(b, plano.id, linhasDaVolta(b, plano.voltaAtual))
}
