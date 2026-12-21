// Etapa B, tarefa 9: sigla, nome e classe de cor de cada tipo de estudo (prévia aprovada em 20/12/2026).
import { NOMES_LINHA, type TipoCalendario } from '@pf/core-engine'

export type TipoUI = { sigla: string; nome: string; /** classe CSS `.tipo-<id>`, que define `--t` */ cor: string }

const SIGLAS: Record<TipoCalendario, string> = {
  teoria: 'TEO',
  questoes: 'QUE',
  mapeamento: 'MAP',
  lei_seca: 'LEI',
  revisao: 'REV',
  teste: 'TES',
  simulado: 'SIM',
  livre: 'LIV',
  arena: 'ARE',
  sem_tipo: 'CRO',
  sos: 'SOS',
  aprofundamento: 'APR',
  reforco: 'REF'
}

const NOMES: Record<TipoCalendario, string> = { ...NOMES_LINHA, aprofundamento: 'Aprofundamento' }

export const TIPOS_UI = Object.fromEntries(
  (Object.keys(SIGLAS) as TipoCalendario[]).map((id) => [id, { sigla: SIGLAS[id], nome: NOMES[id], cor: `tipo-${id}` }])
) as Record<TipoCalendario, TipoUI>

/** Os tipos da legenda do calendário, na ordem da prévia. */
export const LEGENDA_TIPOS: TipoCalendario[] = ['teoria', 'questoes', 'mapeamento', 'lei_seca', 'revisao', 'teste', 'livre', 'aprofundamento', 'reforco']
