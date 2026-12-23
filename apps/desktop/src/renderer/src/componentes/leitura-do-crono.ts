// A leitura do cronômetro que se renova sozinha, para o alto da tela, o cartão e o sinal de fim.
import { lerCronometro, type LeituraCronometro } from '@pf/core-engine'
import { useEffect, useState } from 'react'
import type { Cronometro } from '../estado'

export function useLeituraDoCrono(crono: Cronometro): { leitura: LeituraCronometro; agora: number } {
  const [agora, setAgora] = useState(Date.now())
  const anda = crono.correndoDesde !== null || crono.descansoDesde !== null
  useEffect(() => {
    setAgora(Date.now())
    if (!anda) return
    const reler = (): void => setAgora(Date.now())
    const t = setInterval(reler, 500)
    // ao voltar para a aba, sem esperar o próximo passo
    document.addEventListener('visibilitychange', reler)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', reler)
    }
  }, [anda, crono.correndoDesde, crono.descansoDesde])
  return { leitura: lerCronometro(crono, agora), agora }
}
