// SPEC 4.6 / 6.9 — Arena: revisão do dia (FSRS) e biblioteca de cards. Prévia da Fase 3 aprovada.
import { Check, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CardFila, ResumoArena } from '../../../shared/canais'
import { pf } from '../api'
import { FormCard } from '../componentes/form-card'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, Kbd, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { cabecalhoData, frase } from '../formato'
import { BibliotecaCards } from './Cards'

type Nota = 1 | 2 | 3 | 4
const NOMES: Record<Nota, string> = { 1: 'Errei', 2: 'Com dúvida', 3: 'Certeza', 4: 'Fácil' }
const GABARITO = { C: 'Certo', E: 'Errado' } as const

/** "em 1 min", "hoje", "em 3 d", "em 7 sem" */
function volta(due: string, agora: number): string {
  const ms = Date.parse(due) - agora
  if (ms < 60 * 60_000) return `em ${Math.max(1, Math.round(ms / 60_000))} min`
  const dias = Math.round(ms / 86_400_000)
  if (dias < 1) return 'hoje'
  if (dias < 45) return `em ${dias} d`
  return `em ${Math.round(dias / 7)} sem`
}

/** Teclas da Arena não valem quando há um campo em foco ou um diálogo aberto. */
const digitando = (alvo: EventTarget | null) =>
  !!document.querySelector('[role="dialog"]') || ['INPUT', 'TEXTAREA', 'SELECT'].includes((alvo as HTMLElement | null)?.tagName ?? '')

/** No celular e no tablet, o que se toca para responder fica preso no pé da tela (SPEC 4.18). */
const PE_DO_CARD = 'toque:sticky toque:bottom-0 toque:z-10 toque:mt-auto toque:bg-sf toque:py-2'

