// SPEC 4.6 / 6.9 / 6.36 — Arena: revisão do dia (FSRS) e biblioteca de cards. Prévias da Fase 3 e do baralho do Anki aprovadas.
import { diaDeEstudo } from '@pf/core-engine'
import { Check, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BaralhoVisao, CardFila, MotivoSaida, ResumoArena } from '../../../shared/canais'
import { pf } from '../api'
import { acaoDaTecla, gabaritoDo, nomeDaResposta } from '../arena-teclas'
import { novosPorAssunto, semAssuntoNaFila } from '../baralho-textos'
import { Corrigir } from '../componentes/baralho/corrigir'
import { marcaDosBaralhos, useSituacaoDosBaralhos } from '../componentes/baralho/situacao'
import { TextoRico } from '../componentes/baralho/texto-rico'
import { TirarDaFila } from '../componentes/baralho/tirar-da-fila'
import { FormCard } from '../componentes/form-card'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, Kbd, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { cabecalhoData, frase } from '../formato'
import { usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { Estatistica } from './arena/Estatistica'
import { BibliotecaCards } from './Cards'

type Nota = 1 | 2 | 3 | 4
type Resposta = 'A' | 'B' | 'C' | 'D' | 'E'
const NOMES: Record<Nota, string> = { 1: 'Errei', 2: 'Com dúvida', 3: 'Certeza', 4: 'Fácil' }
const TIPOS = { cebraspe: 'Certo ou Errado', multipla_escolha: 'Múltipla escolha', pergunta_resposta: 'Pergunta e resposta' } as const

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
  const [modo, setModo] = useState<'revisar' | 'cards' | 'estatistica'>('revisar')
  // 6.36: a aba de estatística vem com o baralho do Anki, só na web
  const comBaralho = !!recursos().baralhoAnki
  const abas = comBaralho ? (['revisar', 'cards', 'estatistica'] as const) : (['revisar', 'cards'] as const)
  const nomeDaAba = { revisar: comBaralho ? 'Revisão do dia' : 'Revisar', cards: 'Cards', estatistica: 'Estatística' }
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
          <h1 className="m-0 font-titulo text-[30px] font-extrabold tracking-[-0.6px]">{modo === 'cards' ? 'Cards' : modo === 'estatistica' ? 'Estatística da Arena' : 'Revisão do dia'}</h1>
          <span className="num text-[15px] text-mu">
            {modo === 'cards'
              ? `${resumo?.ativos ?? 0} cards ativos`
              : modo === 'estatistica'
                ? 'Só dos cards. Não entra no desempenho em questões.'
                : frase(cabecalhoData(new Date()).split(' · ').slice(0, 2).join(', '))}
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
        <div role="group" aria-label="Modo da Arena" className="flex gap-0.5 rounded-lg border border-bd bg-sf p-[3px] celular:w-full">
          {abas.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={cx('h-[34px] cursor-pointer rounded-md border-0 px-3.5 text-sm font-semibold celular:flex-1 celular:px-1.5 toque:h-11', modo === m ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}
            >
              {nomeDaAba[m]}
            </button>
          ))}
        </div>
      </header>
      {modo === 'revisar' && <Revisao resumo={resumo} aoResponder={lerResumo} irParaCards={() => setModo('cards')} />}
      {modo === 'cards' && <BibliotecaCards resumo={resumo} aoMudar={lerResumo} />}
      {modo === 'estatistica' && <Estatistica />}
    </>
  )
}

