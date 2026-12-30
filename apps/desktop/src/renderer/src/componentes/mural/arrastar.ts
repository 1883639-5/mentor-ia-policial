// SPEC 6.43 — arrastar um card entre as colunas, com mouse ou com o dedo.
import type { ColunaMural } from '@pf/core-engine'
import { useEffect, useRef, useState, type PointerEvent as PonteiroReact } from 'react'

export const LIMIAR_PX = 6
export const TOQUE_LONGO_MS = 330
export type Pega = 'espera' | 'pega' | 'desiste'

/** mouse: pega ao passar do limiar. Toque: pega aos 330 ms parado; mexer antes disso é rolagem. */
export function decidirPega(tipo: string, andouPx: number, passouMs: number): Pega {
  if (tipo === 'mouse') return andouPx >= LIMIAR_PX ? 'pega' : 'espera'
  if (passouMs >= TOQUE_LONGO_MS) return 'pega'
  return andouPx >= LIMIAR_PX ? 'desiste' : 'espera'
}

type Caixa = { left: number; top: number; right: number; bottom: number }
export function colunaEm(x: number, y: number, caixas: { coluna: ColunaMural; caixa: Caixa }[]): ColunaMural | null {
  return caixas.find(({ caixa: c }) => x >= c.left && x <= c.right && y >= c.top && y <= c.bottom)?.coluna ?? null
}

const colunas = () => [...document.querySelectorAll<HTMLElement>('[data-coluna]')].map((el) => ({ coluna: el.dataset.coluna as ColunaMural, caixa: el.getBoundingClientRect() }))

/** O clique que vem depois de soltar não abre o painel. */
function engolirClique(logo: boolean): void {
  const tirar = () => {
    window.removeEventListener('click', some, true)
    window.removeEventListener('pointerdown', tirar, true)
  }
  const some = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
    tirar()
  }
  window.addEventListener('click', some, true)
  window.addEventListener('pointerdown', tirar, true)
  if (logo) setTimeout(tirar, 0)
}

export function useArrastar({ ativo, aoSoltar }: { ativo: boolean; aoSoltar(id: string, para: ColunaMural): void }): {
  pego: { id: string; sobre: ColunaMural | null } | null
  aoPegar(id: string): (e: PonteiroReact) => void
  cancelar(): void
} {
  const [pego, setPego] = useState<{ id: string; sobre: ColunaMural | null } | null>(null)
  const soltar = useRef(aoSoltar)
  soltar.current = aoSoltar
  const fim = useRef<(() => void) | null>(null)
  const arrastando = useRef(false)

  useEffect(() => {
    if (!ativo) return
    // registrado antes do toque começar: depois disso o navegador já decidiu rolar sem perguntar
    const segurar = (e: TouchEvent) => arrastando.current && e.preventDefault()
    window.addEventListener('touchmove', segurar, { passive: false })
    return () => {
      window.removeEventListener('touchmove', segurar)
      fim.current?.()
    }
  }, [ativo])

  const aoPegar = (id: string) => (e: PonteiroReact) => {
    if (!ativo || fim.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    // o placar, os botões e o menu do card não arrastam; o corpo do card, sim
    if ((e.target as HTMLElement).closest('input, select, textarea, [role="menu"], [data-placar], button:not([data-corpo])')) return
    const card = e.currentTarget as HTMLElement
    const { clientX: x0, clientY: y0, pointerType: tipo, pointerId: ponteiro } = e
    const t0 = performance.now()
    let x = x0
    let y = y0
    let canto = { dx: 0, dy: 0 }
    // uma cópia parada do card: o relógio redesenhar o original não solta o arrasto
    let fantasma: HTMLElement | null = null

    const seguir = () => fantasma && (fantasma.style.transform = `translate(${x - canto.dx}px, ${y - canto.dy}px)`)
    const pegar = () => {
      const r = card.getBoundingClientRect()
      canto = { dx: x0 - r.left, dy: y0 - r.top }
      fantasma = card.cloneNode(true) as HTMLElement
      fantasma.removeAttribute('data-card')
      fantasma.setAttribute('aria-hidden', 'true')
      fantasma.setAttribute('inert', '')
      Object.assign(fantasma.style, { position: 'fixed', left: '0', top: '0', width: `${r.width}px`, margin: '0', zIndex: '60', pointerEvents: 'none', opacity: '0.92' })
      fantasma.classList.add('shadow-sombra')
      document.body.append(fantasma)
      seguir()
      arrastando.current = true
      window.getSelection()?.removeAllRanges()
      setPego({ id, sobre: colunaEm(x, y, colunas()) })
    }
    const espera = tipo === 'mouse' ? undefined : setTimeout(() => !fantasma && pegar(), TOQUE_LONGO_MS)

    const mover = (ev: PointerEvent) => {
      if (ev.pointerId !== ponteiro) return
      x = ev.clientX
      y = ev.clientY
      if (!fantasma) {
        const d = decidirPega(tipo, Math.hypot(x - x0, y - y0), performance.now() - t0)
        if (d === 'desiste') return acabar()
        if (d !== 'pega') return
        pegar()
      }
      seguir()
      const sobre = colunaEm(x, y, colunas())
      setPego((p) => (p && p.sobre !== sobre ? { ...p, sobre } : p))
    }
    const subir = (ev: PointerEvent) => {
      if (ev.pointerId !== ponteiro) return
      const pegou = !!fantasma
      const para = pegou ? colunaEm(ev.clientX, ev.clientY, colunas()) : null
      acabar()
      if (!pegou) return
      engolirClique(true)
      if (para) soltar.current(id, para)
    }
    const perder = (ev: PointerEvent) => ev.pointerId === ponteiro && acabar()
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      if (fantasma) engolirClique(false)
      acabar()
    }
    // o toque longo abriria o menu do navegador por cima do arrasto
    const semMenu = (ev: Event) => fantasma && ev.preventDefault()

    function acabar(): void {
      clearTimeout(espera)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', subir)
      window.removeEventListener('pointercancel', perder)
      window.removeEventListener('keydown', tecla, true)
      window.removeEventListener('contextmenu', semMenu, true)
      fantasma?.remove()
      fantasma = null
      arrastando.current = false
      fim.current = null
      setPego(null)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', subir)
    window.addEventListener('pointercancel', perder)
    window.addEventListener('keydown', tecla, true)
    window.addEventListener('contextmenu', semMenu, true)
    fim.current = acabar
  }

  return { pego, aoPegar, cancelar: () => fim.current?.() }
}
