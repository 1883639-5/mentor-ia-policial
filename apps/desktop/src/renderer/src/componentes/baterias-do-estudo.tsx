// SPEC 6.42: anotar uma bateria sem parar o relógio, e a lista das já anotadas neste estudo.
import { CAUSAS, erroDaBateriaAnotada, somarBaterias, type BateriaAnotada, type Causa } from '@pf/core-engine'
import { useState } from 'react'
import { perguntaRemoverBateria, resumoDaBateria } from '../cronometro'
import { useFormato } from '../formato-tela'
import { CausasDoErro } from './causas-do-erro'
import { Contador } from './contador'
import { Modal } from './modal'
import { Botao } from './ui'

type Formulario = { certas: number; erradas: number; brancos: number; causas: Record<Causa, number> }
const formulario = (b?: BateriaAnotada): Formulario => ({
  certas: b?.certas ?? 0,
  erradas: b?.erradas ?? 0,
  brancos: b?.brancos ?? 0,
  causas: Object.fromEntries(CAUSAS.map((c) => [c, b?.causas[c] ?? 0])) as Record<Causa, number>
})

export function JanelaDaBateria({ materia, tempo, baterias, inicio = 'anotar', sobreACheia, onChange, onFechar }: {
  materia: string
  /** o tempo de estudo, que continua correndo */
  tempo: string
  baterias: BateriaAnotada[]
  inicio?: 'anotar' | 'ver'
  /** aberta por cima da tela cheia, que continua atrás */
  sobreACheia?: boolean
  onChange(l: BateriaAnotada[]): void
  onFechar(): void
}) {
  const [tela, setTela] = useState(inicio)
  const [editando, setEditando] = useState<number | null>(null)
  const [form, setForm] = useState(() => formulario())
  const celular = useFormato() === 'celular'
  const erro = erroDaBateriaAnotada(form)

  const voltarALista = () => (setEditando(null), setForm(formulario()), setTela('ver'))
  const salvar = () => {
    if (erro) return
    // a soma de uma só tira os motivos zerados
    const nova = somarBaterias([form])
    onChange(editando === null ? [...baterias, nova] : baterias.map((b, i) => (i === editando ? nova : b)))
    if (editando === null) onFechar()
    else voltarALista()
  }
  const cancelar = () => (editando === null ? onFechar() : voltarALista())
  const editar = (i: number) => (setEditando(i), setForm(formulario(baterias[i])), setTela('anotar'))

  const titulo = tela === 'ver' ? 'Baterias deste estudo' : editando === null ? 'Anotar bateria' : `Editar a ${editando + 1}ª bateria`

  return (
    <Modal titulo={titulo} onFechar={onFechar} largura={480} focoNaCaixa={celular} sobreACheia={!!sobreACheia}>
      <div className="hidden items-center justify-between gap-3 rounded-lg border border-bd bg-sf2 px-3 py-2 celular:flex">
        <span className="min-w-0 truncate text-[13px] font-semibold">{materia}</span>
        <b className="num text-lg" aria-label="Tempo de estudo">{tempo}</b>
      </div>

      {tela === 'ver' ? (
        <>
          {baterias.length === 0 ? (
            <p className="m-0 text-[13px] text-mu">Nenhuma bateria anotada.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {baterias.map((b, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-bd px-3 py-2">
                  <span className="num text-xs font-bold text-mu">{i + 1}ª</span>
                  <span className="min-w-0 flex-1 text-[13px]">{resumoDaBateria(b)}</span>
                  <Botao tamanho="sm" onClick={() => editar(i)} className="toque:h-11" aria-label={`Editar a ${i + 1}ª bateria`}>
                    Editar
                  </Botao>
                  <Botao tamanho="sm" variante="perigo" onClick={() => window.confirm(perguntaRemoverBateria(i, b)) && onChange(baterias.filter((_, x) => x !== i))} className="toque:h-11" aria-label={`Remover a ${i + 1}ª bateria`}>
                    Remover
                  </Botao>
                </li>
              ))}
            </ul>
          )}
          <p className="m-0 text-xs text-mu">No fim elas viram uma bateria só.</p>
          <div className="flex justify-end">
            <Botao variante="primario" onClick={onFechar} className="celular:w-full">
              Fechar
            </Botao>
          </div>
        </>
      ) : (
        <div
          className="flex flex-col gap-3.5"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.preventDefault(), salvar())
          }}
        >
          <p className="m-0 -mt-1 text-xs text-mu celular:hidden">O relógio continua.</p>
          {editando === null && baterias.length > 0 && (
            <div className="hidden flex-col gap-1 celular:flex">
              <span className="text-xs text-mu">Já anotadas neste estudo</span>
              {baterias.map((b, i) => (
                <span key={i} className="text-[13px]">
                  <b className="num mr-2 text-mu">{i + 1}ª</b>
                  {resumoDaBateria(b)}
                </span>
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3 toque:gap-2 celular:grid-cols-1">
            <Contador id="bat-C" rotulo="Certas" cor="text-ok-tx" valor={form.certas} onChange={(certas) => setForm((f) => ({ ...f, certas }))} />
            <Contador id="bat-E" rotulo="Erradas" cor="text-al-tx" valor={form.erradas} onChange={(erradas) => setForm((f) => ({ ...f, erradas }))} />
            <Contador id="bat-B" rotulo="Em branco" cor="text-mu" valor={form.brancos} onChange={(brancos) => setForm((f) => ({ ...f, brancos }))} />
          </div>
          <details>
            <summary className="cursor-pointer text-[13px] font-semibold toque:py-3">Por que errei (opcional)</summary>
            <div className="mt-2">
              <CausasDoErro causas={form.causas} onChange={(causas) => setForm((f) => ({ ...f, causas }))} />
            </div>
          </details>
          {erro && form.certas + form.erradas + form.brancos > 0 && <p role="alert" className="m-0 text-xs font-semibold text-al-tx">{erro}</p>}
          <div className="flex justify-end gap-2.5 celular:flex-col-reverse">
            <Botao onClick={cancelar}>Cancelar</Botao>
            <Botao variante="primario" onClick={salvar} disabled={!!erro}>
              Salvar bateria
            </Botao>
          </div>
        </div>
      )}
    </Modal>
  )
}
