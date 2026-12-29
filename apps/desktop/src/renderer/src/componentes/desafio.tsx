// SPEC 4.15 e 6.25 — os desafios da semana (de domingo a sábado) e os lendários, no Briefing e em Conquistas.
import { falaDoDesafio } from '@pf/core-engine'
import { Repeat } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { DesafioVisao, DesafiosVisao, LendarioVisao } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { dataBR, duracaoCurta, formatarNumero, formatarPct } from '../formato'
import { Breve, Mentor, useNivelMentor } from './mentor'
import { Botao, Cartao, cx } from './ui'

export function useDesafios(): { dados: DesafiosVisao | null; agir(canal: 'desafioAceitar' | 'desafioTrocar' | 'desafioRecusar', id: string): void } {
  const { versaoMotor, resumo, avisar, recarregar } = useEstado()
  const [dados, setDados] = useState<DesafiosVisao | null>(null)
  const ler = useCallback(() => pf('desafiosLer').then(setDados).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void ler(), [ler, versaoMotor, resumo?.minutosHoje, resumo?.sessoesHoje.length])
  const agir = useCallback(
    (canal: 'desafioAceitar' | 'desafioTrocar' | 'desafioRecusar', id: string) =>
      void pf(canal, id)
        .then(() => Promise.all([ler(), recarregar()]))
        .catch((e: Error) => avisar('erro', e.message)),
    [ler, recarregar, avisar]
  )
  return { dados, agir }
}

/** A meta em minutos aparece em horas. */
const quanto = (n: number, unidade: string): string => (unidade === 'min' ? duracaoCurta(n) : formatarNumero(n))
const rotulo = (unidade: string): string => (unidade === 'min' ? '' : ` ${unidade}`)

function Barra({ fracao }: { fracao: number }) {
  return (
    <div className="h-1.5 rounded-sm bg-neutro-bg" aria-hidden>
      <div className="an-barra h-1.5 rounded-sm bg-gold" style={{ width: `${Math.min(100, fracao * 100)}%` }} />
    </div>
  )
}

function Acoes({ d, agir }: { d: DesafioVisao; agir: ReturnType<typeof useDesafios>['agir'] }) {
  if (d.status === 'oferta')
    return (
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Botao variante="primario" onClick={() => agir('desafioAceitar', d.id)}>
          Aceitar desafio
        </Botao>
        {d.trocou ? (
          <span className="text-sm text-mu">A troca desta semana já foi usada.</span>
        ) : (
          <Botao onClick={() => agir('desafioTrocar', d.id)}>
            <Repeat size={15} aria-hidden /> Trocar
          </Botao>
        )}
        <Botao variante="fantasma" onClick={() => agir('desafioRecusar', d.id)}>
          Agora não
        </Botao>
      </div>
    )
  if (d.status === 'aceito')
    return (
      <div className="mt-1 flex w-full max-w-[440px] flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <span className="num">
            <strong>{quanto(d.feito, d.desafio.unidade)}</strong> de {quanto(d.desafio.alvo, d.desafio.unidade)}
            {rotulo(d.desafio.unidade)}
            {d.acerto !== null && d.feito > 0 && <span className={cx('ml-2 text-sm', d.acerto < d.desafio.acerto! ? 'text-al-tx' : 'text-mu')}>{formatarPct(d.acerto)}</span>}
          </span>
          <span className="num text-sm text-mu">
            {d.diasRestantes === 1 ? 'termina hoje' : `termina em ${d.diasRestantes} dias`}
          </span>
        </div>
        <Barra fracao={d.feito / d.desafio.alvo} />
      </div>
    )
  const texto = {
    cumprido: `O brevê está no seu perfil (${dataBR(d.encerradoEm!.slice(0, 10))}). O próximo desafio sai no domingo, ou antes se o Coruja vir uma queda.`,
    recusado: d.vaga === 'queda' ? 'Sem segundo desafio nesta semana. Recusar não tira pontos nem divisas.' : 'Semana sem desafio. Recusar não tira pontos nem divisas.',
    falhou: 'Nada muda nas suas conquistas. O próximo desafio sai no domingo, ou antes se o Coruja vir uma queda.'
  }[d.status]
  return <p className="m-0 text-sm text-mu">{texto}</p>
}

/** `sozinho`: a da queda, numa semana sem a primeira oferta. */
export function CartaDesafio({ d, agir, sozinho = false }: { d: DesafioVisao; agir: ReturnType<typeof useDesafios>['agir']; sozinho?: boolean }) {
  const nivel = useNivelMentor()
  const queda = d.vaga === 'queda'
  const fala = falaDoDesafio(nivel, queda && d.status === 'oferta' ? 'queda' : d.status)
  const mostra = d.status === 'oferta' || d.status === 'aceito' || d.status === 'cumprido'
  return (
    <Cartao aria-label={queda ? 'Desafio do Coruja pela queda' : 'Desafio do Coruja'} className="desafio overflow-hidden">
      <div className="quadro-corpo">
        <Mentor expressao={fala.expressao} corte="corpo" />
      </div>
      <div className="flex min-w-0 flex-col items-start gap-2 py-5">
        {queda && <p className="m-0 text-sm font-semibold text-gold-tx">{sozinho ? 'O Coruja viu uma queda' : 'Segundo desafio da semana · o Coruja viu uma queda'}</p>}
        <p className="m-0 text-sm text-mu">{fala.texto}</p>
        {mostra && (
          <>
            <h2 className="m-0 font-titulo text-lg">{d.desafio.nome}</h2>
            <p className="m-0 text-[17px] text-pretty">{d.desafio.texto}.</p>
            {d.status !== 'cumprido' && (
              <p className="m-0 text-sm text-mu">
                {d.desafio.porque} {d.desafio.extraMin ? `O mentor soma até ${d.desafio.extraMin} min à sua semana.` : 'Sem tempo extra.'}
              </p>
            )}
          </>
        )}
        <Acoes d={d} agir={agir} />
      </div>
      {mostra && (
        <div className="breve-do-desafio flex flex-col items-center gap-2 text-center text-xs text-mu">
          <Breve desafio={d.desafio} ganho={d.status === 'cumprido'} className="w-full" />
          {d.status === 'cumprido' ? 'Conquistado' : 'Brevê deste desafio'}
        </div>
      )}
    </Cartao>
  )
}

/** O lendário aberto: conta sozinho, sem aceitar nem recusar. */
export function CartaLendario({ l }: { l: LendarioVisao }) {
  const fim = new Date(`${l.fim}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
  const partes = l.partes.map((p) => `${quanto(p.feito, p.unidade)} de ${quanto(p.alvo, p.unidade)}${rotulo(p.unidade)}`)
  const fracao = l.partes.reduce((s, p) => s + Math.min(1, p.feito / p.alvo), 0) / l.partes.length
  return (
    <Cartao aria-label={`Desafio lendário ${l.nome}`} className="flex items-center gap-6 px-6 py-4 celular:flex-col celular:items-start celular:gap-3 celular:px-4">
      <Breve desafio={{ tipo: 'lendario', lendario: l.id, nome: l.nome, alvo: 0, unidade: '', dificuldade: 3 }} className="w-[190px] flex-none celular:self-center" />
      <div className="flex w-full min-w-0 max-w-[440px] flex-col gap-1.5">
        <p className="m-0 text-sm font-semibold text-gold-tx">Lendário · termina em {fim} e não volta</p>
        <h2 className="m-0 font-titulo text-lg">{l.nome}</h2>
        <p className="num m-0">{partes.join(' · ')}</p>
        <Barra fracao={fracao} />
      </div>
    </Cartao>
  )
}
