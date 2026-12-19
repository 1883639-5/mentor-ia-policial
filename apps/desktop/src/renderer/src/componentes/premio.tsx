// SPEC 4.15 — a janela da conquista: divisa nova ou brasão de desafio.
import { lerChaveDivisa } from '@pf/core-engine'
import { useCallback, useEffect, useState } from 'react'
import type { ConquistasVisao } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { formatarNumero } from '../formato'
import { useDesafios } from './desafio'
import { Insignia, Mentor, Remendo } from './mentor'
import { Modal } from './modal'
import { Botao } from './ui'

const EVENTO = 'pf:conquistas'

/** Lê as conquistas; a divisa nova chega uma vez só e é entregue à janela, venha de que tela vier. */
export function useConquistas(): ConquistasVisao | null {
  const { versaoMotor, resumo, avisar, recarregar } = useEstado()
  const [c, setC] = useState<ConquistasVisao | null>(null)
  useEffect(() => {
    void pf('conquistasConferir')
      .then((v) => {
        setC(v)
        if (!v.novas.length) return
        window.dispatchEvent(new CustomEvent(EVENTO, { detail: v }))
        void recarregar() // a patente do topo vem da configuração
      })
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar, versaoMotor, resumo?.minutosHoje, resumo?.sessoesHoje.length])
  return c
}

type Premio = { titulo: string; texto: string; arte: React.ReactNode; aoFechar?: () => void }

export function Premios() {
  const [fila, setFila] = useState<Premio[]>([])
  const { navegar } = useEstado()
  useConquistas()
  const { dados } = useDesafios()

  useEffect(() => {
    const f = (e: Event) => {
      const v = (e as CustomEvent<ConquistasVisao>).detail
      // a primeira abertura com histórico libera várias de uma vez: uma janela só
      if (v.novas.length >= 4) {
        setFila((q) => [...q, { titulo: `${v.divisas} divisas conquistadas`, texto: `O seu histórico já contava. Você é ${v.patente.nome}.`, arte: <Insignia icone="conquistas" nivel={5} rotulo="Conquistas" className="w-28" /> }])
        return
      }
      setFila((q) => [
        ...q,
        ...v.novas.map((chave) => {
          const { trilha, nivel } = lerChaveDivisa(chave)!
          return { titulo: `${trilha.nome}, nível ${nivel}`, texto: `${formatarNumero(trilha.marcas[nivel - 1]!)} ${trilha.unidade}. Patente: ${v.patente.nome}.`, arte: <Insignia icone={trilha.id} nivel={nivel} nova rotulo={trilha.nome} className="w-28" /> }
        })
      ])
    }
    window.addEventListener(EVENTO, f)
    return () => window.removeEventListener(EVENTO, f)
  }, [])

  const novo = dados?.cumpridos.find((d) => !d.celebrado)
  useEffect(() => {
    if (!novo) return
    const titulo = 'Desafio cumprido'
    setFila((q) =>
      q.some((p) => p.titulo === titulo)
        ? q
        : [...q, { titulo, texto: `${novo.desafio.nome}. O brasão já está no seu perfil.`, arte: <Remendo icone={novo.desafio.icone} tecido={novo.desafio.tecido} selo={novo.desafio.selo} nome={novo.desafio.nome} className="w-28" />, aoFechar: () => void pf('desafioCelebrar', novo.id).catch(() => undefined) }]
    )
  }, [novo?.id])

  const fechar = useCallback(() => {
    setFila((q) => {
      q[0]?.aoFechar?.()
      return q.slice(1)
    })
  }, [])

  const atual = fila[0]
  if (!atual) return null
  return (
    <Modal titulo={atual.titulo} onFechar={fechar} largura={520}>
      <div className="flex items-stretch gap-5">
        <div className="quadro-corpo w-40 flex-none">
          <Mentor expressao="satisfeito" corte="corpo" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-3 py-2">
          {atual.arte}
          <p className="m-0 text-sm">{atual.texto}</p>
          <div className="flex gap-2">
            <Botao variante="primario" autoFocus onClick={fechar}>
              Continuar
            </Botao>
            <Botao
              onClick={() => {
                fechar()
                navegar('conquistas')
              }}
            >
              Ver conquistas
            </Botao>
          </div>
        </div>
      </div>
    </Modal>
  )
}
