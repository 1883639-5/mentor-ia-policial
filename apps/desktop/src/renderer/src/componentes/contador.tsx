// Um placar (certas, erradas ou em branco). No celular vira uma linha: nome à esquerda e −, número e + à direita (SPEC 6.42).
import { cx, lerInteiro } from './ui'

/** `empilhado`: o número em cima e − + embaixo, também no computador (card do Mural, SPEC 6.43). */
export function Contador({ id, rotulo, cor, valor, onChange, empilhado = false }: { id: string; rotulo: string; cor: string; valor: number; onChange(n: number): void; empilhado?: boolean }) {
  const botao = cx('h-11 w-8 cursor-pointer rounded-md border border-bd bg-transparent text-lg font-bold text-tx hover:bg-sf toque:flex-1 celular:w-11 celular:flex-none', empilhado && 'h-8 flex-1 toque:h-11')
  return (
    <div className={cx('flex min-w-0 flex-col gap-2 rounded-lg border border-bd bg-sf2 p-3 toque:p-1 celular:flex-row celular:items-center celular:justify-between celular:py-1.5 celular:pr-1.5 celular:pl-3', empilhado && 'items-center gap-1 p-1.5')}>
      <label htmlFor={id} className={cx('text-xs font-semibold', cor)}>
        {rotulo}
      </label>
      <div className={cx('flex items-center gap-1.5 toque:flex-wrap toque:gap-0.5 celular:flex-none celular:flex-nowrap celular:gap-1.5', empilhado && 'w-full flex-wrap gap-0.5')}>
        <button type="button" aria-label={`Diminuir ${rotulo.toLowerCase()}`} onClick={() => onChange(Math.max(0, valor - 1))} className={botao}>
          −
        </button>
        <input
          id={id}
          type="number"
          min={0}
          inputMode="numeric"
          value={valor}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(lerInteiro(e.target.value))}
          className={cx('num h-11 min-w-0 flex-1 rounded-md border border-bd bg-sf text-center text-[22px] font-bold text-tx toque:order-first toque:basis-full celular:order-none celular:w-16 celular:flex-none celular:basis-auto', empilhado && 'order-first h-9 basis-full toque:h-11')}
        />
        <button type="button" aria-label={`Aumentar ${rotulo.toLowerCase()}`} onClick={() => onChange(valor + 1)} className={botao}>
          +
        </button>
      </div>
    </div>
  )
}
