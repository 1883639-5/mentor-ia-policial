// SPEC 4.2 e 6.13 — os quadradinhos do Panorama: um por dia, nos últimos 28.
import type { DiaRecente } from '@pf/core-engine'
import { Check, X } from 'lucide-react'
import { diaMes } from '../calendario'
import { horas } from '../formato'
import { cx } from './ui'

const COR: Record<DiaRecente['situacao'], string> = {
  sequencia: 'border-feito bg-feito text-sobre-al',
  estudado: 'border-feito bg-feito-bg text-feito-tx',
  nao: 'border-al bg-al-bg text-al-tx'
}
/** Hoje ainda dá tempo: só vira X amanhã. */
const HOJE_EM_ABERTO = 'border-bd bg-sf2'

export function DiasEstudados({ dias, hoje }: { dias: DiaRecente[]; hoje: string }) {
  const estudados = dias.filter((d) => d.situacao !== 'nao').length
  const seguidos = dias.filter((d) => d.situacao === 'sequencia').length
  const dica = (d: DiaRecente) => `${d.dia === hoje ? 'Hoje' : diaMes(d.dia)}: ${d.minutos ? horas(d.minutos) : 'sem estudo'}${d.minutos > 0 && d.situacao === 'nao' ? ', não conta' : ''}`
  return (
    <div className="mt-3.5 flex flex-col gap-2">
      <div
        role="img"
        aria-label={`Estudou em ${estudados} dos últimos ${dias.length} dias, ${seguidos} em sequência.`}
        className="grid grid-cols-[repeat(28,minmax(0,28px))] gap-1 celular:grid-cols-[repeat(14,minmax(0,1fr))]"
      >
        {dias.map((d) => {
          const emAberto = d.dia === hoje && d.situacao === 'nao'
          const Marca = d.situacao === 'nao' ? X : Check
          return (
            <span key={d.dia} title={dica(d)} className={cx('flex aspect-square items-center justify-center rounded-xs border', emAberto ? HOJE_EM_ABERTO : COR[d.situacao], d.dia === hoje && 'outline-2 outline-offset-1 outline-tx')}>
              {!emAberto && <Marca className="h-[58%] w-[58%]" strokeWidth={3} aria-hidden />}
            </span>
          )
        })}
      </div>
      <span className="text-xs text-mu">
        {estudados} de {dias.length} dias. Verde é dia com 30 min ou mais de estudo; vermelho é dia que não contou.
      </span>
    </div>
  )
}
