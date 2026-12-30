// Um placar (certas, erradas ou em branco). No celular vira uma linha: nome à esquerda e −, número e + à direita (SPEC 6.42).
import { cx, lerInteiro } from './ui'

const BOTAO = 'h-11 cursor-pointer rounded-md border border-bd bg-transparent text-lg font-bold text-tx hover:bg-sf'
const NUMERO = 'num min-w-0 rounded-md border border-bd bg-sf text-center text-[22px] font-bold text-tx'

/** Cada desenho tem as suas classes: sobrepor umas às outras deixaria a ordem do CSS decidir. */
const DESENHOS = {
  padrao: {
    caixa: 'flex min-w-0 flex-col gap-2 rounded-lg border border-bd bg-sf2 p-3 toque:p-1 celular:flex-row celular:items-center celular:justify-between celular:py-1.5 celular:pr-1.5 celular:pl-3',
    linha: 'flex items-center gap-1.5 toque:flex-wrap toque:gap-0.5 celular:flex-none celular:flex-nowrap celular:gap-1.5',
    botao: 'w-8 toque:flex-1 celular:w-11 celular:flex-none',
    numero: 'h-11 flex-1 toque:order-first toque:basis-full celular:order-none celular:w-16 celular:flex-none celular:basis-auto'
  },
  /** card do Mural na coluna estreita do computador (SPEC 6.43): o número em cima, − e + embaixo */
  empilhado: {
    caixa: 'flex min-w-0 flex-col items-center gap-1 rounded-lg border border-bd bg-sf2 p-1.5',
    linha: 'flex w-full flex-wrap gap-0.5',
    botao: 'h-8 flex-1',
    numero: 'order-first h-9 basis-full'
  },
  /** card do Mural no celular e no tablet: uma linha por placar, com alvos de 44 px */
  linha: {
    // na coluna estreita do tablet em pé o nome passa para cima dos botões
    caixa: 'flex min-w-0 flex-wrap items-center justify-between gap-1 rounded-lg border border-bd bg-sf2 p-1 pl-2',
    linha: 'ml-auto flex flex-none items-center gap-1',
    botao: 'w-11 flex-none',
    numero: 'h-11 w-11 flex-none'
  }
} as const

export function Contador({ id, rotulo, cor, valor, onChange, onFim, desenho = 'padrao' }: { id: string; rotulo: string; cor: string; valor: number; onChange(n: number): void; /** o número ficou pronto: ao sair do campo ou no − e + */ onFim?(): void; desenho?: keyof typeof DESENHOS }) {
  const d = DESENHOS[desenho]
  const botao = cx(BOTAO, d.botao)
  const passo = (n: number) => {
    onChange(n)
    onFim?.()
  }
  return (
    <div className={d.caixa}>
      <label htmlFor={id} className={cx('text-xs font-semibold', cor)}>
        {rotulo}
      </label>
      <div className={d.linha}>
        <button type="button" aria-label={`Diminuir ${rotulo.toLowerCase()}`} onClick={() => passo(Math.max(0, valor - 1))} className={botao}>
          −
        </button>
        <input id={id} type="number" min={0} inputMode="numeric" value={valor} onFocus={(e) => e.target.select()} onChange={(e) => onChange(lerInteiro(e.target.value))} onBlur={onFim} className={cx(NUMERO, d.numero)} />
        <button type="button" aria-label={`Aumentar ${rotulo.toLowerCase()}`} onClick={() => passo(valor + 1)} className={botao}>
          +
        </button>
      </div>
    </div>
  )
}
