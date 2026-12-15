// Markdown enxuto para o Bizu (títulos, listas, **negrito**, *itálico*, `código`). Sem HTML cru.
import type { ReactNode } from 'react'

function emLinha(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2)
      return (
        <code key={i} className="num rounded bg-neutro-bg px-1 text-[0.92em]">
          {p.slice(1, -1)}
        </code>
      )
    return p
  })
}

export function Markdown({ texto }: { texto: string }) {
  const blocos: ReactNode[] = []
  let itens: ReactNode[] = []
  let ordenada = false
  const fecharLista = () => {
    if (!itens.length) return
    const L = ordenada ? 'ol' : 'ul'
    blocos.push(
      <L key={blocos.length} className={ordenada ? 'm-0 list-decimal pl-5' : 'm-0 list-disc pl-5'}>
        {itens}
      </L>
    )
    itens = []
  }
  for (const linha of texto.split(/\r?\n/)) {
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(linha)
    const marca = /^\s*[-*]\s+(.*)$/.exec(linha)
    const titulo = /^(#{1,6})\s+(.*)$/.exec(linha)
    if (num || marca) {
      if (ordenada !== !!num) fecharLista()
      ordenada = !!num
      itens.push(<li key={itens.length}>{emLinha((num ?? marca)![1]!)}</li>)
      continue
    }
    fecharLista()
    if (titulo)
      blocos.push(
        <strong key={blocos.length} className="font-titulo text-[15px]">
          {emLinha(titulo[2]!)}
        </strong>
      )
    else if (linha.trim()) blocos.push(<p key={blocos.length} className="m-0">{emLinha(linha)}</p>)
  }
  fecharLista()
  return <div className="flex flex-col gap-1.5 text-sm leading-relaxed">{blocos}</div>
}
