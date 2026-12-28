// O aviso de recado novo, em qualquer tela (SPEC 6.37; prévia perfis-e-recados, 4).
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useColegas } from '../../../../desktop/src/renderer/src/colegas'
import { Botao } from '../../../../desktop/src/renderer/src/componentes/ui'
import { useEstado } from '../../../../desktop/src/renderer/src/estado'
import { useTelaCheiaAberta } from '../../../../desktop/src/renderer/src/tela-cheia-aberta'
import { Retrato } from './retrato'
import { escolher } from './selecao'

const FICA_MS = 12_000

export function AvisoDeRecado() {
  const { config, navegar } = useEstado()
  const cheia = useTelaCheiaAberta()
  const pedido = useColegas()?.aviso ?? null
  const aviso = cheia || !config?.onboardingConcluido ? null : pedido
  // com o mouse, o toque ou o foco nele, espera
  const [segurando, setSegurando] = useState(false)
  const chave = aviso?.chave

  useEffect(() => {
    if (chave === undefined) return setSegurando(false)
    window.pf.colegas!.avisoMostrado()
  }, [chave])
  useEffect(() => {
    if (chave === undefined || segurando) return
    const timer = setTimeout(() => window.pf.colegas!.fecharAviso(), FICA_MS)
    return () => clearTimeout(timer)
  }, [chave, segurando])

  const abrir = () => {
    escolher(aviso!.de ? { uid: aviso!.de, aba: 'recados' } : null)
    window.pf.colegas!.fecharAviso()
    navegar('colegas')
  }
  return (
    // a região fica sempre na página: criada junto com o texto, o leitor de tela não a anunciaria
    <div role="status" aria-live="polite">
      <AnimatePresence>
        {aviso && (
          <motion.div
            key="recado"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: 'easeOut' } }}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }}
            onPointerEnter={() => setSegurando(true)}
            onPointerLeave={() => setSegurando(false)}
            onFocus={() => setSegurando(true)}
            onBlur={() => setSegurando(false)}
            data-aviso-de-recado
            className="pointer-events-auto grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded border border-l-4 border-bd2 border-l-gold bg-sf px-3.5 pt-3.5 pb-3 text-sm text-tx shadow-sombra"
          >
            <div className="row-span-2">
              <Retrato bicho={aviso.bicho} foto={aviso.foto} tamanho={48} />
            </div>
            <strong className="text-[15px] font-semibold [overflow-wrap:anywhere]">{aviso.titulo}</strong>
            <p className="m-0 line-clamp-2 [overflow-wrap:anywhere]">{aviso.texto}</p>
            <div className="col-span-full mt-1.5 flex justify-end gap-2 celular:*:flex-1">
              <Botao onClick={() => window.pf.colegas!.fecharAviso()} className="toque:h-11">
                Fechar
              </Botao>
              <Botao variante="primario" onClick={abrir} className="toque:h-11">
                Abrir
              </Botao>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
