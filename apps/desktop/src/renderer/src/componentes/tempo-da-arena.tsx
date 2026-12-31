// SPEC 6.31 — reservar ou não um tempo do dia para a Arena, no assistente e em Configurações.
import { useState } from 'react'
import { DIAS_SEMANA } from '../textos'
import { duracaoCurta } from '../formato'
import { Opcao, campoBase, cx } from './ui'

export type ReservaDaArena = { reserva: boolean; minutos: number }

export const erroDaReserva = (a: ReservaDaArena): string | null => (a.reserva && (!Number.isInteger(a.minutos) || a.minutos < 5 || a.minutos > 120) ? 'O tempo da Arena vai de 5 a 120 min.' : null)

export function EscolhaDaReserva({ reserva, onChange }: { reserva: boolean; onChange(reserva: boolean): void }) {
  return (
    <div role="radiogroup" aria-label="Tempo para a Arena" className="grid grid-cols-2 gap-2.5 celular:grid-cols-1">
      <Opcao on={!reserva} titulo="Não reservar" texto="Todo o tempo vai para as matérias. A Arena continua aberta para quando você quiser." onClick={() => onChange(false)} />
      <Opcao on={reserva} titulo="Reservar por dia" texto="Um tempo fixo de cada dia fica para os cards, fora das matérias." onClick={() => onChange(true)} />
    </div>
  )
}

/** No assistente: a escolha, os minutos e a conta do dia e da semana. `minutos`: o tempo de cada dia, 0 = segunda. */
export function TempoDaArena({ valor, minutos, onChange }: { valor: ReservaDaArena; minutos: number[]; onChange(a: ReservaDaArena): void }) {
  const [texto, setTexto] = useState(String(valor.minutos))
  const erro = erroDaReserva(valor)
  const tira = valor.reserva && !erro ? valor.minutos : 0
  // o primeiro dia com estudo, a partir de segunda
  const dia = minutos.findIndex((m) => m > 0)
  const livres = minutos.map((m) => Math.max(0, m - tira))
  const soma = (l: number[]): number => l.reduce((a, m) => a + m, 0)
  return (
    <div className="flex flex-col gap-2.5 border-t border-bd pt-4">
      <h3 className="m-0 text-sm font-bold">Tempo para a Arena</h3>
      <EscolhaDaReserva reserva={valor.reserva} onChange={(reserva) => onChange({ ...valor, reserva })} />
      {valor.reserva && (
        <label className="flex items-center gap-2 text-[13px] text-mu">
          Minutos por dia
          <input
            type="number"
            inputMode="numeric"
            min={5}
            max={120}
            value={texto}
            aria-invalid={!!erro}
            onChange={(e) => (setTexto(e.target.value), onChange({ ...valor, minutos: e.target.value.trim() ? Number(e.target.value) : 0 }))}
            className={cx(campoBase, 'num w-20 font-bold')}
          />
        </label>
      )}
      {erro ? (
        <span role="alert" className="text-[13px] text-al-tx">
          {erro}
        </span>
      ) : (
        dia >= 0 && (
          <div className="num flex flex-wrap items-baseline justify-between gap-2 rounded border border-bd bg-sf2 px-3.5 py-3 text-[13px]" data-conta-da-arena>
            <span>
              {DIAS_SEMANA[dia]}: <b>{duracaoCurta(minutos[dia]!)}</b>
              {tira ? (
                <>
                  {' '}
                  − {tira} min da Arena = <b>{duracaoCurta(livres[dia]!)}</b>
                </>
              ) : null}{' '}
              de matérias
            </span>
            <span className="text-mu">
              Na semana: <b className="text-tx">{duracaoCurta(soma(livres))}</b> de matérias
              {tira ? ` e ${duracaoCurta(soma(minutos) - soma(livres))} de Arena` : ''}
            </span>
          </div>
        )
      )}
    </div>
  )
}
