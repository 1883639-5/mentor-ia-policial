// SPEC 4.4 (calendário), 6.4 (cronograma), 6.5 (trava ao mover), 6.6 (Modo Atraso) e 6.16 (duração). Prévia da etapa B aprovada em 20/12/2026.
import { andamentoDaVolta, datasEntre, inicioDaSemana, programadoDoCronograma, somarDias, type EntradaCal } from '@pf/core-engine'
import { FaixaDaAgenda } from '../componentes/agenda-google'
import { useBrilho } from '../componentes/animacao'
import { Check, ChevronLeft, ChevronRight, Clock, Info, Lightbulb, MoreHorizontal, Plus, RotateCcw, Star } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import type { Calendario, ItemSemana, SemanaCompleta as DadosSemana } from '../../../shared/canais'
import { pf } from '../api'
import { chaveLocal, recursos } from '../recursos'
import { andar, diaMes, fimDaNavegacao, intervaloDaVisao, podeAndar, rotuloDaVisao, visaoInicial, type VisaoCal } from '../calendario'
import { AdicionarEstudo } from '../componentes/adicionar-estudo'
import { EditarVolta } from '../componentes/editar-volta'
import { SeloSeu } from '../componentes/calendario/entrada'
import { useMover } from '../componentes/trava-aviso'
import { Dia } from '../componentes/calendario/dia'
import { FaixaDias } from '../componentes/calendario/faixa-dias'
import { Mes } from '../componentes/calendario/mes'
import { Mural } from '../componentes/mural/mural'
import { GradeSemana } from '../componentes/calendario/semana'
import { AjustarCiclo, FaixaCiclo } from '../componentes/ciclo-semana'
import { JanelaDetalhes } from '../componentes/detalhes-cronograma'
import { DuracaoCronograma } from '../componentes/duracao-cronograma'
import { MoverPara } from '../componentes/mover-para'
import { NovoPlanejamento, duracaoCurta } from '../componentes/novo-planejamento'
import { PainelBloco, useCardEmJanela } from '../componentes/painel-bloco'
import { Botao, Cartao, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { lerFormato, lerLarga, useFormato } from '../formato-tela'
import { horas } from '../formato'
import { chipItem, detalheItem, rotuloItem } from '../itens'
import { usePerfis } from '../perfil'
import { LEGENDA_TIPOS, TIPOS_UI } from '../tipos-estudo'

type Acoes = {
  mover(id: string, data: string | null, ordem: number): void
  concluir(id: string, feito: boolean): void
  favoritar(id: string, favorita: boolean): void
  abrir(id: string): void
}

/** Card da bandeja: o que não coube no cronograma ou foi adiado. Os dias vão pelo calendário. */
function CartaoItem({ i, s, agora, acoes, arrastando, setArrastando, aberto }: { i: ItemSemana; s: DadosSemana; agora: string; acoes: Acoes; arrastando: string | null; setArrastando(id: string | null): void; aberto: boolean }) {
  const [menu, setMenu] = useState(false)
  const computador = useFormato() === 'computador'
  const { abrirBizu } = useEstado()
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

  return (
    <div ref={caixa} className="relative min-w-0">
      <div
        draggable={computador && !feito}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', i.id)
          e.dataTransfer.effectAllowed = 'move'
          setArrastando(i.id)
        }}
        onDragEnd={() => setArrastando(null)}
        className={cx(
          'flex min-w-0 flex-col gap-[3px] rounded border px-1.5 py-[7px]',
          reforco ? 'border-al bg-al-bg' : i.kind === 'deepening' ? 'border-dashed border-bd bg-transparent' : 'border-bd bg-sf',
          computador && !feito && 'cursor-grab',
          brilha && 'an-brilho',
          arrastando === i.id && 'opacity-50',
          aberto && 'border-gold ring-1 ring-gold'
        )}
      >
        <div className="flex items-start justify-between gap-1">
          <span className={cx('rounded px-1.5 py-px text-[10px] font-semibold whitespace-nowrap', chipItem(i))}>{rotuloItem(i, true)}</span>
          {i.daPessoa && <SeloSeu />}
          {feito ? (
            <Check size={14} strokeWidth={2.4} className="text-ok-tx" aria-label="feito" />
          ) : (
            <button
              type="button"
              aria-label={`Ações: ${nome}`}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
              className="-mt-0.5 -mr-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu hover:bg-hv hover:text-tx"
            >
              <MoreHorizontal size={14} aria-hidden />
            </button>
          )}
        </div>
        <button type="button" aria-label={`Abrir card: ${nome}`} aria-pressed={aberto} onClick={() => acoes.abrir(i.id)} className="flex min-w-0 cursor-pointer flex-col gap-[3px] border-0 bg-transparent p-0 text-left break-words text-tx">
          <span className={cx('text-xs leading-tight font-semibold', feito && 'text-mu')}>{titulo}</span>
          <span className={cx('text-[11px] leading-snug', reforco ? 'text-al-tx' : 'text-mu')}>{detalheItem(i, agora, s.hoje)}</span>
        </button>
        {feito && (
          <button type="button" onClick={() => acoes.concluir(i.id, false)} className="flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-[11px] text-mu underline hover:text-tx">
            <RotateCcw size={11} aria-hidden /> desfazer
          </button>
        )}
      </div>

      {menu && (
        <div role="menu" aria-label={nome} className="absolute top-8 right-0 z-20 flex w-60 flex-col gap-1 rounded-lg border border-bd bg-sf p-2 shadow-sombra">
          <button role="menuitem" type="button" onClick={() => (setMenu(false), acoes.concluir(i.id, true))} className="flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-hv">
            <Check size={14} aria-hidden /> Marcar como feito
          </button>
          {i.kind !== 'deepening' && (
            <button role="menuitem" type="button" onClick={() => (setMenu(false), abrirBizu(i.topicoId ? { topicoId: i.topicoId } : { metaItemId: i.id, disciplinaId: i.disciplinaId!, disciplina: titulo }))} className="flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-hv">
              <Lightbulb size={14} aria-hidden /> Bizu
            </button>
          )}
          {i.kind !== 'deepening' && (
            <button role="menuitem" type="button" onClick={() => (setMenu(false), acoes.favoritar(i.id, !i.favorita))} className="flex h-8 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-2 text-left text-[13px] text-tx hover:bg-hv">
              <Star size={14} fill={i.favorita ? 'currentColor' : 'none'} aria-hidden /> {i.favorita ? 'Tirar dos favoritos' : 'Favoritar'}
            </button>
          )}
          <MoverPara className="px-1 pt-1" min={s.hoje} max={s.fim} atual={i.data} nome={nome} onMover={(data) => (setMenu(false), acoes.mover(i.id, data, 99))} />
        </div>
      )}
    </div>
  )
}

