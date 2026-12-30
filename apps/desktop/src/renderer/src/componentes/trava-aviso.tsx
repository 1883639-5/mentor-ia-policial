// SPEC 6.5 — quando a mudança é da pessoa, a trava didática avisa, e ela decide.
import { Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { pf } from '../api'
import { useEstado } from '../estado'
import { Botao, cx } from './ui'

type Props = { mensagem: string; onConfirmar(): void; onEscolher(): void; className?: string; rotulos?: { confirmar: string; escolher: string } }

export function TravaAviso({ mensagem, onConfirmar, onEscolher, className, rotulos = { confirmar: 'Colocar mesmo assim', escolher: 'Escolher outro' } }: Props) {
  return (
    <div role="alert" className={cx('flex flex-col gap-2.5 rounded border border-gold bg-gold-bg px-3.5 py-3', className)}>
      <p className="m-0 flex items-start gap-2 text-[13px] leading-snug">
        <Lock size={16} className="mt-px flex-none text-gold-tx" aria-hidden />
        <span>
          <strong className="text-gold-tx">Trava didática:</strong> {mensagem.replace(/^Trava didática:\s*/, '')}
        </span>
      </p>
      <div className="flex flex-wrap gap-2 celular:[&>button]:flex-1">
        <Botao tamanho="sm" onClick={onConfirmar}>
          {rotulos.confirmar}
        </Botao>
        <Botao tamanho="sm" variante="fantasma" onClick={onEscolher}>
          {rotulos.escolher}
        </Botao>
      </div>
    </div>
  )
}

/** Mover um card de dia, com o aviso da trava por cima da tela. `aviso` vai no fim da tela que usa. */
export function useMover(aoMover: () => void): { mover(id: string, data: string | null, ordem: number): void; aviso: ReactNode } {
  const { avisar } = useEstado()
  const [trava, setTrava] = useState<{ mensagem: string; id: string; data: string | null; ordem: number } | null>(null)
  const pedir = (id: string, data: string | null, ordem: number, confirmado: boolean): void => {
    setTrava(null)
    void pf('itemMover', id, data, ordem, confirmado)
      .then((r) => {
        if (r.ok) return aoMover()
        if (r.trava) setTrava({ mensagem: r.mensagem, id, data, ordem })
        else avisar('erro', r.mensagem)
      })
      .catch((e: Error) => avisar('erro', e.message))
  }
  // no body e acima do card: dentro da tela, a animação de entrada prende o `fixed`, e o card aberto o cobre
  const caixa = trava && (
    <TravaAviso
      mensagem={trava.mensagem}
      onConfirmar={() => pedir(trava.id, trava.data, trava.ordem, true)}
      onEscolher={() => setTrava(null)}
      className="fixed bottom-6 left-1/2 z-50 w-[min(560px,calc(100vw-24px))] -translate-x-1/2 shadow-sombra toque:bottom-[calc(var(--pe)+12px)]"
    />
  )
  return { mover: (id, data, ordem) => pedir(id, data, ordem, false), aviso: caixa && createPortal(caixa, document.body) }
}
