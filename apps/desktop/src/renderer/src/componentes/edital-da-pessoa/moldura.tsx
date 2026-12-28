// Subir edital: a moldura dos passos, e o aviso que entra no lugar da leitura quando ela não dá certo.
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Botao, cx } from '../ui'
import { NOME_DA_ACAO, type AcaoDoAviso, type AvisoDaLeitura } from './textos'

const PASSOS = ['Edital', 'Cargo', 'Conferir']

function Passos({ atual }: { atual: number }) {
  return (
    <>
      <ol className="m-0 flex list-none gap-1.5 p-0">
        {PASSOS.map((nome, i) => (
          <li key={nome} aria-current={i === atual ? 'step' : undefined} className={cx('flex-1 border-t-[3px] pt-1.5 text-xs font-semibold celular:pt-0 celular:text-[0px]', i < atual ? 'border-gold text-ok-tx' : i === atual ? 'border-gold text-gold-tx' : 'border-bd text-mu')}>
            {nome}
          </li>
        ))}
      </ol>
      <p aria-hidden className="m-0 hidden text-[13px] font-semibold text-gold-tx celular:block">
        Passo {atual + 1} de {PASSOS.length} · {PASSOS[atual]}
      </p>
    </>
  )
}

/** Cada passo monta uma moldura nova (use `key`): o título recebe o foco, para o teclado e o leitor de tela seguirem dali. */
export function Moldura({ titulo, passo, onFechar, children }: { titulo: string; passo: number; onFechar(): void; children: ReactNode }) {
  const cabeca = useRef<HTMLHeadingElement>(null)
  useEffect(() => cabeca.current?.focus(), [])
  return (
    <section aria-label={titulo} className="mx-auto flex w-[660px] max-w-full flex-col gap-3.5 rounded border border-bd bg-sf p-5 text-sm shadow-sombra celular:gap-4 celular:p-4">
      <div className="flex items-center justify-between gap-2.5">
        <h1 ref={cabeca} tabIndex={-1} className="m-0 font-titulo text-[17px] leading-tight font-bold uppercase outline-none!">
          {titulo}
        </h1>
        <button type="button" aria-label="Fechar" onClick={onFechar} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu hover:bg-hv hover:text-tx toque:w-11">
          <X size={18} aria-hidden />
        </button>
      </div>
      <Passos atual={passo} />
      {children}
    </section>
  )
}

export const Destaque = ({ children }: { children: ReactNode }) => <div className="border border-l-[3px] border-bd2 border-l-gold bg-sf px-3 py-2 text-[13px] leading-normal">{children}</div>

export const Fim = ({ children }: { children: ReactNode }) => <div className="ml-auto flex flex-wrap justify-end gap-2 celular:w-full celular:*:flex-auto">{children}</div>

export function CartaoDoAviso({ aviso, onAcao }: { aviso: AvisoDaLeitura; onAcao(a: AcaoDoAviso): void }) {
  return (
    <div role="alert" className="flex flex-col gap-2 border border-bd bg-sf2 p-4">
      <h2 className="m-0 text-sm font-bold">{aviso.titulo}</h2>
      <p className="m-0 text-[13px] leading-normal">{aviso.texto}</p>
      <Fim>
        {aviso.acoes.map((a, i) => (
          <Botao key={a} tamanho="sm" variante={i === aviso.acoes.length - 1 ? 'primario' : 'secundario'} onClick={() => onAcao(a)}>
            {NOME_DA_ACAO[a]}
          </Botao>
        ))}
      </Fim>
    </div>
  )
}