function Prioridades({ s, agora }: { s: DadosSemana; agora: string }) {
  const pendentes = s.itens.filter((i) => i.status === 'pendente')
  const ate = s.fim < somarDias(inicioDaSemana(s.hoje), 6) ? 'o fim do cronograma' : 'sábado'
  if (!s.modoAtraso)
    return (
      <Cartao className="p-5 text-sm text-mu">
        O que falta cabe na sua capacidade: {horas(s.pendenteMin)} pendentes para {horas(s.capacidadeMin)} até {ate}. Nada a priorizar; siga o calendário.
      </Cartao>
    )
  const grupos = [
    { id: 'indispensavel', nome: 'Indispensável', cor: 'text-gold-tx', borda: 'border-gold', regra: 'Reforços, pré-requisitos e o que cabe na capacidade.' },
    { id: 'desejavel', nome: 'Desejável', cor: 'text-fed-tx', borda: 'border-bd', regra: 'Cabe se você render 30% a mais.' },
    { id: 'dispensavel', nome: 'Dispensável', cor: 'text-mu', borda: 'border-bd', regra: 'Pode ficar para depois sem culpa.' }
  ] as const
  return (
    <>
      <div className="grid grid-cols-3 items-start gap-3 celular:grid-cols-1">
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
                      <span className={cx('rounded px-1.5 py-px text-[10px] font-semibold', chipItem(i))}>{rotuloItem(i, true)}</span>
                      <span className="text-[13px] font-semibold">{i.kind === 'deepening' ? 'Você escolhe' : i.disciplina}</span>
                    </div>
                    <span className={cx('text-xs', i.kind === 'reinforcement' ? 'text-al-tx' : 'text-mu')}>
                      {[detalheItem(i, agora, s.hoje), i.data === s.hoje ? 'hoje' : i.data && i.data > s.hoje ? diaMes(i.data) : ''].filter(Boolean).join(' · ')}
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
        Capacidade = a disponibilidade de hoje até {ate}, menos o tempo reservado para a Arena e o que você já estudou hoje. A ordem segue a prioridade: peso da disciplina na prova × o seu nível × o tipo de bloco. Quando o que falta volta a caber, o Modo Atraso desliga sozinho.
      </p>
    </>
  )
}

