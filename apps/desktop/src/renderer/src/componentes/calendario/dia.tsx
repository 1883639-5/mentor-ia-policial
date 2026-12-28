// Etapa B, tarefa 10: o dia em lista, com matéria, assunto, tipo, previsto, feito e placar; no passado, o total e o que não
// foi cumprido. Com horários fixos (6.31), a lista vira uma linha do tempo.
import { REGRAS_REFORCO, type DiaCal, type EntradaCal, type Horario } from '@pf/core-engine'
import type { ReactNode } from 'react'
import { duracaoCurta, horas } from '../../formato'
import { horaTexto, linhaDoTempo } from '../../horarios'
import { useMinuto } from '../../minuto'
import { TIPOS_UI } from '../../tipos-estudo'
import { Cartao, cx } from '../ui'
import { BarraDoBloco, maisRevisoes, naoCumprida, nomeDaEntrada, placarTexto, SeloSeu, situacaoTexto } from './entrada'

/** 6.31: o que a linha do tempo diz sobre a hora, no lugar de "previsto" e "feito". */
type Nota = { texto: string; aviso?: boolean; agora?: boolean }

function Linha({ e, aberto, onAbrir, nota }: { e: EntradaCal; aberto: boolean; onAbrir(e: EntradaCal): void; nota?: Nota | null }) {
  const tipo = TIPOS_UI[e.tipo]
  const falha = naoCumprida(e)
  const feita = e.situacao === 'feito' || e.situacao === 'parcial'
  const corpo = (
    <>
      <span className="cal-sig" aria-hidden>
        {tipo.sigla}
      </span>
      <div className="min-w-0">
        <b className="font-semibold">{nomeDaEntrada(e)}</b> {e.daPessoa && <SeloSeu />}
        <small>
          {tipo.nome}
          {e.disciplina && e.topico ? ` · ${e.topico}` : ''}
          {e.nivelReforco ? ` · ${REGRAS_REFORCO[e.nivelReforco].nome}` : ''}
        </small>
      </div>
      <div className="fim num">
        {e.aberto ? (
          <>
            <b>{situacaoTexto(e)}</b>
            <BarraDoBloco feito={e.feitoMin} previsto={e.previstoMin ?? 0} />
          </>
        ) : feita ? (
          <>
            <b>
              {horas(e.feitoMin)} {e.situacao === 'feito' ? '✓' : ''}
            </b>
            <small>{e.placar ? placarTexto(e.placar) : (nota?.texto ?? (e.situacao === 'parcial' ? 'parei no meio' : 'feito'))}</small>
            {e.placar && nota && <small>{nota.texto}</small>}
          </>
        ) : falha ? (
          <>
            <b>Não cumprido</b>
            <small>previsto {horas(e.previstoMin ?? 0)}</small>
          </>
        ) : (
          <>
            <b>{horas(e.previstoMin ?? 0)}</b>
            <small className={cx(nota?.aviso && 'font-semibold !text-gold-tx')}>{e.situacao === 'projecao' ? 'projeção do ciclo' : (nota?.texto ?? (situacaoTexto(e) || 'previsto'))}</small>
          </>
        )}
      </div>
    </>
  )
  const nome = `${tipo.nome}, ${nomeDaEntrada(e)}`
  return e.origem === 'card' && e.itemId ? (
    <button type="button" aria-label={`Abrir o card: ${nome}`} aria-pressed={aberto} onClick={() => onAbrir(e)} className={cx('cal-linha', tipo.cor, nota?.agora && 'ag')}>
      {corpo}
    </button>
  ) : (
    <div className={cx('cal-linha', tipo.cor)}>{corpo}</div>
  )
}

/** Uma linha do tempo: a hora à esquerda e o que acontece nela. */
function NaHora({ hora, children }: { hora: Horario | null; children: ReactNode }) {
  return (
    <div className="cal-hora">
      <span className="hh num">
        {hora ? (
          <>
            {horaTexto(hora.ini)}
            <small>{horaTexto(hora.fim)}</small>
          </>
        ) : (
          '—'
        )}
      </span>
      {children}
    </div>
  )
}

