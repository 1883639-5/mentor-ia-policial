// Excluir um concurso da pessoa (desenho de 2026-12-27, seção 6): antes de confirmar, o que some e o que fica.
import { useEffect, useState } from 'react'
import type { ResumoDaExclusao } from '../../../../shared/canais'
import { useEstado } from '../../estado'
import { Modal } from '../modal'
import { Botao } from '../ui'
import { Destaque, Fim } from './moldura'
import { listaDaExclusao } from './textos'

export function ExcluirConcurso({ onFechar }: { onFechar(): void }) {
  const { crono, preBateria, avisar, excluirConcurso } = useEstado()
  const [lido, setLido] = useState<{ r: ResumoDaExclusao; materias: number } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const api = window.pf.concursoDaPessoa!
    void Promise.all([api.exclusao(), api.ler()])
      .then(([r, e]) => {
        if (!r.ok) throw new Error(r.erro)
        if (!e.ok) throw new Error(e.erro)
        setLido({ r: r.valor, materias: e.valor.edital.blocos.reduce((n, b) => n + b.materias.length, 0) })
      })
      .catch((e: Error) => (avisar('erro', e.message), onFechar()))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!lido) return null
  const { r, materias } = lido
  const excluir = () => {
    setEnviando(true)
    setErro('')
    void excluirConcurso().then((e) => {
      if (e) (setErro(e), setEnviando(false))
    })
  }
  return (
    <Modal titulo={`Excluir ${r.nome}?`} onFechar={onFechar} largura={540}>
      <p className="m-0 text-sm">Sai deste e dos seus outros aparelhos:</p>
      <ul className="num m-0 flex list-disc flex-col gap-1.5 pl-[18px] text-sm">
        {listaDaExclusao(r, materias, crono.iniciadaEm !== null || preBateria !== null).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {(r.minutos > 0 || r.questoes > 0) && <Destaque>Essas horas e questões deixam de somar nas conquistas. As divisas que você já ganhou ficam.</Destaque>}
      {r.agendaLigada && (
        <div role="alert">
          <Destaque>
            <b>A agenda deste concurso está ligada no Google.</b> Para ela não continuar lá, desligue antes em Configurações.
          </Destaque>
        </div>
      )}
      <p className="m-0 text-[13px] text-mu">A nuvem guarda uma cópia da versão anterior. "Apagar meus dados" a remove.</p>
      {erro && (
        <p role="alert" className="m-0 text-[13px] font-medium text-al-tx">
          {erro}
        </p>
      )}
      <Fim>
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="perigo" disabled={r.agendaLigada || enviando} onClick={excluir}>
          Excluir concurso
        </Botao>
      </Fim>
    </Modal>
  )
}
