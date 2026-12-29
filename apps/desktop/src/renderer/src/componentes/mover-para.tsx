// Etapa B, tarefa 10: "Mover para" como campo de data, de hoje ao fim do cronograma. Funciona pelo teclado.
import { useId, useState } from 'react'
import { diaMes } from '../calendario'
import { Botao, campoCompacto, cx } from './ui'

type Props = {
  /** hoje */
  min: string
  /** último dia do cronograma */
  max: string
  /** dia em que o card já está (null = bandeja) */
  atual: string | null
  /** nome do card, para o leitor de tela */
  nome: string
  onMover(data: string): void
  className?: string
  /** no lugar do "De dd/mm a dd/mm" (um ano à frente repetiria o dia) */
  legenda?: string
}

export function MoverPara({ min, max, atual, nome, onMover, className, legenda }: Props) {
  const [data, setData] = useState(atual && atual >= min && atual <= max ? atual : min)
  const id = useId()
  const valida = data >= min && data <= max
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-xs text-mu">
        Mover para
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="date"
          min={min}
          max={max}
          value={data}
          aria-label={`Mover para: ${nome}`}
          onChange={(e) => setData(e.target.value)}
          className={cx(campoCompacto, 'num min-w-0 flex-1')}
        />
        <Botao tamanho="sm" disabled={!valida || data === atual} aria-label={`Mover ${nome} para ${valida ? diaMes(data) : 'a data escolhida'}`} onClick={() => onMover(data)}>
          Mover
        </Botao>
      </div>
      <span className="text-[11px] text-mu">
        {legenda ?? `De ${diaMes(min)} a ${diaMes(max)}.`}
      </span>
    </div>
  )
}