/** A nota de um bloco: quando foi estudado; hoje, se a hora passou ou é agora. */
function notaDe(e: EntradaCal, minuto: number | null): Nota | null {
  if (e.situacao === 'feito' || e.situacao === 'parcial') return e.estudado ? { texto: `das ${horaTexto(e.estudado.ini)} às ${horaTexto(e.estudado.fim)}` } : null
  if (minuto === null || !e.horario) return null
  if (e.horario.fim <= minuto) return { texto: `era às ${horaTexto(e.horario.ini)}`, aviso: true }
  return e.horario.ini <= minuto ? { texto: 'agora', agora: true } : null
}

function LinhaDoTempo({ d, aberto, onAbrir }: { d: DiaCal; aberto: string | null; onAbrir(e: EntradaCal): void }) {
  const agora = useMinuto()
  const minuto = d.estado === 'hoje' ? agora : null
  const linhas = linhaDoTempo(d, minuto)
  const semHora = linhas.flatMap((l) => (l.tipo === 'sem-hora' ? [l.entrada] : []))
  const soltos = semHora.filter((e) => !e.marcada)
  const marcadas = semHora.filter((e) => e.marcada)
  const bloco = (e: EntradaCal, hora: Horario | null) => (
    <NaHora key={e.chave} hora={hora}>
      <Linha e={e} aberto={aberto !== null && aberto === e.itemId} onAbrir={onAbrir} nota={notaDe(e, minuto)} />
    </NaHora>
  )
  return (
    <div className="flex flex-col gap-[7px]">
      {linhas.map((l, i) => {
        if (l.tipo === 'bloco') return bloco(l.entrada, l.hora)
        if (l.tipo === 'livre')
          return (
            <div key={i} className="cal-hora">
              <span />
              <span className="livre num">{duracaoCurta(l.min)} livres</span>
            </div>
          )
        if (l.tipo === 'agora')
          return (
            <div key={i} className="cal-agora num">
              <span>{horaTexto(l.minuto)}</span>
              agora
            </div>
          )
        if (l.tipo === 'arena')
          return (
            <NaHora key={i} hora={l.hora}>
              <div className={cx('cal-linha', TIPOS_UI.arena.cor)}>
                <span className="cal-sig" aria-hidden>
                  {TIPOS_UI.arena.sigla}
                </span>
                <b className="font-semibold">Arena</b>
                <div className="fim num">
                  <b>{horas(l.hora.fim - l.hora.ini)}</b>
                </div>
              </div>
            </NaHora>
          )
        return null
      })}
      {soltos.map((e) => bloco(e, null))}
      {/* no dia passado a hora não é gravada: o que não foi feito só fica sem ela */}
      {soltos.some((e) => e.horario === null) && <p className="m-0 text-[12.5px] font-semibold text-gold-tx">Sem horário: não cabe nas faixas deste dia.</p>}
      {marcadas.length > 0 && <h3 className="m-0 mt-2 font-titulo text-sm font-semibold uppercase">Sem hora marcada</h3>}
      {marcadas.map((e) => bloco(e, null))}
    </div>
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
  // 6.31: algum bloco tem hora (planejada ou estudada) ou há hora reservada para a Arena
  const comHoras = (!!d.arena && d.noCronograma) || d.entradas.some((e) => e.horario !== undefined || !!e.estudado)
  return (
    <div className={cx('cal-dia', estreito && 'estreito', d.estado === 'passado' && 'cal-passado')}>
      <Cartao aria-label={titulo} className="px-[18px] py-4">
        <h2 className="m-0 font-titulo text-base font-semibold uppercase">{titulo}</h2>
        {maisRevisoes(d) > 0 && <p className="num m-0 mt-1 text-[13px] font-semibold text-revisao">+ {horas(maisRevisoes(d))} de revisões</p>}
        <div className="mt-3">
          {comHoras ? (
            <LinhaDoTempo d={d} aberto={aberto} onAbrir={onAbrir} />
          ) : d.entradas.length === 0 ? (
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
