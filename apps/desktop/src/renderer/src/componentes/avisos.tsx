import { AnimatePresence, motion } from 'motion/react'
import { useEstado } from '../estado'
import { CartaoCronometro } from './cartao-cronometro'
import { cx } from './ui'

export function Avisos() {
  const { avisos } = useEstado()
  return (
    <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-[380px] flex-col gap-2">
      <div aria-live="polite" className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {avisos.map((a) => (
          <motion.div
            key={a.id}
            role={a.tipo === 'erro' ? 'alert' : 'status'}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0, transition: { type: 'spring', stiffness: 380, damping: 26 } }}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }}
            className={cx('rounded-lg border px-4 py-3 text-sm shadow-sombra', a.tipo === 'erro' ? 'border-al bg-al-bg text-tx' : 'border-bd bg-sf text-tx')}
          >
            <strong className={a.tipo === 'erro' ? 'text-al-tx' : 'text-ok-tx'}>{a.tipo === 'erro' ? 'Não deu certo. ' : 'Feito. '}</strong>
            {a.texto}
          </motion.div>
        ))}
      </AnimatePresence>
      </div>
      <CartaoCronometro />
    </div>
  )
}
