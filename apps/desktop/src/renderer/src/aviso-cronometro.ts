import type { Cronometro, Tela } from './estado'

/**
 * O cartão "Cronômetro ativo" aparece quando o tempo está correndo e a pessoa não está na tela Foco
 * (lá o relógio já é o assunto). Pausado ou parado, não aparece.
 */
export function avisoDoCronometroVisivel(crono: Pick<Cronometro, 'correndoDesde'>, tela: Tela): boolean {
  return crono.correndoDesde !== null && tela !== 'foco'
}
