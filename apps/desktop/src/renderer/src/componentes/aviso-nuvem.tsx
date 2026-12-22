// SPEC 6.28 — a situação dos registros na barra do topo (prévia nuvem, 1a a 1e). Só onde há nuvem.
import { CloudCheck, CloudOff, CloudUpload } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { EstadoDaNuvem } from '../../../shared/canais'
import { useEstado } from '../estado'
import { avisoDaNuvem, type IconeDaNuvem } from '../nuvem-textos'
import { recursos } from '../recursos'
import { cx } from './ui'

export const ICONES_DA_NUVEM: Record<IconeDaNuvem, typeof CloudCheck> = { salvo: CloudCheck, subindo: CloudUpload, sem: CloudOff }

/** null onde não há nuvem. */
export function useNuvem(): EstadoDaNuvem | null {
  const [estado, setEstado] = useState(() => window.pf.nuvemLer())
  useEffect(() => {
    const cancelar = window.pf.aoMudarNuvem(setEstado)
    setEstado(window.pf.nuvemLer())
    return cancelar
  }, [])
  return estado
}

export function AvisoNuvem() {
  const estado = useNuvem()
  const { navegar } = useEstado()
  if (!recursos().nuvem || !estado) return null
  const { icone, rotulo, frase, ruim } = avisoDaNuvem(estado, new Date().toISOString())
  const Icone = ICONES_DA_NUVEM[icone]
  return (
    <>
      <button
        type="button"
        aria-label={`${frase}. Abrir Conta em Configurações`}
        title={frase}
        onClick={() => navegar('config')}
        className={cx(
          'num mr-1 flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded border-0 px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors toque:h-11 toque:min-w-11 toque:justify-center celular:gap-1.5 celular:px-1.5',
          ruim ? 'bg-al-bg text-al-tx' : 'bg-transparent text-mu hover:bg-hv hover:text-tx'
        )}
      >
        <Icone size={18} strokeWidth={1.8} aria-hidden />
        <span className="max-[1100px]:hidden toque:inline">{rotulo}</span>
      </button>
      {/* a cada envio a situação muda: o leitor de tela só ouve quando algo vai mal */}
      <span role="status" className="sr-only">
        {ruim ? frase : ''}
      </span>
    </>
  )
}
