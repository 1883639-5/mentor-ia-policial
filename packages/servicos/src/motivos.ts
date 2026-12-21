// Caderno de erros: o nome de cada motivo, na tela e no PDF.
import type { MotivoErro } from './canais'

export const ROTULO_MOTIVO: Record<MotivoErro, string> = {
  nao_sabia: 'Não sabia',
  confundi: 'Confundi',
  li_errado: 'Li errado',
  falta_tempo: 'Falta de tempo',
  chute: 'Chute'
}
