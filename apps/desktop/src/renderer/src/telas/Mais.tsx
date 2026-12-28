// As telas que não estão na barra nem no trilho (SPEC 4.18; prévia celular, 8). Só no celular e no tablet.
import { ChevronRight, Moon, Search, Sun } from 'lucide-react'
import { useRef } from 'react'
import { ItemInstalar } from '../componentes/instalacao'
import { Botao, Cartao, Titulo } from '../componentes/ui'
import { useColegas } from '../colegas'
import { nomeComRecados } from '../colegas-textos'
import { useEstado } from '../estado'
import { useFormato } from '../formato-tela'
import { itensDoMais } from '../itens-toque'
import { recursos } from '../recursos'

export function Mais() {
  const { config, navegar, abrirAjuda, alternarTema, setPaletaAberta } = useEstado()
  const formato = useFormato()
  const escuro = (config?.tema ?? 'escuro') === 'escuro'
  const recados = useColegas()?.novos ?? 0
  const primeira = useRef<HTMLButtonElement>(null)
  const itens = itensDoMais(formato === 'tablet' ? 'tablet' : 'celular', recursos())

  return (
    <>
      <Titulo sub="Tudo o que há no computador">Mais</Titulo>
      <div className="grid grid-cols-2 gap-2">
        <Botao tamanho="lg" onClick={() => setPaletaAberta(true)}>
          <Search size={16} aria-hidden /> Buscar
        </Botao>
        <Botao tamanho="lg" onClick={alternarTema}>
          {escuro ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />} {escuro ? 'Tema claro' : 'Tema escuro'}
        </Botao>
      </div>
      <Cartao className="overflow-hidden">
        <ul className="m-0 list-none divide-y divide-bd p-0">
          {itens.map((i, n) => (
            <li key={i.id}>
              <button
                ref={n === 0 ? primeira : undefined}
                type="button"
                onClick={() => (i.id === 'ajuda' ? abrirAjuda() : navegar(i.id))}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-4 text-left text-[15px] text-tx hover:bg-hv"
              >
                <span className="min-w-0 flex-1">{i.nome}</span>
                {i.id === 'colegas' && recados > 0 && (
                  <span className="num rounded bg-gold px-1.5 text-xs font-semibold text-sobre-gold">
                    {recados}
                    <span className="sr-only">{nomeComRecados('', recados)}</span>
                  </span>
                )}
                <ChevronRight size={16} className="shrink-0 text-mu" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Cartao>
      <ItemInstalar recolhida={false} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded border border-bd2 bg-transparent px-4 text-[15px] font-semibold text-tx hover:bg-hv" aoSumir={() => primeira.current?.focus()} />
    </>
  )
}
