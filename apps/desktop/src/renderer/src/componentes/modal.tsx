import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useVoltar } from '../voltar'
import { cx } from './ui'

/** As janelas abertas, da de baixo para a de cima: com uma sobre a outra, só a de cima responde a Esc e Tab. */
const abertas: (HTMLDivElement | null)[] = []

/**
 * Diálogo modal com foco inicial, Esc e clique fora. Vai para o `body` (portal): a animação de entrada das telas
 * (`an-tela`, com transform) faria o `fixed` ficar preso ao tamanho do conteúdo em telas curtas.
 */
/** `folha`: no celular, a caixa fica colada no pé, ao alcance do polegar. `nome`: o nome da janela para o leitor de tela, se o título à vista for curto. `focoNaCaixa`: a janela começa por um texto, e focar o primeiro campo rolaria para longe dele. `sobreACheia`: por cima do cronômetro em tela cheia (z 45). */
export function Modal({ titulo, nome, onFechar, children, largura = 640, folha = false, focoNaCaixa = false, sobreACheia = false }: { titulo: string; nome?: string; onFechar(): void; children: ReactNode; largura?: number; folha?: boolean; focoNaCaixa?: boolean; sobreACheia?: boolean }) {
  const caixa = useRef<HTMLDivElement>(null)
  const fechar = useRef(onFechar)
  fechar.current = onFechar
  useVoltar(true, () => fechar.current())
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    const esta = caixa.current
    abertas.push(esta)
    // sem campo, o foco vai para a caixa: senão o Tab continuaria na página de trás
    ;((!focoNaCaixa && caixa.current?.querySelector<HTMLElement>('textarea, input, select')) || caixa.current)?.focus()
    const f = (e: KeyboardEvent) => {
      if (abertas.at(-1) !== esta) return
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
      abertas.splice(abertas.indexOf(esta), 1)
      antes?.focus()
    }
  }, [])
  return createPortal(
    <div className={cx('an-veu fixed inset-0 flex items-start justify-center overflow-y-auto bg-veu p-10 celular:p-0', sobreACheia ? 'z-[46]' : 'z-40', folha && 'celular:items-end')} onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label={nome ?? titulo} style={{ width: largura }} className={cx('an-caixa flex max-w-full flex-col gap-3.5 rounded-xl border border-bd bg-sf p-5 shadow-sombra outline-none celular:w-full! celular:pb-[calc(20px+env(safe-area-inset-bottom))]', folha ? 'celular:rounded-b-none' : 'celular:h-[100dvh] celular:overflow-y-auto celular:rounded-none celular:border-0 celular:pt-0 celular:*:shrink-0')}>
        <div className={cx('flex items-center justify-between gap-3', !folha && 'celular:sticky celular:top-0 celular:z-10 celular:-mx-5 celular:border-b celular:border-bd celular:bg-sf celular:px-5 celular:pt-[calc(10px+env(safe-area-inset-top))] celular:pb-2.5')}>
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
