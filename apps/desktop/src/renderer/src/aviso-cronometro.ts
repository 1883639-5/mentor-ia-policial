import type { SituacaoCronometro } from '@pf/core-engine'
import type { Tela } from './estado'

/**
 * O cartão do cronômetro aparece fora da tela Foco (lá o relógio já é o assunto) enquanto há o que acompanhar:
 * estudo, descanso ou um fim à espera da pessoa. Pausado ou parado, não aparece.
 * `registrando`: a bateria aberta veio deste bloco; um fim à espera não fica por cima dela.
 * `escondido`: alguém na tela já mostra o tempo (Bizu em tela cheia, Mural).
 */
export function avisoDoCronometroVisivel(situacao: SituacaoCronometro, tela: Tela, registrando = false, escondido = false): boolean {
  if (escondido) return false
  if (tela === 'bateria' && registrando && situacao === 'encerrado') return false
  return tela !== 'foco' && situacao !== 'parado' && situacao !== 'pausado'
}
