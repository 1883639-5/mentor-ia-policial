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
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded font-semibold whitespace-nowrap uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        tamanho === 'lg' && 'h-11 px-5 text-[15px]',
        tamanho === 'md' && 'h-[38px] px-4 text-sm',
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
      <div role="group" aria-label={rotulo} className="flex w-fit overflow-hidden rounded-md border border-bd celular:w-full">
        {opcoes.map((o) => {
          const on = o.v === valor
          return (
            <button
              key={o.v}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.v)}
              className={cx('h-9 cursor-pointer border-0 px-3.5 text-[13px] font-semibold whitespace-nowrap toque:h-11 celular:flex-auto celular:px-1.5', on ? 'bg-gold text-sobre-gold' : 'bg-transparent text-tx hover:bg-hv')}
            >
              {o.r}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Inteiro com − e + de 44 px, que não desce de zero: para contar com o dedo (SPEC 4.18). */
export function CampoContagem({ rotulo, valor, onChange }: { rotulo: string; valor: number; onChange(n: number): void }) {
  const botao = 'h-11 w-11 flex-none cursor-pointer rounded-md border border-bd2 bg-transparent text-lg font-bold text-tx'
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={`Diminuir ${rotulo}`} onClick={() => onChange(Math.max(0, valor - 1))} className={botao}>
        −
      </button>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        aria-label={rotulo}
        value={valor}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(lerInteiro(e.target.value))}
        className="num h-11 w-14 min-w-0 rounded-md border border-bd bg-sf2 text-center text-base font-bold text-tx"
      />
      <button type="button" aria-label={`Aumentar ${rotulo}`} onClick={() => onChange(valor + 1)} className={botao}>
        +
      </button>
    </div>
  )
}

/** Campo de entrada para inteiros ≥ 0; vazio vira 0. */
export function lerInteiro(s: string): number {
  const n = parseInt(s, 10)
  return Number.isFinite(n) && n > 0 ? n : 0
}

const campo = 'rounded border border-bd2 bg-sf2 px-2.5 text-tx'
/** SPEC 8: duas alturas no computador, 38 px e, na linha compacta, 32 px. Não some outra `h-`: o CSS escolheria por conta própria. */
export const campoBase = `h-[38px] text-sm ${campo}`
/** Ao lado de botões `sm`. */
export const campoCompacto = `h-8 text-[13px] ${campo}`

/** Uma escolha grande, com explicação, dentro de um `radiogroup`. */
export function Opcao({ on, titulo, texto, onClick }: { on: boolean; titulo: string; texto: string; onClick(): void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cx('flex cursor-pointer gap-3 rounded border px-4 py-3.5 text-left', on ? 'border-gold bg-gold-bg' : 'border-bd bg-transparent hover:bg-hv')}>
      <span className={cx('mt-0.5 h-[18px] w-[18px] flex-none rounded-full border-2', on ? 'border-[6px] border-gold' : 'border-mu')} aria-hidden />
      <span className="flex flex-col gap-1">
        <strong className="text-[14.5px] text-tx">{titulo}</strong>
        <span className="text-[12.5px] leading-normal text-mu">{texto}</span>
      </span>
    </button>
  )
}
