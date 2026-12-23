import { useEffect, useRef, type ReactNode } from 'react'
import { Cartao, cx } from '../../../desktop/src/renderer/src/componentes/ui'

type Props = {
  figura: ReactNode
  titulo: ReactNode
  /** o título é o nome do app, que não vai em maiúsculas */
  marca?: boolean
  /** leva o foco para o título ao montar: a tela trocou */
  focar?: boolean
  /** 760 px, para dois cartões lado a lado */
  largo?: boolean
  children: ReactNode
}

/** A barra que anda enquanto não se sabe quanto falta. */
export function BarraDeEspera({ nome }: { nome: string }) {
  return (
    <div role="progressbar" aria-label={nome} className="h-1 w-[220px] max-w-full overflow-hidden rounded bg-bd2">
      <span className="block h-full w-2/5 animate-[nuvem-vai_1.4s_ease-in-out_infinite] bg-gold motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  )
}

/** Um cartão no meio da página inteira, para quando o app não pode abrir. */
export function PaginaDeAviso({ figura, titulo, marca = false, focar = false, largo = false, children }: Props) {
  const h1 = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focar) h1.current?.focus({ preventScroll: true })
  }, [focar])
  return (
    <main className="flex h-full overflow-y-auto fundo-pontos p-8 text-tx celular:px-3 celular:pt-[calc(12px+env(safe-area-inset-top))] celular:pb-[calc(12px+env(safe-area-inset-bottom))]">
      <Cartao className={cx('m-auto flex max-w-full flex-col items-center gap-4 px-8 py-9 text-center celular:w-full celular:px-4', largo ? 'w-[760px]' : 'w-[520px]')}>
        {figura}
        <h1 ref={h1} tabIndex={focar ? -1 : undefined} className={cx('m-0 text-balance', marca ? 'text-[28px] leading-tight' : 'font-titulo text-2xl')}>
          {titulo}
        </h1>
        {children}
      </Cartao>
    </main>
  )
}
