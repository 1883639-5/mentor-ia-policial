// SPEC 4.16 — Administração: Pessoas e Dossiês. Só na web, só para quem administra, carregada quando é aberta.
import { useState } from 'react'
import { cx } from '../../../../desktop/src/renderer/src/componentes/ui'
import type { Nuvem } from '../../acesso/nuvem'
import { Dossies } from './Dossies'
import { Pessoas } from './Pessoas'

type Props = {
  nuvem: Nuvem
  /** uid de quem está usando, que não aparece na lista de pessoas */
  eu: string
  /** leva ao app aberto o dossiê que está publicado; nunca rejeita */
  sincronizar(): Promise<void>
}

const ABAS = [
  { v: 'pessoas', r: 'Pessoas' },
  { v: 'dossies', r: 'Dossiês' }
] as const

export default function Administracao({ nuvem, eu, sincronizar }: Props) {
  const [aba, setAba] = useState<(typeof ABAS)[number]['v']>('pessoas')
  return (
    <>
      {/* fundo liso atrás do título, para o texto não cair sobre os pontos */}
      <h1 className="m-0 -ml-2 self-start bg-bg px-2 py-1 font-titulo text-[30px]">Administração</h1>
      <div role="group" aria-label="Seções da administração" className="flex self-start overflow-hidden rounded border border-bd2 bg-sf">
        {ABAS.map((a) => (
          <button
            key={a.v}
            type="button"
            aria-pressed={aba === a.v}
            onClick={() => setAba(a.v)}
            className={cx('h-9 cursor-pointer border-0 px-[22px] text-sm font-semibold', aba === a.v ? 'bg-gold text-sobre-gold' : 'bg-transparent text-tx hover:bg-hv')}
          >
            {a.r}
          </button>
        ))}
      </div>
      {aba === 'pessoas' ? <Pessoas nuvem={nuvem} eu={eu} /> : <Dossies nuvem={nuvem} sincronizar={sincronizar} />}
    </>
  )
}
