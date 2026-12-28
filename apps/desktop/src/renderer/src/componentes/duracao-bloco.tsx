// SPEC 6.20 — a duração do bloco: os atalhos e um valor livre, de 30 min a 24h.
import { BLOCO_LIVRE, blocoValido, DURACOES_BLOCO } from '@pf/core-engine'
import { duracaoCurta } from '../formato'
import { campoBase, cx, lerInteiro, Segmentado } from './ui'

export function EscolhaBloco({ valor, onChange }: { valor: number; onChange(min: number): void }) {
  const h = Math.floor(valor / 60)
  const min = valor % 60
  const valido = blocoValido(valor)
  const campo = cx(campoBase, 'num w-[64px] font-semibold')
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <Segmentado rotulo="Duração do bloco" opcoes={DURACOES_BLOCO.map((d) => ({ v: String(d), r: duracaoCurta(d) }))} valor={String(valor)} onChange={(v) => onChange(Number(v))} />
        <div role="group" aria-label="Outra duração" className="flex h-[38px] items-center gap-2 text-[13px] toque:h-11 text-mu">
          Outra
          <input type="number" min={0} max={24} aria-label="Horas do bloco" aria-invalid={!valido} value={h} onChange={(e) => onChange(Math.min(24, lerInteiro(e.target.value)) * 60 + min)} className={campo} />
          h
          <input type="number" min={0} max={59} step={BLOCO_LIVRE.passo} aria-label="Minutos do bloco" aria-invalid={!valido} value={min} onChange={(e) => onChange(h * 60 + Math.min(59, lerInteiro(e.target.value)))} className={campo} />
          min
        </div>
      </div>
      <span role="status" className="text-[12.5px] text-al-tx">
        {valido ? '' : 'O bloco vai de 30 min a 24h, de 5 em 5 minutos.'}
      </span>
    </div>
  )
}
