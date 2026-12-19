// Markdown enxuto para o Bizu e a Ajuda (títulos, listas, **negrito**, *itálico*, `código`, tabelas e "> " destaque). Sem HTML cru.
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

export function Markdown({ texto, espacado = false }: { texto: string; espacado?: boolean }) {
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
  let tabela: string[][] = []
  const fecharTabela = () => {
    if (!tabela.length) return
    const [cab, ...linhas] = tabela
    blocos.push(
      <div key={blocos.length} className="overflow-x-auto rounded-lg border border-bd">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-sf2">
              {cab!.map((c, i) => (
                <th key={i} scope="col" className="px-3 py-2 text-left text-xs font-semibold text-mu">
                  {emLinha(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i} className="border-t border-bd">
                {l.map((c, j) => (
                  <td key={j} className="px-3 py-1.5 align-top">
                    {emLinha(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
    tabela = []
  }
  for (const linha of texto.split(/\r?\n/)) {
    if (/^\s*\|.*\|\s*$/.test(linha)) {
      fecharLista()
      if (!/^\s*\|[\s:|-]+\|\s*$/.test(linha)) tabela.push(linha.trim().slice(1, -1).split('|').map((c) => c.trim()))
      continue
    }
    fecharTabela()
    const destaque = /^>\s+(.*)$/.exec(linha)
    if (destaque) {
      fecharLista()
      blocos.push(
        <p key={blocos.length} className="m-0 rounded-r-lg border-l-[3px] border-fed bg-fed-bg px-3.5 py-2.5 text-[13px]">
          {emLinha(destaque[1]!)}
        </p>
      )
      continue
    }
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
  fecharTabela()
  return <div className={espacado ? 'flex flex-col gap-3 text-sm leading-relaxed' : 'flex flex-col gap-1.5 text-sm leading-relaxed'}>{blocos}</div>
}
