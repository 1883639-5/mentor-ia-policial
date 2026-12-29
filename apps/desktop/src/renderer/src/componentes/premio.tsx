// SPEC 4.15 — a janela da conquista: divisa nova ou brevê de desafio.
import { lerChaveDivisa } from '@pf/core-engine'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ConquistasVisao } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { formatarNumero } from '../formato'
import { useDesafios } from './desafio'
import { Breve, Graduacao, Insignia, Mentor } from './mentor'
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
        void recarregar() // a graduação do topo vem da configuração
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
        setFila((q) => [...q, { titulo: `${v.divisas} divisas conquistadas`, texto: `O seu histórico já contava. Você é ${v.patente.nome}.`, arte: <Graduacao indice={v.patente.indice} className="w-24" /> }])
        return
      }
      setFila((q) => [
        ...q,
        ...v.novas.map((chave) => {
          const { trilha, nivel } = lerChaveDivisa(chave)!
          return { titulo: `${trilha.nome}, nível ${nivel}`, texto: `${formatarNumero(trilha.marcas[nivel - 1]!)} ${trilha.unidade}. Graduação: ${v.patente.nome}.`, arte: <Insignia trilha={trilha.id} nivel={nivel} nova rotulo={trilha.nome} className="w-28" /> }
        })
      ])
    }
    window.addEventListener(EVENTO, f)
    return () => window.removeEventListener(EVENTO, f)
  }, [])

  // cada cumprido entra na fila uma vez: dois de uma vez são duas janelas. O id do lendário se repete entre concursos, por isso a data junto
  const naFila = useRef(new Set<string>())
  const chave = (d: { id: string; encerradoEm: string | null }) => `${d.id} ${d.encerradoEm}`
  const novos = dados?.cumpridos.filter((d) => !d.celebrado) ?? []
  useEffect(() => {
    const entram = novos.filter((d) => !naFila.current.has(chave(d)))
    if (!entram.length) return
    for (const d of entram) naFila.current.add(chave(d))
    setFila((q) => [
      ...q,
      ...entram.map((novo) => ({
        titulo: novo.desafio.tipo === 'lendario' ? 'Brevê lendário' : 'Desafio cumprido',
        texto: `${novo.desafio.nome}. O brevê já está no seu perfil.`,
        arte: <Breve desafio={novo.desafio} className="w-56" />,
        aoFechar: () => void pf('desafioCelebrar', novo.id).catch(() => undefined)
      }))
    ])
  }, [novos.map(chave).join()])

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
