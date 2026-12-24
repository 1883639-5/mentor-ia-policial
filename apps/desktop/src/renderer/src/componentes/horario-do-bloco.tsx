// SPEC 6.31 — a hora do bloco no painel e "Trocar de horário" (prévia aprovada em docs/design/previas/horarios).
import { useEffect, useState } from 'react'
import type { DetalheBloco, ItemSemana } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { duracaoCurta } from '../formato'
import { estudadoNoDia, faixaTexto, opcoesDeTroca } from '../horarios'
import { useMinuto } from '../minuto'
import { Botao } from './ui'

type Props = {
  item: ItemSemana
  sessoes: DetalheBloco['sessoes']
  /** muda quando o card muda: a lista de troca é lida de novo */
  versao: number
  onMudou(): void
}

export function HorarioDoBloco({ item, sessoes, versao, onMudou }: Props) {
  const { avisar } = useEstado()
  const minuto = useMinuto()
  const [lista, setLista] = useState<{ itens: ItemSemana[]; cabem: string[] }>({ itens: [], cabem: [] })
  const [trocando, setTrocando] = useState(false)
  const troca = item.status === 'pendente' && !item.extra && !!item.data

  useEffect(() => {
    if (!troca) return
    // quem cabe depende do card, da ordem do dia e da hora que passa: a conta é do motor
    void Promise.all([pf('semanaLer'), pf('itensTrocaveis', item.id)])
      .then(([s, cabem]) => setLista({ itens: s.itens, cabem }))
      .catch((e: Error) => avisar('erro', e.message))
  }, [troca, item.id, item.horario?.ini, versao, minuto, avisar])

  const opcoes = troca ? opcoesDeTroca(lista.itens, lista.cabem) : []
  const estudado = item.data ? estudadoNoDia(sessoes, item.data) : null
  const trocarCom = (comId: string) =>
    void pf('itensTrocar', item.id, comId)
      .then((r) => {
        // a recusa (a trava didática, o que não cabe) aparece como a de Mover
        if (!r.ok) return avisar('erro', r.mensagem)
        setTrocando(false)
        onMudou()
      })
      .catch((e: Error) => avisar('erro', e.message))

  return (
    <div className="flex flex-col gap-2">
      <dl className="num m-0 grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1.5 text-[13px]">
        <dt className="text-mu">Horário</dt>
        <dd className="m-0 font-semibold">{item.horario ? faixaTexto(item.horario) : 'Sem horário: não cabe nas faixas'}</dd>
        {estudado && (
          <>
            <dt className="text-mu">Estudado</dt>
            <dd className="m-0 font-semibold">{faixaTexto(estudado)}</dd>
          </>
        )}
      </dl>
      {opcoes.length > 0 && (
        <>
          <Botao tamanho="sm" className="self-start" aria-expanded={trocando} onClick={() => setTrocando((t) => !t)}>
            Trocar de horário
          </Botao>
          {trocando && (
            <div role="group" aria-label="Trocar de lugar com" className="flex flex-col gap-1.5">
              <span className="text-[13px] text-mu">Trocar de lugar com:</span>
              {opcoes.map((o) => (
                <button key={o.id} type="button" onClick={() => trocarCom(o.id)} className="min-h-11 cursor-pointer rounded-sm border border-bd2 bg-transparent px-3 py-2 text-left text-[13px] text-tx hover:border-gold hover:bg-gold-bg">
                  <b className="num">{faixaTexto(o.hora)}</b> · {o.nome}
                  <small className="block text-mu">
                    {o.tipos} · {duracaoCurta(o.min)}
                  </small>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
