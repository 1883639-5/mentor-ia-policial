// SPEC 4.2 e 6.13 — os quadradinhos do Panorama: um por dia, nos últimos 28.
import type { DiaRecente } from '@pf/core-engine'
import { diaMes } from '../calendario'
import { horas } from '../formato'
import { cx } from './ui'

const COR: Record<DiaRecente['situacao'], string> = {
  sequencia: 'border-gold bg-gold',
  estudado: 'border-gold bg-gold-bg',
  nao: 'border-bd bg-sf2'
}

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
        {dias.map((d) => (
          <span key={d.dia} title={dica(d)} className={cx('aspect-square rounded-xs border', COR[d.situacao], d.dia === hoje && 'outline-2 outline-offset-1 outline-tx')} />
        ))}
      </div>
      <span className="text-xs text-mu">
        {estudados} de {dias.length} dias. Cada quadradinho é um dia, e ele conta com 30 min ou mais de estudo.
      </span>
    </div>
  )
}
