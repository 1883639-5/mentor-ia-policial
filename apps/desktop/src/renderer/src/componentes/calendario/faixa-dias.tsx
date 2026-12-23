// SPEC 4.18: a semana no alto da visão Dia, no celular e no tablet. Um toque abre o dia.
import { DIAS_DA_SEMANA, diaDoCalendario, diaMes } from '../../calendario'
import type { Calendario } from '../../../../shared/canais'
import { horas } from '../../formato'
import { cx } from '../ui'
import { maisRevisoes } from './entrada'

export function FaixaDias({ cal, dia, onAbrirDia }: { cal: Calendario; dia: string; onAbrirDia(data: string): void }) {
  return (
    <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1">
      {cal.dias.map((d) => {
        const nome = DIAS_DA_SEMANA[diaDoCalendario(d.data)]!
        const feito = d.entradas.length > 0 && d.entradas.every((e) => e.situacao === 'feito')
        const pendente = d.entradas.length > 0 && !feito
        const aberto = d.data === dia
        return (
          <button
            key={d.data}
            type="button"
            aria-label={`${nome}, ${diaMes(d.data)}, ${feito ? 'tudo feito' : pendente ? 'há estudo pendente' : 'sem estudo'}${maisRevisoes(d) > 0 ? `, com ${horas(maisRevisoes(d))} de revisões` : ''}`}
            aria-pressed={aberto}
            aria-current={d.estado === 'hoje' ? 'date' : undefined}
            onClick={() => onAbrirDia(d.data)}
            className={cx(
              'flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center rounded border-2 px-0',
              aberto ? 'bg-gold text-sobre-gold' : 'bg-sf text-tx',
              d.estado === 'hoje' ? 'border-gold' : aberto ? 'border-transparent' : 'border-bd'
            )}
          >
            <span aria-hidden className={cx('text-[11px] font-bold uppercase', !aberto && 'text-mu')}>
              {nome[0]}
            </span>
            <span aria-hidden className="num text-[15px] leading-tight font-bold">
              {Number(d.data.slice(8))}
            </span>
            <span aria-hidden className="h-3 text-[11px] leading-3 font-bold">
              {feito ? '✓' : pendente ? '•' : ''}
            </span>
          </button>
        )
      })}
    </div>
  )
}