function Revisao({ resumo, aoResponder, irParaCards }: { resumo: ResumoArena | null; aoResponder(): Promise<unknown>; irParaCards(): void }) {
  const { avisar, navegar, config } = useEstado()
  const { atual } = usePerfis()
  /** o baralho do Anki, só na web */
  const comBaralho = !!recursos().baralhoAnki
  const [fila, setFila] = useState<CardFila[] | null>(null)
  const [marcada, setMarcada] = useState<string | null>(null)
  const [revelado, setRevelado] = useState(false)
  const [editando, setEditando] = useState(false)
  const [continuar, setContinuar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [tirando, setTirando] = useState(false)
  const [baralhos, setBaralhos] = useState<BaralhoVisao[]>([])
  const situacao = useSituacaoDosBaralhos()
  /** Resposta errada já gravada: o card fica na tela até "Próximo". */
  const [gravado, setGravado] = useState<{ volta: boolean; dueAt: string } | null>(null)
  const mostradoEm = useRef(Date.now())

  const carregar = useCallback(() => pf('arenaFila').then(setFila).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void carregar(), [carregar])

  const card = fila?.[0]
  useEffect(() => {
    mostradoEm.current = Date.now()
  }, [card?.id, fila?.length])

  // o baralho que chega de outro aparelho muda a fila; no meio de um card, a troca espera
  const marca = marcaDosBaralhos(situacao)
  const noMeio = useRef(false)
  noMeio.current = !!marcada || revelado || !!gravado || editando || tirando
  const primeiraMarca = useRef(true)
  useEffect(() => {
    if (!comBaralho) return
    void pf('baralhosLer')
      .then(setBaralhos)
      .catch((e: Error) => avisar('erro', e.message))
    if (!primeiraMarca.current && !noMeio.current) void Promise.all([carregar(), aoResponder()])
    primeiraMarca.current = false
  }, [marca])

  const limparCard = useCallback(() => {
    setMarcada(null)
    setRevelado(false)
    setGravado(null)
  }, [])

  const avancar = useCallback(
    (voltaHoje: boolean) => {
      limparCard()
      setFila((f) => {
        if (!f) return f
        const [atual, ...resto] = f
        const proxima = voltaHoje && atual ? [...resto, atual] : resto
        if (!proxima.length) void carregar()
        return proxima
      })
    },
    [carregar, limparCard]
  )

  const enviar = useCallback(
    async (p: { resposta?: Resposta; confianca?: Nota }, seguir: boolean) => {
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

  const gabarito = card ? gabaritoDo(card) : null
  const responder = useCallback(
    (resposta: string) => {
      if (!card || marcada) return
      setMarcada(resposta)
      if (resposta !== gabaritoDo(card)) void enviar({ resposta: resposta as Resposta }, false)
    },
    [card, marcada, enviar]
  )

  const tirar = useCallback(
    async (s: { motivo: MotivoSaida; nota?: string }) => {
      if (!card) return
      try {
        await pf('arenaTirar', card.id, s)
        setTirando(false)
        limparCard()
        setFila((f) => {
          const resto = f?.filter((c) => c.id !== card.id) ?? []
          if (!resto.length) void carregar()
          return resto
        })
        await aoResponder()
      } catch (e) {
        avisar('erro', (e as Error).message)
      }
    },
    [card, limparCard, carregar, aoResponder, avisar]
  )

  const acertou = !!marcada && marcada === gabarito
  const podeNotar = card?.tipo === 'pergunta_resposta' ? revelado : acertou && !gravado
  const darNota = useCallback(
    (n: Nota) => {
      if (card?.tipo === 'pergunta_resposta') void enviar({ confianca: n }, true)
      else if (n > 1 && marcada) void enviar({ resposta: marcada as Resposta, confianca: n }, true)
    },
    [card, marcada, enviar]
  )

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || digitando(e.target) || !card) return
      const acao = acaoDaTecla(e.key, {
        tipo: card.tipo,
        letras: card.rico?.letras ?? [],
        marcada: !!marcada,
        revelado,
        podeNotar,
        gravado: !!gravado,
        botaoFocado: (e.target as HTMLElement).tagName === 'BUTTON'
      })
      if (!acao) return
      e.preventDefault()
      if ('responder' in acao) responder(acao.responder)
      else if ('revelar' in acao) setRevelado(true)
      else if ('nota' in acao) darNota(acao.nota)
      else if (gravado) avancar(gravado.volta)
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [card, marcada, revelado, podeNotar, gravado, responder, darNota, avancar])

  if (!fila || !resumo) return null

  const batida = resumo.minutosHoje >= resumo.metaMin
  const limite = config?.novosPorDia ?? 20
  const hoje = diaDeEstudo(new Date().toISOString())
  const origens = novosPorAssunto(fila, baralhos, hoje)
  // 6.36: a Arena diz que o baralho ainda está a caminho deste aparelho
  const aCaminho = situacao?.baralhos.find((b) => b.concurso === atual.id && (b.fase === 'chegando' || b.fase === 'parado') && b.feitas < b.total)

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
      {aCaminho && (
        <Cartao role="status" className="p-[18px]">
          <p className="m-0 text-sm leading-normal">
            {aCaminho.fase === 'parado' ? 'Um baralho está esperando a internet.' : 'Um baralho ainda está chegando de outro aparelho.'} As revisões funcionam; os cards novos e as imagens dele aparecem quando chegar.
          </p>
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
        {origens.length > 0 && (
          <div className="flex flex-col">
            <h3 className="m-0 pt-1 pb-1.5 text-xs font-semibold text-mu">De onde vêm os novos</h3>
            {origens.map((o) => (
              <div key={o.assunto} className="flex justify-between gap-2 border-t border-bd py-2 text-sm">
                <span className="flex min-w-0 flex-col">
                  <span className="[overflow-wrap:anywhere]">{o.assunto}</span>
                  {o.hoje && <span className="text-xs text-mu">estudado hoje</span>}
                </span>
                <span className="num text-[13px] font-bold text-mu">{o.quantos}</span>
              </div>
            ))}
          </div>
        )}
        <Botao onClick={() => navegar('briefing')}>Encerrar sessão</Botao>
      </Cartao>
      <Cartao className="flex flex-col gap-2 p-[18px]">
        <h2 className="m-0 font-titulo text-sm font-bold">Sessão de hoje</h2>
        {[
          ['Cards respondidos', String(resumo.revisadosHoje)],
          ['Acertos', resumo.revisadosHoje ? `${resumo.acertosHoje} (${Math.round((resumo.acertosHoje / resumo.revisadosHoje) * 100)}%)` : '—'],
          ['Novos vistos', `${resumo.novosHoje} de ${limite}`],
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
          ...(comBaralho ? [['A a E', 'responder a múltipla escolha']] : []),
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

  if (!card) {
    // os cards de baralho só entram no banco quando respondidos: "ativos" zero não quer dizer sem card
    const nadaEstudado = semAssuntoNaFila(baralhos, hoje) && resumo.ativos === 0
    const semNada = resumo.ativos === 0 && !baralhos.length
    return (
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] items-start gap-4 toque:max-[999px]:grid-cols-1">
        <Cartao className="flex flex-col items-start gap-3 p-7 celular:p-4">
          <h2 className="m-0 font-titulo text-xl font-bold">{nadaEstudado ? 'Nenhum card novo hoje' : semNada ? 'Nenhum card ainda' : 'Tudo revisado por hoje'}</h2>
          <p className="m-0 max-w-[520px] text-sm leading-normal text-mu">
            {nadaEstudado
              ? 'Nenhum assunto do baralho foi estudado ainda. Registre um estudo com assunto ou libere um assunto em Cards.'
              : semNada
                ? 'Importe os CSVs de flashcards dos seus materiais ou crie o primeiro card.'
                : `Os próximos cards aparecem quando vencerem. Novos entram no limite de ${limite} por dia.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {(nadaEstudado || semNada) && (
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
  }

  const ce = card.tipo === 'cebraspe'
  const me = card.tipo === 'multipla_escolha'
  /** as que o app corrige: Certo/Errado e múltipla escolha */
  const corrigida = ce || me
  const errou = corrigida && !!marcada && !acertou
  const agora = Date.now()
  const opcoes = ce ? ['C', 'E'] : me ? (card.rico?.letras ?? []) : []
  const nomeDoGabarito = gabarito ? nomeDaResposta(card.tipo, gabarito) : ''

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
          <span className={cx('rounded px-2.5 py-0.5 text-[11px] font-semibold', ce ? 'bg-fed-bg text-fed-tx' : 'bg-neutro-bg text-tx')}>{TIPOS[card.tipo]}</span>
          {card.novo && <span className="rounded bg-gold-bg px-2.5 py-0.5 text-[11px] font-semibold text-gold-tx">Novo</span>}
          <span className="min-w-0 text-[13px] text-mu">
            {card.disciplina}
            {card.assunto ? ` · ${card.assunto}` : card.origem ? ` · ${card.origem.split(/[\\/]/).at(-1)}` : ''}
          </span>
          {comBaralho && (
            <Botao tamanho="sm" variante="fantasma" className="ml-auto toque:h-11" onClick={() => setTirando(true)}>
              Tirar da fila
            </Botao>
          )}
        </div>
        {card.rico ? (
          <TextoRico key={card.id} rico={card.rico.frente} baralhoId={card.rico.baralhoId} className="font-titulo text-[21px] leading-normal font-semibold celular:text-lg" />
        ) : (
          <p className="m-0 font-titulo text-[21px] leading-normal font-semibold whitespace-pre-line">{card.frente}</p>
        )}

        {corrigida && (
          <div className={cx('grid gap-2.5', opcoes.length === 5 ? 'grid-cols-5 celular:gap-1.5' : opcoes.length === 4 ? 'grid-cols-4' : opcoes.length === 3 ? 'grid-cols-3' : 'grid-cols-2', !marcada && PE_DO_CARD)}>
            {opcoes.map((g) => {
              const certo = !!marcada && g === gabarito
              const errada = errou && g === marcada
              return (
                <button
                  key={g}
                  type="button"
                  disabled={!!marcada}
                  onClick={() => responder(g)}
                  className={cx(
                    'min-h-[52px] rounded-lg border-2 px-1 text-base font-bold',
                    certo ? 'border-ok bg-ok-bg text-ok-tx' : errada ? 'border-al bg-al-bg text-al-tx' : 'border-bd bg-transparent text-tx',
                    !marcada && 'cursor-pointer hover:bg-hv'
                  )}
                >
                  {nomeDaResposta(card.tipo, g)}
                  {errada && <span className={cx('num text-xs font-medium', me && 'block')}>{me ? 'sua resposta' : ' · sua resposta'}</span>}
                  {certo && <span className={cx('num text-xs font-medium', me && 'block')}>{me ? 'gabarito' : ' · gabarito'}</span>}
                </button>
              )
            })}
          </div>
        )}

        {corrigida && marcada && (
          <div role="status" className={cx('flex flex-col gap-3 rounded border px-[18px] py-4', errou ? 'border-al bg-al-bg' : 'an-brilho border-ok bg-ok-bg')}>
            <div className="flex flex-wrap items-center gap-2.5">
              {errou ? <X size={20} strokeWidth={2.2} className="text-al-tx" aria-hidden /> : <Check size={20} strokeWidth={2.2} className="text-ok-tx" aria-hidden />}
              <strong className={cx('font-titulo text-base', errou ? 'text-al-tx' : 'text-ok-tx')}>
                {errou ? 'Errou.' : 'Acertou.'} {me ? `Gabarito: ${nomeDoGabarito}` : `O gabarito é ${nomeDoGabarito}.`}
              </strong>
              {errou && gravado && <span className="num ml-auto text-xs text-mu">nota: Errei · volta {volta(gravado.dueAt, agora)}</span>}
            </div>
            {card.rico && <TextoRico key={card.id} rico={card.rico.verso} baralhoId={card.rico.baralhoId} className="text-[15px] leading-normal" />}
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

        {corrigida && acertou && botoesNota([2, 3, 4])}

        {!corrigida && !revelado && (
          <div className={cx('flex flex-col', PE_DO_CARD)}>
            <Botao variante="primario" tamanho="lg" className="self-start toque:self-stretch" onClick={() => setRevelado(true)}>
              Mostrar resposta <Kbd className="border-0 text-sobre-gold opacity-75 toque:hidden">Espaço</Kbd>
            </Botao>
          </div>
        )}
        {!corrigida && revelado && (
          <>
            <div role="status" className="flex flex-col gap-1.5 rounded border border-bd bg-sf2 px-[18px] py-4">
              <span className="text-xs font-semibold tracking-[0.4px] text-mu">Resposta</span>
              {card.rico ? <TextoRico key={card.id} rico={card.rico.verso} baralhoId={card.rico.baralhoId} className="text-base leading-relaxed" /> : <p className="m-0 text-base leading-relaxed whitespace-pre-line">{card.verso}</p>}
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
          <Botao onClick={() => setEditando(true)}>{card.rico ? 'Corrigir' : 'Editar card'}</Botao>
        </div>
      </Cartao>

      {lateral}

      {tirando && <TirarDaFila onTirar={tirar} onFechar={() => setTirando(false)} />}
      {editando && card.rico && (
        <Corrigir
          card={card}
          onFechar={() => setEditando(false)}
          onSalvo={() => {
            setEditando(false)
            limparCard()
            void carregar()
          }}
        />
      )}
      {editando && !card.rico && (
        <Modal titulo="Editar card" onFechar={() => setEditando(false)}>
          <FormCard
            card={card}
            onSalvo={() => {
              setEditando(false)
              limparCard()
              void carregar()
            }}
          />
        </Modal>
      )}
    </div>
  )
}
