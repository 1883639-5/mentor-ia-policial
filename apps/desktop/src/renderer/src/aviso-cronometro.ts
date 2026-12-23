import type { SituacaoCronometro } from '@pf/core-engine'
import type { Tela } from './estado'

/**
 * O cartão do cronômetro aparece fora da tela Foco (lá o relógio já é o assunto) enquanto há o que acompanhar:
 * estudo, descanso ou um fim à espera da pessoa. Pausado ou parado, não aparece.
 */
export function avisoDoCronometroVisivel(situacao: SituacaoCronometro, tela: Tela): boolean {
  return tela !== 'foco' && situacao !== 'parado' && situacao !== 'pausado'
}
