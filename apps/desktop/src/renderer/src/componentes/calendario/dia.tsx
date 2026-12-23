// Etapa B, tarefa 10: o dia em lista, com matéria, assunto, tipo, previsto, feito e placar; no passado, o total e o que não foi cumprido.
import { REGRAS_REFORCO, type DiaCal, type EntradaCal } from '@pf/core-engine'
import { horas } from '../../formato'
import { TIPOS_UI } from '../../tipos-estudo'
import { Cartao, cx } from '../ui'
import { maisRevisoes, naoCumprida, nomeDaEntrada, placarTexto, situacaoTexto } from './entrada'

function Linha({ e, aberto, onAbrir }: { e: EntradaCal; aberto: boolean; onAbrir(e: EntradaCal): void }) {
  const tipo = TIPOS_UI[e.tipo]
  const falha = naoCumprida(e)
  const feita = e.situacao === 'feito' || e.situacao === 'parcial'
  const corpo = (
    <>
      <span className="cal-sig" aria-hidden>
        {tipo.sigla}
      </span>
      <div className="min-w-0">
        <b className="font-semibold">{nomeDaEntrada(e)}</b>
        <small>
          {tipo.nome}
          {e.disciplina && e.topico ? ` · ${e.topico}` : ''}
          {e.nivelReforco ? ` · ${REGRAS_REFORCO[e.nivelReforco].nome}` : ''}
        </small>
      </div>
      <div className="fim num">
        {feita ? (
          <>
            <b>
              {horas(e.feitoMin)} {e.situacao === 'feito' ? '✓' : ''}
            </b>
            <small>{e.placar ? placarTexto(e.placar) : e.situacao === 'parcial' ? 'parei no meio' : 'feito'}</small>
          </>
        ) : falha ? (
          <>
            <b>Não cumprido</b>
            <small>previsto {horas(e.previstoMin ?? 0)}</small>
          </>
        ) : (
          <>
            <b>{horas(e.previstoMin ?? 0)}</b>
            <small>{e.situacao === 'projecao' ? 'projeção do ciclo' : situacaoTexto(e) || 'previsto'}</small>
          </>
        )}
      </div>
    </>
  )
  const nome = `${tipo.nome}, ${nomeDaEntrada(e)}`
  return e.origem === 'card' && e.itemId ? (
    <button type="button" aria-label={`Abrir o card: ${nome}`} aria-pressed={aberto} onClick={() => onAbrir(e)} className={cx('cal-linha', tipo.cor)}>
      {corpo}
    </button>
  ) : (
    <div className={cx('cal-linha', tipo.cor)}>{corpo}</div>
  )
}

function Resumo({ d }: { d: DiaCal }) {
  const feitos = d.entradas.filter((e) => e.situacao === 'feito').length
  const falhas = d.entradas.filter(naoCumprida).length
  return (
    <Cartao aria-label="Resumo do dia" className="px-[18px] py-4">
      <h2 className="m-0 font-titulo text-base font-semibold uppercase">Resumo do dia</h2>
      <dl className="num mt-2.5 mb-0 grid grid-cols-[1fr_auto] gap-2 text-[13px]">
        <dt className="text-mu">Estudado</dt>
        <dd className="m-0 font-semibold">{horas(d.feitoMin)}</dd>
        <dt className="text-mu">Previsto</dt>
        <dd className="m-0 font-semibold">{horas(d.previstoMin)}</dd>
        {d.estado !== 'passado' && d.noCronograma && (
          <>
            <dt className="text-mu">Disponível</dt>
            <dd className="m-0 font-semibold">{horas(d.disponivelMin)}</dd>
          </>
        )}
        <dt className="text-mu">Feitos</dt>
        <dd className="m-0 font-semibold">
          {feitos} de {d.entradas.length}
        </dd>
        {falhas > 0 && (
          <>
            <dt className="text-mu">Não cumpridos</dt>
            <dd className="m-0 font-semibold">{falhas}</dd>
          </>
        )}
      </dl>
    </Cartao>
  )
}

/** `estreito`: o painel do card está aberto ao lado, então o resumo desce para baixo da lista. */
export function Dia({ d, aberto, estreito, onAbrir }: { d: DiaCal; aberto: string | null; estreito: boolean; onAbrir(e: EntradaCal): void }) {
  const titulo = d.estado === 'passado' ? 'O que você fez neste dia' : d.estado === 'hoje' ? 'Hoje' : 'Programado'
  return (
    <div className={cx('cal-dia', estreito && 'estreito', d.estado === 'passado' && 'cal-passado')}>
      <Cartao aria-label={titulo} className="px-[18px] py-4">
        <h2 className="m-0 font-titulo text-base font-semibold uppercase">{titulo}</h2>
        {maisRevisoes(d) > 0 && <p className="num m-0 mt-1 text-[13px] font-semibold text-revisao">+ {horas(maisRevisoes(d))} de revisões</p>}
        <div className="mt-3">
          {d.entradas.length === 0 ? (
            <p className="m-0 text-sm text-mu">{d.estado === 'passado' ? 'Nada registrado neste dia.' : 'Nada programado para este dia.'}</p>
          ) : (
            d.entradas.map((e) => <Linha key={e.chave} e={e} aberto={aberto !== null && aberto === e.itemId} onAbrir={onAbrir} />)
          )}
        </div>
      </Cartao>
      <Resumo d={d} />
    </div>
  )
}
