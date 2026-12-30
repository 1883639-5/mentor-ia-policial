// SPEC 4.8: o tempo do cronômetro no cabeçalho do Bizu, com pausar e retomar. A leitura mora aqui, para a folha não redesenhar a cada meio segundo.
import { Pause, Play, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { acionarVisto, tempoNoBizu } from '../../cronometro'
import { useEstado } from '../../estado'
import { useLeituraDoCrono } from '../leitura-do-crono'
import { prepararSom } from '../sinal-de-fim'
import { cx } from '../ui'

export function TempoNoBizu(): ReactNode {
  const { crono, setCrono } = useEstado()
  const { leitura } = useLeituraDoCrono(crono)
  const t = tempoNoBizu(crono, leitura)
  if (!t) return null
  const acionar = () => {
    const agora = Date.now()
    prepararSom()
    setCrono((c) => acionarVisto(c, leitura.situacao, agora))
  }
  // o mouse e o dedo não tiram o foco do texto
  const segurarFoco = (e: React.SyntheticEvent) => e.preventDefault()
  return (
    <div data-tempo-bizu className="flex flex-none items-center gap-1.5 rounded-lg bg-sf2 py-1 pr-1 pl-2.5 whitespace-nowrap">
      <Timer size={15} className="flex-none text-gold-tx celular:hidden" aria-hidden />
      <span role="timer" aria-live="off" className={cx('num text-[15px] font-bold', t.nome && 'text-mu')}>
        {t.tempo}
      </span>
      {t.nome && <span className="text-xs text-mu celular:sr-only">{t.nome}</span>}
      {t.botao && (
        <button type="button" aria-label={t.botao} title={t.botao} onMouseDown={segurarFoco} onPointerDown={segurarFoco} onClick={acionar} className="flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-tx hover:bg-hv toque:h-11 toque:w-11">
          {leitura.situacao === 'estudando' ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>
      )}
    </div>
  )
}
