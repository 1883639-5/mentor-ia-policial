// SPEC 6.36 — estatística da Arena, separada da de questões (prévia do baralho do Anki aprovada).
import { formatarPct } from '@pf/core-engine'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { EstatisticaDaArena } from '../../../../shared/canais'
import { pf } from '../../api'
import { inteiro } from '../../baralho-textos'
import { pedirAjusteDaArena } from '../../componentes/baralho/ajustes-da-arena'
import { Botao, Cartao, cx, Segmentado } from '../../componentes/ui'
import { useEstado } from '../../estado'
import { duracaoCurta } from '../../formato'

type Periodo = '7' | '30' | 'tudo'
type Linha = EstatisticaDaArena['materias'][number]['assuntos'][number]

const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
const nomeDoDia = (dia: string) => semana.format(new Date(`${dia}T12:00:00Z`)).replace('.', '').replace(',', '')

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs text-mu">{rotulo}</span>
      <b className="num font-titulo text-2xl font-extrabold">{valor}</b>
      {detalhe && <span className="num text-xs text-mu">{detalhe}</span>}
    </div>
  )
}

const acertoDe = (l: Linha) => (l.poucas ? 'poucas respostas' : l.acerto === null ? '—' : formatarPct(l.acerto))

function Colunas({ l, nome, aberta, onAlternar }: { l: Linha; nome: string; aberta?: boolean; onAlternar?: (() => void) | undefined }) {
  const vistos = `${inteiro(l.vistos)} de ${inteiro(l.total)}`
  const Seta = aberta ? ChevronDown : ChevronRight
  return (
    <tr className="border-t border-bd">
      <th scope="row" className={cx('py-2 pr-2 text-left align-top', onAlternar ? 'font-semibold' : 'pl-6 font-normal')}>
        {onAlternar ? (
          <button type="button" aria-expanded={aberta} onClick={onAlternar} className="flex cursor-pointer items-start gap-1.5 border-0 bg-transparent p-0 text-left font-semibold text-tx toque:-my-3 toque:py-3">
            <Seta size={16} className="mt-0.5 flex-none" aria-hidden />
            <span className="[overflow-wrap:anywhere]">{nome}</span>
          </button>
        ) : (
          <span className="[overflow-wrap:anywhere]">{nome}</span>
        )}
        {/* no celular as duas colunas do meio descem para baixo do nome */}
        <span className="num hidden text-xs font-normal text-mu celular:block">
          {vistos} vistos · {inteiro(l.respostas)} {l.respostas === 1 ? 'resposta' : 'respostas'}
        </span>
      </th>
      <td className="num py-2 pl-2 text-right align-top whitespace-nowrap celular:hidden">{vistos}</td>
      <td className="num py-2 pl-2 text-right align-top celular:hidden">{inteiro(l.respostas)}</td>
      <td className={cx('num py-2 pl-2 text-right align-top', l.poucas ? 'text-xs text-mu' : 'font-bold')}>{acertoDe(l)}</td>
    </tr>
  )
}

