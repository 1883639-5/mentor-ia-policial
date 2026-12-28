// SPEC 6.36 — a imagem de um card de baralho: vem do pacote como `data:`, ocupa a largura do card e amplia no toque.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal } from '../modal'
import { marcaDosBaralhos, useSituacaoDosBaralhos } from './situacao'

const aviso = 'rounded border border-dashed border-bd2 px-3 py-4 text-center text-sm font-normal text-mu'

/** `m`: a imagem no texto do card; null, não veio no arquivo. Quem usa põe `key` por baralho e imagem. */
export function ImagemDoBaralho({ baralhoId, m }: { baralhoId: string; m: number | null }) {
  /** undefined: buscando; null: ainda não está neste aparelho */
  const [endereco, setEndereco] = useState<string | null | undefined>(undefined)
  const [ampliada, setAmpliada] = useState(false)
  const atual = useRef(endereco)
  atual.current = endereco
  const marca = marcaDosBaralhos(useSituacaoDosBaralhos())

  const buscar = useCallback(() => {
    if (m === null) return
    void window.pf.baralhoAnki?.imagem(baralhoId, m).then(setEndereco)
  }, [baralhoId, m])
  useEffect(buscar, [buscar])
  // chegou mais do baralho, ou a internet voltou: tenta de novo só a que falta
  useEffect(() => {
    if (atual.current === null) buscar()
  }, [marca, buscar])
  useEffect(() => {
    if (endereco !== null) return
    window.addEventListener('online', buscar)
    return () => window.removeEventListener('online', buscar)
  }, [endereco, buscar])

  if (m === null) return <p className={`m-0 ${aviso}`}>Imagem não veio no baralho</p>
  if (endereco === null) return <p className={`m-0 ${aviso}`}>A imagem ainda não chegou a este aparelho.</p>
  if (endereco === undefined) return <p className={`m-0 ${aviso}`}>Carregando a imagem…</p>
  return (
    <>
      <button type="button" aria-label="Ampliar a imagem" onClick={() => setAmpliada(true)} className="block w-full cursor-zoom-in border-0 bg-transparent p-0">
        {/* a imagem alta não empurra as respostas para fora da tela; o toque amplia */}
        <img src={endereco} alt="Imagem do card" className="mx-auto block h-auto max-h-[45vh] w-auto max-w-full rounded" />
      </button>
      {ampliada && (
        <Modal titulo="Imagem do card" largura={1100} onFechar={() => setAmpliada(false)} focoNaCaixa>
          <div className="max-h-[75vh] overflow-auto">
            <img src={endereco} alt="Imagem do card, ampliada" className="block h-auto w-full min-w-[640px]" />
          </div>
        </Modal>
      )}
    </>
  )
}
