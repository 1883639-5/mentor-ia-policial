// Antes de iniciar: o modo, a disciplina e os tempos do cronômetro (SPEC 4.3).
import type { ModoCronometro } from '@pf/core-engine'
import { useState } from 'react'
import { LIMITES, MODOS, minutosDoCampo, type CampoDeMinutos } from '../preferencias-cronometro'
import { campoBase, cx } from './ui'

export const NOME_DO_MODO: Record<ModoCronometro, string> = { livre: 'Livre', regressivo: 'Regressivo', pomodoro: 'Pomodoro' }
const DICAS: Record<ModoCronometro, string> = {
  livre: 'O tempo sobe. Apague o alvo para estudar sem limite.',
  regressivo: 'O tempo desce e para no zero.',
  pomodoro: 'O descanso começa sozinho e não conta como estudo.'
}

type Minutos = Record<CampoDeMinutos, number | null>

/** Guarda o que se digita e só corta nos limites ao sair do campo ou no Enter. */
function CampoMinutos({ rotulo, campo, valor, onChange }: { rotulo: string; campo: CampoDeMinutos; valor: number | null; onChange(v: number | null): void }) {
  const [texto, setTexto] = useState<string | null>(null)
  const gravar = () => {
    if (texto === null) return
    const v = minutosDoCampo(texto, campo, valor)
    setTexto(null)
    if (v !== valor) onChange(v)
  }
  return (
    <label className="flex flex-col gap-1.5 text-xs text-mu">
      {rotulo}
      <input
        type="number"
        min={LIMITES[campo][0]}
        max={LIMITES[campo][1]}
        placeholder={campo === 'alvoMin' ? 'sem alvo' : undefined}
        value={texto ?? valor ?? ''}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={gravar}
        onKeyDown={(e) => e.key === 'Enter' && gravar()}
        className={cx(campoBase, 'num w-full font-bold')}
      />
    </label>
  )
}

export function SeletorModo({ valor, onChange }: { valor: ModoCronometro; onChange(m: ModoCronometro): void }) {
  return (
    <div role="group" aria-label="Modo do cronômetro" className="inline-flex border border-bd2 bg-sf">
      {MODOS.map((m) => (
        <button key={m} type="button" aria-pressed={valor === m} onClick={() => onChange(m)} className="cursor-pointer border-0 bg-transparent px-3 py-1.5 text-[13px] font-semibold text-tx hover:bg-hv aria-pressed:bg-gold aria-pressed:text-sobre-gold toque:min-h-11">
          {NOME_DO_MODO[m]}
        </button>
      ))}
    </div>
  )
}

export function CamposDoCronometro({ modo, minutos, disciplinaId, disciplinas, onDisciplina, onMinutos }: {
  modo: ModoCronometro
  minutos: Minutos
  disciplinaId: string
  disciplinas: { id: string; nome: string }[]
  onDisciplina(id: string): void
  onMinutos(campo: CampoDeMinutos, v: number | null): void
}) {
  const campo = (c: CampoDeMinutos, rotulo: string) => <CampoMinutos key={c} rotulo={rotulo} campo={c} valor={minutos[c]} onChange={(v) => onMinutos(c, v)} />
  return (
    <>
      <div className={cx('grid w-full gap-3 text-left', modo === 'pomodoro' ? 'grid-cols-[minmax(0,1fr)_92px_92px] celular:grid-cols-2' : 'grid-cols-[minmax(0,1fr)_110px] celular:grid-cols-[minmax(0,1fr)_100px]')}>
        <label className={cx('flex flex-col gap-1.5 text-xs text-mu', modo === 'pomodoro' && 'celular:col-span-2')}>
          Disciplina
          <select value={disciplinaId} onChange={(e) => onDisciplina(e.target.value)} className={cx(campoBase, 'font-medium')}>
            {disciplinas.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </select>
        </label>
        {modo === 'livre' && campo('alvoMin', 'Alvo (min)')}
        {modo === 'regressivo' && campo('tempoMin', 'Tempo (min)')}
        {modo === 'pomodoro' && [campo('estudoMin', 'Estudo (min)'), campo('descansoMin', 'Descanso (min)')]}
      </div>
      <p className="m-0 text-[12.5px] text-mu">{DICAS[modo]}</p>
    </>
  )
}
