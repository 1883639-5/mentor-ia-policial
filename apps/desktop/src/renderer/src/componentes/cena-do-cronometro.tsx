// SPEC 6.44: o cronômetro sobre uma cena em pixel art, no cartão e na tela cheia.
import { useEffect, useRef, useState } from 'react'
import type { LeituraCronometro, ModoCronometro } from '@pf/core-engine'
import { Moon, Sun } from 'lucide-react'
import { cenasDoConcurso, rotuloDaCena, type CenaDoCatalogo } from '../cenas/catalogo'
import PX, { type Cena } from '../cenas/pixel.js'
import { rotuloDoMostrador } from '../cronometro'
import { reduzido } from './animacao'
import { MostradorDoCronometro } from './mostrador'
import { cx } from './ui'

const arquivos = import.meta.glob<{ default: Cena }>('../cenas/cena-*.js')
const miniaturas = import.meta.glob<string>('../cenas/miniaturas/*.webp', { eager: true, query: '?url', import: 'default' })
const QUADROS_POR_SEGUNDO = 30
/** Quando cada cena começou: ir para a tela cheia e voltar continua do mesmo ponto. */
const comecos = new Map<string, number>()

export function CenaDoCronometro({ cena, dia, leitura, modo, materia, tipo }: { cena: CenaDoCatalogo; dia: boolean; leitura: LeituraCronometro; modo: ModoCronometro; materia: string; tipo: string }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const [desenho, setDesenho] = useState<Cena | null>(null)
  const [falhou, setFalhou] = useState(false)
  const relogio = useRef({ segundos: 0, rotulo: '', pausado: false })
  relogio.current = { segundos: leitura.mostradorSeg, rotulo: rotuloDaCena(leitura.situacao, materia, tipo), pausado: leitura.situacao === 'pausado' }

  useEffect(() => {
    let vivo = true
    setDesenho(null)
    setFalhou(false)
    void arquivos[`../cenas/cena-${cena.id}.js`]!().then(
      (m) => vivo && setDesenho(m.default),
      () => vivo && setFalhou(true)
    )
    return () => {
      vivo = false
    }
  }, [cena.id])

  useEffect(() => {
    const el = tela.current
    if (!el || !desenho) return
    PX.preparar(desenho, dia)
    const g = el.getContext('2d')!
    const base = Object.assign(document.createElement('canvas'), { width: PX.W, height: PX.H })
    const gb = base.getContext('2d')!
    const buf = new PX.Tela(PX.W, PX.H)
    const imagem = new ImageData(new Uint8ClampedArray(buf.d.buffer as ArrayBuffer), PX.W, PX.H)
    let ultimo = -1
    // amplia em múltiplo inteiro e o navegador só reduz: todo ponto fica do mesmo tamanho
    const medir = (): void => {
      const n = Math.max(1, Math.min(8, Math.ceil((el.clientWidth / PX.W) * devicePixelRatio)))
      if (el.width !== PX.W * n) (el.width = PX.W * n), (el.height = PX.H * n)
      g.imageSmoothingEnabled = false
      ultimo = -1
    }
    medir()
    const tamanho = new ResizeObserver(medir)
    tamanho.observe(el)
    if (!comecos.has(cena.id)) comecos.set(cena.id, performance.now())
    const comeco = comecos.get(cena.id)!
    // quem pede menos movimento vê a cena parada, com o relógio andando
    const parada = reduzido()
    let pedido = 0
    const quadro = (): void => {
      const n = Math.floor(((performance.now() - comeco) / 1000) * QUADROS_POR_SEGUNDO)
      if (n !== ultimo) {
        ultimo = n
        const t = parada ? 0 : n / QUADROS_POR_SEGUNDO
        const { segundos, rotulo, pausado } = relogio.current
        PX.pintar(buf, desenho, t)
        PX.relogio(buf, segundos, rotulo, { ...desenho.relogio, pausado, t })
        gb.putImageData(imagem, 0, 0)
        g.drawImage(base, 0, 0, el.width, el.height)
      }
      pedido = requestAnimationFrame(quadro)
    }
    quadro()
    return () => {
      cancelAnimationFrame(pedido)
      tamanho.disconnect()
    }
  }, [desenho, dia, cena.id])

  // sem rede na primeira vez, o cronômetro não some
  if (falhou) return <MostradorDoCronometro mostrador="digital" leitura={leitura} modo={modo} />
  return (
    <div role="timer" aria-live="off" aria-label={rotuloDoMostrador(leitura, modo)} className="cena">
      <canvas ref={tela} aria-hidden="true" className="block aspect-video w-full" />
    </div>
  )
}

/** Sol e Lua: a cena de dia ou de noite, sem mexer no tema do app. */
export function DiaOuNoite({ dia, onChange }: { dia: boolean; onChange(t: 'dia' | 'noite'): void }) {
  return (
    <div role="group" aria-label="Luz da animação" className="inline-flex border border-bd2 bg-sf">
      {([['dia', 'Dia', Sun], ['noite', 'Noite', Moon]] as const).map(([t, nome, Icone]) => (
        <button key={t} type="button" aria-label={nome} title={nome} aria-pressed={dia === (t === 'dia')} onClick={() => onChange(t)} className="flex h-9 w-9 cursor-pointer items-center justify-center border-0 bg-transparent text-mu hover:bg-hv aria-pressed:bg-fed-bg aria-pressed:text-tx toque:h-11 toque:w-11">
          <Icone size={17} aria-hidden />
        </button>
      ))}
    </div>
  )
}

export function SeletorCena({ concurso, valor, dia, onChange }: { concurso: string; valor: string; dia: boolean; onChange(id: string): void }) {
  return (
    <div role="group" aria-label="Animação" className="grid w-full grid-cols-[repeat(auto-fit,minmax(112px,1fr))] gap-2.5 celular:grid-cols-2">
      {cenasDoConcurso(concurso).map((c) => (
        <button key={c.id} type="button" aria-pressed={valor === c.id} onClick={() => onChange(c.id)} className={cx('flex min-w-0 cursor-pointer flex-col gap-1.5 border bg-transparent p-1.5 text-left text-[12.5px] font-semibold hover:bg-hv', valor === c.id ? 'border-gold text-tx shadow-[inset_0_0_0_1px_var(--gold)]' : 'border-bd2 text-mu')}>
          <img src={miniaturas[`../cenas/miniaturas/${c.id}-${dia ? 'dia' : 'noite'}.webp`]} alt="" className="block aspect-video w-full" />
          <span className="px-0.5">{c.nome}</span>
        </button>
      ))}
    </div>
  )
}
