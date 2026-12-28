// Subir edital: o texto das páginas da matéria que não virou assunto. Cada trecho pede uma decisão.
import type { MateriaDaPessoa, Pagina } from '@pf/core-engine'
import { Botao } from '../ui'
import * as ed from './edicao'
import { Item, type Mudar } from './materia'
import { pagina } from './textos'

export function Sobras({ m, paginas, mudar }: { m: MateriaDaPessoa; paginas: Pagina[]; mudar: Mudar }) {
  // o índice é o da lista inteira, com as já ignoradas
  const abertas = m.sobras.map((s, i) => ({ s, i })).filter(({ s }) => !s.ignorada)
  if (abertas.length === 0) return null
  return (
    <div data-sobra className="border border-bd2 bg-sf2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h3 className="m-0 text-sm font-bold">Sobrou no edital</h3>
        <Botao tamanho="sm" onClick={() => mudar((e) => ed.ignorarSobras(e, m.id))}>
          Ignorar todos
        </Botao>
      </div>
      <p className="m-0 mt-1 text-[13px] text-mu">Está nas páginas desta matéria, mas não virou assunto.</p>
      {abertas.map(({ s, i }) => (
        <Item
          key={i}
          acoes={
            <>
              <Botao tamanho="sm" onClick={() => mudar((e) => ed.sobraViraAssunto(e, m.id, i, paginas))}>
                Virar assunto
              </Botao>
              <Botao tamanho="sm" onClick={() => mudar((e) => ed.ignorarSobra(e, m.id, i))}>
                Ignorar
              </Botao>
            </>
          }
        >
          {s.texto} <span className="num text-xs whitespace-nowrap text-mu">{pagina(s.pagina)}</span>
        </Item>
      ))}
    </div>
  )
}
