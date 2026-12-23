import { lerCronometro, pausarEstudo } from '@pf/core-engine'
import { AnimatePresence, motion } from 'motion/react'
import { Pause } from 'lucide-react'
import { useEffect, useState } from 'react'
import { avisoDoCronometroVisivel } from '../aviso-cronometro'
import { useEstado } from '../estado'
import { horas, relogio } from '../formato'
import { useFormato } from '../formato-tela'
import { cx } from './ui'

/** Canto inferior direito, em qualquer tela menos o Foco, enquanto o cronômetro corre. */
export function CartaoCronometro() {
  const { crono, setCrono, tela, navegar, disciplinas } = useEstado()
  // no celular o cartão cobriria a tela, e o tempo já está no alto
  const visivel = useFormato() !== 'celular' && avisoDoCronometroVisivel(crono, tela)
  const [agora, setAgora] = useState(Date.now())

  useEffect(() => {
    if (!visivel) return
    setAgora(Date.now())
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [visivel])

  const seg = lerCronometro(crono, agora).estudadoMs / 1000
  const alvo = (crono.alvoMin ?? 0) * 60
  const passou = alvo > 0 && seg > alvo
  const nome = disciplinas.find((d) => d.id === crono.disciplinaId)?.nome ?? 'Estudo'

  const pausar = () => {
    const t = Date.now()
    setCrono((c) => pausarEstudo(c, t))
  }

  return (
    <AnimatePresence initial={false}>
      {visivel && (
        <motion.section
          key="cartao-cronometro"
          aria-label="Cronômetro ativo"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 28 } }}
          exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }}
          className="pointer-events-auto flex w-[318px] flex-col gap-2.5 self-end rounded-xl border border-gold bg-sf px-4 py-3 shadow-sombra"
        >
          <div className="num flex items-center gap-2 text-[11px] font-semibold text-gold-tx">
            <span className="h-[9px] w-[9px] rounded-full bg-gold motion-safe:animate-pulse" aria-hidden />
            Cronômetro ativo
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-semibold">{nome}</div>
              <div className="text-xs text-mu">{crono.alvoMin === null ? 'sem alvo' : `alvo de ${horas(crono.alvoMin)}`}</div>
            </div>
            <span className={cx('num text-2xl font-bold tracking-[-0.5px]', passou && 'text-ok-tx')} role="timer" aria-live="off">
              {relogio(seg)}
            </span>
          </div>
          <div className="h-1 rounded-sm bg-neutro-bg" aria-hidden>
            <div className={cx('h-full rounded-sm', passou ? 'bg-ok' : 'bg-gold')} style={{ width: `${alvo ? Math.min(100, (seg / alvo) * 100) : 0}%` }} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={pausar} className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-bd bg-transparent px-2.5 py-1 text-xs font-semibold text-tx hover:bg-hv toque:min-h-11">
              <Pause size={13} aria-hidden />
              Pausar
            </button>
            <button type="button" onClick={() => navegar('foco')} className="flex-1 cursor-pointer rounded-lg border border-gold bg-gold px-2.5 py-1 text-xs font-bold text-sobre-gold hover:opacity-90 toque:min-h-11">
              Voltar ao Foco
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
