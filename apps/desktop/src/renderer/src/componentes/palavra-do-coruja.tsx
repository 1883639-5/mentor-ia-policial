// Desenho 2026-12-19, seção 9: uma frase ou um versículo do Coruja ao lado do cronômetro.
import { useEffect, useState } from 'react'
import { escolherPalavra, type Palavra } from '@pf/core-engine'
import { useEstado } from '../estado'
import { Mentor } from './mentor'
import { Cartao } from './ui'

/** A última palavra mostrada: não se repete quando a tela abre de novo. */
let anterior: string | null = null

/** Sorteia quando a tela abre e quando entra um registro no dia; nunca com o relógio correndo. */
export function PalavraDoCoruja({ registros }: { registros: number | undefined }) {
  const versiculos = useEstado().config?.versiculos
  const [palavra, setPalavra] = useState<Palavra | null>(null)

  useEffect(() => {
    if (versiculos === undefined || registros === undefined) return
    const nova = escolherPalavra({ versiculos, anterior, sorteio: Math.random() })
    anterior = nova.texto
    setPalavra(nova)
  }, [versiculos, registros])

  if (!palavra) return null
  return (
    <Cartao aria-labelledby="h-palavra" className="flex items-start gap-3.5 p-[18px]">
      <span aria-hidden className="w-[76px] flex-none overflow-hidden rounded bg-(--ninho) p-1">
        <Mentor />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="h-palavra" className="m-0 mb-1.5 font-titulo text-[15px] font-bold">
          Palavra do Coruja
        </h2>
        <blockquote className="m-0 text-[15px] leading-[1.55] text-pretty">{palavra.texto}</blockquote>
        {palavra.ref && <cite className="mt-2 block text-xs font-semibold text-mu not-italic">{palavra.ref} · Bíblia Livre</cite>}
      </div>
    </Cartao>
  )
}
