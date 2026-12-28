// SPEC 6.36 — Corrigir o texto e o gabarito de um card. A correção vale sobre o que veio no baralho.
import { paraEditar } from '@pf/core-engine'
import { useState } from 'react'
import type { Card, Correcao } from '../../../../shared/canais'
import { pf } from '../../api'
import { gabaritoDo, nomeDaResposta } from '../../arena-teclas'
import { useEstado } from '../../estado'
import { Modal } from '../modal'
import { Botao, campoBase, cx } from '../ui'

export function Corrigir({ card, onSalvo, onFechar }: { card: Card; onSalvo(): void; onFechar(): void }) {
  const { avisar } = useEstado()
  const [frente, setFrente] = useState(() => (card.rico ? paraEditar(card.rico.frente) : card.frente))
  const [verso, setVerso] = useState(() => (card.rico ? paraEditar(card.rico.verso) : (card.verso ?? '')))
  const [gabarito, setGabarito] = useState(() => gabaritoDo(card))
  const [ocupado, setOcupado] = useState(false)
  const opcoes = card.tipo === 'cebraspe' ? ['C', 'E'] : card.tipo === 'multipla_escolha' ? (card.rico?.letras ?? []) : []
  const comImagem = !!card.rico && [...card.rico.frente, ...card.rico.verso].some((b) => b.t === 'img')
  // suspenso volta sozinho quando quiser; o errado e o desatualizado só depois de corrigidos
  const podeDevolver = !!card.saida && card.saida.motivo !== 'suspenso'

  const salvar = (devolver: boolean) => {
    setOcupado(true)
    void pf('cardCorrigir', card.id, { frente, verso, gabarito: gabarito as Correcao['gabarito'] })
      .then(async () => {
        if (devolver) await pf('arenaDevolver', card.id)
        avisar('ok', devolver ? 'Card corrigido e de volta à fila.' : 'Card corrigido.')
        onSalvo()
      })
      .catch((e: Error) => {
        setOcupado(false)
        avisar('erro', e.message)
      })
  }

  const rotulo = 'flex flex-col gap-1 text-xs text-mu'
  const area = cx(campoBase, 'h-auto py-2 leading-normal')
  return (
    <Modal titulo="Corrigir o card" largura={620} onFechar={onFechar}>
      <label className={rotulo}>
        Frente
        <textarea maxLength={50000} rows={6} value={frente} onChange={(e) => setFrente(e.target.value)} className={area} />
      </label>
      {(card.rico || card.tipo === 'pergunta_resposta') && (
        <label className={rotulo}>
          {card.tipo === 'pergunta_resposta' ? 'Verso' : 'Explicação'}
          <textarea maxLength={50000} rows={4} value={verso} onChange={(e) => setVerso(e.target.value)} className={area} />
        </label>
      )}
      {opcoes.length > 0 && (
        <label className={rotulo}>
          Gabarito
          <select value={gabarito ?? ''} onChange={(e) => setGabarito(e.target.value)} className={cx(campoBase, 'toque:h-11')}>
            {opcoes.map((o) => (
              <option key={o} value={o}>
                {nomeDaResposta(card.tipo, o)}
              </option>
            ))}
          </select>
        </label>
      )}
      {comImagem && <p className="m-0 text-xs leading-normal text-mu">As linhas [imagem] marcam onde as imagens ficam.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante={podeDevolver ? 'secundario' : 'primario'} disabled={ocupado} onClick={() => salvar(false)}>
          Salvar
        </Botao>
        {podeDevolver && (
          <Botao variante="primario" disabled={ocupado} onClick={() => salvar(true)}>
            Salvar e devolver à fila
          </Botao>
        )}
      </div>
    </Modal>
  )
}
