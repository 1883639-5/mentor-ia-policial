// SPEC 6.40: o pé de uma matéria do edital: adicionar assuntos e trazer de volta os excluídos.
import { ChevronDown, ChevronRight, Plus, Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { DisciplinaEdital } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { avisoDosAssuntos } from './extras/contas'
import { Botao } from './ui'

/**
 * O foco depois que a lista muda: o botão que se quer focar ainda vai ser desenhado (ou mudar de lugar), então se guarda
 * a chave dele, e quem a tiver pega o foco ao aparecer.
 */
export function useFocoDepois() {
  const alvo = useRef<string | null>(null)
  return {
    depois: (chave: string) => void (alvo.current = chave),
    volta: (chave: string) => (el: HTMLElement | null) => {
      if (!el || alvo.current !== chave) return
      alvo.current = null
      el.focus()
    }
  }
}

export function PeDaMateria({ d, ler, foco }: { d: DisciplinaEdital; ler(): Promise<unknown>; foco: ReturnType<typeof useFocoDepois> }) {
  const { avisar } = useEstado()
  const [colando, setColando] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [vendo, setVendo] = useState(false)
  const chave = `colar:${d.id}`

  const fechar = () => {
    foco.depois(chave)
    setColando(false)
    setTexto('')
    setErro(null)
  }
  const colar = () => {
    setEnviando(true)
    setErro(null)
    pf('assuntosAcrescentar', d.id, texto)
      .then(async (r) => {
        await ler()
        avisar('ok', avisoDosAssuntos(r, d.nome))
        fechar()
      })
      .catch((e: Error) => setErro(e.message))
      .finally(() => setEnviando(false))
  }
  const restaurar = (id: string) =>
    void pf('assuntoRestaurar', id)
      .then(() => (foco.depois(`lixo:${id}`), ler()))
      .catch((e: Error) => avisar('erro', e.message))

  if (colando)
    return (
      <div className="flex flex-col gap-2.5 border-t border-bd bg-sf2 p-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-mu">
          Um assunto por linha
          <textarea autoFocus rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && fechar()} className="w-full rounded border border-bd2 bg-sf px-2.5 py-2 text-sm font-medium text-tx" />
        </label>
        {erro && (
          <p role="alert" className="m-0 text-[13px] font-medium text-al-tx">
            {erro}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Botao tamanho="sm" className="toque:min-h-11" onClick={fechar} disabled={enviando}>
            Cancelar
          </Botao>
          <Botao tamanho="sm" variante="primario" className="toque:min-h-11" onClick={colar} disabled={enviando}>
            Adicionar assuntos
          </Botao>
        </div>
      </div>
    )

  const n = d.excluidos.length
  const Seta = vendo ? ChevronDown : ChevronRight
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-bd px-4 py-3 celular:px-3.5">
        <span ref={(el) => foco.volta(chave)(el?.querySelector('button') ?? null)}>
          <Botao tamanho="sm" className="inline-flex items-center gap-2 toque:min-h-11" onClick={() => setColando(true)}>
            <Plus size={15} aria-hidden />
            Adicionar assuntos
          </Botao>
        </span>
        {n > 0 && (
          <button type="button" aria-expanded={vendo} onClick={() => setVendo((v) => !v)} className="flex h-8 toque:h-11 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-[13px] font-semibold text-mu hover:text-tx">
            {n} {n > 1 ? 'excluídos' : 'excluído'}
            <Seta size={14} aria-hidden />
          </button>
        )}
      </div>
      {n > 0 && vendo && (
        <div className="flex flex-col border-t border-bd bg-sf2 px-4 py-3 celular:px-3.5">
          <p className="m-0 pb-1.5 text-xs text-mu">Fora do Mentor, das listas e da conta do edital: com menos assuntos, a porcentagem sobe. O que você já registrou continua no Histórico.</p>
          <ul className="m-0 list-none divide-y divide-bd p-0">
            {d.excluidos.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-1.5">
                <span className="min-w-0 flex-1 text-[13px] [overflow-wrap:anywhere]">{a.titulo}</span>
                <Botao tamanho="sm" className="inline-flex items-center gap-2 toque:min-h-11" aria-label={`Restaurar ${a.titulo}`} onClick={() => restaurar(a.id)}>
                  <Undo2 size={14} aria-hidden />
                  Restaurar
                </Botao>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
