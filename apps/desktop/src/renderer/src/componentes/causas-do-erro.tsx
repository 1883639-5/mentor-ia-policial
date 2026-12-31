// As 6 causas do erro (SPEC 4.3): duas colunas no computador, uma no celular e no tablet.
import { CAUSAS, NOMES_CAUSAS, type Causa } from '@pf/core-engine'
import { useFormato } from '../formato-tela'
import { CampoContagem } from './ui'

export function CausasDoErro({ causas, onChange, umaColuna = false }: { causas: Record<Causa, number>; onChange(c: Record<Causa, number>): void; umaColuna?: boolean }) {
  const toque = useFormato() !== 'computador'
  const mudar = (c: Causa, n: number) => onChange({ ...causas, [c]: n })
  const botao = 'h-7 w-7 flex-none cursor-pointer rounded border border-bd bg-transparent text-tx hover:bg-hv'
  // com menos de 230 px, "Desconhecimento" passaria por cima do botão: aí vira uma coluna
  return (
    <div className={umaColuna ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-[repeat(auto-fit,minmax(max(230px,calc(50%-4px)),1fr))] gap-2 toque:grid-cols-1'}>
      {CAUSAS.map((c) =>
        toque ? (
          <div key={c} className="flex items-center justify-between gap-2 rounded-md border border-bd py-1.5 pr-1.5 pl-3">
            <span className="min-w-0 flex-1 text-[13px]">{NOMES_CAUSAS[c]}</span>
            <CampoContagem rotulo={NOMES_CAUSAS[c]} valor={causas[c]} onChange={(n) => mudar(c, n)} />
          </div>
        ) : (
          <div key={c} className="flex min-w-0 items-center gap-2 rounded-md border border-bd py-1.5 pr-1.5 pl-3">
            <span className="min-w-0 flex-1 text-[13px]">{NOMES_CAUSAS[c]}</span>
            <button type="button" aria-label={`Diminuir ${NOMES_CAUSAS[c]}`} onClick={() => mudar(c, Math.max(0, causas[c] - 1))} className={botao}>
              −
            </button>
            <span className="num w-[22px] text-center text-sm font-bold" aria-label={`${NOMES_CAUSAS[c]}: ${causas[c]}`}>
              {causas[c]}
            </span>
            <button type="button" aria-label={`Aumentar ${NOMES_CAUSAS[c]}`} onClick={() => mudar(c, causas[c] + 1)} className={botao}>
              +
            </button>
          </div>
        )
      )}
    </div>
  )
}
