import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ')
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cx('num rounded border border-bd px-1.5 py-0.5 text-[11px] font-medium text-mu', className)}>{children}</kbd>
}

type BotaoProps = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'primario' | 'secundario' | 'fantasma' | 'perigo'; tamanho?: 'md' | 'lg' | 'sm' }

export function Botao({ variante = 'secundario', tamanho = 'md', className, type = 'button', ...p }: BotaoProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded font-semibold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        tamanho === 'lg' && 'h-11 px-5 text-[15px]',
        tamanho === 'md' && 'h-9 px-4 text-sm',
        tamanho === 'sm' && 'h-8 px-3 text-[13px]',
        variante === 'primario' && 'bg-gold text-sobre-gold hover:bg-gold-h',
        variante === 'secundario' && 'border border-bd2 bg-transparent text-tx hover:bg-hv',
        variante === 'fantasma' && 'bg-transparent text-mu hover:bg-hv hover:text-tx',
        variante === 'perigo' && 'border border-bd bg-transparent text-al-tx hover:bg-al-bg',
        className
      )}
      {...p}
    />
  )
}

export function Cartao({ children, className, ...p }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cx('cartao rounded border bg-sf', className)} {...p}>
      {children}
    </section>
  )
}

export function Titulo({ sub, children, acao }: { sub?: string | undefined; children: ReactNode; acao?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-titulo text-[30px]">{children}</h1>
        {sub && <span className="num text-[15px] text-mu">{sub}</span>}
      </div>
      {acao}
    </header>
  )
}

export function Segmentado<T extends string>({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: { v: T; r: string }[]; valor: NoInfer<T> | null; onChange(v: NoInfer<T>): void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-mu">{rotulo}</span>
      <div role="group" aria-label={rotulo} className="flex w-fit overflow-hidden rounded-md border border-bd">
        {opcoes.map((o) => {
          const on = o.v === valor
          return (
            <button
              key={o.v}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.v)}
              className={cx('h-[34px] cursor-pointer border-0 px-3.5 text-[13px] font-semibold', on ? 'bg-gold text-sobre-gold' : 'bg-transparent text-tx hover:bg-hv')}
            >
              {o.r}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Campo de entrada para inteiros ≥ 0; vazio vira 0. */
export function lerInteiro(s: string): number {
  const n = parseInt(s, 10)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export const campoBase = 'h-[38px] rounded border border-bd2 bg-sf2 px-2.5 text-sm text-tx'
