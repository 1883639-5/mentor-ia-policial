// Tipo de estudo (desenho 2026-12-19, seção 6): as opções e a escolha do reforço, no lançamento manual e no cronômetro.
import { BookOpen, BookOpenCheck, ClipboardCheck, Compass, Dumbbell, LifeBuoy, ListChecks, Map as Mapa, RefreshCw, Scale, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useId, useState } from 'react'
import type { ReforcoAberto } from '../../../shared/canais'
import { pf } from '../api'
import { nomeDaOpcao, type OpcaoDeTipo } from '../cronometro'
import { useEstado } from '../estado'
import { prazoCurtoBR } from '../formato'
import { campoBase, cx } from './ui'

/** Ícone e cor de cada opção; marcada, o ícone segue o texto. */
const ICONES: Record<OpcaoDeTipo, [LucideIcon, string]> = {
  questoes: [ListChecks, 'text-(--questoes)'],
  teoria: [BookOpen, 'text-(--teoria)'],
  misto: [BookOpenCheck, 'text-gold-tx'],
  mapeamento: [Mapa, 'text-(--mapeamento)'],
  lei_seca: [Scale, 'text-(--lei)'],
  revisao: [RefreshCw, 'text-(--revisao)'],
  teste: [ClipboardCheck, 'text-mu'],
  livre: [Compass, 'text-mu'],
  reforco: [Dumbbell, 'text-al-tx'],
  sos: [LifeBuoy, 'text-mu']
}

export function SeletorTipo({ tipos, valor, onChange, desligados = [], colunas = 3, aviso }: { tipos: OpcaoDeTipo[]; valor: OpcaoDeTipo; onChange(t: OpcaoDeTipo): void; desligados?: OpcaoDeTipo[]; colunas?: 3 | 4; aviso?: string }) {
  const nome = useId()
  const nota = aviso ?? (desligados.includes('reforco') ? 'Sem reforço aberto nesta matéria' : null)
  return (
    <fieldset className="m-0 flex w-full min-w-0 flex-col border-0 p-0 text-left">
      <legend className="mb-1.5 p-0 text-[13px] text-mu">Tipo de estudo</legend>
      <div className={cx('grid w-full gap-1.5', colunas === 4 ? 'grid-cols-4 celular:grid-cols-3' : 'grid-cols-3')}>
        {tipos.map((t) => {
          const desligado = desligados.includes(t)
          const marcado = valor === t
          const [Icone, corDoIcone] = ICONES[t]
          const cor = marcado ? (t === 'reforco' ? 'border-al bg-al text-sobre-al' : 'border-gold bg-gold text-sobre-gold') : 'border-bd2 bg-sf text-tx'
          return (
            <label key={t} className={cx('relative flex min-w-0', desligado ? 'cursor-default' : 'cursor-pointer')}>
              <input type="radio" name={nome} value={t} checked={marcado} disabled={desligado} onChange={() => onChange(t)} className="peer sr-only" />
              <span
                className={cx(
                  'flex h-[38px] w-full min-w-0 items-center rounded border text-[13px] leading-[1.15] font-semibold toque:h-11 celular:h-[60px] celular:flex-col celular:justify-center celular:gap-1 celular:p-1 celular:text-center celular:text-xs',
                  colunas === 4 ? 'gap-1.5 px-2' : 'gap-2 px-2.5',
                  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-tx peer-disabled:border-dashed peer-disabled:opacity-55',
                  cor
                )}
              >
                <Icone size={16} aria-hidden className={cx('flex-none', !marcado && corDoIcone)} />
                <span className="min-w-0">{nomeDaOpcao(t)}</span>
              </span>
            </label>
          )
        })}
      </div>
      {nota && <p className="m-0 mt-1.5 text-xs text-mu">{nota}</p>}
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
      <select value={valor} onChange={(e) => onChange(e.target.value)} className={cx(campoBase, 'w-full min-w-0')}>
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
