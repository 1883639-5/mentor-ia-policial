import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useEstado } from '../estado'
import { CartaoCronometro } from './cartao-cronometro'
import { SinalDeFim } from './sinal-de-fim'
import { Botao, cx } from './ui'

const TITULOS = { ok: 'Feito. ', erro: 'Não deu certo. ', 'sem-resposta': 'Sem resposta. ' } as const

/** `recado`: o aviso de recado novo, que só a web tem (SPEC 6.37); fica acima do cartão do cronômetro. */
export function Avisos({ recado }: { recado?: ReactNode }) {
  const { avisos, tirarAviso } = useEstado()
  return (
    <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-[380px] flex-col gap-2 toque:bottom-[calc(var(--pe)+12px)] celular:inset-x-3 celular:w-auto">
      <div aria-live="polite" className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {avisos.map((a) => (
          <motion.div
            key={a.id}
            role={a.tipo === 'ok' ? 'status' : 'alert'}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0, transition: { type: 'spring', stiffness: 380, damping: 26 } }}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }}
            className={cx('rounded-lg border px-4 py-3 text-sm shadow-sombra', a.tipo === 'ok' ? 'border-bd bg-sf text-tx' : 'border-al bg-al-bg text-tx')}
          >
            <strong className={a.tipo === 'ok' ? 'text-ok-tx' : 'text-al-tx'}>{TITULOS[a.tipo]}</strong>
            {a.texto}
            {a.acao && (
              <Botao
                tamanho="sm"
                className="pointer-events-auto mt-2 flex toque:h-11"
                onClick={() => {
                  tirarAviso(a.id)
                  a.acao?.fazer()
                }}
              >
                {a.acao.rotulo}
              </Botao>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      </div>
      {recado}
      <CartaoCronometro />
      <SinalDeFim />
    </div>
  )
}
