// Som e aviso quando acaba o regressivo, o estudo ou o descanso, em qualquer tela (SPEC 4.3).
import { useEffect, useRef } from 'react'
import { sinalDeFim } from '../cronometro'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { useLeituraDoCrono } from './leitura-do-crono'

let audio: AudioContext | null = null

/** O navegador só deixa tocar som depois de um gesto: chamar no clique ou na tecla que mexe no relógio. */
export function prepararSom(): void {
  try {
    audio ??= new AudioContext()
    void audio.resume().catch(() => undefined)
  } catch {
    // sem WebAudio, fica só o aviso
  }
}

/** Duas notas curtas, sem arquivo. */
function tocar(): void {
  // suspenso, as notas ficariam guardadas e tocariam atrasadas
  if (audio?.state !== 'running') return
  const inicio = audio.currentTime
  ;[660, 880].forEach((hz, i) => {
    const nota = audio!.createOscillator()
    const volume = audio!.createGain()
    const de = inicio + i * 0.18
    nota.frequency.value = hz
    volume.gain.setValueAtTime(0, de)
    volume.gain.linearRampToValueAtTime(0.2, de + 0.03)
    volume.gain.linearRampToValueAtTime(0, de + 0.15)
    nota.connect(volume).connect(audio!.destination)
    nota.start(de)
    nota.stop(de + 0.16)
  })
}

export function SinalDeFim() {
  const { crono, prefCrono, avisar } = useEstado()
  const { leitura, agora } = useLeituraDoCrono(crono)
  const antes = useRef<typeof leitura.situacao | null>(null)

  // depois de recarregar, ou com o áudio suspenso pelo aparelho, qualquer toque ou tecla o devolve
  const esperaSom = prefCrono.som && (crono.correndoDesde !== null || crono.descansoDesde !== null)
  useEffect(() => {
    if (!esperaSom) return
    window.addEventListener('pointerdown', prepararSom)
    window.addEventListener('keydown', prepararSom)
    return () => {
      window.removeEventListener('pointerdown', prepararSom)
      window.removeEventListener('keydown', prepararSom)
    }
  }, [esperaSom])

  useEffect(() => {
    const sinal = sinalDeFim(antes.current, leitura, agora)
    antes.current = leitura.situacao
    if (!sinal) return
    const texto = {
      encerrado: `Tempo encerrado: ${horas(Math.round(leitura.estudadoMs / 60_000))} de estudo.`,
      descansando: `Hora do descanso: ${crono.descansoMin} min.`,
      esperando: 'Descanso encerrado. Volte ao estudo quando quiser.'
    }[sinal]
    avisar('ok', texto)
    if (prefCrono.som) tocar()
  })

  return null
}
