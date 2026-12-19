// Barra do topo: concurso aberto, tempo do bloco, busca e tema (prévia do redesign Divisa).
import { Moon, PanelLeftClose, PanelLeftOpen, Pause, Play, Search, Sun, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { decorridoMs, useEstado } from '../estado'
import { relogio } from '../formato'
import { SeletorPerfil } from './seletor-perfil'

function BotaoIcone({ rotulo, icone: Icone, onClick }: { rotulo: string; icone: LucideIcon; onClick(): void }) {
  return (
    <button type="button" aria-label={rotulo} title={rotulo} onClick={onClick} className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu transition-colors hover:bg-hv hover:text-tx">
      <Icone size={18} strokeWidth={1.8} aria-hidden />
    </button>
  )
}

/** Tempo do bloco em qualquer tela; clicar leva ao Cronômetro, onde ele é iniciado e pausado. */
function TempoDoBloco() {
  const { crono, navegar } = useEstado()
  const correndo = crono.correndoDesde !== null
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    if (!correndo) return
    setAgora(Date.now())
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [correndo])
  const Icone = correndo ? Pause : Play
  return (
    <button type="button" aria-label="Tempo do bloco: abrir o cronômetro" title="Abrir o cronômetro (Ctrl 2)" onClick={() => navegar('foco')} className="num flex h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded border-0 bg-sf2 px-3 text-base font-semibold text-tx transition-colors hover:bg-hv">
      <Icone size={14} fill="currentColor" className={correndo ? 'text-gold-tx' : 'text-mu'} aria-hidden />
      <span aria-hidden>{relogio(decorridoMs(crono, agora) / 1000)}</span>
    </button>
  )
}

export function BarraTopo() {
  const { config, salvarConfig, alternarTema, setPaletaAberta } = useEstado()
  const recolhida = config?.barraRecolhida ?? false
  const escuro = (config?.tema ?? 'escuro') === 'escuro'
  return (
    <div className="flex h-16 shrink-0 items-center gap-1 border-b border-bd bg-sf pr-5 pl-3">
      <BotaoIcone rotulo={recolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'} icone={recolhida ? PanelLeftOpen : PanelLeftClose} onClick={() => void salvarConfig({ barraRecolhida: !recolhida })} />
      <SeletorPerfil />
      <div className="flex-1" />
      <TempoDoBloco />
      <BotaoIcone rotulo="Buscar ou executar (Ctrl K)" icone={Search} onClick={() => setPaletaAberta(true)} />
      <BotaoIcone rotulo={escuro ? 'Mudar para o tema claro (Ctrl Shift L)' : 'Mudar para o tema escuro (Ctrl Shift L)'} icone={escuro ? Moon : Sun} onClick={alternarTema} />
    </div>
  )
}
