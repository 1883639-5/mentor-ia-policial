// Instalar o app no aparelho: o item do menu e o cartão de Configurações (SPEC 4.17; prévia instalar, 1a a 3b). No Windows, nada disto aparece.
import { MonitorDown } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { EstadoDaInstalacao } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { CAMINHOS, DESINSTALAR, INSTALAR_NO_APARELHO } from '../textos'
import { Botao, Cartao } from './ui'

/** null onde não há o que instalar. */
export function useInstalacao(): EstadoDaInstalacao | null {
  const [estado, setEstado] = useState(() => window.pf.instalacaoLer())
  useEffect(() => {
    const cancelar = window.pf.aoMudarInstalacao(setEstado)
    setEstado(window.pf.instalacaoLer())
    return cancelar
  }, [])
  return estado
}

/** A janela de confirmação é a do navegador; cancelar não é erro. */
function useInstalar(): () => void {
  const { avisar } = useEstado()
  // `pf` chama `window.pf` antes da primeira espera: o navegador exige que seja dentro do clique
  return () => void pf('instalar').catch((e: unknown) => avisar('erro', (e as Error).message))
}

/** Ref de algo que pode sumir da tela: se sumir levando o foco, `aoSumir` diz para onde ele vai, em vez de cair no nada. */
const seSumirComFoco = (aoSumir: () => void) => (el: HTMLElement | null) => {
  if (!el) return
  return () => {
    if (!el.contains(document.activeElement)) return
    // numa nova pintura o ref é solto e preso de novo sem o elemento sair
    setTimeout(() => {
      if (!el.isConnected) aoSumir()
    })
  }
}

export function ItemInstalar({ recolhida, className, aoSumir }: { recolhida: boolean; className: string; aoSumir(): void }) {
  const estado = useInstalacao()
  const instalar = useInstalar()
  if (estado?.fase !== 'oferecida') return null
  return (
    <button ref={seSumirComFoco(aoSumir)} type="button" onClick={instalar} title={recolhida ? 'Instalar app' : undefined} aria-label={recolhida ? 'Instalar app' : undefined} className={className}>
      <MonitorDown size={18} strokeWidth={1.8} aria-hidden />
      {!recolhida && <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">Instalar app</span>}
    </button>
  )
}

const PRECISA_DE_INTERNET = <p className="m-0 text-[13px] text-mu">Para abrir, ainda precisa de internet.</p>

/** `**assim**` sai em negrito. */
const comNegrito = (texto: string): ReactNode => texto.split('**').map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))

export function CartaoInstalar(): ReactNode {
  const estado = useInstalacao()
  const instalar = useInstalar()
  const titulo = useRef<HTMLHeadingElement>(null)
  if (!estado) return null
  const toque = estado.plataforma !== 'computador'
  return (
    <Cartao aria-labelledby="titulo-instalar" className="flex flex-col gap-4 p-5">
      <h2 id="titulo-instalar" ref={titulo} tabIndex={-1} className="m-0 font-titulo text-base font-bold">
        {toque ? INSTALAR_NO_APARELHO.titulo : 'Instalar no computador'}
      </h2>
      {estado.fase === 'oferecida' && (
        <>
          <p className="m-0">
            {toque ? INSTALAR_NO_APARELHO.oferta : 'O DelogoCon ganha janela própria e ícone no menu Iniciar, e os atalhos de Ctrl 1 a Ctrl 7 passam a funcionar. É o mesmo app, com a mesma conta e os mesmos registros.'}
          </p>
          <div ref={seSumirComFoco(() => titulo.current?.focus())} className="self-start">
            <Botao variante="primario" onClick={instalar}>
              <MonitorDown size={14} aria-hidden /> Instalar app
            </Botao>
          </div>
          {PRECISA_DE_INTERNET}
        </>
      )}
      {estado.fase === 'sem-oferta' && estado.plataforma === 'apple' && (
        <>
          <p className="m-0">{comNegrito(INSTALAR_NO_APARELHO.apple)}</p>
          {PRECISA_DE_INTERNET}
        </>
      )}
      {estado.fase === 'sem-oferta' && estado.plataforma === 'android' && (
        <>
          <p className="m-0">{INSTALAR_NO_APARELHO.android}</p>
          <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">
            {INSTALAR_NO_APARELHO.passosAndroid.map((passo) => (
              <li key={passo}>{comNegrito(passo)}</li>
            ))}
          </ol>
          {PRECISA_DE_INTERNET}
        </>
      )}
      {estado.fase === 'sem-oferta' && !toque && estado.navegador !== 'outro' && (
        <>
          <p className="m-0">
            O {estado.navegador} ainda não ofereceu a instalação nesta página. Se você já instalou, abra o DelogoCon pelo menu Iniciar. Se não, instale pelo menu do {estado.navegador}:
          </p>
          <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">
            {CAMINHOS[estado.navegador].map((passo) => (
              <li key={passo}>
                <b>{passo}</b>
              </li>
            ))}
          </ol>
          {PRECISA_DE_INTERNET}
        </>
      )}
      {estado.fase === 'sem-oferta' && !toque && estado.navegador === 'outro' && (
        <p className="m-0">Para instalar, abra este endereço no Chrome ou no Edge e entre com a mesma conta. Os seus registros vão junto.</p>
      )}
      {estado.fase === 'instalada' && (
        <p role="status" className="m-0">
          {toque ? (
            comNegrito(INSTALAR_NO_APARELHO.instalado)
          ) : (
            <>
              <b>Instalado.</b> Abra o DelogoCon pelo menu Iniciar ou pela área de trabalho. Pode fechar esta aba.
            </>
          )}
        </p>
      )}
      {estado.fase === 'na-janela' && toque && <p className="m-0">{comNegrito(INSTALAR_NO_APARELHO.naJanela)}</p>}
      {estado.fase === 'na-janela' && !toque && (
        <>
          <p className="m-0">
            <b>Você está no app instalado.</b>
          </p>
          <p className="m-0 text-[13px] text-mu">
            {DESINSTALAR} Antes, espere aparecer <b>Salvo</b> na barra do topo: se você escolher apagar também os dados do site, o que não subiu se perde.
          </p>
        </>
      )}
    </Cartao>
  )
}
