// O botão voltar do aparelho fecha o que está aberto por cima, em vez de sair do app (SPEC 4.18). `criarVoltar` não usa React.
import { useEffect, useRef, useState } from 'react'
import { useFormato } from './formato-tela'

export type Voltar = {
  /** Algo abriu por cima. Devolve a função a chamar quando ele fechar por outro caminho. */
  abrir(fechar: () => void): () => void
}

/**
 * Cada coisa aberta vale uma entrada no histórico do navegador. O `history.back()` só faz efeito depois, no `popstate`:
 * enquanto um estiver a caminho, nada entra nem sai do histórico, e o acerto é feito quando ele chega.
 */
export function criarVoltar(janela: Pick<Window, 'history' | 'addEventListener'>): Voltar {
  const abertos: { fechar(): void }[] = []
  let noHistorico = 0
  let voltando = false

  function acertar(): void {
    if (voltando) return
    for (; noHistorico < abertos.length; noHistorico++) janela.history.pushState(null, '')
    if (noHistorico > abertos.length) {
      voltando = true
      janela.history.back()
    }
  }

  janela.addEventListener('popstate', () => {
    noHistorico = Math.max(0, noHistorico - 1)
    // o que o próprio app pediu não fecha nada
    if (voltando) voltando = false
    else abertos.pop()?.fechar()
    acertar()
  })

  return {
    abrir(fechar) {
      const item = { fechar }
      abertos.push(item)
      acertar()
      return () => {
        const i = abertos.indexOf(item)
        if (i < 0) return // o voltar já o tirou
        abertos.splice(i, 1)
        acertar()
      }
    }
  }
}

let daPagina: Voltar | null = null

/** Só age no celular e no tablet; no computador não mexe no histórico. */
export function useVoltar(aberto: boolean, fechar: () => void): void {
  const toque = useFormato() !== 'computador'
  const atual = useRef(fechar)
  atual.current = fechar
  // o voltar gasta a entrada mesmo quando `fechar` se recusa (gravação que falhou): quem continua aberto pede outra
  const [vez, setVez] = useState(0)
  useEffect(() => {
    if (!aberto || !toque) return
    daPagina ??= criarVoltar(window)
    return daPagina.abrir(() => (atual.current(), setVez((v) => v + 1)))
  }, [aberto, toque, vez])
}
