// SPEC 6.38 — depois de gravar: qual bloco recebeu o estudo, e "Não era esse" para soltar.
import { useCallback } from 'react'
import { diaDeEstudo } from '@pf/core-engine'
import type { Baixa } from '../../../shared/canais'
import { pf } from '../api'
import { textoDaBaixa } from '../baixa-textos'
import { useEstado } from '../estado'

export const linhaDaBaixa = (baixa: Baixa): string => textoDaBaixa(baixa, diaDeEstudo(new Date()))

export function useBaixa() {
  const { avisar, recarregar } = useEstado()
  /** true = desfez; o erro já foi avisado. */
  const desfazer = useCallback(
    async (sessaoIds: string[]): Promise<boolean> => {
      try {
        await pf('baixaDesfazer', sessaoIds)
        avisar('ok', 'O estudo ficou avulso, e o bloco voltou a aberto.')
        await recarregar()
        return true
      } catch (e) {
        avisar('erro', (e as Error).message)
        return false
      }
    },
    [avisar, recarregar]
  )
  /** O aviso do estudo gravado; com baixa, diz o bloco e traz o botão. */
  const avisarEstudo = useCallback(
    (texto: string, baixa: Baixa | null) => {
      if (!baixa) return avisar('ok', texto)
      avisar('ok', `${texto} ${linhaDaBaixa(baixa)}`, { rotulo: 'Não era esse', fazer: () => void desfazer(baixa.sessaoIds) })
    },
    [avisar, desfazer]
  )
  return { desfazer, avisarEstudo }
}
