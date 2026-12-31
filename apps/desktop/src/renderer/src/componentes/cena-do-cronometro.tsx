// SPEC 6.44: o cronômetro sobre uma cena em pixel art, no cartão e na tela cheia.
import { useEffect, useRef, useState } from 'react'
import type { BateriaAnotada, LeituraCronometro, ModoCronometro } from '@pf/core-engine'
import { Moon, Sun } from 'lucide-react'
import { cenasDoConcurso, estudoDaCena, noDescanso, type CenaDoCatalogo } from '../cenas/catalogo'
import PX, { type Cena, type Ponto } from '../cenas/pixel.js'
import { rotuloDoMostrador } from '../cronometro'
import { useFormato } from '../formato-tela'
import { reduzido } from './animacao'
import { MostradorDoCronometro } from './mostrador'
import { cx } from './ui'

const arquivos = import.meta.glob<{ default: Cena }>('../cenas/cena-*.js')
const miniaturas = import.meta.glob<string>('../cenas/miniaturas/*.webp', { eager: true, query: '?url', import: 'default' })
const QUADROS_POR_SEGUNDO = 30
/** Onde cada cena está: ir para a tela cheia e voltar continua do mesmo ponto. */
const pontos = new Map<string, Ponto>()

export function CenaDoCronometro({ cena, dia, leitura, modo, materia, tipo, baterias, meta, cheia = false }: { meta?: string | undefined; cena: CenaDoCatalogo; dia: boolean; cheia?: boolean; leitura: LeituraCronometro; modo: ModoCronometro; materia: string; tipo: string; baterias: BateriaAnotada[] }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const [desenho, setDesenho] = useState<Cena | null>(null)
  const [falhou, setFalhou] = useState(false)
  // no celular e no tablet em pé, a cena enche a altura da tela
  const encher = useFormato() !== 'computador' && cheia
  const agora = useRef({ leitura, materia, tipo, baterias, meta })
  agora.current = { leitura, materia, tipo, baterias, meta }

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
    const base = document.createElement('canvas')
    const gb = base.getContext('2d')!
    const buf = new PX.Tela(PX.W, PX.H)
    let alvo = buf
    let imagem: ImageData
    let ultimo = -1
    // amplia em múltiplo inteiro e o navegador só reduz: todo ponto fica do mesmo tamanho
    const medir = (): void => {
      const retrato = encher ? PX.emRetrato(el.clientWidth, el.clientHeight) : null
      const { w, h } = retrato ?? { w: PX.W, h: PX.H }
      if (!imagem || alvo.w !== w || alvo.h !== h) {
        alvo = retrato ? new PX.Tela(w, h) : buf
        imagem = new ImageData(new Uint8ClampedArray(alvo.d.buffer as ArrayBuffer), w, h)
        base.width = w
        base.height = h
      }
      const n = Math.max(1, Math.min(8, Math.ceil((el.clientWidth / w) * devicePixelRatio)))
      if (el.width !== w * n || el.height !== h * n) (el.width = w * n), (el.height = h * n)
      g.imageSmoothingEnabled = false
      ultimo = -1
    }
    medir()
    const tamanho = new ResizeObserver(medir)
    tamanho.observe(el)
    const seg = (): number => performance.now() / 1000
    const descansa = (): boolean => noDescanso(agora.current.leitura.situacao)
    if (!pontos.has(cena.id)) pontos.set(cena.id, PX.ponto(seg(), descansa()))
    const ponto = pontos.get(cena.id)!
    // quem pede menos movimento vê a cena parada (e o café parado, na pausa), com o relógio andando
    const parada = reduzido()
    let pedido = 0
    const quadro = (): void => {
      const n = Math.floor(seg() * QUADROS_POR_SEGUNDO)
      if (n !== ultimo) {
        ultimo = n
        const { leitura, materia, tipo, baterias, meta } = agora.current
        PX.andar(ponto, seg(), descansa())
        const p = parada ? { t: 0, s: 1, k: descansa() ? 1 : 0, em: 0 } : ponto
        const op = { ...desenho.relogio, pausado: leitura.situacao === 'pausado', t: parada ? 0 : p.t + p.s }
        PX.pintar(buf, desenho, p.t, p)
        if (alvo !== buf) {
          PX.enquadrar(alvo, buf, PX.janela(desenho, p, alvo.w))
          Object.assign(op, { x: Math.round(alvo.w / 2), y: PX.alturaDoRelogio(alvo) })
        }
        PX.relogio(alvo, leitura.mostradorSeg, estudoDaCena(leitura.situacao, materia, tipo, baterias, meta), op)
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
  }, [desenho, dia, cena.id, encher])

  // sem rede na primeira vez, o cronômetro não some
  if (falhou) return <MostradorDoCronometro mostrador="digital" leitura={leitura} modo={modo} />
  return (
    <div role="timer" aria-live="off" aria-label={rotuloDoMostrador(leitura, modo)} className={encher ? 'h-full w-full' : 'cena'}>
      <canvas ref={tela} aria-hidden="true" className={encher ? 'block h-full w-full object-contain' : 'block aspect-video w-full'} />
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
