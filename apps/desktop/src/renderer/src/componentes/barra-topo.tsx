// Barra do topo: concurso aberto, tempo do bloco, busca e tema (prévia do redesign Divisa).
import { patenteDe } from '@pf/core-engine'
import { Moon, PanelLeftClose, PanelLeftOpen, Pause, Play, Search, Sun, type LucideIcon } from 'lucide-react'
import { useEstado } from '../estado'
import { useLeituraDoCrono } from './leitura-do-crono'
import { useFormato } from '../formato-tela'
import { AvisoNuvem } from './aviso-nuvem'
import { Avatar, Graduacao } from './mentor'
import { cx } from './ui'
import { relogio } from '../formato'
import { SeletorPerfil } from './seletor-perfil'

/** Quem está estudando: nome e graduação; abre o perfil. */
function BotaoPerfil() {
  const { config, tela, navegar } = useEstado()
  const { nome, indice } = patenteDe(Object.keys(config?.divisas ?? {}).length)
  return (
    <button type="button" aria-label="Seu perfil" aria-current={tela === 'perfil' ? 'page' : undefined} onClick={() => navegar('perfil')} className={cx('ml-1 flex h-full shrink-0 cursor-pointer items-center gap-3 border-0 bg-transparent pr-1 pl-3 text-tx hover:bg-hv', tela === 'perfil' && 'bg-hv')}>
      <span className="flex flex-col text-right leading-tight max-[1100px]:hidden">
        <strong className="max-w-[180px] truncate text-sm">{config?.nome || 'Seu nome'}</strong>
        <span className="text-xs text-mu">{nome}</span>
      </span>
      <Graduacao indice={indice} className="w-[26px] flex-none" />
      <Avatar tamanho={40} />
    </button>
  )
}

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
  const { leitura } = useLeituraDoCrono(crono)
  const correndo = leitura.situacao === 'estudando' || leitura.situacao === 'descansando'
  const descansa = leitura.situacao === 'descansando' || leitura.situacao === 'esperando'
  const Icone = correndo ? Pause : Play
  return (
    <button type="button" aria-label={descansa ? 'Tempo do bloco: abrir o cronômetro (descanso)' : 'Tempo do bloco: abrir o cronômetro'} title="Abrir o cronômetro (Ctrl 2)" onClick={() => navegar('foco')} className="num flex h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded border-0 bg-sf2 px-3 text-base font-semibold text-tx transition-colors hover:bg-hv toque:h-11 celular:gap-2 celular:px-2.5">
      <Icone size={14} fill="currentColor" className={correndo && !descansa ? 'text-gold-tx' : 'text-mu'} aria-hidden />
      <span aria-hidden>{relogio(leitura.mostradorSeg)}</span>
    </button>
  )
}

export function BarraTopo() {
  const { config, salvarConfig, alternarTema, setPaletaAberta } = useEstado()
  const recolhida = config?.barraRecolhida ?? false
  const escuro = (config?.tema ?? 'escuro') === 'escuro'
  // no celular e no tablet, recolher, busca, tema e perfil vão para o Mais (SPEC 4.18)
  const toque = useFormato() !== 'computador'
  return (
    <div data-barra-topo className="flex h-16 shrink-0 items-center gap-1 border-b border-bd bg-sf pr-5 pl-3 toque:h-[calc(56px+env(safe-area-inset-top))] toque:pt-[env(safe-area-inset-top)] toque:pr-2 toque:pl-1.5">
      {!toque && <BotaoIcone rotulo={recolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'} icone={recolhida ? PanelLeftOpen : PanelLeftClose} onClick={() => void salvarConfig({ barraRecolhida: !recolhida })} />}
      <SeletorPerfil />
      <div className="flex-1" />
      <AvisoNuvem />
      <TempoDoBloco />
      {!toque && (
        <>
          <BotaoIcone rotulo="Buscar ou executar (Ctrl K)" icone={Search} onClick={() => setPaletaAberta(true)} />
          <BotaoIcone rotulo={escuro ? 'Mudar para o tema claro (Ctrl Shift L)' : 'Mudar para o tema escuro (Ctrl Shift L)'} icone={escuro ? Moon : Sun} onClick={alternarTema} />
          <BotaoPerfil />
        </>
      )}
    </div>
  )
}
