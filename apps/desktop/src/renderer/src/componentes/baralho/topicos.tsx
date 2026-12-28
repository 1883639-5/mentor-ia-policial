// SPEC 6.36 — escolher a matéria e os tópicos do edital de um assunto do baralho. Um assunto pode ter vários.
import { useState } from 'react'
import type { DisciplinaEdital } from '../../../../shared/canais'
import { Modal } from '../modal'
import { Botao, campoBase, cx } from '../ui'

export type LigacaoEscolhida = { disciplinaId: string | null; topicos: string[] }

export function EscolherTopicos({ assunto, materias, inicial, onSalvar, onFechar }: { assunto: string; materias: DisciplinaEdital[]; inicial: LigacaoEscolhida; onSalvar(v: LigacaoEscolhida): void; onFechar(): void }) {
  const [disciplinaId, setDisciplinaId] = useState(inicial.disciplinaId ?? '')
  const [marcados, setMarcados] = useState(() => new Set(inicial.topicos))
  const [busca, setBusca] = useState('')
  const topicos = materias.find((m) => m.id === disciplinaId)?.topicos ?? []
  const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const visiveis = busca.trim() ? topicos.filter((t) => semAcento(t.titulo).includes(semAcento(busca.trim()))) : topicos

  const marcar = (id: string) =>
    setMarcados((m) => {
      const novo = new Set(m)
      if (!novo.delete(id)) novo.add(id)
      return novo
    })

  return (
    <Modal titulo={assunto} nome={`Tópicos do edital: ${assunto}`} largura={560} onFechar={onFechar} focoNaCaixa>
      <label className="flex flex-col gap-1 text-xs text-mu">
        Matéria
        <select
          value={disciplinaId}
          onChange={(e) => {
            setDisciplinaId(e.target.value)
            setMarcados(new Set())
            setBusca('')
          }}
          className={cx(campoBase, 'toque:h-11')}
        >
          <option value="">Sem matéria (fica fora da fila)</option>
          {materias.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </label>
      {disciplinaId && topicos.length > 8 && <input type="search" aria-label="Buscar tópico" placeholder="Buscar tópico…" value={busca} onChange={(e) => setBusca(e.target.value)} className={cx(campoBase, 'toque:h-11')} />}
      {disciplinaId && (
        <fieldset className="m-0 flex max-h-[46vh] flex-col overflow-y-auto border-0 p-0">
          <legend className="pb-1 text-xs text-mu">
            Tópicos do edital ({marcados.size} {marcados.size === 1 ? 'escolhido' : 'escolhidos'})
          </legend>
          {visiveis.map((t) => (
            <label key={t.id} className="flex cursor-pointer items-start gap-2.5 border-t border-bd py-2 text-sm leading-snug toque:min-h-11">
              <input type="checkbox" checked={marcados.has(t.id)} onChange={() => marcar(t.id)} className="mt-0.5 h-4 w-4 flex-none cursor-pointer accent-gold toque:h-5 toque:w-5" />
              {t.titulo}
            </label>
          ))}
          {!visiveis.length && <span className="text-sm text-mu">{topicos.length ? 'Nenhum tópico com esse nome.' : 'Esta matéria não tem tópicos.'}</span>}
        </fieldset>
      )}
      <p className="m-0 text-xs leading-normal text-mu">Sem tópico, o assunto só entra na fila quando você liberar.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" onClick={() => onSalvar({ disciplinaId: disciplinaId || null, topicos: disciplinaId ? [...marcados] : [] })}>
          Usar esta ligação
        </Botao>
      </div>
    </Modal>
  )
}

/** Os dois primeiros e quantos mais. */
export function ChipsDeTopicos({ materias, ligacao }: { materias: DisciplinaEdital[]; ligacao: LigacaoEscolhida }) {
  const materia = materias.find((m) => m.id === ligacao.disciplinaId)
  const titulos = (materia?.topicos ?? []).filter((t) => ligacao.topicos.includes(t.id)).map((t) => t.titulo)
  if (!titulos.length) return <span className="text-xs text-mu">{materia ? 'Nenhum tópico' : 'Sem matéria'}</span>
  return (
    <span className="flex flex-wrap gap-1">
      {titulos.slice(0, 2).map((t) => (
        <span key={t} className="max-w-full truncate rounded bg-neutro-bg px-2 py-0.5 text-xs" title={t}>
          {t}
        </span>
      ))}
      {titulos.length > 2 && <span className="rounded bg-neutro-bg px-2 py-0.5 text-xs">mais {titulos.length - 2}</span>}
    </span>
  )
}
