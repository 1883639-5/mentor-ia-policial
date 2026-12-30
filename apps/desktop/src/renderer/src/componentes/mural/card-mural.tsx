// SPEC 6.43 — o card do Mural: o que ele é e, conforme a coluna, o que dá para fazer com ele.
import { lerCronometro, textoPrazo, type AcaoMural, type CardMural, type ColunaMural, acaoAoSoltar } from '@pf/core-engine'
import { Check, MoreHorizontal, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { acionarVisto, legendaDoCronometro, ROTULO_DO_BOTAO } from '../../cronometro'
import { useEstado } from '../../estado'
import { horas, relogio } from '../../formato'
import { chipItem, rotuloItem } from '../../itens'
import { BarraDoBloco, SeloSeu } from '../calendario/entrada'
import { useLeituraDoCrono } from '../leitura-do-crono'
import { prepararSom } from '../sinal-de-fim'
import { Botao, cx } from '../ui'
import { PlacarNoCard } from './placar-no-card'

export type Agir = (acao: AcaoMural, card: CardMural) => void

export const tituloDoCard = (c: CardMural): string => (c.kind === 'deepening' ? 'Você escolhe' : (c.disciplina ?? ''))

const BOTAO = 'flex-auto whitespace-nowrap toque:min-h-11 [&>svg]:flex-none'

/** O tempo correndo, a barra e Pausar/Concluir do card que está no cronômetro. */
function NoRelogio({ card, concluir }: { card: CardMural; concluir(): void }) {
  const { crono, setCrono } = useEstado()
  const { leitura } = useLeituraDoCrono(crono)
  const { situacao } = leitura
  const estudado = Math.floor(leitura.estudadoMs / 60_000)
  const { forte } = legendaDoCronometro(crono, leitura)
  const parado = situacao === 'encerrado' || situacao === 'descansando' || situacao === 'esperando'
  const alternar = () => {
    prepararSom()
    setCrono((c) => acionarVisto(c, lerCronometro(c, Date.now()).situacao, Date.now()))
  }
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="num text-[28px] font-bold leading-none">{relogio(leitura.mostradorSeg)}</span>
        <span className="num text-xs text-mu">{parado && forte ? forte : `de ${horas(card.previstoMin)}`}</span>
      </div>
      <BarraDoBloco feito={card.feitoMin + estudado} previsto={card.previstoMin} />
      <PlacarNoCard />
      <div className="flex flex-wrap gap-2">
        {situacao !== 'encerrado' && (
          <Botao tamanho="sm" onClick={alternar} className={BOTAO}>
            {situacao === 'estudando' ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />} {ROTULO_DO_BOTAO[situacao]}
          </Botao>
        )}
        <Botao tamanho="sm" variante="primario" onClick={concluir} className={BOTAO}>
          <Check size={14} aria-hidden /> Concluir
        </Botao>
      </div>
    </>
  )
}

export function CardDoMural({ card, coluna, noRelogio, agora, agir, onAbrir, aoPegar, pego }: { card: CardMural; coluna: ColunaMural; noRelogio: boolean; agora: string; agir: Agir; onAbrir(id: string): void; /** null = sem arrastar (celular) */ aoPegar: ((e: PointerEvent) => void) | null; pego: boolean }) {
  const [menu, setMenu] = useState(false)
  const caixa = useRef<HTMLElement>(null)
  const titulo = tituloDoCard(card)
  const reforco = card.kind === 'reinforcement'
  const voltar = acaoAoSoltar(card, coluna, 'a_fazer', noRelogio)
  const soltarEm = (para: ColunaMural) => {
    const acao = acaoAoSoltar(card, coluna, para, noRelogio)
    if (acao) agir(acao, card)
  }

  useEffect(() => {
    if (!menu) return
    const fora = (e: Event) => !caixa.current?.contains(e.target as Node) && setMenu(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('pointerdown', fora)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', fora)
      window.removeEventListener('keydown', esc)
    }
  }, [menu])

  return (
    <article
      ref={caixa}
      aria-label={`${titulo}, ${rotuloItem(card)}`}
      data-card={card.id}
      {...(aoPegar ? { onPointerDown: aoPegar } : {})}
      className={cx('relative flex min-w-0 flex-none flex-col gap-2 rounded-lg border bg-sf p-2.5', noRelogio ? 'border-gold' : reforco && coluna !== 'feito' ? 'border-al' : 'border-bd', aoPegar && 'cursor-grab select-none [-webkit-touch-callout:none]', pego && 'opacity-40')}
    >
      <div className="flex items-start gap-1">
        <button type="button" data-corpo onClick={() => onAbrir(card.id)} className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 border-0 bg-transparent p-0 text-left text-tx">
          <span className="flex w-full flex-wrap items-center gap-1.5">
            <span className={cx('rounded px-1.5 py-px text-[11px] font-semibold whitespace-nowrap', chipItem(card))}>{rotuloItem(card, true)}</span>
            {card.daPessoa && <SeloSeu />}
            {reforco && coluna !== 'feito' && card.expiresAt && <span className="text-[11px] text-al-tx">{textoPrazo(card.expiresAt, agora)}</span>}
            <span className="num ml-auto flex items-center gap-1 text-xs font-semibold">
              {horas(coluna === 'feito' ? card.feitoMin : card.previstoMin)}
              {coluna === 'feito' && <Check size={13} className="text-ok-tx" aria-label="feito" />}
            </span>
          </span>
          <span className="text-[13px] font-bold leading-snug">{titulo}</span>
          {card.topico && <span className="line-clamp-2 text-xs leading-snug text-mu">{card.topico}</span>}
          {coluna === 'feito' && card.placar && (
            <span className="num text-xs text-mu">
              {card.placar.certas} C · {card.placar.erradas} E
            </span>
          )}
        </button>
        {coluna !== 'a_fazer' && voltar && (
          <button type="button" aria-label={`Mais ações de ${titulo}`} aria-expanded={menu} onClick={() => setMenu((v) => !v)} className="-mr-1 -mt-1 flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu hover:bg-hv toque:h-11 toque:w-11">
            <MoreHorizontal size={16} aria-hidden />
          </button>
        )}
      </div>

      {menu && voltar && (
        <div role="menu" className="absolute right-2 top-9 z-10 rounded-lg border border-bd2 bg-sf p-1 shadow-sombra toque:top-12">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(false)
              agir(voltar, card)
            }}
            className="w-full cursor-pointer whitespace-nowrap rounded border-0 bg-transparent px-3 py-2 text-left text-[13px] text-tx hover:bg-hv toque:min-h-11"
          >
            Voltar para A fazer
          </button>
        </div>
      )}

      {coluna === 'a_fazer' && (
        <Botao tamanho="sm" onClick={() => soltarEm('fazendo')} className="self-start toque:min-h-11">
          <Play size={14} aria-hidden /> Começar
        </Botao>
      )}
      {coluna === 'fazendo' &&
        (noRelogio ? (
          <NoRelogio card={card} concluir={() => soltarEm('feito')} />
        ) : (
          <>
            <span className="num text-xs text-mu">
              {card.feitoMin} de {card.previstoMin} min
            </span>
            <BarraDoBloco feito={card.feitoMin} previsto={card.previstoMin} />
            <Botao tamanho="sm" onClick={() => agir('comecar', card)} className="w-full toque:min-h-11">
              <Play size={14} aria-hidden /> Continuar
            </Botao>
          </>
        ))}
    </article>
  )
}
