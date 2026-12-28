// Perfil na barra do topo, com o seletor de concurso (prévia p1-perfil).
import { ChevronDown } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import type { PerfilVisao } from '../../../shared/canais'
import { useEstado } from '../estado'
import { Brasao, nomeDoFormato, usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { useVoltar } from '../voltar'
import { quantosCriados } from './edital-da-pessoa/textos'
import { cx } from './ui'

const estudo = (dias: number): string => (dias === 0 ? 'ainda não começou' : `${dias} ${dias === 1 ? 'dia' : 'dias'} de estudo`)
const detalhe = (p: PerfilVisao): string => [p.banca, nomeDoFormato(p.formato), estudo(p.diasDeEstudo)].filter(Boolean).join(' · ')

export function SeletorPerfil() {
  const { atual, disponiveis, recarregarPerfis } = usePerfis()
  const { tela, trocarPerfil, avisar, abrirOutroConcurso } = useEstado()
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const nome = `${atual.sigla} · ${atual.cargo}`

  useEffect(() => setAberto(false), [tela])
  useVoltar(aberto, () => setAberto(false))
  useEffect(() => {
    if (aberto) painel.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus()
  }, [aberto])

  const fechar = () => {
    setAberto(false)
    botao.current?.focus()
  }

  return (
    <div
      className="min-w-0"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && aberto) {
          e.preventDefault()
          fechar()
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setAberto(false)
      }}
    >
      <button
        ref={botao}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label={`Concurso: ${nome}. Trocar de perfil`}
        onClick={() => {
          if (aberto) return setAberto(false)
          setAberto(true)
          void recarregarPerfis().catch((e) => avisar('erro', (e as Error).message))
        }}
        className={cx('flex h-12 max-w-full cursor-pointer items-center gap-3 rounded border-0 px-2 text-left text-tx transition-colors hover:bg-hv celular:gap-2 celular:px-1', aberto ? 'bg-hv' : 'bg-transparent')}
      >
        <Brasao id={atual.id} className="h-10 w-8 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate text-[15px] leading-tight font-semibold">{nome}</span>
          {atual.banca && <span className="block truncate text-[13px] leading-tight text-mu">{atual.banca}</span>}
        </span>
        <ChevronDown size={14} className="shrink-0 text-mu celular:hidden" aria-hidden />
      </button>

      {aberto && (
        <>
          <div aria-hidden onClick={fechar} className="fixed inset-x-0 top-16 bottom-0 z-20 bg-veu toque:top-[calc(56px+env(safe-area-inset-top))]" />
          <div ref={painel} role="dialog" aria-label="Trocar de perfil" className="an-caixa absolute top-[60px] z-30 flex max-h-[calc(100vh-80px)] w-[340px] flex-col overflow-y-auto rounded-xl border border-bd bg-sf p-2 shadow-sombra toque:top-[calc(52px+env(safe-area-inset-top))] toque:max-h-[calc(100dvh-80px)]">
            <span className="num px-2 pt-1.5 pb-2 text-[10.5px] font-medium text-mu">Seu concurso</span>
            {disponiveis.map((p, i) => {
              const sel = p.id === atual.id
              return (
                <Fragment key={p.id}>
                {p.daPessoa && !disponiveis[i - 1]?.daPessoa && <span className="num mt-1.5 border-t border-bd px-2 pt-2.5 pb-2 text-[10.5px] font-medium text-mu">Seus concursos</span>}
                <button
                  type="button"
                  aria-current={sel ? 'true' : undefined}
                  onClick={() => (sel ? fechar() : void trocarPerfil(p.id))}
                  className={cx('grid shrink-0 cursor-pointer grid-cols-[36px_1fr_18px] items-center gap-2.5 rounded-lg border-0 p-2 text-left text-tx', sel ? 'bg-gold-bg' : 'bg-transparent hover:bg-hv')}
                >
                  <Brasao id={p.id} className="h-11 w-9" />
                  <span>
                    <span className="block text-[13.5px] font-bold">
                      {p.instituicao} · {p.cargo}
                    </span>
                    <span className="block text-[11.5px] text-mu">{detalhe(p)}</span>
                  </span>
                  <span className="font-bold" aria-hidden>
                    {sel ? '✓' : ''}
                  </span>
                </button>
                </Fragment>
              )
            })}
            {recursos().outroConcurso && (
              <div className="mt-1.5 flex flex-col border-t border-bd pt-1.5">
                <button type="button" onClick={() => abrirOutroConcurso('subir')} className="grid shrink-0 cursor-pointer grid-cols-[36px_1fr] items-center gap-2.5 rounded-lg border-0 bg-transparent p-2 text-left text-tx hover:bg-hv">
                  <span aria-hidden className="text-center text-[22px] font-medium">
                    +
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-bold">Outro concurso</span>
                    <span className="block text-[11.5px] text-mu">{quantosCriados(disponiveis.filter((p) => p.daPessoa).length)}</span>
                  </span>
                </button>
              </div>
            )}
            <p className="m-0 mt-1.5 border-t border-bd px-2 pt-2.5 pb-1 text-[11.5px] leading-[1.45] text-mu">Cada perfil tem o próprio plano, histórico, reforços e Arena. Trocar de perfil recarrega o app; nada se perde.</p>
          </div>
        </>
      )}
    </div>
  )
}
