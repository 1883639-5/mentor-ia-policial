// SPEC 6.36 — o texto do card de baralho, montado em elementos do React. O HTML do Anki nunca vai para a tela.
import type { Pedaco, Rico } from '@pf/core-engine'
import type { ReactNode } from 'react'
import { cx } from '../ui'
import { ImagemDoBaralho } from './imagem'

function Trecho({ p }: { p: Pedaco }) {
  let r: ReactNode = p.s
  if (p.sub) r = <sub>{r}</sub>
  if (p.sup) r = <sup>{r}</sup>
  if (p.u) r = <u>{r}</u>
  if (p.i) r = <i>{r}</i>
  if (p.b) r = <b>{r}</b>
  if (p.h) r = <mark className="rounded-sm bg-gold-bg px-0.5 text-gold-tx">{r}</mark>
  if (p.url)
    r = (
      <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-gold-tx underline">
        {r}
      </a>
    )
  return <>{r}</>
}

const trechos = (x: Pedaco[]) => x.map((p, i) => <Trecho key={i} p={p} />)

export function TextoRico({ rico, baralhoId, className }: { rico: Rico; baralhoId: string; className?: string }) {
  const partes: ReactNode[] = []
  let itens: ReactNode[] = []
  const fecharLista = () => {
    if (!itens.length) return
    partes.push(
      <ul key={`ul-${partes.length}`} className="m-0 flex flex-col gap-1 pl-5">
        {itens}
      </ul>
    )
    itens = []
  }
  rico.forEach((b, i) => {
    if (b.t === 'li') return void itens.push(<li key={i}>{trechos(b.x)}</li>)
    fecharLista()
    partes.push(
      b.t === 'img' ? (
        <ImagemDoBaralho key={`${baralhoId}/${b.m}/${i}`} baralhoId={baralhoId} m={b.m} />
      ) : (
        <p key={i} className="m-0">
          {trechos(b.x)}
        </p>
      )
    )
  })
  fecharLista()
  return <div className={cx('flex flex-col gap-2 [overflow-wrap:anywhere]', className)}>{partes}</div>
}
