// SPEC 6.47: o cronômetro em bits, no cartão e na tela cheia.
import { useEffect, useRef, useState } from 'react'
import type { BateriaAnotada, LeituraCronometro, ModoCronometro } from '@pf/core-engine'
import { rotuloDoMostrador } from '../cronometro'
import { estudoEmBits } from '../bits/estudo'
import { reduzido } from './animacao'
import { MostradorDoCronometro } from './mostrador'

type Desenho = typeof import('../bits/desenho')
const QUADROS_POR_SEGUNDO = 30
/** Onde a animação está: ir para a tela cheia e voltar continua do mesmo ponto. */
let anda = 0

export function BitsDoCronometro({ concurso, dia, leitura, modo, materia, tipo, baterias, meta, cheia = false }: { concurso: string; dia: boolean; leitura: LeituraCronometro; modo: ModoCronometro; materia: string; tipo: string; baterias: BateriaAnotada[]; meta?: string | undefined; cheia?: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const [desenho, setDesenho] = useState<Desenho | null>(null)
  const [falhou, setFalhou] = useState(false)
  const agora = useRef({ leitura, materia, tipo, baterias, meta })
  agora.current = { leitura, materia, tipo, baterias, meta }

  useEffect(() => {
    let vivo = true
    void import('../bits/desenho').then(
      async (m) => {
        await m.fontesProntas()
        if (vivo) setDesenho(m)
      },
      () => vivo && setFalhou(true)
    )
    return () => {
      vivo = false
    }
  }, [])

  useEffect(() => {
    const el = tela.current
    if (!el || !desenho) return
    const g = el.getContext('2d')!
    const pintar = desenho.criarDesenho()
    let ultimo = -1
    const medir = (): void => {
      const k = Math.min(2, devicePixelRatio)
      const w = Math.max(1, Math.round(el.clientWidth * k))
      const h = Math.max(1, Math.round(el.clientHeight * k))
      if (el.width !== w || el.height !== h) (el.width = w), (el.height = h)
      ultimo = -1
    }
    medir()
    const tamanho = new ResizeObserver(medir)
    tamanho.observe(el)
    // quem pede menos movimento vê tudo parado, com o relógio andando
    const parada = reduzido()
    let antes = performance.now() / 1000
    let quantas = agora.current.baterias.length
    let novaEm = -Infinity
    let pedido = 0
    const quadro = (): void => {
      const t = performance.now() / 1000
      const n = Math.floor(t * QUADROS_POR_SEGUNDO)
      if (n !== ultimo && el.clientWidth > 0) {
        ultimo = n
        const { leitura, materia, tipo, baterias, meta } = agora.current
        const dt = Math.min(0.1, t - antes)
        antes = t
        const pausado = leitura.situacao === 'pausado'
        if (!parada && !pausado) anda += dt
        if (baterias.length > quantas && !parada) novaEm = t
        quantas = baterias.length
        pintar(g, el.clientWidth, el.clientHeight, { concurso, dia, cheia, seg: leitura.mostradorSeg, materia, estudo: estudoEmBits(leitura.situacao, tipo, baterias, meta), pausado, desdeBateria: t - novaEm, anda, agora: parada ? 0 : t, dt: parada ? 9 : dt })
      }
      pedido = requestAnimationFrame(quadro)
    }
    quadro()
    return () => {
      cancelAnimationFrame(pedido)
      tamanho.disconnect()
    }
  }, [desenho, concurso, dia, cheia])

  // sem rede na primeira vez, o cronômetro não some
  if (falhou) return <MostradorDoCronometro mostrador="digital" leitura={leitura} modo={modo} />
  return (
    <div role="timer" aria-live="off" aria-label={rotuloDoMostrador(leitura, modo)} className={cheia ? 'h-full w-full' : 'w-full'}>
      <canvas ref={tela} aria-hidden="true" className={cheia ? 'block h-full w-full' : 'block aspect-video w-full'} />
    </div>
  )
}
