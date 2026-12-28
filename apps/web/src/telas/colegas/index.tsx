// SPEC 6.37 — Colegas: quem também aparece, o perfil de cada um e os recados a dois. Só na web, e baixada ao abrir.
import { patenteDe } from '@pf/core-engine'
import type { LinhaDeColega } from '@pf/servicos/canais'
import { ChevronLeft } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useColegas } from '../../../../desktop/src/renderer/src/colegas'
import { Graduacao } from '../../../../desktop/src/renderer/src/componentes/mentor'
import { Botao, Cartao, cx, Titulo } from '../../../../desktop/src/renderer/src/componentes/ui'
import { useFormato, useLarga } from '../../../../desktop/src/renderer/src/formato-tela'
import { useVoltar } from '../../../../desktop/src/renderer/src/voltar'
import { Entrada, SeuCartao } from './cartao'
import { Ficha } from './ficha'
import { Recados } from './recados'
import { Retrato } from './retrato'
import { escolher, useSelecao, type Selecao } from './selecao'

function Linha({ l }: { l: LinhaDeColega }) {
  const p = l.perfil
  const grau = p && patenteDe(p.numeros.divisas)
  return (
    <li className="border-b border-bd last:border-b-0">
      <button
        type="button"
        onClick={() => escolher({ uid: l.uid, aba: l.novo || !p ? 'recados' : 'perfil' })}
        className="grid w-full cursor-pointer grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-3.5 border-0 bg-transparent px-2 py-[11px] text-left text-tx hover:bg-hv"
      >
        <Retrato bicho={p?.bicho ?? 'onca'} foto={p?.foto ?? null} tamanho={48} />
        <span className="min-w-0">
          <strong className="block font-semibold [overflow-wrap:anywhere]">{p?.apelido ?? 'Não aparece mais'}</strong>
          <span className="line-clamp-2 text-[13.5px] text-mu [overflow-wrap:anywhere]">{p ? p.frase || p.foco : 'A conversa ficou aqui'}</span>
        </span>
        <span className="flex items-center gap-3 text-[13.5px] text-mu">
          {l.novo && <span className="rounded bg-gold px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-sobre-gold">Recado novo</span>}
          {grau && (
            <>
              <span className="celular:hidden">{grau.nome}</span>
              <span aria-hidden className="w-6">
                <Graduacao indice={grau.indice} />
              </span>
            </>
          )}
        </span>
      </button>
    </li>
  )
}

function Visita({ s, linha }: { s: NonNullable<Selecao>; linha: LinhaDeColega | undefined }) {
  const formato = useFormato()
  const larga = useLarga()
  const lado = formato === 'computador' || (formato === 'tablet' && larga)
  const voltar = () => escolher(null)
  useVoltar(true, voltar)
  const perfil = (
    <Cartao className="p-5 celular:p-4">{linha?.perfil ? <Ficha p={linha.perfil} /> : <p className="m-0 text-mu">Esta pessoa não aparece mais em Colegas.</p>}</Cartao>
  )
  const recados = <Recados key={s.uid} uid={s.uid} linha={linha} />
  return (
    <>
      <button type="button" onClick={voltar} className="flex w-fit cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-sm font-semibold text-gold-tx hover:underline toque:min-h-11">
        <ChevronLeft size={16} aria-hidden /> Voltar aos colegas
      </button>
      {lado ? (
        <div className="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-4 max-[1000px]:grid-cols-1">
          {perfil}
          {recados}
        </div>
      ) : (
        <>
          <div role="group" aria-label="O que ver" className="grid grid-cols-2 border border-bd">
            {(['perfil', 'recados'] as const).map((aba) => (
              <button
                key={aba}
                type="button"
                aria-pressed={s.aba === aba}
                onClick={() => escolher({ ...s, aba })}
                className={cx('min-h-11 cursor-pointer border-0 text-[15px] font-semibold', s.aba === aba ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu')}
              >
                {aba === 'perfil' ? 'Perfil' : 'Recados'}
                {aba === 'recados' && linha?.novo && s.aba !== 'recados' && <span className="ml-2 rounded bg-gold px-1.5 text-xs text-sobre-gold">novo</span>}
              </button>
            ))}
          </div>
          {s.aba === 'perfil' ? perfil : recados}
        </>
      )}
    </>
  )
}

export default function TelaColegas() {
  const e = useColegas()
  const s = useSelecao()
  const [erro, setErro] = useState<string | null>(null)
  const [cartao, setCartao] = useState(false)
  const carregar = useCallback(async () => {
    setErro(null)
    const r = await window.pf.colegas!.carregar()
    if (!r.ok) setErro(r.erro)
  }, [])
  // de novo quando a ficha acaba de ser criada
  const dentro = e?.fase === 'dentro'
  useEffect(() => {
    void carregar()
  }, [carregar, dentro])
  useEffect(() => () => escolher(null), [])

  if (!e) return null
  if (e.fase === 'fora') return <Entrada aoEntrar={() => void carregar()} />
  // a conversa abre antes de a lista chegar: quem veio do aviso não espera
  if (s && e.fase === 'dentro') return <Visita s={s} linha={e.lista?.find((l) => l.uid === s.uid)} />
  return (
    <>
      <Titulo sub="Perfis e recados de quem também usa o app" acao={e.lista && <Botao onClick={() => setCartao(true)} className="toque:h-11">Seu cartão</Botao>}>
        Colegas
      </Titulo>
      {erro && !e.lista ? (
        <Cartao className="flex flex-col items-start gap-3.5 p-5">
          <p role="alert" className="m-0">
            {erro} O resto do app continua funcionando.
          </p>
          <Botao onClick={() => void carregar()} className="toque:h-11">
            Tentar de novo
          </Botao>
        </Cartao>
      ) : !e.lista ? (
        <p role="status" className="m-0 text-mu">
          Carregando os colegas…
        </p>
      ) : e.lista.length === 0 ? (
        <Cartao className="p-5">
          <p className="m-0">Nenhum colega apareceu ainda. Quando alguém aparecer, o perfil fica aqui.</p>
        </Cartao>
      ) : (
        <Cartao aria-label="Colegas" className="px-5 py-2 celular:px-2">
          <ul className="m-0 list-none p-0">
            {e.lista.map((l) => (
              <Linha key={l.uid} l={l} />
            ))}
          </ul>
        </Cartao>
      )}
      {cartao && <SeuCartao onFechar={() => setCartao(false)} />}
    </>
  )
}
