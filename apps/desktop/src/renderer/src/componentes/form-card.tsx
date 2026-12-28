// Formulário de card (SPEC 6.9): Certo/Errado ou pergunta e resposta; serve para criar e editar.
import { useState } from 'react'
import type { Card } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { Botao, Segmentado, campoBase, cx } from './ui'
import { comAOpcaoDoRegistro } from './extras/contas'

export function FormCard({ card, onSalvo }: { card?: Card; onSalvo(): void }) {
  const { disciplinas, avisar } = useEstado()
  const [tipo, setTipo] = useState<'cebraspe' | 'pergunta_resposta'>(card?.tipo === 'pergunta_resposta' ? 'pergunta_resposta' : 'cebraspe')
  const [disciplinaId, setDisciplinaId] = useState(card?.disciplinaId ?? disciplinas[0]?.id ?? '')
  const [frente, setFrente] = useState(card?.frente ?? '')
  const [verso, setVerso] = useState(card?.verso ?? '')
  const [gabarito, setGabarito] = useState<'C' | 'E' | null>(card?.gabarito ?? null)
  const [pegadinha, setPegadinha] = useState(card?.pegadinha ?? '')
  const [fundamento, setFundamento] = useState(card?.fundamento ?? '')
  const ce = tipo === 'cebraspe'
  // card de matéria que saiu das listas: ela continua sendo a opção dele
  const materias = comAOpcaoDoRegistro(disciplinas, card?.disciplinaId, card?.disciplina)

  const salvar = () => {
    const comum = { disciplinaId, frente, verso: ce ? null : verso, gabarito: ce ? gabarito : null, pegadinha: ce ? pegadinha : null, fundamento: ce ? fundamento : null }
    const p = card ? pf('cardEditar', card.id, comum) : pf('cardCriar', { tipo, ...comum })
    void p
      .then(() => {
        avisar('ok', card ? 'Card atualizado.' : 'Card salvo. Ele já entra na fila de hoje.')
        if (!card) {
          setFrente('')
          setVerso('')
          setPegadinha('')
          setFundamento('')
          setGabarito(null)
        }
        onSalvo()
      })
      .catch((e: Error) => avisar('erro', e.message))
  }

  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        salvar()
      }}
    >
      {!card && (
        <Segmentado
          rotulo="Tipo"
          valor={tipo}
          onChange={setTipo}
          opcoes={[
            { v: 'cebraspe', r: 'Certo ou Errado' },
            { v: 'pergunta_resposta', r: 'Pergunta e resposta' }
          ]}
        />
      )}
      <label className="flex flex-col gap-1 text-[13px] text-mu">
        Disciplina
        <select value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)} className={campoBase}>
          {materias.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[13px] text-mu">
        {ce ? 'Afirmativa' : 'Pergunta'}
        <textarea rows={3} value={frente} onChange={(e) => setFrente(e.target.value)} className={cx(campoBase, 'h-auto resize-y py-2 leading-normal')} />
      </label>
      {ce ? (
        <>
          <Segmentado
            rotulo="Gabarito"
            valor={gabarito}
            onChange={setGabarito}
            opcoes={[
              { v: 'C', r: 'Certo' },
              { v: 'E', r: 'Errado' }
            ]}
          />
          <label className="flex flex-col gap-1 text-[13px] text-mu">
            Pegadinha
            <input value={pegadinha} onChange={(e) => setPegadinha(e.target.value)} className={campoBase} />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-mu">
            Fundamento
            <input value={fundamento} onChange={(e) => setFundamento(e.target.value)} className={campoBase} />
          </label>
        </>
      ) : (
        <label className="flex flex-col gap-1 text-[13px] text-mu">
          Resposta
          <textarea rows={3} value={verso} onChange={(e) => setVerso(e.target.value)} className={cx(campoBase, 'h-auto resize-y py-2 leading-normal')} />
        </label>
      )}
      {card?.fonteTexto && (
        <p className="m-0 rounded-md border border-bd bg-sf2 px-3 py-2 text-[13px] text-mu">
          Fonte: <span className="text-tx">{card.fonteTexto}</span>
        </p>
      )}
      <Botao variante="primario" type="submit">
        {card ? 'Salvar alterações' : 'Salvar card'}
      </Botao>
    </form>
  )
}