const VISOES: { v: VisaoCal; r: string }[] = [
  { v: 'mes', r: 'Mês' },
  { v: 'semana', r: 'Semana' },
  { v: 'dia', r: 'Dia' }
]

/** A última visão fica guardada, por concurso. A primeira vez depende do aparelho (SPEC 4.18). */
const chaveVisao = (perfil: string) => chaveLocal(`pf.cronograma-visao.${perfil}`)
type Area = 'calendario' | 'mural' | 'prioridades'
function lerVisaoGuardada(perfil: string): string | null {
  try {
    return localStorage.getItem(chaveVisao(perfil))
  } catch {
    // sem armazenamento, vale a do aparelho
    return null
  }
}
const visaoSalva = (perfil: string): VisaoCal => visaoInicial(lerVisaoGuardada(perfil), lerFormato(), lerLarga())

export function Semana() {
  const mural = !!recursos().mural
  const { config, versaoMotor, avisar, recarregar, planejamentoAberto, setPlanejamentoAberto } = useEstado()
  const { atual } = usePerfis()
  const [s, setS] = useState<DadosSemana | null>(null)
  const [cal, setCal] = useState<Calendario | null>(null)
  const [visao, setVisao] = useState<VisaoCal>(() => visaoSalva(atual.id))
  // o que ocupa a tela: o calendário, o Mural (6.43, só na web) ou as prioridades
  const [area, setArea] = useState<Area>(() => (mural && lerVisaoGuardada(atual.id) === 'mural' ? 'mural' : 'calendario'))
  const [paraRegistro, setParaRegistro] = useState(false)
  const [ref, setRef] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<string | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [novo, setNovo] = useState(false)
  const [duracao, setDuracao] = useState(false)
  const [detalhes, setDetalhes] = useState(false)
  const [ajustando, setAjustando] = useState(false)
  const [editandoVolta, setEditandoVolta] = useState(false)
  const [adicionando, setAdicionando] = useState(false)
  const [confirmarRegerar, setConfirmarRegerar] = useState(false)
  const cardEmJanela = useCardEmJanela()
  const formato = useFormato()
  const toque = formato !== 'computador'
  const celular = formato === 'celular'
  const [semanaDaFaixa, setSemanaDaFaixa] = useState<Calendario | null>(null)
  const agora = new Date().toISOString()

  const ler = useCallback(
    () =>
      pf('semanaLer')
        .then((n) => (setS(n), setVersao((v) => v + 1)))
        .catch((e: Error) => avisar('erro', e.message)),
    [avisar]
  )
  useEffect(() => void ler(), [ler, versaoMotor])
  useEffect(() => {
    try {
      localStorage.setItem(chaveVisao(atual.id), area === 'mural' ? 'mural' : visao)
    } catch {
      /* sem armazenamento: só não lembra */
    }
  }, [visao, area, atual.id])
  useEffect(() => {
    if (!planejamentoAberto) return
    setPlanejamentoAberto(false)
    setNovo(true)
  }, [planejamentoAberto, setPlanejamentoAberto])
  useEffect(() => {
    if (!confirmarRegerar) return
    const t = setTimeout(() => setConfirmarRegerar(false), 5000)
    return () => clearTimeout(t)
  }, [confirmarRegerar])

  const refAtual = ref ?? s?.hoje ?? null
  useEffect(() => {
    if (!refAtual || area !== 'calendario') return
    let vivo = true
    const { de, ate } = intervaloDaVisao(visao, refAtual)
    pf('calendarioLer', de, ate)
      .then((c) => vivo && setCal(c))
      .catch((e: Error) => avisar('erro', e.message))
    return () => {
      vivo = false
    }
  }, [visao, refAtual, area, versao, avisar])

  // a faixa de dias (toque, visão Dia) lê a semana à parte da leitura do dia
  const inicioFaixa = toque && area === 'calendario' && visao === 'dia' && refAtual ? inicioDaSemana(refAtual) : null
  useEffect(() => {
    if (!inicioFaixa) return
    let vivo = true
    pf('calendarioLer', inicioFaixa, somarDias(inicioFaixa, 6))
      .then((c) => vivo && setSemanaDaFaixa(c))
      .catch((e: Error) => avisar('erro', e.message))
    return () => {
      vivo = false
    }
  }, [inicioFaixa, versao, avisar])

  const { mover, aviso } = useMover(() => void ler())
  const acoes: Acoes = {
    mover: (id, data, ordem) => {
      setAlvo(null)
      setArrastando(null)
      mover(id, data, ordem)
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
      .then((n) => (setS(n), setVersao((v) => v + 1), avisar('ok', 'Cronograma refeito de hoje em diante. O que já foi feito, o que ficou para trás e os reforços continuam.')))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const adiarDispensaveis = () =>
    void pf('dispensaveisAdiar')
      .then((n) => (avisar('ok', n ? `${n} ${n === 1 ? 'item foi' : 'itens foram'} para a bandeja.` : 'Nenhum item dispensável para mover.'), ler()))
      .catch((e: Error) => avisar('erro', e.message))

  if (!s || !refAtual) return null
  const ciclo = s.ciclo
  const { totalMin: total, feitoMin: feitos } = ciclo ? andamentoDaVolta(ciclo.resumo) : programadoDoCronograma(s.itens)
  const pct = total ? Math.round((feitos / total) * 100) : 0
  const nDias = datasEntre(s.semanaInicio, s.fim).length
  const diaAtual = Math.min(nDias, Math.max(1, datasEntre(s.semanaInicio, s.hoje > s.fim ? s.fim : s.hoje).length))
  const limite = { primeiroDia: cal?.primeiroDia ?? s.semanaInicio, fim: fimDaNavegacao(cal?.cronograma?.fim, cal?.ultimaRevisao, s.hoje) }
  const ate = s.fim < somarDias(inicioDaSemana(s.hoje), 6) ? 'o fim do cronograma' : 'sábado'

  // a leitura do calendário chega depois de trocar de visão: só se desenha a que bate com o que está na tela
  const intervalo = intervaloDaVisao(visao, refAtual)
  const dias = cal?.dias
  const c = cal && dias && dias[0]?.data === intervalo.de && dias[dias.length - 1]?.data === intervalo.ate ? cal : null

  const irParaDia = (data: string) => {
    setRef(data)
    setVisao('dia')
    setArea('calendario')
  }
  const abrirEntrada = (e: EntradaCal, data: string) => {
    if (e.origem === 'card' && e.itemId) return acoes.abrir(e.itemId)
    irParaDia(data)
  }
  const grade = {
    aberto,
    arrastando,
    alvo,
    onAbrirEntrada: abrirEntrada,
    onAbrirDia: irParaDia,
    onArrastar: setArrastando,
    onAlvo: setAlvo,
    onSoltar: (data: string, id: string) => acoes.mover(id, data, 99)
  }
  const soltarNaBandeja = (e: DragEvent) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    if (id) acoes.mover(id, null, 0)
  }
  const sobreBandeja = (e: DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (alvo !== 'bandeja') setAlvo('bandeja')
  }
  const dia = visao === 'dia' && c ? c.dias[0]! : null
  const faixa = inicioFaixa && semanaDaFaixa?.dias[0]?.data === inicioFaixa ? semanaDaFaixa : null
  const planejamento = (
    <>
      <Botao variante="primario" onClick={() => setAdicionando(true)}>
        <Plus size={15} aria-hidden /> Adicionar estudo
      </Botao>
      <Botao onClick={() => setDuracao(true)}>Duração: {nDias} dias</Botao>
      <Botao onClick={() => setNovo(true)}>Novo planejamento</Botao>
      <Botao onClick={regerar} variante={confirmarRegerar ? 'perigo' : 'secundario'}>
        {confirmarRegerar ? 'Confirmar: refazer pendentes' : 'Refazer cronograma'}
      </Botao>
    </>
  )

  return (
    <>
      <header className="flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-4 celular:flex-col celular:items-stretch celular:gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-titulo text-[28px] font-extrabold tracking-[-0.5px]">Cronograma de estudo</h1>
            <span className="num text-[15px] text-mu">
              {diaMes(s.semanaInicio)} a {diaMes(s.fim)} · dia {diaAtual} de {nDias}
              {ciclo && ` · ciclo, volta ${ciclo.volta}`}
              {s.planejamento?.modo === 'cronograma' && ' · por dia'}
              {s.planejamento && ` · ${s.planejamento.conteudo === 'livre' ? 'livre' : 'o Mentor escolhe'}`}
              {s.planejamento?.blocoMin && ` · blocos de ${duracaoCurta(s.planejamento.blocoMin)}`}
              {s.planejamento?.maxMateriasDia && ` · até ${s.planejamento.maxMateriasDia} ${s.planejamento.maxMateriasDia === 1 ? 'matéria' : 'matérias'} por dia`}
            </span>
          </div>
          {recursos().detalhesCronograma && (
            <Botao onClick={() => setDetalhes(true)} className="shrink-0 toque:h-11">
              <Info size={15} aria-hidden /> Detalhes do cronograma
            </Botao>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-mu">
            {ciclo && `Volta ${ciclo.volta}: `}
            {horas(feitos)} de {horas(total)} feitas · {pct}%
          </span>
          <div className="h-1 rounded-sm bg-bd" aria-hidden>
            <div className="h-1 rounded-sm bg-gold" style={{ width: `${pct}%` }} />
          </div>
        </div>
        {!celular && <div className="flex flex-wrap items-center gap-2">{planejamento}</div>}
      </header>

      {confirmarRegerar && s.itens.concat(s.bandeja).some((i) => i.daPessoa && i.status === 'pendente') && (
        <p role="status" className="m-0 text-[13px] text-mu">
          Os blocos com o selo <SeloSeu /> ficam no lugar. O Mentor preenche só o tempo que sobra.
        </p>
      )}

      {recursos().agenda && <FaixaDaAgenda />}

      {(config?.baixaRetroativa ?? 0) > 0 && (
        <section aria-label="Blocos concluídos" className="flex flex-wrap items-center justify-between gap-3 rounded border border-gold bg-gold-bg px-[18px] py-3">
          <span className="min-w-0 flex-[1_1_260px] text-sm leading-normal">
            {config!.baixaRetroativa === 1 ? '1 bloco foi concluído' : `${config!.baixaRetroativa} blocos foram concluídos`} com estudos que você já tinha feito.
          </span>
          <Botao className="bg-sf" onClick={() => void pf('baixaRetroativaVista').then(recarregar).catch((e: Error) => avisar('erro', e.message))}>
            Entendi
          </Botao>
        </section>
      )}

      {s.modoAtraso && (
        <section aria-label="Modo Atraso" className="flex flex-wrap items-center gap-4 rounded border border-gold bg-gold-bg px-[18px] py-3.5">
          <Clock size={24} className="text-gold-tx" aria-hidden />
          <div className="flex min-w-[300px] flex-1 flex-col gap-1">
            <strong className="font-titulo text-[15px] text-gold-tx">Modo Atraso ligado</strong>
            <span className="text-sm leading-normal">
              Faltam <strong>{horas(s.pendenteMin)}</strong> até {ate} e você tem <strong>{horas(s.capacidadeMin)}</strong> de capacidade até lá. Faça primeiro os Indispensáveis.
            </span>
          </div>
          <Botao onClick={adiarDispensaveis} className="bg-sf">
            Mandar dispensáveis para a bandeja
          </Botao>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {area === 'calendario' && (
            <>
              <button type="button" aria-label="Anterior" disabled={!podeAndar(visao, refAtual, -1, limite)} onClick={() => setRef(andar(visao, refAtual, -1))} className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded border border-bd2 bg-sf text-tx hover:bg-hv disabled:cursor-default disabled:opacity-40 toque:h-11 toque:w-11">
                <ChevronLeft size={18} aria-hidden />
              </button>
              <Botao onClick={() => setRef(s.hoje)}>Hoje</Botao>
              <button type="button" aria-label="Próximo" disabled={!podeAndar(visao, refAtual, 1, limite)} onClick={() => setRef(andar(visao, refAtual, 1))} className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded border border-bd2 bg-sf text-tx hover:bg-hv disabled:cursor-default disabled:opacity-40 toque:h-11 toque:w-11">
                <ChevronRight size={18} aria-hidden />
              </button>
            </>
          )}
          <h2 aria-live="polite" className="m-0 ml-1.5 font-titulo text-base font-semibold uppercase">
            {area === 'prioridades' ? 'Prioridades' : area === 'mural' ? 'Mural' : rotuloDaVisao(visao, refAtual)}
          </h2>
        </div>
        <div role="group" aria-label="Visão" className="flex gap-0.5 rounded-lg border border-bd bg-sf p-[3px] celular:w-full">
          {[...VISOES, ...(mural ? [{ v: 'mural' as const, r: 'Mural' }] : []), { v: 'prioridades' as const, r: 'Prioridades' }].map((o) => {
            const on = o.v === 'mural' || o.v === 'prioridades' ? area === o.v : area === 'calendario' && visao === o.v
            return (
              <button
                key={o.v}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setAberto(null)
                  if (o.v === 'mural' || o.v === 'prioridades') return setArea(o.v)
                  setArea('calendario')
                  setVisao(o.v)
                }}
                className={cx('h-[30px] cursor-pointer rounded-md border-0 px-3.5 text-[13px] font-semibold toque:h-11 celular:flex-auto celular:px-1', on ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}
              >
                {o.r}
              </button>
            )
          })}
        </div>
      </div>

      {area === 'prioridades' ? (
        <Prioridades s={s} agora={agora} />
      ) : area === 'mural' ? (
        <>
          <Mural
            versao={versao}
            onAbrir={(id, registrar) => {
              setParaRegistro(!!registrar)
              setAberto(id)
            }}
            onMudou={() => void ler()}
          />
          {aberto && <PainelBloco itemId={aberto} fim={s.fim} hoje={s.hoje} agora={agora} onFechar={() => setAberto(null)} onMudou={() => void ler()} mover={acoes.mover} emJanela irParaRegistro={paraRegistro} />}
        </>
      ) : (
        <div className="flex items-start gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {faixa && <FaixaDias cal={faixa} dia={refAtual} onAbrirDia={irParaDia} />}
            {visao !== 'dia' && ciclo && <FaixaCiclo c={ciclo} onAjustar={() => setAjustando(true)} onEditar={() => setEditandoVolta(true)} />}
            {/* na visão Dia do celular, a lista já diz o tipo de cada estudo */}
            {!(celular && visao === 'dia') && (
              <div className="cal-legenda" aria-label="Legenda das cores">
                {LEGENDA_TIPOS.map((t) => (
                  <span key={t} className={TIPOS_UI[t].cor}>
                    <span className="cal-sig" aria-hidden>
                      {TIPOS_UI[t].sigla}
                    </span>
                    {TIPOS_UI[t].nome}
                  </span>
                ))}
                <span className="text-mu">✓ feito · tracejado = não cumprido</span>
              </div>
            )}
            {visao !== 'dia' && (
              <p className="m-0 text-xs text-mu">
                {toque
                  ? celular && visao === 'mes'
                    ? 'Toque num dia para ver os estudos dele.'
                    : ciclo
                      ? 'No ciclo a ordem manda: os dias futuros não mudam de lugar. Toque num card para registrar.'
                      : 'Toque num card para registrar ou mudar de dia.'
                  : ciclo
                    ? 'No ciclo a ordem manda: os dias futuros não se arrastam. Clique num card para registrar.'
                    : `Arraste um card pendente para outro dia, de hoje até ${diaMes(s.fim)}. Bloco = ${duracaoCurta(s.planejamento?.blocoMin ?? 60)}.`}
              </p>
            )}

            {!c ? (
              <div aria-busy="true" className="h-64" />
            ) : visao === 'mes' ? (
              <Mes cal={c} mes={refAtual.slice(0, 7)} {...grade} />
            ) : visao === 'semana' ? (
              <GradeSemana cal={c} {...grade} />
            ) : (
              dia && <Dia d={dia} aberto={aberto} estreito={!!aberto && !cardEmJanela} onAbrir={(e) => abrirEntrada(e, dia.data)} />
            )}

            {(visao !== 'dia' || toque) && (
              <section
                aria-label="Bandeja"
                onDragOver={sobreBandeja}
                onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo(null)}
                onDrop={soltarNaBandeja}
                className={cx('flex flex-wrap items-stretch gap-2 rounded border p-3', alvo === 'bandeja' && arrastando ? 'border-2 border-dashed border-gold bg-gold-bg' : 'border-bd bg-sf')}
              >
                <div className="flex w-[180px] flex-col gap-1 celular:w-full">
                  <h2 className="m-0 font-titulo text-[15px] font-bold">Bandeja · {s.bandeja.length}</h2>
                  <span className="text-xs leading-snug text-mu">Não coube no cronograma ou você adiou. {toque ? 'Toque num card para mudar de dia.' : 'Arraste para um dia.'}</span>
                </div>
                {s.bandeja.map((i) => (
                  <div key={i.id} className="w-[200px] celular:w-full">
                    <CartaoItem i={i} s={s} agora={agora} acoes={acoes} arrastando={arrastando} setArrastando={setArrastando} aberto={aberto === i.id} />
                  </div>
                ))}
              </section>
            )}
          </div>
          {aberto && <PainelBloco itemId={aberto} fim={s.fim} hoje={s.hoje} agora={agora} onFechar={() => setAberto(null)} onMudou={() => void ler()} mover={acoes.mover} />}
        </div>
      )}

      {celular && <div className="flex flex-col gap-2">{planejamento}</div>}

      {novo && <NovoPlanejamento onFechar={() => setNovo(false)} onCriado={() => (setNovo(false), setAberto(null), setRef(null), void ler())} />}
      {detalhes && <JanelaDetalhes onFechar={() => setDetalhes(false)} />}
      {duracao && <DuracaoCronograma s={s} onFechar={() => setDuracao(false)} onNovo={(n) => (setDuracao(false), setAberto(null), setRef(null), setS(n), setVersao((v) => v + 1))} />}
      {ajustando && ciclo && <AjustarCiclo c={ciclo} onFechar={() => setAjustando(false)} onSalvo={() => (setAjustando(false), void ler())} />}

      {s.metaId === null && (
        <Cartao className="flex items-center justify-between gap-4 p-5">
          <span className="text-sm text-mu">O cronograma de hoje ainda não foi gerado.</span>
          <Botao variante="primario" onClick={() => void pf('metaRegerar').then((n) => (setS(n), setVersao((v) => v + 1)))}>
            Gerar cronograma
          </Botao>
        </Cartao>
      )}

      {editandoVolta && ciclo && <EditarVolta c={ciclo} onFechar={() => setEditandoVolta(false)} onSalvo={() => (setEditandoVolta(false), setAberto(null), void ler())} />}
      {adicionando && <AdicionarEstudo s={s} dia={refAtual} onFechar={() => setAdicionando(false)} onSalvo={() => (setAdicionando(false), void ler())} />}
      {aviso}
    </>
  )
}
