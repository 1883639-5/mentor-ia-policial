// A tela cheia do navegador, para a camada que cobre o app (o cronômetro e o Bizu).
import { useEffect, useRef } from 'react'

/**
 * Pedida à página inteira, para os avisos continuarem à vista. Com `ativa` desligado, sai dela.
 * `aoSairDoNavegador`: a pessoa saiu pelo próprio navegador (Esc, gesto), depois de ter entrado.
 */
export function usePedirTelaCheia(ativa: boolean, aoSairDoNavegador: () => void): void {
  const sair = useRef(aoSairDoNavegador)
  sair.current = aoSairDoNavegador
  useEffect(() => {
    if (!ativa) return
    let entrou = document.fullscreenElement !== null
    const mudou = (): void => {
      if (document.fullscreenElement) entrou = true
      else if (entrou) sair.current()
    }
    document.addEventListener('fullscreenchange', mudou)
    // sem suporte (Safari do iPhone), a camada já cobre o app
    void document.documentElement.requestFullscreen?.()?.catch(() => undefined)
    return () => {
      document.removeEventListener('fullscreenchange', mudou)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    }
  }, [ativa])
}
