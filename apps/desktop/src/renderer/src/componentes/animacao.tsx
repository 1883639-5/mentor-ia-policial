// Pequenos auxiliares de animação (prévia "Histórico e animações"). Todos respeitam "reduzir movimento".
import { useEffect, useRef, useState } from 'react'

export const reduzido = (): boolean => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Conta de 0 até o valor em ~600 ms (ease-out) na primeira vez que a tela mostra o número; depois acompanha o valor direto. */
export function useContador(valor: number | null, ms = 600): number | null {
  const [v, setV] = useState<number | null>(() => (valor === null || reduzido() ? valor : 0))
  const feito = useRef(valor === null || reduzido())
  useEffect(() => {
    if (valor === null) return setV(null)
    if (feito.current) return setV(valor)
    feito.current = true
    const t0 = performance.now()
    let id = 0
    const passo = (agora: number) => {
      const f = Math.min(1, (agora - t0) / ms)
      setV(valor * (1 - Math.pow(1 - f, 3)))
      if (f < 1) id = requestAnimationFrame(passo)
    }
    id = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(id)
  }, [valor, ms])
  return v
}

/** Liga um brilho de 500 ms quando `ativo` passa de falso para verdadeiro (ex.: bloco concluído). */
export function useBrilho(ativo: boolean): boolean {
  const antes = useRef(ativo)
  const [brilha, setBrilha] = useState(false)
  useEffect(() => {
    if (ativo && !antes.current) {
      setBrilha(true)
      const t = setTimeout(() => setBrilha(false), 600)
      antes.current = ativo
      return () => clearTimeout(t)
    }
    antes.current = ativo
  }, [ativo])
  return brilha
}
