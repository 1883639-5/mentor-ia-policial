// SPEC 4.8: o Bizu em tela cheia. Sem React, para testar.
import { chaveLocal } from '../../recursos'

export type PassoDeSaida = 'fechar_aberto' | 'sair_da_cheia' | 'fechar_bizu'
/** Esc e o voltar: primeiro o que está por cima, depois a tela cheia, e só então o Bizu. */
export function passoDeSaida(e: { algoAberto: boolean; cheia: boolean }): PassoDeSaida {
  if (e.algoAberto) return 'fechar_aberto'
  return e.cheia ? 'sair_da_cheia' : 'fechar_bizu'
}

const CHAVE = 'pf.bizu-cheia'
/** Quem usa em tela cheia abre o próximo Bizu assim, neste aparelho. */
export const lerCheia = (): boolean => localStorage.getItem(chaveLocal(CHAVE)) === 'sim'
export const guardarCheia = (v: boolean): void => localStorage.setItem(chaveLocal(CHAVE), v ? 'sim' : 'nao')
