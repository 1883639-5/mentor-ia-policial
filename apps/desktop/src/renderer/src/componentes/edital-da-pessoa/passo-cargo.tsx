// Subir edital, passo 2: escolher o cargo (prévia subir-edital, tela 4). Com um cargo só, o app pula este passo.
import { useState } from 'react'
import type { Rascunho } from '../../../../shared/canais'
import { Botao, cx } from '../ui'
import { Fim } from './moldura'
import { paginasDoCargo } from './textos'

export function EscolherCargo({ r, onVoltar, onDescartar, onContinuar }: { r: Rascunho; onVoltar(): void; onDescartar(): void; onContinuar(cargo: string): void }) {
  const { cargos, instituicao } = r.cargos!
  const [cargo, setCargo] = useState(r.cargo ?? '')
  return (
    <>
      <p className="m-0">
        {instituicao && <b>{instituicao}. </b>}
        {cargos.length > 1 ? `O edital tem ${cargos.length} cargos. As matérias mudam de um para outro.` : 'O edital tem 1 cargo.'}
      </p>
      <div role="radiogroup" aria-label="Cargo" className="flex max-h-[50vh] flex-col overflow-y-auto border border-bd">
        {cargos.map((c) => {
          const on = c.nome === cargo
          return (
            <label key={c.nome} className={cx('flex cursor-pointer items-center gap-3 border-t border-bd px-3.5 py-[11px] first:border-t-0 hover:bg-hv', on && 'bg-hv')}>
              <input type="radio" name="cargo" value={c.nome} checked={on} onChange={() => setCargo(c.nome)} className="size-[17px] shrink-0 accent-gold" />
              <span className="min-w-0 flex-1">{c.nome}</span>
              <small className="num text-xs whitespace-nowrap text-mu">{paginasDoCargo(c)}</small>
            </label>
          )
        })}
      </div>
      <p className="m-0 text-[13px] text-mu">As páginas são as do quadro de provas e do começo do conteúdo.</p>
      <div className="flex flex-wrap gap-2">
        <Botao variante="fantasma" onClick={onDescartar}>
          Descartar
        </Botao>
        <Fim>
          <Botao onClick={onVoltar}>Voltar</Botao>
          <Botao variante="primario" disabled={!cargo} onClick={() => onContinuar(cargo)}>
            Continuar
          </Botao>
        </Fim>
      </div>
    </>
  )
}
