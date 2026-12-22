// Tipo de estudo (desenho 2026-12-19, seção 6): as opções e a escolha do reforço, no lançamento manual e no cronômetro.
import { useCallback, useEffect, useId, useState } from 'react'
import { NOMES_LINHA, type TipoSessao } from '@pf/core-engine'
import type { ReforcoAberto } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { prazoCurtoBR } from '../formato'
import { campoBase, cx } from './ui'

export function SeletorTipo({ tipos, valor, onChange, desligados = [] }: { tipos: TipoSessao[]; valor: TipoSessao; onChange(t: TipoSessao): void; desligados?: TipoSessao[] }) {
  const nome = useId()
  return (
    <fieldset className="m-0 flex w-full min-w-0 flex-col border-0 p-0 text-left">
      <legend className="mb-1.5 p-0 text-[13px] text-mu">Tipo de estudo</legend>
      <div className="flex flex-wrap gap-1.5">
        {tipos.map((t) => {
          const desligado = desligados.includes(t)
          const marcado = valor === t
          const cor =
            t === 'reforco'
              ? cx('border-al', marcado ? 'bg-al text-sobre-al' : 'bg-sf text-al-tx')
              : marcado
                ? 'border-gold bg-gold text-sobre-gold'
                : 'border-bd2 bg-sf text-tx'
          return (
            <label key={t} className={cx('relative', desligado ? 'cursor-default' : 'cursor-pointer')}>
              <input type="radio" name={nome} value={t} checked={marcado} disabled={desligado} onChange={() => onChange(t)} className="peer sr-only" />
              <span className={cx('flex h-8 items-center rounded border px-3 text-[13px] font-semibold toque:h-11 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-tx peer-disabled:border-dashed peer-disabled:opacity-55', cor)}>
                {NOMES_LINHA[t]}
              </span>
            </label>
          )
        })}
      </div>
      {desligados.includes('reforco') && <p className="m-0 mt-1.5 text-xs text-mu">Sem reforço aberto nesta matéria</p>}
    </fieldset>
  )
}

/** Reforços abertos de todas as matérias; null enquanto carrega. */
export function useReforcosAbertos(): { reforcos: ReforcoAberto[] | null; reler(): void } {
  const { avisar, versaoMotor } = useEstado()
  const [reforcos, setReforcos] = useState<ReforcoAberto[] | null>(null)
  const reler = useCallback(() => {
    void pf('reforcosAbertos')
      .then(setReforcos)
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar])
  useEffect(() => reler(), [reler, versaoMotor])
  return { reforcos, reler }
}

export function CampoReforco({ reforcos, valor, onChange }: { reforcos: ReforcoAberto[]; valor: string; onChange(itemId: string): void }) {
  return (
    <label className="flex w-full flex-col gap-1.5 text-left text-[13px] text-mu">
      Qual reforço
      <select value={valor} onChange={(e) => onChange(e.target.value)} className={cx(campoBase, 'h-[38px] w-full min-w-0')}>
        {!reforcos.some((r) => r.itemId === valor) && <option value="">Escolha o reforço</option>}
        {reforcos.map((r) => (
          <option key={r.itemId} value={r.itemId}>
            {r.topico ?? 'Matéria toda'} · faltam {r.faltaMin} min · vence {prazoCurtoBR(r.expiraEm)}
          </option>
        ))}
      </select>
    </label>
  )
}
