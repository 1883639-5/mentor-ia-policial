// SPEC 4.2 / 6.11 / 4.14 — Briefing: recado do mentor, blocos do dia com as divisas, desafio e panorama.
import { MENTORES, REGRAS_REFORCO, agoraOuProximo, estadoReforco, falaDoDia, falaReforcoVencendo, regrasDoReforco, textoPrazo, type Fala, type Horario, type NivelMentor } from '@pf/core-engine'
import { BookOpen, Check, ChevronRight, ClipboardCheck, LifeBuoy, Map as Mapa, Pencil, Play, Repeat, Scale, Shield, Timer, Undo2, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Briefing2, ItemSemana, MudancaNivel, ResumoBriefing, ResumoMentor } from '../../../shared/canais'
import { pf } from '../api'
import { CartaDesafio, useDesafios } from '../componentes/desafio'
import { Divisas, FalaDoMentor, Mentor } from '../componentes/mentor'
import { PainelBloco } from '../componentes/painel-bloco'
import { chipItem, rotuloItem } from '../itens'
import { diaMes } from '../calendario'
import { Botao, Cartao, Kbd, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { useFormato } from '../formato-tela'
import { cabecalhoData, dataBR, formatarNumero, hojeISO, formatarPct, horas, frase } from '../formato'
import { registrosDoDia } from '../sessoes'
import { SeloTom, periodoCurto, textoReal } from './Avaliacao'
import { abrirDoCard } from '../cronometro'
import { faixaTexto, fraseDoAgora, horaTexto, situacaoDaHora } from '../horarios'
import { useMinuto } from '../minuto'

const nomeDoBloco = (b: ItemSemana): string => b.topico ?? b.disciplina ?? rotuloItem(b)

/** Recado sem IA, por regras, do mais urgente ao mais calmo (SPEC 6.19), na voz do nível (4.14). */
function recado(r: ResumoBriefing, m: Briefing2, nivel: NivelMentor, agora: string): Fala {
  const urgente = m.reforcosProximos.find((x) => x.expiresAt && estadoReforco(x.expiresAt, agora).expirando)
  if (urgente) return falaReforcoVencendo(nivel, `Reforço ${REGRAS_REFORCO[urgente.nivelReforco ?? 'leve'].nome} de ${urgente.disciplina} ${textoPrazo(urgente.expiresAt!, agora)}.`)
  if (m.alertas[0]) return { expressao: 'bravo', texto: m.alertas[0].texto }
  if (m.modoAtraso) return { expressao: 'cobrando', texto: 'Modo Atraso ligado: a semana passou da capacidade. Faça primeiro os itens Indispensáveis.' }
  const total = m.feitosHoje.length + m.totalHoje
  if (total > 0) return falaDoDia({ nivel, feitos: m.feitosHoje.length, total, primeiro: m.blocosHoje[0]?.disciplina ?? null })
  return { expressao: r.minutosHoje >= 30 ? 'satisfeito' : 'neutro', texto: recadoDoDia(r) }
}

function recadoDoDia(r: ResumoBriefing): string {
  if (r.minutosHoje === 0) {
    if (r.sequencia > 0) return `Sua sequência é de ${r.sequencia} ${r.sequencia === 1 ? 'dia' : 'dias'}. Estude 30 minutos hoje para mantê-la.`
    return 'Nenhum estudo registrado hoje. Comece com um bloco de foco e registre a bateria ao final.'
  }
  if (r.minutosHoje < 30) return `Faltam ${30 - r.minutosHoje} minutos para o dia contar na sequência.`
  const semAlgumBloco = r.projecao.porBloco.filter((b) => b.AL === null).map((b) => b.id)
  if (semAlgumBloco.length) return `Dia contado. Para a nota projetada ficar completa, faça questões do Bloco ${semAlgumBloco.join(' e do Bloco ')}.`
  return `Dia contado: ${horas(r.minutosHoje)} de estudo. Registre cada bateria para a projeção refletir o seu nível.`
}

const ICONE_DO_TIPO: Record<string, LucideIcon> = { teoria: BookOpen, revisao: Repeat, mapeamento: Mapa, lei_seca: Scale, questoes: ClipboardCheck, teste: Timer, sos: LifeBuoy, livre: Pencil }

/** 6.31: a hora de um bloco na lista de Hoje; `aviso`: passou da hora ou não coube. */
type Hora = { horario: Horario | null; situacao: string; aviso: boolean }

function LinhaBloco({ b, feito, agora, marcar, hora, abrir }: { b: ItemSemana; feito: boolean; agora: string; marcar(concluido: boolean): void; hora: Hora | null; abrir(): void }) {
  const celular = useFormato() === 'celular'
  const reforco = b.kind === 'reinforcement'
  // o aprofundamento não se marca como feito: abre o card, onde se escolhe a disciplina
  const vago = b.kind === 'deepening'
  const Icone = reforco ? Shield : (ICONE_DO_TIPO[b.activityType ?? 'livre'] ?? Pencil)
  const urgente = !feito && reforco && b.expiresAt && estadoReforco(b.expiresAt, agora).expirando
  const nota = reforco ? (feito ? 'feito no prazo' : b.expiresAt ? textoPrazo(b.expiresAt, agora) : null) : b.topico ? b.disciplina : null
  // o que foi concluído por registro (com minutos) se desfaz no card do Cronograma
  const desfazivel = feito && b.concluidoMin === null
  // no celular a situação vai para baixo do título: ao lado, "feito 06:05–06:57" espreme o nome do bloco
  const situacao = hora?.situacao ? <span className={cx('num text-[12.5px]', !celular && 'text-right', hora.aviso ? 'font-semibold text-gold-tx' : 'text-mu')}>{hora.situacao}</span> : null
  return (
    <li className="flex items-center gap-4 border-t border-bd py-3 celular:gap-2.5">
      {hora ? (
        <span className={cx('num w-[96px] flex-none text-sm font-bold celular:w-11', feito && 'text-mu')}>{hora.horario ? (celular ? horaTexto(hora.horario.ini) : faixaTexto(hora.horario)) : '—'}</span>
      ) : (
        <Icone size={22} strokeWidth={1.6} aria-hidden className={cx('flex-none', reforco && !feito ? 'text-al-tx' : 'text-mu')} />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={cx('text-base font-semibold', feito && 'text-mu line-through decoration-1')}>{nomeDoBloco(b)}</span>
        <span className="text-[13px] text-mu">
          {vago ? 'Opcional, você escolhe a disciplina' : rotuloItem(b)}
          {nota && (
            <>
              , <span className={cx(urgente && 'text-al-tx')}>{nota}</span>
            </>
          )}
          {b.extra && ', tempo do mentor'}
        </span>
        {celular && situacao}
      </div>
      {hora ? (
        !celular && situacao
      ) : (
        <span className={cx('num text-sm font-bold', feito && 'text-mu line-through decoration-1')}>{b.duracaoMin} min</span>
      )}
      {vago ? (
        <button type="button" aria-label="Abrir o aprofundamento" onClick={abrir} className="flex size-10 flex-none cursor-pointer items-center justify-center rounded border border-bd2 bg-transparent text-mu hover:bg-hv hover:text-tx">
          <ChevronRight size={17} aria-hidden />
        </button>
      ) : feito && !desfazivel ? (
        <span role="img" aria-label="Feito" className="flex size-10 flex-none items-center justify-center text-gold-tx">
          <Check size={17} strokeWidth={2.2} aria-hidden />
        </span>
      ) : (
        <button
          type="button"
          aria-pressed={feito}
          aria-label={`${feito ? 'Desfazer' : 'Marcar como feito'}: ${rotuloItem(b)}, ${b.disciplina ?? ''}`}
          onClick={() => marcar(!feito)}
          className={cx('flex size-10 flex-none cursor-pointer items-center justify-center rounded border bg-transparent text-mu transition-colors', feito ? 'border-transparent hover:bg-hv hover:text-tx' : 'border-bd2 hover:border-gold hover:bg-gold hover:text-sobre-gold')}
        >
          {feito ? <Undo2 size={17} aria-hidden /> : <Check size={17} strokeWidth={2.2} aria-hidden />}
        </button>
      )}
    </li>
  )
}

/** Um compromisso em andamento; nos de teto ("no máximo"), a barra só acende quando estoura. */
function Andamento({ c }: { c: NonNullable<ResumoMentor['andamento']>['itens'][number] }) {
  const teto = c.sentido === 'max'
  const fracao = c.real === null ? 0 : Math.min(1, teto ? c.real / Math.max(1, c.alvo) : c.real / c.alvo)
  const cor = teto ? (c.real !== null && c.real > c.alvo ? 'bg-al' : 'bg-ok') : fracao >= 1 ? 'bg-ok' : 'bg-gold'
  return (
    <div className="flex flex-col gap-1 border-t border-bd pt-2">
      <span className="text-[13px] leading-snug">{c.titulo}</span>
      <div className="flex items-center gap-2">
        <div className="h-1.5 flex-1 rounded bg-neutro-bg" aria-hidden>
          <div className={cx('h-1.5 rounded', cor)} style={{ width: `${fracao * 100}%` }} />
        </div>
        <span className="num text-xs text-mu">{c.real === null ? '—' : textoReal(c)}</span>
      </div>
    </div>
  )
}

export function Briefing() {
  const { resumo, config, navegar, crono, setCrono, prefCrono, versaoMotor, avisar, recarregar, abrirAvaliacao, setAbaPaineis, setAbaConquistas } = useEstado()
  const desafios = useDesafios()
  const formato = useFormato()
  const toque = formato !== 'computador'
  const celular = formato === 'celular'
  const [motor, setMotor] = useState<Briefing2 | null>(null)
  /** 6.31: quando cada bloco feito hoje foi estudado; o calendário é quem sabe */
  const [estudados, setEstudados] = useState(new Map<string, Horario>())
  const lerMotor = useCallback(
    () =>
      pf('briefingMotor')
        .then(async (m) => {
          const comHora = [...m.blocosHoje, ...m.feitosHoje].some((b) => b.horario !== undefined)
          const hoje = comHora ? (await pf('calendarioLer', hojeISO(), hojeISO())).dias[0] : undefined
          setEstudados(new Map(hoje?.entradas.flatMap((e) => (e.itemId && e.estudado ? [[e.itemId, e.estudado] as const] : []))))
          setMotor(m)
        })
        .catch((e: Error) => avisar('erro', e.message)),
    [avisar]
  )
  const minuto = useMinuto()
  useEffect(() => void lerMotor(), [lerMotor, versaoMotor])
  const [mentor, setMentor] = useState<ResumoMentor | null>(null)
  useEffect(() => {
    void pf('mentorResumo')
      .then(setMentor)
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar, versaoMotor, resumo?.minutosHoje])
  const [niveis, setNiveis] = useState<MudancaNivel[]>([])
  useEffect(() => {
    void pf('mudancasNivel')
      .then((l) => setNiveis(l.slice(0, 4)))
      .catch(() => undefined)
  }, [versaoMotor])
  const agora = new Date().toISOString()
  /** o card na janela: uma revisão marcada ou o aprofundamento */
  const [cardAberto, setCardAberto] = useState<string | null>(null)

  // 6.31: com horários fixos, a lista segue a hora e o quadro diz o bloco de agora ou o próximo
  const doDia = [...(motor?.feitosHoje ?? []).map((b) => ({ b, feito: true })), ...(motor?.blocosHoje ?? []).map((b) => ({ b, feito: false }))]
  const comHorarios = doDia.some((x) => x.b.horario !== undefined)
  if (comHorarios) doDia.sort((x, y) => (x.b.horario?.ini ?? Infinity) - (y.b.horario?.ini ?? Infinity) || 0)
  const noRelogio = doDia
    // o aprofundamento é opcional: passada a hora dele, não conta como bloco que falta
    .filter((x) => x.b.kind !== 'deepening' || (x.b.horario && x.b.horario.fim > minuto))
    .map((x) => ({ b: x.b, nome: x.b.disciplina ?? rotuloItem(x.b), horario: x.b.horario ?? null, feito: x.feito }))
  const doAgora = comHorarios ? agoraOuProximo(noRelogio, minuto) : null
  const quadro = fraseDoAgora(doAgora)
  const alvo = !comHorarios ? motor?.blocosHoje.find((b) => b.disciplinaId) : doAgora && doAgora.tipo !== 'acabou' ? doAgora.bloco.b : noRelogio.find((x) => !x.feito)?.b

  /** Iniciar missão: o cronômetro já vem com a disciplina do primeiro bloco do dia ou, com hora marcada, do de agora. */
  const iniciar = useCallback(() => {
    if (alvo && !crono.iniciadaEm) {
      if (!alvo.disciplinaId) return setCardAberto(alvo.id)
      setCrono((c) => abrirDoCard(c, { ...alvo, disciplinaId: alvo.disciplinaId! }, alvo.duracaoMin - (alvo.concluidoMin ?? 0), prefCrono))
    }
    navegar('foco')
  }, [alvo, crono.iniciadaEm, setCrono, prefCrono, navegar])

  const marcar = (id: string, concluido: boolean) =>
    void pf('itemConcluir', id, concluido)
      .then(() => Promise.all([lerMotor(), recarregar()]))
      .catch((e: Error) => avisar('erro', e.message))
  const ciente = (id: string) => void pf('alertaCiente', id).then(lerMotor).catch((e: Error) => avisar('erro', e.message))

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.ctrlKey && (e.target as HTMLElement).tagName === 'BODY') iniciar()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [iniciar])

  if (!resumo) return null
  const nivel = config?.nivelMentor ?? 'medio'
  const fala = motor ? recado(resumo, motor, nivel, agora) : null
  const nova = mentor?.ultima && !mentor.ultima.lida ? mentor.ultima : null
  const andamento = mentor?.andamento
  const p = resumo.projecao
  const nRegistros = registrosDoDia(resumo.sessoesHoje).length
  const blocosSemDado = p.porBloco.filter((b) => b.AL === null).length
  const antigo = p.porBloco.some((b) => b.antigo)
  const extraMax = MENTORES[nivel].extraMin
  const feitos = motor?.feitosHoje ?? []
  const totalDoDia = feitos.length + (motor?.totalHoje ?? 0)
  const aMais = (motor?.totalHoje ?? 0) - (motor?.blocosHoje.length ?? 0)
  const revisoes = motor?.revisoesHoje ?? []
  const minutosDe = (l: typeof revisoes) => l.reduce((a, r) => a + r.duracaoMin, 0)
  const abertas = revisoes.filter((r) => r.status === 'pendente')
  const paineis = (aba: 'jornada' | 'benchmark') => () => {
    setAbaPaineis(aba)
    navegar('paineis')
  }
  const panorama = [
    { r: 'Sequência', v: String(resumo.sequencia), u: resumo.sequencia === 1 ? 'dia' : 'dias', n: resumo.minutosHoje >= 30 ? 'hoje já conta' : `hoje: faltam ${30 - resumo.minutosHoje} min`, ir: paineis('jornada') },
    { r: 'Estudo hoje', v: horas(resumo.minutosHoje), u: '', n: `${nRegistros} ${nRegistros === 1 ? 'registro' : 'registros'}`, ir: () => navegar('historico') },
    {
      r: p.formato === 'me' ? 'Nota projetada (acertos)' : 'Nota líquida projetada',
      v: blocosSemDado === p.porBloco.length ? '—' : formatarNumero(p.total),
      u: blocosSemDado === p.porBloco.length ? '' : `de ${p.itensProva}`,
      n: blocosSemDado === p.porBloco.length ? 'sem baterias nos blocos' : blocosSemDado ? `${blocosSemDado} bloco(s) sem dados` : antigo ? 'há dado antigo' : 'últimos 28 dias',
      ir: paineis('benchmark')
    },
    { r: 'Cronograma', v: formatarPct(resumo.progressoSemana), u: '', n: `${horas(resumo.minutosSemana)} de ${horas(resumo.metaSemanaMin)}${extraMax ? `, e até ${horas(extraMax)} do mentor` : ''}`, ir: () => navegar('semana') }
  ]

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 font-titulo text-[32px] font-extrabold tracking-[-0.6px]">Ordem do dia</h1>
          <span className="num text-[15px] text-mu">
            {frase(cabecalhoData(new Date()))}
            {motor && revisoes.length > 0 && ` · ${motor.minutosDosBlocos > 0 ? `${horas(motor.minutosDosBlocos)} + ` : ''}${horas(minutosDe(revisoes))} de revisões`}
          </span>
        </div>
        <Botao variante="primario" tamanho="lg" onClick={iniciar} className="celular:w-full">
          <Play size={16} fill="currentColor" aria-hidden />
          {crono.iniciadaEm ? 'Voltar ao bloco' : 'Iniciar missão'}
          <Kbd className="border-0 text-sobre-gold opacity-75 toque:hidden">Enter</Kbd>
        </Botao>
      </header>

      {nova && (
        <section aria-label="Avaliação do cronograma" className={cx('flex items-center gap-5 rounded border bg-sf pr-[18px] celular:flex-wrap celular:gap-x-3 celular:gap-y-0 celular:pr-3.5', nova.tom === 'alerta' || nova.tom === 'bronca' ? 'border-al' : 'border-gold')}>
          <span className="quadro">
            <Mentor expressao={nova.tom === 'bronca' ? 'bravo' : nova.tom === 'alerta' ? 'cobrando' : nova.tom === 'reconhecimento' ? 'satisfeito' : 'neutro'} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-sm">A avaliação do cronograma {periodoCurto(nova.periodo)} está pronta</strong>
              <SeloTom tom={nova.tom} />
            </div>
            <p className="m-0 text-sm leading-normal">{nova.recadoCurto}</p>
            <span className="text-xs text-mu">
              {nova.total > 0 && `${nova.cumpridos} de ${nova.total} compromissos cumpridos · `}
              {nova.orientacoes} orientações novas
            </span>
          </div>
          <Botao variante="primario" onClick={() => abrirAvaliacao(nova.id)} className="celular:mb-3.5 celular:ml-3.5 celular:w-full">
            Ler avaliação
          </Botao>
        </section>
      )}

      {fala && (!nova || fala.expressao === 'bravo') && <FalaDoMentor fala={fala} />}

      <Cartao className="grid grid-cols-[minmax(0,1fr)_280px] gap-8 p-5 max-[1100px]:grid-cols-[minmax(0,1fr)_200px] max-[1100px]:gap-5 celular:grid-cols-1 celular:gap-0 celular:p-3.5">
        <div className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="m-0 font-titulo text-lg">Blocos de hoje</h2>
            <button type="button" onClick={() => navegar('semana')} className="cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-gold-tx underline-offset-2 hover:underline">
              Ver o cronograma
            </button>
          </div>
          {motor && totalDoDia === 0 && (
            <div className="flex flex-col items-start gap-3 border-t border-bd py-5">
              <p className="m-0 max-w-[520px] text-sm leading-normal text-mu">
                {motor.metaGerada ? 'Nada pendente para hoje. Use o tempo livre num aprofundamento ou adiante um bloco do cronograma.' : 'O cronograma de hoje ainda não foi gerado.'}
              </p>
              <Botao onClick={() => navegar('semana')}>Abrir a semana</Botao>
            </div>
          )}
          {quadro && doAgora && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 rounded border border-gold bg-gold-bg px-4 py-3">
              <p className="m-0 min-w-0">
                <b className="num block text-[17px] leading-snug">{quadro.titulo}</b>
                <span className="text-[13px] text-mu">
                  {doAgora.tipo === 'acabou'
                    ? doAgora.restam === 1
                      ? 'Falta 1 bloco. Dá para fazer até a meia-noite.'
                      : `Faltam ${doAgora.restam} blocos. Dá para fazer até a meia-noite.`
                    : [rotuloItem(doAgora.bloco.b), doAgora.bloco.b.topico].filter(Boolean).join(' · ')}
                </span>
              </p>
              <Botao variante="primario" onClick={iniciar} className="celular:w-full">
                {quadro.botao}
              </Botao>
            </div>
          )}
          <ol className="m-0 list-none p-0">
            {doDia.map(({ b, feito }) => (
              <LinhaBloco
                key={b.id}
                b={b}
                feito={feito}
                agora={agora}
                marcar={(c) => marcar(b.id, c)}
                abrir={() => setCardAberto(b.id)}
                hora={
                  comHorarios
                    ? {
                        horario: b.horario ?? null,
                        situacao: situacaoDaHora({ horario: b.horario ?? null, feito, estudado: estudados.get(b.id), min: b.duracaoMin }, minuto),
                        aviso: !feito && (!b.horario || b.horario.fim <= minuto)
                      }
                    : null
                }
              />
            ))}
          </ol>
          {aMais > 0 && <p className="m-0 border-t border-bd py-2.5 text-[13px] text-mu">E mais {aMais} hoje. Veja todos no Cronograma.</p>}
          {motor?.aprofundamentoHoje && !comHorarios && <p className="m-0 border-t border-bd py-2.5 text-[13px] text-mu">Hoje também: 30 min de aprofundamento opcional, você escolhe a disciplina.</p>}
        </div>
        <div className="flex flex-col items-center justify-center gap-4 bg-sf2 p-5 text-mu celular:bg-transparent celular:p-0 celular:pt-3">
          {!celular && <Divisas feitos={feitos.length} total={totalDoDia} />}
          <p className="m-0 text-center">
            <strong className="num text-[26px] text-tx">{feitos.length}</strong> de {totalDoDia} {totalDoDia === 1 ? 'bloco feito' : 'blocos feitos'}
          </p>
        </div>
      </Cartao>

      {revisoes.length > 0 && (
        <Cartao aria-label="Revisões de hoje" className="px-5 pt-4 pb-1.5 celular:px-3.5">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="m-0 font-titulo text-lg">Revisões de hoje</h2>
            <span className="num text-[13px] text-mu">{abertas.length ? horas(minutosDe(abertas)) : 'todas feitas'}</span>
          </div>
          <ul className="m-0 list-none p-0">
            {revisoes.map((r) => {
              const feita = r.status !== 'pendente'
              return (
                <li key={r.id} className="border-t border-bd">
                  <button type="button" onClick={() => setCardAberto(r.id)} className="flex min-h-11 w-full cursor-pointer items-center gap-3 border-0 bg-transparent p-0 py-3 text-left text-tx hover:bg-hv">
                    <span className={cx('flex-none rounded px-2 py-0.5 text-[11px] font-semibold', chipItem(r))}>Revisão</span>
                    <span className="min-w-0 flex-1">
                      <b className={cx('block font-semibold', feita && 'text-mu line-through decoration-1')}>{r.topico ?? r.disciplina}</b>
                      <span className="text-[13px] text-mu">{r.topico ? r.disciplina : 'Matéria inteira'}</span>
                      {feita && <span className="sr-only">, feita</span>}
                      {!feita && r.eraDe && <span className="num text-[13px] font-semibold text-al-tx"> · atrasada, era {diaMes(r.eraDe)}</span>}
                    </span>
                    <b className={cx('num text-sm', feita && 'text-mu line-through decoration-1')}>{r.duracaoMin} min</b>
                  </button>
                </li>
              )
            })}
          </ul>
        </Cartao>
      )}

      {cardAberto && (
        <PainelBloco
          emJanela
          itemId={cardAberto}
          fim={hojeISO()}
          hoje={hojeISO()}
          agora={agora}
          onFechar={() => setCardAberto(null)}
          onMudou={() => void Promise.all([lerMotor(), recarregar()])}
          mover={(id, data, ordem) =>
            void pf('itemMover', id, data, ordem)
              .then((r) => (r.ok ? lerMotor() : avisar('erro', r.mensagem)))
              .catch((e: Error) => avisar('erro', e.message))
          }
        />
      )}

      {toque && motor && motor.arena.devidos > 0 && (
        <button type="button" onClick={() => navegar('arena')} className="cartao flex cursor-pointer items-center justify-between gap-3 rounded border bg-sf p-4 text-left text-tx">
          <strong className="num">
            {motor.arena.devidos} {motor.arena.devidos === 1 ? 'card' : 'cards'} para revisar
          </strong>
          <ChevronRight size={18} aria-hidden />
        </button>
      )}

      {desafios.dados?.atual && (desafios.dados.atual.status === 'oferta' || desafios.dados.atual.status === 'aceito') && <CartaDesafio d={desafios.dados.atual} agir={desafios.agir} />}
      {desafios.dados?.atual?.status === 'cumprido' && (
        <button
          type="button"
          onClick={() => {
            setAbaConquistas('desafios')
            navegar('conquistas')
          }}
          className="cursor-pointer self-start border-0 bg-transparent p-0 text-sm text-gold-tx underline-offset-2 hover:underline"
        >
          Desafio da semana cumprido. Ver o brasão
        </button>
      )}

      <Cartao className="p-5 celular:p-3.5">
        <h2 className="m-0 font-titulo text-lg">Panorama</h2>
        <div className="mt-4 grid grid-cols-4 gap-3 max-[1100px]:grid-cols-2">
          {panorama.map((k) => (
            <button key={k.r} type="button" onClick={k.ir} className="group flex cursor-pointer flex-col gap-1.5 border-0 bg-sf2 p-4 text-left text-tx hover:bg-hv">
              <span className="flex items-center justify-between gap-2 text-sm text-mu">
                {k.r}
                <ChevronRight size={16} aria-hidden className="transition-transform group-hover:translate-x-1" />
              </span>
              <span className="text-mu">
                <strong className="num text-[26px] leading-tight text-tx">{k.v}</strong> {k.u}
              </span>
              <span className="text-xs text-mu">{k.n}</span>
            </button>
          ))}
        </div>
      </Cartao>

      <div className="grid grid-cols-[1.4fr_1fr_1fr] items-start gap-4 max-[1180px]:grid-cols-2 celular:grid-cols-1">
        {andamento && andamento.itens.length > 0 && (
          <Cartao aria-label="Compromissos do cronograma" className="flex flex-col gap-2 p-[18px] max-[1180px]:col-span-2 celular:col-span-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 font-titulo text-base font-bold">Compromissos</h2>
              <span className="num text-xs text-mu">
                dia {andamento.dia} de {andamento.de}
              </span>
            </div>
            {andamento.itens.slice(0, 4).map((c, k) => (
              <Andamento key={k} c={c} />
            ))}
            {andamento.itens.length > 4 && (
              <button type="button" onClick={() => abrirAvaliacao()} className="cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] text-gold-tx underline-offset-2 hover:underline">
                Mais {andamento.itens.length - 4} na avaliação
              </button>
            )}
            <span className="text-xs text-mu">O Coruja confere em {dataBR(andamento.confereEm)}.</span>
          </Cartao>
        )}
        <Cartao className="flex flex-col gap-2.5 p-[18px]">
          <h2 className="m-0 font-titulo text-base font-bold">Reforços a vencer</h2>
          {motor && motor.reforcosProximos.length === 0 && <p className="m-0 text-sm text-mu">Nenhum reforço vence nas próximas 48 h.</p>}
          {motor?.reforcosProximos.map((r) => {
            const e = estadoReforco(r.expiresAt!, agora)
            const janela = regrasDoReforco(nivel)[r.nivelReforco ?? 'leve'].horas * 3_600_000
            const resta = Math.max(0, Math.min(1, (Date.parse(r.expiresAt!) - Date.parse(agora)) / janela))
            return (
              <div key={r.id} className={cx('flex flex-col gap-1.5 rounded border px-3 py-2.5', e.expirando ? 'border-al bg-al-bg' : 'border-bd')}>
                <div className="flex justify-between gap-2">
                  <span className="text-sm font-semibold">{r.disciplina}</span>
                  <span className={cx('num text-xs font-bold', e.expirando ? 'text-al-tx' : 'text-mu')}>{textoPrazo(r.expiresAt!, agora).replace('expira em ', '')}</span>
                </div>
                <span className="text-[13px] text-mu">
                  {REGRAS_REFORCO[r.nivelReforco ?? 'leve'].nome} · {r.duracaoMin} min{r.topico ? ` · ${r.topico}` : ''}
                </span>
                <div className="h-1 rounded-sm bg-bd" aria-hidden>
                  <div className={cx('h-1 rounded-sm', e.expirando ? 'bg-al' : 'bg-mu')} style={{ width: `${resta * 100}%` }} />
                </div>
              </div>
            )
          })}
        </Cartao>

        <Cartao aria-label="Arena hoje" className="flex flex-col gap-2.5 p-[18px] celular:hidden">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 font-titulo text-base font-bold">Arena</h2>
            <button type="button" onClick={() => navegar('arena')} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] text-gold-tx underline-offset-2 hover:underline">
              Revisar agora
            </button>
          </div>
          {motor && motor.arena.ativos === 0 ? (
            <p className="m-0 text-sm text-mu">Nenhum card ainda. Importe os CSVs em Arena → Cards.</p>
          ) : (
            motor && (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="num text-[30px] font-bold">{motor.arena.devidos}</span>
                  <span className="text-sm text-mu">{motor.arena.devidos === 1 ? 'card vence hoje' : 'cards vencem hoje'}</span>
                </div>
                <div className="h-1.5 rounded bg-neutro-bg" aria-hidden>
                  <div className="h-1.5 rounded bg-gold" style={{ width: `${Math.min(100, (motor.arena.minutosHoje / motor.arena.metaMin) * 100)}%` }} />
                </div>
                <span className="text-xs text-mu">
                  {motor.arena.minutosHoje} de {motor.arena.metaMin} min hoje
                </span>
              </>
            )
          )}
        </Cartao>
      </div>

      {motor && motor.alertas.length > 0 && (
        <Cartao className="flex flex-col gap-2.5 p-[18px]">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 font-titulo text-base font-bold">Alertas</h2>
            <span className="num text-xs font-bold text-al-tx">
              {motor.alertas.length} {motor.alertas.length === 1 ? 'novo' : 'novos'}
            </span>
          </div>
          {motor.alertas.slice(0, 3).map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-4 border-t border-bd pt-2.5">
              <p className="m-0 text-[13px] leading-[1.45]">{a.texto}</p>
              <Botao tamanho="sm" onClick={() => ciente(a.id)}>
                Ciente
              </Botao>
            </div>
          ))}
        </Cartao>
      )}

      {niveis.length > 0 && (
        <Cartao aria-label="Histórico de nível" className="flex flex-col gap-2 p-[18px]">
          <h2 className="m-0 font-titulo text-base font-bold">Histórico de nível</h2>
          {niveis.map((n) => (
            <div key={n.id} className="flex flex-col gap-0.5 border-t border-bd pt-2">
              <span className="text-sm font-semibold">
                {n.disciplina} · <span className="num">{n.de} → {n.para}</span>
              </span>
              <span className="text-xs leading-snug text-mu">
                {dataBR(hojeISO(new Date(n.criadoEm)))} · {n.motivo}
              </span>
            </div>
          ))}
        </Cartao>
      )}

      <Cartao className="flex flex-col p-5 pb-2">
        <h2 className="m-0 mb-2 font-titulo text-base font-bold">Projeção por bloco</h2>
        {p.porBloco.map((b) => (
          <div key={b.id} className="flex items-center gap-4 border-t border-bd py-2.5 text-sm celular:flex-wrap celular:gap-x-3 celular:gap-y-1">
            <span className="w-24 font-medium">Bloco {b.id}</span>
            <span className="num flex-1 text-[13px] text-mu">{b.itens} itens</span>
            <span className="num w-28 text-right text-[13px] celular:w-auto">{b.AL === null ? 'sem dados' : `${formatarPct(b.AL)} ${p.formato === 'me' ? 'de acerto' : 'líquido'}`}</span>
            <span className="num w-24 text-right font-bold celular:w-auto">{b.projetada === null ? '—' : `${formatarNumero(b.projetada)} pts`}</span>
            <span className={cx('w-24 text-right text-xs celular:w-auto', b.antigo ? 'text-al-tx' : 'text-mu')}>{b.antigo ? 'dado antigo' : b.AL === null ? '' : 'últimos 28 dias'}</span>
          </div>
        ))}
      </Cartao>
    </>
  )
}