export function Estatistica() {
  const { avisar, navegar } = useEstado()
  const [periodo, setPeriodo] = useState<Periodo>('7')
  const [e, setE] = useState<EstatisticaDaArena | null>(null)
  const [abertas, setAbertas] = useState<ReadonlySet<string | null>>(new Set())

  useEffect(() => {
    void pf('arenaEstatistica', periodo === 'tudo' ? null : periodo === '7' ? 7 : 30)
      .then(setE)
      .catch((erro: Error) => avisar('erro', erro.message))
  }, [periodo, avisar])

  if (!e) return <p className="m-0 text-sm text-mu">Carregando…</p>

  const { contas, cards, passouDoTempo } = e
  const maior = Math.max(1, ...e.proximos7.map((d) => d.cards))
  const ajustar = (campo: 'minutos' | 'novos') => (pedirAjusteDaArena(campo), navegar('config'))
  const alternar = (id: string | null) =>
    setAbertas((antes) => {
      const depois = new Set(antes)
      if (!depois.delete(id)) depois.add(id)
      return depois
    })

  return (
    <div className="flex flex-col gap-4">
      <Cartao className="flex flex-col gap-4 p-6 celular:p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="m-0 font-titulo text-lg font-bold">Acerto nos cards</h2>
          <Segmentado
            rotulo="Período"
            valor={periodo}
            onChange={setPeriodo}
            opcoes={[
              { v: '7', r: '7 dias' },
              { v: '30', r: '30 dias' },
              { v: 'tudo', r: 'Tudo' }
            ]}
          />
        </div>
        <div className="grid grid-cols-4 gap-4 celular:grid-cols-2">
          <Numero rotulo="Respostas" valor={inteiro(contas.respostas)} />
          <Numero rotulo="Acerto nos cards" valor={contas.acerto === null ? '—' : formatarPct(contas.acerto)} detalhe={contas.avaliadas ? `${inteiro(Math.round((contas.acerto ?? 0) * contas.avaliadas))} de ${inteiro(contas.avaliadas)}` : 'sem respostas com gabarito'} />
          <Numero rotulo="Com dúvida" valor={contas.comDuvida === null ? '—' : formatarPct(contas.comDuvida)} {...(contas.respostas ? { detalhe: `${inteiro(Math.round((contas.comDuvida ?? 0) * contas.respostas))} de ${inteiro(contas.respostas)}` } : {})} />
          <Numero rotulo="Tempo" valor={duracaoCurta(contas.minutos)} detalhe={periodo === 'tudo' ? 'desde o começo' : `${Math.round(contas.minutos / Number(periodo))} min por dia`} />
        </div>
        <p className="m-0 text-[13px] leading-normal text-mu">
          Conta a primeira resposta de cada card no dia, em Certo/Errado e múltipla escolha.
          {contas.autoavaliadas.respostas > 0 &&
            ` Em pergunta e resposta, você lembrou ${inteiro(contas.autoavaliadas.lembradas)} de ${inteiro(contas.autoavaliadas.respostas)} (${formatarPct(contas.autoavaliadas.lembradas / contas.autoavaliadas.respostas)}).`}
        </p>
        <div className="grid grid-cols-4 gap-4 border-t border-bd pt-4 celular:grid-cols-2">
          <Numero rotulo="Cards no baralho" valor={inteiro(cards.noBaralho)} />
          <Numero rotulo="Vistos" valor={inteiro(cards.vistos)} />
          <Numero rotulo="Firmes" valor={inteiro(cards.firmes)} detalhe="voltam em 21 dias ou mais" />
          <Numero rotulo="Fora da fila" valor={inteiro(cards.foraDaFila)} />
        </div>
        {passouDoTempo && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gold-bg px-4 py-3 text-gold-tx">
            <span className="num text-sm font-semibold">
              A Arena tem tomado {passouDoTempo.mediaMin} min por dia, e o plano reserva {passouDoTempo.metaMin}.
            </span>
            <span className="flex flex-wrap gap-2">
              <Botao tamanho="sm" className="toque:h-11" onClick={() => ajustar('minutos')}>
                Ajustar minutos
              </Botao>
              <Botao tamanho="sm" className="toque:h-11" onClick={() => ajustar('novos')}>
                Ajustar novos por dia
              </Botao>
            </span>
          </div>
        )}
        {e.materias.length === 0 ? (
          <p className="m-0 border-t border-bd pt-4 text-sm text-mu">Ainda não há cards na Arena.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-xs text-mu">
                <th scope="col" className="pb-1.5 text-left font-semibold">
                  Matéria e assunto
                </th>
                <th scope="col" className="pb-1.5 pl-2 text-right font-semibold celular:hidden">
                  Vistos
                </th>
                <th scope="col" className="pb-1.5 pl-2 text-right font-semibold celular:hidden">
                  Respostas
                </th>
                <th scope="col" className="pb-1.5 pl-2 text-right font-semibold">
                  Acerto
                </th>
              </tr>
            </thead>
            <tbody>
              {e.materias.flatMap((m) => {
                const aberta = abertas.has(m.id)
                return [
                  <Colunas key={m.id ?? 'sem'} l={m} nome={m.nome} aberta={aberta} onAlternar={m.assuntos.length ? () => alternar(m.id) : undefined} />,
                  ...(aberta ? m.assuntos.map((a) => <Colunas key={a.id} l={a} nome={a.nome} />) : [])
                ]
              })}
            </tbody>
          </table>
        )}
      </Cartao>

      <Cartao className="flex flex-col gap-3 p-6 celular:p-4">
        <h2 className="m-0 font-titulo text-lg font-bold">Revisões marcadas para os próximos 7 dias</h2>
        <ul className="m-0 grid list-none grid-cols-7 items-end gap-2 p-0 celular:gap-1">
          {e.proximos7.map((d, i) => (
            <li key={d.dia} className="flex min-w-0 flex-col items-center gap-1" title={`${inteiro(d.cards)} ${d.cards === 1 ? 'card' : 'cards'}`}>
              <span className="num text-xs font-bold">{inteiro(d.cards)}</span>
              <span className="flex h-24 w-full items-end justify-center border-b border-bd2" aria-hidden>
                <span className="block w-full max-w-8 rounded-t-[4px] bg-gold" style={{ height: d.cards ? `${Math.max(4, (d.cards / maior) * 100)}%` : 0 }} />
              </span>
              <span className="text-center text-[11px] leading-tight text-mu">{i === 0 ? 'hoje' : nomeDoDia(d.dia)}</span>
            </li>
          ))}
        </ul>
        <p className="m-0 text-[13px] text-mu">Sem contar os novos de cada dia.</p>
      </Cartao>
    </div>
  )
}
