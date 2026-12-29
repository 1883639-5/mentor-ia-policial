// SPEC 6.41 — a janela Detalhes do cronograma: só mostra, não muda nada.
import { useEffect, useState } from 'react'
import type { DetalhesCronograma } from '../../../shared/canais'
import { pf } from '../api'
import { caixasDe, fatosDe, foraDaTabela, modeloDe, type Caixa } from '../detalhes-cronograma-textos'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { Modal } from './modal'
import { cx } from './ui'

export function JanelaDetalhes({ onFechar }: { onFechar(): void }) {
  const { avisar } = useEstado()
  const [d, setD] = useState<DetalhesCronograma | null>(null)
  useEffect(() => {
    let vivo = true
    pf('cronogramaDetalhes')
      .then((x) => vivo && setD(x))
      .catch((e: Error) => vivo && (avisar('erro', e.message), onFechar()))
    return () => {
      vivo = false
    }
  }, [])
  return (
    <Modal titulo="Detalhes do cronograma atual" largura={720} focoNaCaixa onFechar={onFechar}>
      {d ? <Conteudo d={d} /> : <div aria-busy="true" className="h-64" />}
    </Modal>
  )
}

function Conteudo({ d }: { d: DetalhesCronograma }) {
  const modelo = modeloDe(d)
  const fora = foraDaTabela(d)
  return (
    <>
      <div className="flex flex-col gap-1 border-l-[3px] border-gold pl-3.5">
        <strong className="font-titulo text-[22px] leading-tight font-extrabold">{modelo.titulo}</strong>
        <span className="text-[13px] leading-normal text-mu">{modelo.explica}</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 celular:grid-cols-2">
        {caixasDe(d).map((c) => (
          <Numero key={c.rotulo} c={c} />
        ))}
      </div>
      <section className="flex flex-col gap-2">
        <Secao titulo="Matérias" nota={d.volta ? 'Quanto cada uma ocupa numa volta' : 'Quanto cada uma ocupa neste cronograma'} />
        <Materias d={d} />
        {fora && <p className="m-0 text-[13px] text-mu">{fora}</p>}
        {d.emEspera.length > 0 && (
          <p className="m-0 text-[13px] text-mu">
            <strong className="text-tx">Em espera, fora deste cronograma:</strong> {d.emEspera.join(', ')}.
          </p>
        )}
      </section>
      <section className="flex flex-col gap-1">
        <Secao titulo="Como foi montado" />
        <dl className="m-0 grid grid-cols-2 gap-x-6 text-[13px] celular:grid-cols-1">
          {fatosDe(d).map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline justify-between gap-3 border-t border-bd py-2">
              <dt className="text-mu">{rotulo}</dt>
              <dd className="num m-0 text-right font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}

/** Com barra, no celular a caixa vai para o fim e ocupa a linha toda. */
function Numero({ c }: { c: Caixa }) {
  return (
    <div className={cx('flex flex-col gap-1 rounded border border-bd bg-sf2 px-3.5 py-3', c.barra !== undefined && 'celular:order-last celular:col-span-full')}>
      <span className="text-xs text-mu">{c.rotulo}</span>
      <span className="num text-[22px] leading-tight font-bold">{c.valor}</span>
      {c.barra !== undefined && (
        <span className="my-1 h-1.5 overflow-hidden rounded-sm bg-neutro-bg" aria-hidden>
          <span className="block h-full bg-gold" style={{ width: `${c.barra}%` }} />
        </span>
      )}
      {c.sub && <span className="num text-xs text-mu">{c.sub}</span>}
    </div>
  )
}

function Secao({ titulo, nota }: { titulo: string; nota?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <h3 className="m-0 font-titulo text-[15px] font-bold">{titulo}</h3>
      {nota && <span className="text-xs text-mu">{nota}</span>}
    </div>
  )
}

const CELULA = 'num border-t border-bd px-3 py-1.5 celular:px-1.5'
const ULTIMA = 'celular:pr-2 celular:pl-1.5'
const RODAPE = 'border-t border-bd px-3 py-2 text-right celular:px-1.5'
const NOME = 'border-t border-bd px-3 py-1.5 text-left font-medium celular:pl-2'

function Materias({ d }: { d: DetalhesCronograma }) {
  const maior = Math.max(1, ...d.linhas.map((l) => l.pct))
  return (
    <table className="w-full border-collapse text-[13px]">
      <thead>
        <tr className="bg-sf2 text-xs text-mu">
          <th scope="col" className="px-3 py-2 text-left font-semibold celular:pl-2">
            Matéria
          </th>
          <th scope="col" className="w-[190px] px-3 py-2 text-left font-semibold celular:w-auto celular:px-1.5 celular:text-right">
            <span className="celular:hidden">Proporção</span>
            <span className="hidden celular:inline">%</span>
          </th>
          <th scope="col" className="px-3 py-2 text-right font-semibold celular:px-1.5">
            {d.volta ? 'Por volta' : 'Previsto'}
          </th>
          <th scope="col" className={cx('px-3 py-2 text-right font-semibold', ULTIMA)}>
            Estudado
          </th>
        </tr>
      </thead>
      <tbody>
        {d.linhas.map((l) => (
          <tr key={l.id} className="h-10">
            <th scope="row" className={NOME}>
              {l.nome}
              {l.extra && <span className="ml-1.5 text-xs font-normal text-mu">fora do edital</span>}
            </th>
            <td className={CELULA}>
              <span className="flex items-center gap-2.5 celular:justify-end">
                <span aria-hidden className="h-2 flex-1 celular:hidden">
                  <span className="block h-full rounded-sm bg-gold" style={{ width: `${(100 * l.pct) / maior}%` }} />
                </span>
                <span className="min-w-9 text-right font-semibold">{l.pct}%</span>
              </span>
            </td>
            <td className={cx(CELULA, 'text-right whitespace-nowrap')}>{horas(l.previstoMin)}</td>
            <td className={cx(CELULA, ULTIMA, 'text-right whitespace-nowrap', l.estudadoMin ? 'font-semibold' : 'text-mu')}>{horas(l.estudadoMin)}</td>
          </tr>
        ))}
        {d.outrosMin > 0 && (
          <tr className="h-10">
            <th scope="row" className={NOME}>
              Outros estudos
            </th>
            <td className={cx(CELULA, 'text-right text-mu')}>—</td>
            <td className={cx(CELULA, 'text-right text-mu')}>—</td>
            <td className={cx(CELULA, ULTIMA, 'text-right font-semibold whitespace-nowrap')}>{horas(d.outrosMin)}</td>
          </tr>
        )}
      </tbody>
      <tfoot>
        <tr className="num h-10 bg-sf2 font-bold">
          <th scope="row" className="border-t border-bd px-3 py-2 text-left celular:pl-2">
            Total
          </th>
          <td className={RODAPE}>{d.linhas.reduce((a, l) => a + l.pct, 0)}%</td>
          <td className={RODAPE}>{horas(d.previstoMin)}</td>
          <td className={cx(RODAPE, ULTIMA)}>{horas(d.estudadoMin)}</td>
        </tr>
      </tfoot>
    </table>
  )
}
