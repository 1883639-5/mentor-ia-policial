// Excluir uma matéria extra (desenho de 2026-12-26, seção 6): antes de confirmar, o que sai e o que fica.
import { useEffect, useState } from 'react'
import type { ExclusaoExtra, PlanejamentoLido } from '../../../../shared/canais'
import { pf } from '../../api'
import { novoBloco, trocarMateria } from '../../cronometro'
import { useEstado } from '../../estado'
import { Modal } from '../modal'
import { Botao } from '../ui'
import { listasDaExclusao } from './contas'

const Lista = ({ titulo, itens }: { titulo: string; itens: string[] }) => (
  <div className="flex flex-col gap-1">
    <h3 className="m-0 font-titulo text-sm font-bold">{titulo}</h3>
    <ul className="num m-0 flex list-disc flex-col gap-1 pl-5 text-[13px]">
      {itens.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  </div>
)

export function ExcluirExtra({ id, onFechar, onExcluida }: { id: string; onFechar(): void; onExcluida(r: { nome: string; blocos: number; ciclo: boolean }): void }) {
  const { crono, setCrono, prefCrono, preBateria, setPreBateria, avisar } = useEstado()
  const [lido, setLido] = useState<{ e: ExclusaoExtra; ativo: PlanejamentoLido['ativo'] } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    void Promise.all([pf('extraExclusao', id), pf('planejamentoLer')])
      .then(([e, p]) => setLido({ e, ativo: p.ativo }))
      .catch((e: Error) => (avisar('erro', e.message), onFechar()))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!lido) return null
  const { e, ativo } = lido
  const ciclo = ativo?.modo === 'ciclo'
  // tempo do cronômetro ainda não gravado: correndo, pausado (mesmo depois de recarregar) ou à espera da bateria
  const comTempo = (crono.disciplinaId === id && !!crono.iniciadaEm) || (preBateria?.disciplinaId === id && preBateria.source === 'cronometro')
  const motivo = e.unica ? 'É a única matéria do planejamento em uso. Crie outro planejamento antes de excluir.' : comTempo ? 'Pare o cronômetro desta matéria antes de excluir.' : null
  const listas = listasDaExclusao(e, { ciclo, naVolta: !!ativo?.disciplinas.includes(id) })

  const excluir = () => {
    setEnviando(true)
    setErro(null)
    pf('extraExcluir', id)
      .then(({ blocos }) => {
        // o que só estava escolhido, sem tempo, é solto: a matéria some das listas
        setCrono((c) => (c.disciplinaId === id && !c.iniciadaEm ? novoBloco({ ...c, ...trocarMateria(c, '', []) }, prefCrono) : c))
        if (preBateria?.disciplinaId === id) setPreBateria(null)
        onExcluida({ nome: e.nome, blocos, ciclo })
      })
      .catch((x: Error) => (setErro(x.message), setEnviando(false)))
  }

  return (
    <Modal titulo={`Excluir ${e.nome}?`} onFechar={onFechar} largura={480}>
      {motivo ? (
        <p role="alert" className="m-0 text-sm">
          {motivo}
        </p>
      ) : (
        <>
          <Lista titulo="Sai" itens={listas.sai} />
          {listas.fica.length > 0 && <Lista titulo="Fica" itens={listas.fica} />}
        </>
      )}
      {erro && (
        <p role="alert" className="m-0 text-[13px] font-medium text-al-tx">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 celular:*:flex-1">
        <Botao onClick={onFechar} disabled={enviando}>
          Cancelar
        </Botao>
        {!motivo && (
          <Botao variante="perigo" className="border-al!" onClick={excluir} disabled={enviando}>
            Excluir matéria
          </Botao>
        )}
      </div>
    </Modal>
  )
}
