// SPEC 6.36 — os assuntos de um baralho já importado: o que entra na fila, liberar e mudar a ligação com o edital.
import { diaDeEstudo } from '@pf/core-engine'
import { useState } from 'react'
import type { AssuntoVisao, BaralhoVisao, DisciplinaEdital } from '../../../../shared/canais'
import { pf } from '../../api'
import { inteiro, naFila } from '../../baralho-textos'
import { useEstado } from '../../estado'
import { Modal } from '../modal'
import { Botao, cx } from '../ui'
import { EscolherTopicos } from './topicos'

export function AssuntosDoBaralho({ baralho, materias, onMudou, onFechar }: { baralho: BaralhoVisao; materias: DisciplinaEdital[]; onMudou(): Promise<unknown>; onFechar(): void }) {
  const { avisar } = useEstado()
  const [editando, setEditando] = useState<AssuntoVisao | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const hoje = diaDeEstudo(new Date().toISOString())

  const fazer = (p: Promise<unknown>) => {
    setOcupado(true)
    void p
      .then(onMudou)
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setOcupado(false))
  }

  const porMateria = [...materias.map((m) => [m.id, m.nome] as const), [null, 'Sem matéria'] as const]
    .map(([id, nome]) => [id, nome, baralho.assuntos.filter((a) => a.disciplinaId === id)] as const)
    .filter(([, , l]) => l.length)

  return (
    <Modal titulo={`Assuntos: ${baralho.nome}`} largura={720} onFechar={onFechar} focoNaCaixa>
      {porMateria.map(([id, nome, assuntos]) => (
        <section key={id ?? 'sem'} aria-label={nome} className="flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1">
            <h3 className="m-0 font-titulo text-[15px] font-bold">{nome}</h3>
            <span className="num text-xs text-mu">
              {assuntos.filter((a) => naFila(a, hoje).sim).length} de {assuntos.length} na fila
            </span>
          </div>
          {assuntos.map((a) => {
            const fila = naFila(a, hoje)
            return (
              <div key={a.id} className="flex items-center gap-3 border-t border-bd py-2 text-sm celular:flex-col celular:items-stretch celular:gap-1.5">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="[overflow-wrap:anywhere]">{a.nome}</span>
                  <span className={cx('text-xs', fila.sim ? 'text-ok-tx' : 'text-mu')}>{fila.texto}</span>
                </span>
                <span className="num w-24 flex-none text-right text-xs text-mu celular:w-auto celular:text-left">
                  {inteiro(a.vistos)} de {inteiro(a.total)} vistos
                </span>
                <span className="flex flex-none flex-wrap justify-end gap-1.5 celular:justify-start">
                  <Botao tamanho="sm" className="toque:h-11" disabled={ocupado} aria-label={`${a.disciplinaId ? 'Mudar tópicos' : 'Escolher matéria'}: ${a.nome}`} onClick={() => setEditando(a)}>
                    {a.disciplinaId ? 'Mudar tópicos' : 'Escolher matéria'}
                  </Botao>
                  {a.disciplinaId && !fila.sim && (
                    <Botao tamanho="sm" variante="primario" className="toque:h-11" disabled={ocupado} aria-label={`Liberar: ${a.nome}`} onClick={() => fazer(pf('baralhoLiberar', a.id))}>
                      Liberar
                    </Botao>
                  )}
                </span>
              </div>
            )
          })}
        </section>
      ))}
      <p className="m-0 text-xs leading-normal text-mu">Liberar põe na fila um assunto que você já estudou antes, sem criar registro de estudo.</p>
      {editando && (
        <EscolherTopicos
          assunto={editando.nome}
          materias={materias}
          inicial={editando}
          onFechar={() => setEditando(null)}
          onSalvar={(v) => {
            fazer(pf('baralhoLigar', editando.id, v))
            setEditando(null)
          }}
        />
      )}
    </Modal>
  )
}
