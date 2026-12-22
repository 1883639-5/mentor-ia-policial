import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './ui'

/**
 * Diálogo modal com foco inicial, Esc e clique fora. Vai para o `body` (portal): a animação de entrada das telas
 * (`an-tela`, com transform) faria o `fixed` ficar preso ao tamanho do conteúdo em telas curtas.
 */
/** `folha`: no celular, a caixa fica colada no pé, ao alcance do polegar. */
export function Modal({ titulo, onFechar, children, largura = 640, folha = false }: { titulo: string; onFechar(): void; children: ReactNode; largura?: number; folha?: boolean }) {
  const caixa = useRef<HTMLDivElement>(null)
  const fechar = useRef(onFechar)
  fechar.current = onFechar
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    // sem campo, o foco vai para a caixa: senão o Tab continuaria na página de trás
    ;(caixa.current?.querySelector<HTMLElement>('textarea, input, select') ?? caixa.current)?.focus()
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar.current()
      if (e.key !== 'Tab' || !caixa.current) return
      const foco = [...caixa.current.querySelectorAll<HTMLElement>('button, input, select, textarea, [href]')].filter((x) => !x.hasAttribute('disabled'))
      const [primeiro, ultimo] = [foco[0], foco.at(-1)]
      if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === caixa.current)) (e.preventDefault(), ultimo?.focus())
      else if (!e.shiftKey && document.activeElement === ultimo) (e.preventDefault(), primeiro?.focus())
    }
    window.addEventListener('keydown', f)
    return () => {
      window.removeEventListener('keydown', f)
      antes?.focus()
    }
  }, [])
  return createPortal(
    <div className={cx('an-veu fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-veu p-10', folha && 'celular:items-end celular:p-0')} onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titulo} style={{ width: largura }} className={cx('an-caixa flex max-w-full flex-col gap-3.5 rounded-xl border border-bd bg-sf p-5 shadow-sombra outline-none', folha && 'celular:w-full! celular:rounded-b-none celular:pb-[calc(20px+env(safe-area-inset-bottom))]')}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 font-titulo text-[17px] font-bold">{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={onFechar} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-hv hover:text-tx toque:h-11 toque:w-11 toque:shrink-0">
            <X size={16} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}
