// SPEC 4.15 e 6.25 — o desafio da semana (de domingo a sábado), no Briefing e em Conquistas.
import { falaDoDesafio } from '@pf/core-engine'
import { Repeat } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { DesafioVisao, DesafiosVisao } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { dataBR, formatarPct } from '../formato'
import { Mentor, Remendo, useNivelMentor } from './mentor'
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
            <strong>{d.feito}</strong> de {d.desafio.alvo} {d.desafio.unidade}
            {d.acerto !== null && d.feito > 0 && <span className={cx('ml-2 text-sm', d.acerto < d.desafio.acerto! ? 'text-al-tx' : 'text-mu')}>{formatarPct(d.acerto)}</span>}
          </span>
          <span className="num text-sm text-mu">
            {d.diasRestantes === 1 ? 'termina hoje' : `termina em ${d.diasRestantes} dias`}
          </span>
        </div>
        <div className="h-1.5 rounded-sm bg-neutro-bg" aria-hidden>
          <div className="an-barra h-1.5 rounded-sm bg-gold" style={{ width: `${Math.min(100, (d.feito / d.desafio.alvo) * 100)}%` }} />
        </div>
      </div>
    )
  const texto = {
    cumprido: `O brasão está no seu perfil (${dataBR(d.encerradoEm!.slice(0, 10))}). O próximo desafio sai no domingo.`,
    recusado: 'Semana sem desafio. Recusar não tira pontos nem divisas.',
    falhou: 'Nada muda nas suas conquistas. O próximo desafio sai no domingo.'
  }[d.status]
  return <p className="m-0 text-sm text-mu">{texto}</p>
}

export function CartaDesafio({ d, agir }: { d: DesafioVisao; agir: ReturnType<typeof useDesafios>['agir'] }) {
  const nivel = useNivelMentor()
  const momento = d.status === 'oferta' ? 'oferta' : d.status
  const fala = falaDoDesafio(nivel, momento)
  const mostra = d.status === 'oferta' || d.status === 'aceito' || d.status === 'cumprido'
  return (
    <Cartao aria-label="Desafio do Coruja" className="desafio overflow-hidden">
      <div className="quadro-corpo">
        <Mentor expressao={fala.expressao} corte="corpo" />
      </div>
      <div className="flex min-w-0 flex-col items-start gap-2 py-5">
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
        <div className={cx('brasao-do-desafio flex flex-col items-center gap-2 text-center text-xs text-mu', d.status !== 'cumprido' && 'apagado')}>
          <Remendo icone={d.desafio.icone} tecido={d.desafio.tecido} selo={d.desafio.selo} nome={d.desafio.nome} className="w-[108px]" />
          {d.status === 'cumprido' ? 'Conquistado' : 'Brasão deste desafio'}
        </div>
      )}
    </Cartao>
  )
}