export function Arena() {
  const [modo, setModo] = useState<'revisar' | 'cards'>('revisar')
  const [resumo, setResumo] = useState<ResumoArena | null>(null)
  const { avisar, recarregar } = useEstado()
  const lerResumo = useCallback(() => pf('arenaResumo').then(setResumo).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void lerResumo(), [lerResumo, modo])
  // O tempo da Arena conta no dia estudado: atualiza a barra lateral ao sair.
  useEffect(() => () => void recarregar(), [recarregar])

  const total = resumo ? resumo.revisadosHoje + resumo.devidos : 0
  const batida = !!resumo && resumo.minutosHoje >= resumo.metaMin

  return (
    <>
      <header className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-[240px] flex-1 flex-col gap-1">
          <h1 className="m-0 font-titulo text-[30px] font-extrabold tracking-[-0.6px]">{modo === 'cards' ? 'Cards' : 'Revisão do dia'}</h1>
          <span className="num text-[15px] text-mu">
            {modo === 'cards' ? `${resumo?.ativos ?? 0} cards ativos` : frase(cabecalhoData(new Date()).split(' · ').slice(0, 2).join(', '))}
          </span>
        </div>
        {modo === 'revisar' && resumo && (
          <div className="flex min-w-[220px] flex-col gap-1.5">
            <span className="num text-xs text-mu">
              {resumo.revisadosHoje} de {total} cards · {resumo.minutosHoje} de {resumo.metaMin} min
            </span>
            <div className="h-1.5 rounded bg-neutro-bg" aria-hidden>
              <div className={cx('h-1.5 rounded', batida ? 'bg-ok' : 'bg-gold')} style={{ width: `${total ? (resumo.revisadosHoje / total) * 100 : 0}%` }} />
            </div>
          </div>
        )}
        <div role="group" aria-label="Modo da Arena" className="flex gap-0.5 rounded-lg border border-bd bg-sf p-[3px]">
          {(['revisar', 'cards'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={cx('h-[34px] cursor-pointer rounded-md border-0 px-3.5 text-sm font-semibold', modo === m ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}
            >
              {m === 'revisar' ? 'Revisar' : 'Cards'}
            </button>
          ))}
        </div>
      </header>
      {modo === 'revisar' ? <Revisao resumo={resumo} aoResponder={lerResumo} irParaCards={() => setModo('cards')} /> : <BibliotecaCards resumo={resumo} aoMudar={lerResumo} />}
    </>
  )
}

function Revisao({ resumo, aoResponder, irParaCards }: { resumo: ResumoArena | null; aoResponder(): Promise<unknown>; irParaCards(): void }) {
  const { avisar, navegar } = useEstado()
  const [fila, setFila] = useState<CardFila[] | null>(null)
  const [marcada, setMarcada] = useState<'C' | 'E' | null>(null)
  const [revelado, setRevelado] = useState(false)
  const [editando, setEditando] = useState(false)
  const [continuar, setContinuar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  /** Resposta errada já gravada: o card fica na tela até "Próximo". */
  const [gravado, setGravado] = useState<{ volta: boolean; dueAt: string } | null>(null)
  const mostradoEm = useRef(Date.now())

  const carregar = useCallback(() => pf('arenaFila').then(setFila).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void carregar(), [carregar])

  const card = fila?.[0]
  useEffect(() => {
    mostradoEm.current = Date.now()
  }, [card?.id, fila?.length])

  const avancar = useCallback(
    (voltaHoje: boolean) => {
      setMarcada(null)
      setRevelado(false)
      setGravado(null)
      setFila((f) => {
        if (!f) return f
        const [atual, ...resto] = f
        const proxima = voltaHoje && atual ? [...resto, atual] : resto
        if (!proxima.length) void carregar()
        return proxima
      })
    },
    [carregar]
  )

  const enviar = useCallback(
    async (p: { resposta?: 'C' | 'E'; confianca?: Nota }, seguir: boolean) => {
      if (!card || ocupado) return
      setOcupado(true)
      try {
        const r = await pf('arenaResponder', { cardId: card.id, elapsedMs: Math.min(86_400_000, Date.now() - mostradoEm.current), ...p })
        await aoResponder()
        if (seguir) avancar(r.volta)
        else setGravado(r)
      } catch (e) {
        avisar('erro', (e as Error).message)
      } finally {
        setOcupado(false)
      }
    },
    [card, ocupado, aoResponder, avancar, avisar]
  )

  const responder = useCallback(
    (resposta: 'C' | 'E') => {
      if (!card || marcada) return
      setMarcada(resposta)
      if (resposta !== card.gabarito) void enviar({ resposta }, false)
    },
    [card, marcada, enviar]
  )

  const acertou = !!marcada && marcada === card?.gabarito
  const podeNotar = card?.tipo === 'pergunta_resposta' ? revelado : acertou && !gravado
  const darNota = useCallback(
    (n: Nota) => {
      if (card?.tipo === 'pergunta_resposta') void enviar({ confianca: n }, true)
      else if (n > 1 && marcada) void enviar({ resposta: marcada, confianca: n }, true)
    },
    [card, marcada, enviar]
  )

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || digitando(e.target) || !card) return
      const k = e.key.toLowerCase()
      const botaoFocado = (e.target as HTMLElement).tagName === 'BUTTON'
      if (card.tipo === 'cebraspe' && !marcada && (k === 'c' || k === 'e')) (e.preventDefault(), responder(k === 'c' ? 'C' : 'E'))
      else if (card.tipo === 'pergunta_resposta' && !revelado && k === ' ' && !botaoFocado) (e.preventDefault(), setRevelado(true))
      else if (podeNotar && ['1', '2', '3', '4'].includes(k)) (e.preventDefault(), darNota(Number(k) as Nota))
      else if (gravado && k === 'enter' && !botaoFocado) (e.preventDefault(), avancar(gravado.volta))
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [card, marcada, revelado, podeNotar, gravado, responder, darNota, avancar])

  if (!fila || !resumo) return null

  const batida = resumo.minutosHoje >= resumo.metaMin

  const lateral = (
    <aside className="flex flex-col gap-3.5">
      {batida && !continuar && card && (
        <Cartao role="status" className="flex flex-col gap-2.5 border-ok bg-ok-bg p-[18px]">
          <div className="flex items-center gap-2">
            <Check size={20} strokeWidth={2.2} className="text-ok-tx" aria-hidden />
            <h2 className="m-0 font-titulo text-base font-bold text-ok-tx">{resumo.metaMin} min de Arena feitos</h2>
          </div>
          <p className="m-0 text-sm leading-normal">A meta do dia está batida. Faltam {fila.length} {fila.length === 1 ? 'card' : 'cards'}: pode parar aqui, eles continuam na fila.</p>
          <div className="flex flex-wrap gap-2">
            <Botao variante="primario" onClick={() => navegar('briefing')}>
              Encerrar
            </Botao>
            <Botao onClick={() => setContinuar(true)}>Continuar</Botao>
          </div>
        </Cartao>
      )}
      <Cartao className="flex flex-col gap-3 p-[18px]">
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 font-titulo text-base font-bold">Fila de hoje</h2>
          <span className="num text-xl font-bold">{resumo.devidos}</span>
        </div>
        <div className="flex gap-4 text-[13px] text-mu">
          <span>
            Revisões <strong className="num text-tx">{resumo.revisoes}</strong>
          </span>
          <span>
            Novos <strong className="num text-tx">{resumo.novos}</strong>
          </span>
        </div>
        {resumo.porDisciplina
          .filter((d) => d.devidos > 0)
          .map((d) => (
            <div key={d.disciplinaId} className="flex justify-between gap-2 border-t border-bd py-2 text-sm">
              <span>{d.disciplina}</span>
              <span className="num text-[13px] font-bold text-mu">{d.devidos}</span>
            </div>
          ))}
        <Botao onClick={() => navegar('briefing')}>Encerrar sessão</Botao>
      </Cartao>
      <Cartao className="flex flex-col gap-2 p-[18px]">
        <h2 className="m-0 font-titulo text-sm font-bold">Sessão de hoje</h2>
        {[
          ['Cards respondidos', String(resumo.revisadosHoje)],
          ['Acertos', resumo.revisadosHoje ? `${resumo.acertosHoje} (${Math.round((resumo.acertosHoje / resumo.revisadosHoje) * 100)}%)` : '—'],
          ['Novos vistos', `${resumo.novosHoje} de 20`],
          ['Tempo', `${resumo.minutosHoje} min`]
        ].map(([r, v]) => (
          <div key={r} className="flex justify-between gap-2 border-t border-bd py-1.5 text-sm">
            <span className="text-mu">{r}</span>
            <span className="num font-bold">{v}</span>
          </div>
        ))}
        <p className="m-0 text-xs leading-normal text-mu">O tempo da Arena entra no seu dia estudado (e na sequência).</p>
      </Cartao>
      <Cartao className="flex flex-col gap-2 p-[18px] toque:hidden">
        <h2 className="m-0 font-titulo text-sm font-bold">Teclado</h2>
        {[
          ['C · E', 'responder Certo ou Errado'],
          ['Espaço', 'mostrar a resposta'],
          ['1 2 3 4', 'Errei · Com dúvida · Certeza · Fácil'],
          ['Enter', 'próximo card']
        ].map(([t, f]) => (
          <div key={t} className="flex items-center gap-2.5 text-[13px] text-mu">
            <Kbd className="min-w-[54px] text-center text-tx">{t}</Kbd>
            {f}
          </div>
        ))}
      </Cartao>
    </aside>
  )

  if (!card)
    return (
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] items-start gap-4 toque:max-[999px]:grid-cols-1">
        <Cartao className="flex flex-col items-start gap-3 p-7 celular:p-4">
          <h2 className="m-0 font-titulo text-xl font-bold">{resumo.ativos === 0 ? 'Nenhum card ainda' : 'Tudo revisado por hoje'}</h2>
          <p className="m-0 max-w-[520px] text-sm leading-normal text-mu">
            {resumo.ativos === 0
              ? 'Importe os CSVs de flashcards dos seus materiais ou crie o primeiro card.'
              : 'Os próximos cards aparecem quando vencerem. Novos entram no limite de 20 por dia.'}
          </p>
          <div className="flex gap-2">
            {resumo.ativos === 0 && (
              <Botao variante="primario" onClick={irParaCards}>
                Ir para Cards
              </Botao>
            )}
            <Botao onClick={() => navegar('briefing')}>Voltar ao Briefing</Botao>
          </div>
        </Cartao>
        {lateral}
      </div>
    )

  const ce = card.tipo === 'cebraspe'
  const errou = ce && !!marcada && !acertou
  const agora = Date.now()

  const botoesNota = (notas: Nota[]) => (
    <div className={cx('flex flex-col gap-2', !gravado && PE_DO_CARD)}>
      <span className="text-sm text-mu">Como foi?</span>
      <div role="group" aria-label="Notas" className={cx('grid gap-2 celular:grid-cols-2 celular:[&>:last-child:nth-child(odd)]:col-span-2', notas.length === 4 ? 'grid-cols-4' : 'grid-cols-3')}>
        {notas.map((n) => (
          <button
            key={n}
            type="button"
            disabled={ocupado}
            onClick={() => darNota(n)}
            className={cx(
              'flex min-h-[60px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border text-[15px] font-bold',
              n === 1 ? 'border-al bg-al-bg text-al-tx' : 'border-bd bg-transparent text-tx hover:bg-hv'
            )}
          >
            <span>{NOMES[n]}</span>
            <span className="num text-[11px] font-medium text-mu">
              {n} · volta {volta(card.previsao[n], agora)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] items-start gap-4 toque:max-[999px]:grid-cols-1">
      <Cartao aria-label="Card atual" className="flex flex-col gap-[18px] px-7 py-6 celular:px-4 celular:py-4 toque:min-h-[calc(100dvh-var(--pe)-250px)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cx('rounded px-2.5 py-0.5 text-[11px] font-semibold', ce ? 'bg-fed-bg text-fed-tx' : 'bg-neutro-bg text-tx')}>{ce ? 'Certo ou Errado' : 'Pergunta e resposta'}</span>
          {card.novo && <span className="rounded bg-gold-bg px-2.5 py-0.5 text-[11px] font-semibold text-gold-tx">Novo</span>}
          <span className="text-[13px] text-mu">
            {card.disciplina}
            {card.origem ? ` · ${card.origem.split(/[\\/]/).at(-1)}` : ''}
          </span>
        </div>
        <p className="m-0 font-titulo text-[21px] leading-normal font-semibold whitespace-pre-line">{card.frente}</p>

        {ce && (
          <div className={cx('grid grid-cols-2 gap-2.5', !marcada && PE_DO_CARD)}>
            {(['C', 'E'] as const).map((g) => {
              const certo = !!marcada && g === card.gabarito
              const errada = errou && g === marcada
              return (
                <button
                  key={g}
                  type="button"
                  disabled={!!marcada}
                  onClick={() => responder(g)}
                  className={cx(
                    'h-[52px] rounded-lg border-2 text-base font-bold',
                    certo ? 'border-ok bg-ok-bg text-ok-tx' : errada ? 'border-al bg-al-bg text-al-tx' : 'border-bd bg-transparent text-tx',
                    !marcada && 'cursor-pointer hover:bg-hv'
                  )}
                >
                  {GABARITO[g]}
                  {errada && <span className="num text-xs font-medium"> · sua resposta</span>}
                  {certo && <span className="num text-xs font-medium"> · gabarito</span>}
                </button>
              )
            })}
          </div>
        )}

        {ce && marcada && (
          <div role="status" className={cx('flex flex-col gap-3 rounded border px-[18px] py-4', errou ? 'border-al bg-al-bg' : 'an-brilho border-ok bg-ok-bg')}>
            <div className="flex flex-wrap items-center gap-2.5">
              {errou ? <X size={20} strokeWidth={2.2} className="text-al-tx" aria-hidden /> : <Check size={20} strokeWidth={2.2} className="text-ok-tx" aria-hidden />}
              <strong className={cx('font-titulo text-base', errou ? 'text-al-tx' : 'text-ok-tx')}>
                {errou ? `Errou. O gabarito é ${GABARITO[card.gabarito!]}.` : `Acertou. O gabarito é ${GABARITO[card.gabarito!]}.`}
              </strong>
              {errou && gravado && <span className="num ml-auto text-xs text-mu">nota: Errei · volta {volta(gravado.dueAt, agora)}</span>}
            </div>
            {card.pegadinha && (
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold tracking-[0.4px] text-mu">Pegadinha</span>
                <p className="m-0 text-[15px] leading-normal">{card.pegadinha}</p>
              </div>
            )}
            {card.fundamento && (
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold tracking-[0.4px] text-mu">Fundamento</span>
                <p className="m-0 text-[15px] leading-normal">{card.fundamento}</p>
              </div>
            )}
          </div>
        )}

        {ce && acertou && botoesNota([2, 3, 4])}

        {!ce && !revelado && (
          <div className={cx('flex flex-col', PE_DO_CARD)}>
            <Botao variante="primario" tamanho="lg" className="self-start toque:self-stretch" onClick={() => setRevelado(true)}>
              Mostrar resposta <Kbd className="border-0 text-sobre-gold opacity-75 toque:hidden">Espaço</Kbd>
            </Botao>
          </div>
        )}
        {!ce && revelado && (
          <>
            <div role="status" className="flex flex-col gap-1.5 rounded border border-bd bg-sf2 px-[18px] py-4">
              <span className="text-xs font-semibold tracking-[0.4px] text-mu">Resposta</span>
              <p className="m-0 text-base leading-relaxed whitespace-pre-line">{card.verso}</p>
            </div>
            {botoesNota([1, 2, 3, 4])}
          </>
        )}

        <div className={cx('flex flex-wrap items-center gap-2.5', gravado && PE_DO_CARD)}>
          {gravado && (
            <Botao variante="primario" tamanho="lg" onClick={() => avancar(gravado.volta)}>
              Próximo card <Kbd className="border-0 text-sobre-gold opacity-75 toque:hidden">Enter</Kbd>
            </Botao>
          )}
          <Botao onClick={() => setEditando(true)}>Editar card</Botao>
        </div>
      </Cartao>

      {lateral}

      {editando && (
        <Modal titulo="Editar card" onFechar={() => setEditando(false)}>
          <FormCard
            card={card}
            onSalvo={() => {
              setEditando(false)
              setMarcada(null)
              setRevelado(false)
              setGravado(null)
              void carregar()
            }}
          />
        </Modal>
      )}
    </div>
  )
}
