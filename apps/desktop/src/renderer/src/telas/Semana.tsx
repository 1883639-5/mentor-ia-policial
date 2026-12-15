// SPEC 6.4 (meta semanal), 6.5 (trava ao mover) e 6.6 (Modo Atraso). Prévia da Fase 2 aprovada.
import { diaDaSemana, somarDias } from '@pf/core-engine'
import { useBrilho } from '../componentes/animacao'
import { Check, Clock, Lightbulb, Lock, MoreHorizontal, RotateCcw, Star } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import type { ItemSemana, SemanaCompleta as DadosSemana } from '../../../shared/canais'
import { pf } from '../api'
import { EditorBizu } from '../componentes/bizu'
import { Modal } from '../componentes/modal'
import { AjustarCiclo, CartaoSessao, FaixaCiclo } from '../componentes/ciclo-semana'
import { NovoPlanejamento, duracaoCurta } from '../componentes/novo-planejamento'
import { PainelBloco } from '../componentes/painel-bloco'
import { Botao, Cartao, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { atrasado, chipItem, DIAS_CURTOS, DIAS_LONGOS, detalheItem, rotuloItem, SIGLAS_DIA } from '../itens'

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
const LEGENDA: Pick<ItemSemana, 'kind' | 'activityType'>[] = [
  { kind: 'activity', activityType: 'teoria' },
  { kind: 'activity', activityType: 'questoes' },
  { kind: 'activity', activityType: 'mapeamento' },
  { kind: 'activity', activityType: 'lei_seca' },
  { kind: 'activity', activityType: 'revisao' },
  { kind: 'activity', activityType: 'teste' },
  { kind: 'activity', activityType: 'livre' },
  { kind: 'reinforcement', activityType: null },
  { kind: 'deepening', activityType: null }
]

/** 6.20: cards seguidos do mesmo bloco (mesmo grupo) ficam juntos num quadro com a matéria e a duração. */
function agrupar<T extends { grupo: number | null }>(xs: T[]): (T | T[])[] {
  const out: (T | T[])[] = []
  for (const x of xs) {
    const ult = out[out.length - 1]
    const ref = Array.isArray(ult) ? ult[0] : ult
    if (x.grupo !== null && ref && ref.grupo === x.grupo) out[out.length - 1] = [...(Array.isArray(ult) ? ult : [ult!]), x]
    else out.push(x)
  }
  return out
}

function QuadroBloco({ materia, minutos, children }: { materia: string; minutos: number; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={`Bloco de ${materia}, ${duracaoCurta(minutos)}`} className="flex flex-col gap-1 rounded-lg border border-bd bg-sf p-1">
      <div className="flex items-baseline justify-between gap-1 px-1 pt-0.5 text-[11px] font-bold text-tx">
        <span className="truncate">Bloco · {materia}</span>
        <span className="num flex-none text-mu">{duracaoCurta(minutos)}</span>
      </div>
      {children}
    </div>
  )
}

function intervalo(inicio: string): string {
  const fim = somarDias(inicio, 6)
  const [, m1, d1] = inicio.split('-').map(Number)
  const [, m2, d2] = fim.split('-').map(Number)
  return m1 === m2 ? `${d1}–${d2} ${MESES[m2! - 1]}` : `${d1} ${MESES[m1! - 1]}–${d2} ${MESES[m2! - 1]}`
}

type Acoes = {
  mover(id: string, data: string | null, ordem: number): void
  concluir(id: string, feito: boolean): void
  favoritar(id: string, favorita: boolean): void
  abrir(id: string): void
}

function CartaoItem({ i, s, agora, acoes, indice, arrastando, setArrastando, aberto }: { i: ItemSemana; s: DadosSemana; agora: string; acoes: Acoes; indice: number; arrastando: string | null; setArrastando(id: string | null): void; aberto: boolean }) {
  const [menu, setMenu] = useState(false)
  const [bizu, setBizu] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const feito = i.status === 'concluido'
  const brilha = useBrilho(feito)
  const reforco = i.kind === 'reinforcement'
  const titulo = i.kind === 'deepening' ? 'Você escolhe' : (i.disciplina ?? '')
  const nome = `${rotuloItem(i)}, ${titulo}`

  useEffect(() => {
    if (!menu) return
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setMenu(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('mousedown', fora)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', fora)
      window.removeEventListener('keydown', esc)
    }
  }, [menu])

  const soltarAqui = (e: DragEvent) => {
    const id = e.dataTransfer.getData('text/plain')
    if (!id || !i.data) return
    e.preventDefault()
    e.stopPropagation()
    acoes.mover(id, i.data, indice)
  }

  return (
    <div ref={caixa} className="relative min-w-0" onDragOver={(e) => i.data && e.preventDefault()} onDrop={soltarAqui}>
      <div
        draggable={!feito}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', i.id)
          e.dataTransfer.effectAllowed = 'move'
          setArrastando(i.id)
        }}
        onDragEnd={() => setArrastando(null)}
        className={cx(
          'flex min-w-0 flex-col gap-[3px] rounded-[7px] border px-1.5 py-[7px]',
          reforco ? 'border-al bg-al-bg' : i.kind === 'deepening' ? 'border-dashed border-bd bg-transparent' : 'border-bd bg-sf',
          !feito && 'cursor-grab',
          brilha && 'an-brilho',
          arrastando === i.id && 'opacity-50',
          aberto && 'border-gold ring-1 ring-gold'
        )}
      >
        <div className="flex items-start justify-between gap-1">
          <span className={cx('rounded-full px-1.5 py-px text-[10px] font-semibold whitespace-nowrap', chipItem(i))}>{rotuloItem(i, true)}</span>
          {feito ? (
            <Check size={14} strokeWidth={2.4} className="text-ok-tx" aria-label="feito" />
          ) : (
            <button
              type="button"
              aria-label={`Ações: ${nome}`}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
              className="-mt-0.5 -mr-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu hover:bg-bg hover:text-tx"
            >
              <MoreHorizontal size={14} aria-hidden />
            </button>
          )}
        </div>
        <button type="button" aria-label={`Abrir card: ${nome}`} aria-pressed={aberto} onClick={() => acoes.abrir(i.id)} className="flex min-w-0 cursor-pointer flex-col gap-[3px] border-0 bg-transparent p-0 text-left break-words text-tx">
          <span className={cx('text-xs leading-tight font-semibold', feito && 'text-mu')}>{titulo}</span>
          <span className={cx('text-[11px] leading-snug', reforco || atrasado(i, s.hoje) ? 'text-al-tx' : 'text-mu')}>{detalheItem(i, agora, s.hoje)}</span>
        </button>
        {feito && (
          <button type="button" onClick={() => acoes.concluir(i.id, false)} className="flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-[11px] text-mu underline hover:text-tx">
            <RotateCcw size={11} aria-hidden /> desfazer
          </button>
        )}
      </div>

      {bizu && (
        <Modal titulo={`Bizu · ${i.topico ?? titulo}`} onFechar={() => setBizu(false)}>
          <EditorBizu alvo={{ metaItemId: i.id }} onSalvo={() => setBizu(false)} />
        </Modal>
      )}

      {menu && (
        <div role="menu" aria-label={nome} className="absolute top-8 right-0 z-20 flex w-52 flex-col gap-1 rounded-lg border border-bd bg-sf p-2 shadow-sombra">
          <button role="menuitem" type="button" onClick={() => (setMenu(false), acoes.concluir(i.id, true))} className="flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-bg">
            <Check size={14} aria-hidden /> Marcar como feito
          </button>
          {i.kind !== 'deepening' && (
            <button role="menuitem" type="button" onClick={() => (setMenu(false), setBizu(true))} className="flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-bg">
              <Lightbulb size={14} aria-hidden /> Bizu
            </button>
          )}
          {i.kind !== 'deepening' && (
            <button role="menuitem" type="button" onClick={() => (setMenu(false), acoes.favoritar(i.id, !i.favorita))} className="flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-bg">
              <Star size={14} fill={i.favorita ? 'currentColor' : 'none'} aria-hidden /> {i.favorita ? 'Tirar dos favoritos' : 'Favoritar'}
            </button>
          )}
          <span className="px-2 pt-1 text-[11px] text-mu">Mover para</span>
          <div className="grid grid-cols-4 gap-1 px-1">
            {DIAS_CURTOS.map((d, k) => {
              const data = somarDias(s.semanaInicio, k)
              return (
                <button
                  key={d}
                  role="menuitem"
                  type="button"
                  disabled={data === i.data}
                  aria-label={`Mover para ${DIAS_LONGOS[k]}`}
                  onClick={() => (setMenu(false), acoes.mover(i.id, data, 99))}
                  className="h-7 cursor-pointer rounded border border-bd bg-transparent text-[12px] text-tx hover:bg-bg disabled:cursor-default disabled:opacity-40"
                >
                  {d}
                </button>
              )
            })}
          </div>
          {!reforco && (
            <button role="menuitem" type="button" onClick={() => (setMenu(false), acoes.mover(i.id, null, 0))} className="mt-1 flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-bg">
              Mandar para a bandeja
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Prioridades({ s, agora }: { s: DadosSemana; agora: string }) {
  const pendentes = s.itens.filter((i) => i.status === 'pendente')
  if (!s.modoAtraso)
    return (
      <Cartao className="p-5 text-sm text-mu">
        A semana cabe na sua capacidade: {horas(s.pendenteMin)} pendentes para {horas(s.capacidadeMin)} até domingo. Nada a priorizar; siga o calendário.
      </Cartao>
    )
  const grupos = [
    { id: 'indispensavel', nome: 'Indispensável', cor: 'text-gold-tx', borda: 'border-gold', regra: 'Reforços, pré-requisitos e o que cabe na capacidade.' },
    { id: 'desejavel', nome: 'Desejável', cor: 'text-fed-tx', borda: 'border-bd', regra: 'Cabe se você render 30% a mais.' },
    { id: 'dispensavel', nome: 'Dispensável', cor: 'text-mu', borda: 'border-bd', regra: 'Pode ir para a próxima semana sem culpa.' }
  ] as const
  return (
    <>
      <div className="grid grid-cols-3 items-start gap-3">
        {grupos.map((g) => {
          const lista = pendentes.filter((i) => i.prioridade === g.id)
          return (
            <Cartao key={g.id} className={cx('flex flex-col px-3.5 pt-3.5 pb-1', g.borda)}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className={cx('m-0 font-titulo text-[15px] font-bold', g.cor)}>{g.nome}</h2>
                <span className="num text-[13px] font-bold">{horas(lista.reduce((a, i) => a + i.duracaoMin, 0))}</span>
              </div>
              <span className="pt-1 pb-2 text-xs leading-snug text-mu">{g.regra}</span>
              {lista.length === 0 && <span className="border-t border-bd py-2 text-xs text-mu">Nada aqui.</span>}
              {lista.map((i) => (
                <div key={i.id} className="flex items-center gap-2.5 border-t border-bd py-2">
                  <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cx('rounded-full px-1.5 py-px text-[10px] font-semibold', chipItem(i))}>{rotuloItem(i, true)}</span>
                      <span className="text-[13px] font-semibold">{i.kind === 'deepening' ? 'Você escolhe' : i.disciplina}</span>
                    </div>
                    <span className={cx('text-xs', atrasado(i, s.hoje) || i.kind === 'reinforcement' ? 'text-al-tx' : 'text-mu')}>
                      {[detalheItem(i, agora, s.hoje), i.data === s.hoje ? 'hoje' : i.data && i.data > s.hoje ? DIAS_LONGOS[diaDaSemana(i.data)] : ''].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <span className="num text-xs font-bold text-mu">{i.duracaoMin}</span>
                </div>
              ))}
            </Cartao>
          )
        })}
      </div>
      <p className="m-0 max-w-[860px] text-xs leading-normal text-mu">
        Capacidade = a disponibilidade de hoje até domingo, menos 15 min de Arena por dia e o que você já estudou hoje. A ordem segue a prioridade: peso da disciplina na prova × o seu nível × o tipo de bloco. Quando a semana volta a caber, o Modo Atraso desliga sozinho.
      </p>
    </>
  )
}

export function Semana() {
  const { versaoMotor, avisar, recarregar, planejamentoAberto, setPlanejamentoAberto } = useEstado()
  const [s, setS] = useState<DadosSemana | null>(null)
  const [visao, setVisao] = useState<'calendario' | 'prioridades'>('calendario')
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<string | null>(null)
  const [trava, setTrava] = useState<string | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [novo, setNovo] = useState(false)
  const [ajustando, setAjustando] = useState(false)
  const [confirmarRegerar, setConfirmarRegerar] = useState(false)
  const agora = new Date().toISOString()

  const ler = useCallback(() => pf('semanaLer').then(setS).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void ler(), [ler, versaoMotor])
  useEffect(() => {
    if (!planejamentoAberto) return
    setPlanejamentoAberto(false)
    setNovo(true)
  }, [planejamentoAberto, setPlanejamentoAberto])
  useEffect(() => {
    if (!trava) return
    const t = setTimeout(() => setTrava(null), 7000)
    return () => clearTimeout(t)
  }, [trava])
  useEffect(() => {
    if (!confirmarRegerar) return
    const t = setTimeout(() => setConfirmarRegerar(false), 5000)
    return () => clearTimeout(t)
  }, [confirmarRegerar])

  const acoes: Acoes = {
    mover: (id, data, ordem) => {
      setAlvo(null)
      setArrastando(null)
      void pf('itemMover', id, data, ordem)
        .then((r) => (r.ok ? (setTrava(null), ler()) : setTrava(r.mensagem)))
        .catch((e: Error) => avisar('erro', e.message))
    },
    concluir: (id, feito) => {
      void pf('itemConcluir', id, feito)
        .then(() => Promise.all([ler(), recarregar()]))
        .catch((e: Error) => avisar('erro', e.message))
    },
    abrir: (id) => setAberto((a) => (a === id ? null : id)),
    favoritar: (id, favorita) => {
      void pf('favoritaMarcar', id, favorita)
        .then(() => (avisar('ok', favorita ? 'Bloco favoritado. Veja em Painéis › Favoritas.' : 'Bloco saiu dos favoritos.'), ler()))
        .catch((e: Error) => avisar('erro', e.message))
    }
  }

  const regerar = () => {
    if (!confirmarRegerar) return setConfirmarRegerar(true)
    setConfirmarRegerar(false)
    void pf('metaRegerar')
      .then((n) => (setS(n), avisar('ok', 'Semana refeita. Os itens feitos e os reforços ficaram.')))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const adiarDispensaveis = () =>
    void pf('dispensaveisAdiar')
      .then((n) => (avisar('ok', n ? `${n} ${n === 1 ? 'item foi' : 'itens foram'} para a bandeja.` : 'Nenhum item dispensável para mover.'), ler()))
      .catch((e: Error) => avisar('erro', e.message))

  if (!s) return null
  const ciclo = s.ciclo
  const contaveis = s.itens.filter((i) => i.kind !== 'deepening')
  const total = contaveis.reduce((a, i) => a + i.duracaoMin, 0)
  const feitos = contaveis.filter((i) => i.status === 'concluido').reduce((a, i) => a + i.duracaoMin, 0)
  const pct = total ? Math.round((feitos / total) * 100) : 0

  const soltar = (data: string | null) => (e: DragEvent) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    if (id) acoes.mover(id, data, data ? s.itens.filter((x) => x.data === data && x.id !== id).length : 0)
  }
  const sobre = (chave: string) => (e: DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (alvo !== chave) setAlvo(chave)
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="num text-xs font-medium tracking-[1.5px] text-mu">
            SEMANA {intervalo(s.semanaInicio)}
            {ciclo && ` · CICLO · VOLTA ${ciclo.volta}`}
            {s.planejamento && ` · ${s.planejamento.conteudo === 'livre' ? 'LIVRE' : 'MENTOR ESCOLHE'}`}
            {s.planejamento?.blocoMin && ` · BLOCOS DE ${duracaoCurta(s.planejamento.blocoMin).toUpperCase()}`}
            {s.planejamento?.maxMateriasDia && ` · ATÉ ${s.planejamento.maxMateriasDia} ${s.planejamento.maxMateriasDia === 1 ? 'MATÉRIA' : 'MATÉRIAS'} POR DIA`}
          </span>
          <h1 className="m-0 font-titulo text-[28px] font-extrabold tracking-[-0.5px]">Meta da semana</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex min-w-[180px] flex-col gap-1.5">
            <span className="text-xs text-mu">
              {horas(feitos)} de {horas(total)} feitas · {pct}%
            </span>
            <div className="h-1 rounded-sm bg-bd" aria-hidden>
              <div className="h-1 rounded-sm bg-gold" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div role="group" aria-label="Visão" className="flex gap-0.5 rounded-lg border border-bd bg-sf p-[3px]">
            {(['calendario', 'prioridades'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={visao === v}
                onClick={() => setVisao(v)}
                className={cx('h-[34px] cursor-pointer rounded-md border-0 px-3.5 text-[13px] font-semibold', visao === v ? 'bg-gold-bg text-gold-tx' : 'bg-transparent text-mu hover:text-tx')}
              >
                {v === 'calendario' ? 'Calendário' : 'Prioridades'}
              </button>
            ))}
          </div>
          <Botao onClick={() => setNovo(true)}>Novo planejamento</Botao>
          <Botao onClick={regerar} variante={confirmarRegerar ? 'perigo' : 'secundario'}>
            {confirmarRegerar ? 'Confirmar: refazer pendentes' : 'Regerar semana'}
          </Botao>
        </div>
      </header>

      {s.modoAtraso && (
        <section aria-label="Modo Atraso" className="flex flex-wrap items-center gap-4 rounded-[10px] border border-gold bg-gold-bg px-[18px] py-3.5">
          <Clock size={24} className="text-gold-tx" aria-hidden />
          <div className="flex min-w-[300px] flex-1 flex-col gap-1">
            <strong className="font-titulo text-[15px] text-gold-tx">Modo Atraso ligado</strong>
            <span className="text-sm leading-normal">
              Faltam <strong>{horas(s.pendenteMin)}</strong> desta semana e você tem <strong>{horas(s.capacidadeMin)}</strong> até domingo. Faça primeiro os Indispensáveis.
            </span>
          </div>
          <Botao onClick={adiarDispensaveis} className="bg-sf">
            Mandar dispensáveis para a bandeja
          </Botao>
        </section>
      )}

      {visao === 'prioridades' ? (
        <Prioridades s={s} agora={agora} />
      ) : (
        <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {ciclo && <FaixaCiclo c={ciclo} onAjustar={() => setAjustando(true)} />}
          <div className="flex flex-wrap items-center gap-1.5">
            {LEGENDA.map((l) => (
              <span key={`${l.kind}-${l.activityType}`} className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', chipItem(l))}>
                {rotuloItem({ ...l, nivelReforco: null }, true)}
              </span>
            ))}
            <span className="ml-1.5 text-xs text-mu">{ciclo ? 'No ciclo a ordem manda: os dias futuros não se arrastam. Clique num card para registrar.' : `Arraste para mudar o dia. Bloco = ${duracaoCurta(s.planejamento?.blocoMin ?? 60)}.`}</span>
          </div>

          <div className="overflow-x-auto">
          <div className={cx('grid grid-cols-7 gap-2', aberto && 'min-w-[720px]')}>
            {s.dias.map((d, k) => {
              const doDia = s.itens.filter((i) => i.data === d.data).sort((a, b) => a.ordem - b.ordem)
              const hoje = d.data === s.hoje
              const sobreEste = alvo === d.data && arrastando !== null
              return (
                <section
                  key={d.data}
                  aria-label={`${DIAS_LONGOS[k]}, ${Number(d.data.slice(8))}`}
                  onDragOver={sobre(d.data)}
                  onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo(null)}
                  onDrop={soltar(d.data)}
                  className={cx(
                    'flex min-h-[300px] min-w-0 flex-col gap-1.5 rounded-[10px] px-1.5 py-2',
                    sobreEste ? 'border-2 border-dashed border-gold bg-gold-bg' : hoje ? 'border-2 border-gold bg-bg' : 'border border-bd bg-bg'
                  )}
                >
                  <div className="flex items-baseline justify-between gap-1 px-0.5">
                    <span className={cx('num text-[11px] font-bold tracking-[1px]', hoje ? 'text-gold-tx' : 'text-mu')}>{SIGLAS_DIA[k]}</span>
                    <span className="num text-lg font-bold">{Number(d.data.slice(8))}</span>
                  </div>
                  <span className="num px-0.5 text-[11px] font-medium text-mu">
                    {horas(d.agendado)} de {horas(d.disponivel)}
                  </span>
                  <div className="mx-0.5 h-[3px] rounded-sm bg-bd" aria-hidden>
                    <div className={cx('h-[3px] rounded-sm', d.agendado > d.disponivel ? 'bg-al' : 'bg-mu')} style={{ width: `${d.disponivel ? Math.min(100, (d.agendado / d.disponivel) * 100) : 0}%` }} />
                  </div>
                  {ciclo && hoje && ciclo.hoje.length > 0 && <span className="px-0.5 text-[10px] font-semibold text-gold-tx">Sugestão de hoje</span>}
                  {ciclo && d.data > s.hoje && <span className="px-0.5 text-[10px] font-semibold text-mu">projeção</span>}
                  {agrupar(doDia).map((g) => {
                    const card = (i: ItemSemana) => <CartaoItem key={i.id} i={i} s={s} agora={agora} acoes={acoes} indice={doDia.indexOf(i)} arrastando={arrastando} setArrastando={setArrastando} aberto={aberto === i.id} />
                    if (!Array.isArray(g)) return card(g)
                    return (
                      <QuadroBloco key={`g${g[0]!.id}`} materia={g[0]!.disciplina ?? ''} minutos={g.reduce((a, i) => a + i.duracaoMin, 0)}>
                        {g.map(card)}
                      </QuadroBloco>
                    )
                  })}
                  {ciclo &&
                    (hoje ? ciclo.hoje : d.data > s.hoje ? (ciclo.futuro.find((f) => f.data === d.data)?.sessoes ?? []) : []).length > 0 &&
                    agrupar(hoje ? ciclo.hoje : (ciclo.futuro.find((f) => f.data === d.data)?.sessoes ?? [])).map((g, k) => {
                      const sessao = (x: (typeof ciclo.hoje)[number], j: number) => <CartaoSessao key={`${k}-${j}`} s={x} hoje={hoje} aberto={aberto === x.itemId} onAbrir={acoes.abrir} />
                      if (!Array.isArray(g)) return sessao(g, 0)
                      return (
                        <QuadroBloco key={`c${k}`} materia={g[0]!.disciplina} minutos={g.reduce((a, x) => a + x.minutos, 0)}>
                          {g.map(sessao)}
                        </QuadroBloco>
                      )
                    })}
                </section>
              )
            })}
          </div>

          </div>
          <section
            aria-label="Bandeja"
            onDragOver={sobre('bandeja')}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo(null)}
            onDrop={soltar(null)}
            className={cx('flex flex-wrap items-stretch gap-2 rounded-[10px] border p-3', alvo === 'bandeja' && arrastando ? 'border-2 border-dashed border-gold bg-gold-bg' : 'border-bd bg-sf')}
          >
            <div className="flex w-[180px] flex-col gap-1">
              <h2 className="m-0 font-titulo text-[15px] font-bold">Bandeja · {s.bandeja.length}</h2>
              <span className="text-xs leading-snug text-mu">Não coube na semana ou você adiou. Arraste para um dia.</span>
            </div>
            {s.bandeja.map((i, idx) => (
              <div key={i.id} className="w-[200px]">
                <CartaoItem i={i} s={s} agora={agora} acoes={acoes} indice={idx} arrastando={arrastando} setArrastando={setArrastando} aberto={aberto === i.id} />
              </div>
            ))}
          </section>
        </div>
        {aberto && (
          <PainelBloco
            itemId={aberto}
            semanaInicio={s.semanaInicio}
            hoje={s.hoje}
            agora={agora}
            onFechar={() => setAberto(null)}
            onMudou={() => void ler()}
            mover={acoes.mover}
          />
        )}
        </div>
      )}

      {novo && <NovoPlanejamento onFechar={() => setNovo(false)} onCriado={() => (setNovo(false), setAberto(null), void ler())} />}
      {ajustando && ciclo && <AjustarCiclo c={ciclo} onFechar={() => setAjustando(false)} onSalvo={() => (setAjustando(false), void ler())} />}

      {s.metaId === null && (
        <Cartao className="flex items-center justify-between gap-4 p-5">
          <span className="text-sm text-mu">A meta desta semana ainda não foi gerada.</span>
          <Botao variante="primario" onClick={() => void pf('metaRegerar').then(setS)}>
            Gerar semana
          </Botao>
        </Cartao>
      )}

      {trava && (
        <div role="alert" className="fixed bottom-6 left-1/2 z-30 flex max-w-[640px] -translate-x-1/2 items-center gap-3 rounded-[10px] border border-al bg-al-bg px-4 py-3 shadow-sombra">
          <Lock size={20} className="flex-none text-al-tx" aria-hidden />
          <p className="m-0 text-sm leading-snug">
            <strong className="text-al-tx">Trava didática:</strong> {trava.replace(/^Trava didática:\s*/, '')}
          </p>
        </div>
      )}
    </>
  )
}
