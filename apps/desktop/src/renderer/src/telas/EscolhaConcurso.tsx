// Primeiro passo do primeiro uso: "Qual concurso?" (prévia p2-escolha).
import { useState } from 'react'
import { Botao, cx } from '../componentes/ui'
import { avisoDeIndependencia, Brasao, nomeDoFormato, usePerfis } from '../perfil'

export function EscolhaConcurso({ passos, aoContinuar }: { passos: number; aoContinuar(id: string): Promise<void> }) {
  const { atual, disponiveis, instituicoes } = usePerfis()
  const [escolhido, setEscolhido] = useState(atual.id)
  const [ocupado, setOcupado] = useState(false)

  return (
    <main className="flex h-full overflow-y-auto fundo-pontos text-tx toque:pt-[env(safe-area-inset-top)] toque:pr-[env(safe-area-inset-right)] toque:pb-[env(safe-area-inset-bottom)] toque:pl-[env(safe-area-inset-left)]">
      <div className="m-auto flex w-full flex-col items-center gap-[22px] px-8 py-8 celular:px-3.5 celular:py-4">
        <header className="flex flex-col items-center gap-2 text-center">
          <span className="num text-sm text-mu">Passo 1 de {passos}</span>
          <h1 id="pergunta-concurso" className="m-0 font-titulo text-[26px] font-extrabold tracking-[-0.5px]">
            Qual concurso você vai prestar?
          </h1>
          <p className="m-0 max-w-[560px] text-sm leading-normal text-mu">
            O Mentor monta o plano com as matérias, os tópicos e o peso de cada uma no edital escolhido. Dá para estudar para mais de um: cada perfil guarda o próprio histórico.
          </p>
        </header>

        <div role="radiogroup" aria-labelledby="pergunta-concurso" className="flex w-full max-w-[992px] justify-center gap-4 toque:flex-wrap">
          {disponiveis.map((p) => {
            const on = p.id === escolhido
            return (
              <label
                key={p.id}
                className={cx(
                  'relative flex w-[236px] min-w-0 celular:w-full cursor-pointer flex-col items-center gap-2.5 rounded bg-sf text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold',
                  on ? 'border-2 border-gold px-[17px] pt-[21px] pb-[17px]' : 'border border-bd px-[18px] pt-[22px] pb-[18px]'
                )}
              >
                <input type="radio" name="concurso" value={p.id} checked={on} onChange={() => setEscolhido(p.id)} className="sr-only" />
                {on && (
                  <span aria-hidden className="absolute top-2.5 right-3 flex size-[22px] items-center justify-center rounded-full bg-gold text-[13px] font-extrabold text-sobre-gold">
                    ✓
                  </span>
                )}
                <Brasao id={p.id} className="h-28 w-24" />
                <span className="font-titulo text-base font-bold">{p.instituicao}</span>
                <span className="-mt-1.5 text-[13px] text-mu">{p.cargoCompleto}</span>
                <span className="flex flex-wrap justify-center gap-1.5">
                  {p.banca && <span className="rounded bg-fed-bg px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-fed-tx">{p.banca}</span>}
                  <span className="rounded bg-neutro-bg px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-tx">{nomeDoFormato(p.formato)}</span>
                </span>
              </label>
            )
          })}
        </div>

        <footer className="flex w-full max-w-[992px] items-center justify-between gap-6 celular:flex-col celular:items-stretch celular:gap-3">
          <p className="m-0 max-w-[520px] text-[11.5px] leading-[1.45] text-mu">{avisoDeIndependencia(instituicoes)}</p>
          <Botao
            variante="primario"
            tamanho="lg"
            disabled={ocupado}
            onClick={() => {
              setOcupado(true)
              void aoContinuar(escolhido).finally(() => setOcupado(false))
            }}
          >
            Continuar
          </Botao>
        </footer>
      </div>
    </main>
  )
}
