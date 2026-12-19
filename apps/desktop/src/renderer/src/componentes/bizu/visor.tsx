// SPEC 4.8 — o Bizu só para leitura, sem montar um editor.
import { Fragment, type ReactNode } from 'react'
import type { BlocoBizu, DocBizu, TrechoBizu } from '@pf/core-engine'

function trecho(t: TrechoBizu, i: number): ReactNode {
  if (t.type === 'hardBreak') return <br key={i} />
  // a primeira marca é a de fora (o marca-texto vem primeiro no documento)
  const no = [...(t.marks ?? [])].reverse().reduce<ReactNode>((dentro, m) => {
    if (m.type === 'bold') return <strong>{dentro}</strong>
    if (m.type === 'italic') return <em>{dentro}</em>
    if (m.type === 'underline') return <u>{dentro}</u>
    if (m.type === 'marca') return <mark data-marca={m.attrs.cor}>{dentro}</mark>
    const { fonte, tamanho, cor } = (m as Extract<typeof m, { type: 'estilo' }>).attrs
    return (
      <span data-fonte={fonte} data-cor={cor} style={tamanho ? { fontSize: tamanho } : undefined}>
        {dentro}
      </span>
    )
  }, t.text)
  return <Fragment key={i}>{no}</Fragment>
}

function bloco(b: BlocoBizu, i: number): ReactNode {
  if (b.type === 'bulletList') return <ul key={i}>{b.content.map((x, j) => <li key={j}>{x.content.map(bloco)}</li>)}</ul>
  if (b.type === 'orderedList') return <ol key={i} start={b.attrs?.start}>{b.content.map((x, j) => <li key={j}>{x.content.map(bloco)}</li>)}</ol>
  const dentro = b.content?.map(trecho) ?? <br />
  const alinhar = b.attrs?.alinhar
  if (b.type === 'heading') return b.attrs.level === 1 ? <h1 key={i} data-alinhar={alinhar}>{dentro}</h1> : <h2 key={i} data-alinhar={alinhar}>{dentro}</h2>
  return <p key={i} data-alinhar={alinhar}>{dentro}</p>
}

export function VisorBizu({ doc, className }: { doc: DocBizu; className?: string }) {
  return <div className={className ? `bizu-doc ${className}` : 'bizu-doc'}>{doc.content.map(bloco)}</div>
}
