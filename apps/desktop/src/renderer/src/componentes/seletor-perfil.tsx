// Perfil no topo da barra lateral, com o seletor de concurso (prévia p1-perfil).
import { ChevronsUpDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PerfilVisao } from '../../../shared/canais'
import { useEstado } from '../estado'
import { Brasao, nomeDoFormato, usePerfis } from '../perfil'
import { cx } from './ui'
import { Logo, NomeDoApp } from './logo'

const estudo = (dias: number): string => (dias === 0 ? 'ainda não começou' : `${dias} ${dias === 1 ? 'dia' : 'dias'} de estudo`)
const detalhe = (p: PerfilVisao): string => [p.banca, nomeDoFormato(p.formato), estudo(p.diasDeEstudo)].filter(Boolean).join(' · ')

export function SeletorPerfil({ recolhida }: { recolhida: boolean }) {
  const { atual, disponiveis, recarregarPerfis } = usePerfis()
  const { tela, trocarPerfil, avisar } = useEstado()
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const nome = `${atual.sigla} · ${atual.cargo}`

  useEffect(() => setAberto(false), [tela])
  useEffect(() => {
    if (aberto) painel.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus()
  }, [aberto])

  const fechar = () => {
    setAberto(false)
    botao.current?.focus()
  }

  return (
    <div
      className="flex flex-col gap-[7px]"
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
      <span className={cx('flex items-center gap-2 pb-0.5', recolhida ? 'justify-center' : 'pl-1.5')}>
        <Logo tamanho={22} />
        {!recolhida && <NomeDoApp className="text-[15px]" />}
      </span>
      <button
        ref={botao}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label={`Concurso: ${nome}. Trocar de perfil`}
        title={recolhida ? nome : undefined}
        onClick={() => {
          if (aberto) return setAberto(false)
          setAberto(true)
          void recarregarPerfis().catch((e) => avisar('erro', (e as Error).message))
        }}
        className={cx(
          'flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] border text-left text-tx hover:bg-bg',
          recolhida ? 'justify-center p-0.5' : 'px-2 py-[7px]',
          aberto ? 'border-gold bg-bg' : 'border-bd bg-transparent'
        )}
      >
        <Brasao id={atual.id} className="h-[42px] w-[34px] shrink-0" />
        {!recolhida && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-titulo text-sm font-extrabold tracking-[-0.2px]">{nome}</span>
              {atual.banca && <span className="mt-px block truncate text-[11.5px] text-mu">{atual.banca}</span>}
            </span>
            <ChevronsUpDown size={14} className="shrink-0 text-mu" aria-hidden />
          </>
        )}
      </button>

      {aberto && (
        <>
          <div aria-hidden onClick={fechar} className={cx('fixed inset-y-0 right-0 z-20 bg-bg/45', recolhida ? 'left-[68px]' : 'left-[232px]')} />
          <div ref={painel} role="dialog" aria-label="Trocar de perfil" className="an-caixa fixed top-[96px] left-3 z-30 flex max-h-[calc(100%-108px)] w-[340px] flex-col overflow-y-auto rounded-xl border border-bd bg-sf p-2 shadow-sombra">
            <span className="num px-2 pt-1.5 pb-2 text-[10.5px] font-medium tracking-[1.5px] text-mu">SEU CONCURSO</span>
            {disponiveis.map((p) => {
              const sel = p.id === atual.id
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-current={sel ? 'true' : undefined}
                  onClick={() => (sel ? fechar() : void trocarPerfil(p.id))}
                  className={cx('grid shrink-0 cursor-pointer grid-cols-[36px_1fr_18px] items-center gap-2.5 rounded-lg border-0 p-2 text-left text-tx', sel ? 'bg-gold-bg' : 'bg-transparent hover:bg-bg')}
                >
                  <Brasao id={p.id} className="h-11 w-9" />
                  <span>
                    <span className="block text-[13.5px] font-bold">
                      {p.instituicao} · {p.cargo}
                    </span>
                    <span className="block text-[11.5px] text-mu">{detalhe(p)}</span>
                  </span>
                  <span className="font-bold text-gold-tx" aria-hidden>
                    {sel ? '✓' : ''}
                  </span>
                </button>
              )
            })}
            <p className="m-0 mt-1.5 border-t border-bd px-2 pt-2.5 pb-1 text-[11.5px] leading-[1.45] text-mu">Cada perfil tem o próprio plano, histórico, reforços e Arena. Trocar de perfil recarrega o app; nada se perde.</p>
          </div>
        </>
      )}
    </div>
  )
}
