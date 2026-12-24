// SPEC 6.31 — o relógio das telas com hora marcada: "Próximo" vira "Agora" com o app aberto, sem recarregar.
import { minutoDoDia } from '@pf/core-engine'
import { useEffect, useState } from 'react'

const ler = () => minutoDoDia(new Date().toISOString())

/** Os minutos desde a meia-noite, atualizados na virada de cada minuto e quando a aba volta a aparecer. */
export function useMinuto(): number {
  const [minuto, setMinuto] = useState(ler)
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>
    const marcar = () => {
      clearTimeout(espera)
      setMinuto(ler())
      // 50 ms depois da virada, para o relógio já ter passado dela
      espera = setTimeout(marcar, 60_050 - (Date.now() % 60_000))
    }
    marcar()
    document.addEventListener('visibilitychange', marcar)
    return () => {
      clearTimeout(espera)
      document.removeEventListener('visibilitychange', marcar)
    }
  }, [])
  return minuto
}
