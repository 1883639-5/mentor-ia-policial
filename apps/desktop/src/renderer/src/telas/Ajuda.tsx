// Tela Ajuda (plano em docs/plano-blocos-ajuda.md; prévia b3 em docs/design/previas/blocos-ajuda): índice por grupo,
// busca no texto (sem acento) e um artigo por vez, com "Veja também".
import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { recursos } from '../recursos'
import { artigosDaAjuda, artigosDisponiveis, GRUPOS_AJUDA, normalizar, type ArtigoAjuda } from '../ajuda/artigos'
import { Markdown } from '../componentes/markdown'
import { cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { usePerfis } from '../perfil'

/** Trecho do texto em volta da primeira ocorrência, sem marcação. */
function trecho(a: ArtigoAjuda, termo: string): string | null {
  const limpo = a.texto.replace(/[#*>|`]/g, ' ').replace(/\s+/g, ' ')
  const i = normalizar(limpo).indexOf(termo)
  if (i < 0) return null
  const ini = Math.max(0, i - 40)
  return `${ini > 0 ? '…' : ''}${limpo.slice(ini, i + termo.length + 60).trim()}…`
}

export function TelaAjuda() {
  const { artigoAjuda, abrirAjuda } = useEstado()
  const [busca, setBusca] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const { atual } = usePerfis()
  const artigos = useMemo(() => artigosDisponiveis(artigosDaAjuda(atual, recursos()), recursos()), [atual])
  const porId = useMemo(() => new Map(artigos.map((a) => [a.id, a])), [artigos])
  const artigo = porId.get(artigoAjuda ?? '') ?? artigos[0]!

  const termo = normalizar(busca.trim())
  const achados = useMemo(
    () => (termo ? artigos.filter((a) => normalizar(`${a.titulo} ${a.texto}`).includes(termo)).sort((x, y) => Number(!normalizar(x.titulo).includes(termo)) - Number(!normalizar(y.titulo).includes(termo))) : []),
    [termo, artigos]
  )

  // Ctrl F foca a busca da Ajuda
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        campo.current?.focus()
        campo.current?.select()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  useEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [artigo.id])

  const abrir = (id: string) => {
    abrirAjuda(id)
    setBusca('')
  }

  const Link = ({ a, on }: { a: ArtigoAjuda; on: boolean }) => (
    <button
      type="button"
      onClick={() => abrir(a.id)}
      aria-current={on ? 'page' : undefined}
      className={cx('w-full cursor-pointer rounded-md border-0 px-2 py-1.5 text-left text-[13px]', on ? 'bg-gold font-semibold text-sobre-gold' : 'bg-transparent text-tx hover:bg-sf')}
    >
      {a.titulo}
    </button>
  )

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="m-0 font-titulo text-[28px] font-extrabold tracking-[-0.5px]">{artigo.titulo}</h1>
        <span className="num text-[15px] text-mu">{artigo.grupo}</span>
      </header>

      <div className="grid grid-cols-[250px_minmax(0,1fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <nav aria-label="Artigos da ajuda" className="sticky top-0 flex max-h-[calc(100vh-7rem)] flex-col gap-3 overflow-y-auto pr-1 max-[900px]:static max-[900px]:max-h-none">
          <label className="moldura-busca flex items-center gap-2 rounded-lg border border-bd bg-sf px-2.5">
            <Search size={15} className="flex-none text-mu" aria-hidden />
            <input
              ref={campo}
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && achados[0] && abrir(achados[0].id)}
              placeholder="Buscar na ajuda…"
              aria-label="Buscar na ajuda"
              className="h-9 min-w-0 flex-1 border-0 bg-transparent text-sm text-tx outline-none placeholder:text-mu"
            />
            <kbd className="num flex-none text-[11px] text-mu toque:hidden">Ctrl F</kbd>
          </label>

          {termo ? (
            <div className="flex flex-col gap-1" aria-live="polite">
              <span className="num px-2 text-[10.5px] text-mu">
                {achados.length} {achados.length === 1 ? 'Resultado' : 'Resultados'}
              </span>
              {achados.map((a) => (
                <button key={a.id} type="button" onClick={() => abrir(a.id)} className="flex cursor-pointer flex-col gap-0.5 rounded-md border-0 bg-transparent px-2 py-1.5 text-left hover:bg-sf">
                  <span className="text-[13px] font-semibold text-tx">{a.titulo}</span>
                  <span className="line-clamp-2 text-xs text-mu">{trecho(a, termo) ?? a.grupo}</span>
                </button>
              ))}
              {achados.length === 0 && <span className="px-2 text-[13px] text-mu">Nada encontrado. Tente outra palavra, como “reforço” ou “bloco”.</span>}
            </div>
          ) : (
            GRUPOS_AJUDA.map((g) => (
              <div key={g} className="flex flex-col gap-px">
                <span className="num mb-1 px-2 text-[10.5px] text-mu">{g}</span>
                {artigos.filter((a) => a.grupo === g).map((a) => (
                  <Link key={a.id} a={a} on={a.id === artigo.id} />
                ))}
              </div>
            ))
          )}
        </nav>

        <article aria-label={artigo.titulo} className="flex max-w-[760px] flex-col gap-4 pb-6">
          <Markdown texto={artigo.texto} espacado />
          {artigo.veja && artigo.veja.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-bd pt-3 text-[13px]">
              <span className="text-mu">Veja também:</span>
              {artigo.veja.map((id) => {
                const a = porId.get(id)
                return a ? (
                  <button key={id} type="button" onClick={() => abrir(id)} className="cursor-pointer border-0 bg-transparent p-0 text-fed-tx underline underline-offset-2">
                    {a.titulo}
                  </button>
                ) : null
              })}
            </div>
          )}
        </article>
      </div>
    </>
  )
}
