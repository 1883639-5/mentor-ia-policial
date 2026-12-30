import { AnimatePresence, motion } from 'motion/react'
import { Pause, Play } from 'lucide-react'
import { avisoDoCronometroVisivel } from '../aviso-cronometro'
import { useCartaoEscondido } from '../cartao-escondido'
import { acionarVisto, legendaDoCronometro, ROTULO_DO_BOTAO } from '../cronometro'
import { useEstado, type Cronometro } from '../estado'
import { relogio } from '../formato'
import { useFormato } from '../formato-tela'
import { useLeituraDoCrono } from './leitura-do-crono'
import { prepararSom } from './sinal-de-fim'
import { cx } from './ui'

function titulo(crono: Cronometro, situacao: string): string {
  if (crono.modo === 'livre') return 'Cronômetro ativo'
  if (crono.modo === 'regressivo') return situacao === 'encerrado' ? 'Tempo encerrado' : 'Regressivo'
  if (situacao === 'esperando') return 'Descanso encerrado'
  return `Pomodoro · ${situacao === 'descansando' ? 'descanso' : 'estudo'}`
}

/** Canto inferior direito, em qualquer tela menos o Foco, enquanto há estudo, descanso ou um fim à espera. */
export function CartaoCronometro() {
  const { crono, setCrono, preBateria, tela, navegar, disciplinas } = useEstado()
  const { leitura } = useLeituraDoCrono(crono)
  const { situacao } = leitura
  const escondido = useCartaoEscondido()
  // no celular o cartão cobriria a tela, e o tempo já está no alto
  const visivel = useFormato() !== 'celular' && avisoDoCronometroVisivel(situacao, tela, preBateria?.source === 'cronometro', escondido)
  const nome = disciplinas.find((d) => d.id === crono.disciplinaId)?.nome ?? 'Estudo'
  const descansa = situacao === 'descansando' || situacao === 'esperando'
  const legenda = legendaDoCronometro(crono, leitura)

  const principal = () => {
    const t = Date.now()
    prepararSom()
    setCrono((c) => acionarVisto(c, situacao, t))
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
          <div className={cx('num flex items-center gap-2 text-[11px] font-semibold', descansa ? 'text-mu' : 'text-gold-tx')}>
            <span className={cx('h-[9px] w-[9px] rounded-full motion-safe:animate-pulse', descansa ? 'bg-mu' : 'bg-gold')} aria-hidden />
            {titulo(crono, situacao)}
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-semibold">{nome}</div>
              <div className="text-xs text-mu">
                <b className="text-tx">{legenda.forte}</b>
                {legenda.resto}
              </div>
            </div>
            <span className="num text-2xl font-bold tracking-[-0.5px]" role="timer" aria-live="off">
              {relogio(leitura.mostradorSeg)}
            </span>
          </div>
          <div className="h-1 rounded-sm bg-neutro-bg" aria-hidden>
            <div className={cx('h-full rounded-sm', descansa ? 'bg-mu' : 'bg-gold')} style={{ width: `${leitura.fracao * 100}%` }} />
          </div>
          <div className="flex gap-2">
            {situacao !== 'encerrado' && (
              <button key="principal" type="button" onClick={principal} className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-bd bg-transparent px-2.5 py-1 text-xs font-semibold text-tx hover:bg-hv toque:min-h-11">
                {situacao === 'estudando' ? <Pause size={13} aria-hidden /> : <Play size={13} aria-hidden />}
                {ROTULO_DO_BOTAO[situacao]}
              </button>
            )}
            <button key="foco" type="button" onClick={() => navegar('foco')} className="flex-1 cursor-pointer rounded-lg border border-gold bg-gold px-2.5 py-1 text-xs font-bold text-sobre-gold hover:opacity-90 toque:min-h-11">
              Voltar ao Foco
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
