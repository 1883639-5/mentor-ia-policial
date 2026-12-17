// SPEC 4.2 / 6.11 — Briefing: blocos do dia, reforços e alertas vêm do motor (Fase 2). A Arena chega na Fase 3.
import { REGRAS_REFORCO, estadoReforco, textoPrazo } from '@pf/core-engine'
import { Check, Play } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Briefing2, MudancaNivel, ResumoBriefing, ResumoMentor } from '../../../shared/canais'
import { pf } from '../api'
import { chipItem, rotuloItem } from '../itens'
import { Botao, Cartao, Kbd, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { cabecalhoData, dataBR, formatarNumero, hojeISO, formatarPct, horas } from '../formato'
import { registrosDoDia } from '../sessoes'
import { SeloTom, periodoCurto, textoReal } from './Avaliacao'

function Coruja() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 4l3 3h8l3-3v9a7 7 0 0 1-14 0z" />
      <circle cx="9" cy="11" r="1.6" />
      <circle cx="15" cy="11" r="1.6" />
      <path d="M11 15l1 1 1-1" />
    </svg>
  )
}

/** Recado sem IA, por regras, do mais urgente ao mais calmo (SPEC 6.19). */
function recado(r: ResumoBriefing, m: Briefing2 | null, agora: string): { texto: string; alerta: boolean } {
  const urgente = m?.reforcosProximos.find((x) => x.expiresAt && estadoReforco(x.expiresAt, agora).expirando)
  if (urgente) return { alerta: true, texto: `Reforço ${REGRAS_REFORCO[urgente.nivelReforco ?? 'leve'].nome} de ${urgente.disciplina} ${textoPrazo(urgente.expiresAt!, agora)}. Prioridade máxima.` }
  if (m?.alertas[0]) return { alerta: true, texto: m.alertas[0].texto }
  if (m?.modoAtraso) return { alerta: false, texto: 'Modo Atraso ligado: a semana passou da capacidade. Faça primeiro os itens Indispensáveis.' }
  return { alerta: false, texto: recadoDoDia(r) }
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

/** Um compromisso em andamento; nos de teto ("no máximo"), a barra só acende quando estoura. */
function Andamento({ c }: { c: NonNullable<ResumoMentor['andamento']>['itens'][number] }) {
  const teto = c.sentido === 'max'
  const fracao = c.real === null ? 0 : Math.min(1, teto ? c.real / Math.max(1, c.alvo) : c.real / c.alvo)
  const cor = teto ? (c.real !== null && c.real > c.alvo ? 'bg-al' : 'bg-ok') : fracao >= 1 ? 'bg-ok' : 'bg-gold'
  return (
    <div className="flex flex-col gap-1 border-t border-bd pt-2">
      <span className="text-[13px] leading-snug">{c.titulo}</span>
      <div className="flex items-center gap-2">
        <div className="h-1.5 flex-1 rounded-full bg-neutro-bg" aria-hidden>
          <div className={cx('h-1.5 rounded-full', cor)} style={{ width: `${fracao * 100}%` }} />
        </div>
        <span className="num text-xs text-mu">{c.real === null ? '—' : textoReal(c)}</span>
      </div>
    </div>
  )
}

export function Briefing() {
  const { resumo, navegar, crono, setCrono, versaoMotor, avisar, recarregar, abrirAvaliacao } = useEstado()
  const [motor, setMotor] = useState<Briefing2 | null>(null)
  const lerMotor = useCallback(() => pf('briefingMotor').then(setMotor).catch((e: Error) => avisar('erro', e.message)), [avisar])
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

  /** Iniciar missão: o cronômetro já vem com a disciplina do primeiro bloco do dia. */
  const iniciar = useCallback(() => {
    const primeiro = motor?.blocosHoje.find((b) => b.disciplinaId)
    if (primeiro?.disciplinaId && !crono.iniciadaEm) setCrono((c) => ({ ...c, disciplinaId: primeiro.disciplinaId! }))
    navegar('foco')
  }, [motor, crono.iniciadaEm, setCrono, navegar])

  const concluir = (id: string) =>
    void pf('itemConcluir', id, true)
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
  const fala = recado(resumo, motor, agora)
  const nova = mentor?.ultima && !mentor.ultima.lida ? mentor.ultima : null
  const andamento = mentor?.andamento
  const p = resumo.projecao
  const nRegistros = registrosDoDia(resumo.sessoesHoje).length
  const blocosSemDado = p.porBloco.filter((b) => b.AL === null).length
  const antigo = p.porBloco.some((b) => b.antigo)
  const kpis = [
    {
      rotulo: 'Sequência',
      valor: `${resumo.sequencia} ${resumo.sequencia === 1 ? 'dia' : 'dias'}`,
      cor: resumo.sequencia > 0 ? 'text-ok-tx' : 'text-tx',
      barra: 'bg-ok',
      pct: Math.min(1, resumo.sequencia / 30),
      nota: resumo.minutosHoje >= 30 ? 'hoje já conta' : `hoje: faltam ${30 - resumo.minutosHoje} min`
    },
    { rotulo: 'Estudo hoje', valor: horas(resumo.minutosHoje), cor: 'text-tx', barra: 'bg-gold', pct: Math.min(1, resumo.minutosHoje / 180), nota: `${nRegistros} ${nRegistros === 1 ? 'registro' : 'registros'}` },
    {
      rotulo: p.formato === 'me' ? 'Nota projetada (acertos)' : 'Nota líquida projetada',
      valor: blocosSemDado === p.porBloco.length ? '—' : formatarNumero(p.total),
      cor: 'text-gold-tx',
      barra: 'bg-gold',
      pct: Math.max(0, p.total / p.itensProva),
      nota: blocosSemDado === p.porBloco.length ? 'sem baterias nos blocos' : `de ${p.itensProva} · ${blocosSemDado ? `${blocosSemDado} bloco(s) sem dados` : antigo ? 'há dado antigo' : '28 dias'}`
    },
    {
      rotulo: 'Semana',
      valor: formatarPct(resumo.progressoSemana),
      cor: 'text-fed-tx',
      barra: 'bg-fed',
      pct: Math.min(1, resumo.progressoSemana ?? 0),
      nota: `${horas(resumo.minutosSemana)} de ${horas(resumo.metaSemanaMin)}`
    }
  ]

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="num text-xs font-medium tracking-[1.5px] text-mu">{cabecalhoData(new Date())}</span>
          <h1 className="m-0 font-titulo text-[32px] font-extrabold tracking-[-0.6px]">Ordem do dia</h1>
        </div>
        <Botao variante="primario" tamanho="lg" onClick={iniciar}>
          <Play size={16} fill="currentColor" aria-hidden />
          {crono.iniciadaEm ? 'Voltar ao bloco' : 'Iniciar missão'}
          <Kbd className="border-0 text-sobre-gold opacity-75">Enter</Kbd>
        </Botao>
      </header>

      {nova && (
        <section aria-label="Avaliação da quinzena" className={cx('flex items-center gap-3.5 rounded-[10px] border bg-sf px-[18px] py-4', nova.tom === 'alerta' || nova.tom === 'bronca' ? 'border-al' : 'border-gold')}>
          <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-gold-bg text-gold-tx">
            <Coruja />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-sm">A avaliação da quinzena {periodoCurto(nova.periodo)} está pronta</strong>
              <SeloTom tom={nova.tom} />
            </div>
            <p className="m-0 text-sm leading-normal">{nova.recadoCurto}</p>
            <span className="text-xs text-mu">
              {nova.total > 0 && `${nova.cumpridos} de ${nova.total} compromissos cumpridos · `}
              {nova.orientacoes} orientações novas
            </span>
          </div>
          <Botao variante="primario" onClick={() => abrirAvaliacao(nova.id)}>
            Ler avaliação
          </Botao>
        </section>
      )}

      {(!nova || fala.alerta) && (
      <section aria-label="Recado do Inspetor Coruja" className={cx('flex items-center gap-3.5 rounded-[10px] border px-[18px] py-3.5', fala.alerta ? 'border-al bg-al-bg' : 'border-bd bg-sf')}>
        <div className={cx('flex h-10 w-10 flex-none items-center justify-center rounded-full', fala.alerta ? 'bg-al text-sobre-al' : 'bg-gold-bg text-gold-tx')}>
          <Coruja />
        </div>
        <p className="m-0 text-sm leading-normal">
          <strong className={fala.alerta ? 'text-al-tx' : 'text-gold-tx'}>Inspetor Coruja:</strong> {fala.texto}
        </p>
      </section>
      )}

      <div className="grid grid-cols-3 gap-4">
        <Cartao className="col-span-2 flex flex-col px-[18px] pt-[18px] pb-1.5">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="m-0 font-titulo text-base font-bold">Blocos de hoje</h2>
            <button type="button" onClick={() => navegar('semana')} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] text-fed-tx underline-offset-2 hover:underline">
              Ver a semana
            </button>
          </div>
          {motor && motor.blocosHoje.length === 0 && (
            <div className="flex flex-col items-start gap-3 border-t border-bd py-5">
              <p className="m-0 max-w-[520px] text-sm leading-normal text-mu">
                {motor.metaGerada ? 'Nada pendente para hoje. Use o tempo livre num aprofundamento ou adiante um bloco da semana.' : 'A meta desta semana ainda não foi gerada.'}
              </p>
              <Botao onClick={() => navegar('semana')}>Abrir a semana</Botao>
            </div>
          )}
          {motor?.blocosHoje.map((b, k) => {
            const reforco = b.kind === 'reinforcement'
            const nota = reforco && b.expiresAt ? textoPrazo(b.expiresAt, agora) : b.topico ? b.disciplina : null
            return (
              <div key={b.id} className="flex items-center gap-3.5 border-t border-bd py-[11px]">
                <span className="num w-[22px] text-[13px] font-bold text-mu">{k + 1}º</span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', chipItem(b))}>{rotuloItem(b)}</span>
                    {nota && <span className={cx('text-[13px]', reforco && b.expiresAt && estadoReforco(b.expiresAt, agora).expirando ? 'text-al-tx' : 'text-mu')}>{nota}</span>}
                  </div>
                  <span className="text-[15px] font-semibold">{b.topico ?? b.disciplina}</span>
                </div>
                <span className="num text-sm font-bold">{b.duracaoMin} min</span>
                <button
                  type="button"
                  aria-label={`Marcar como feito: ${rotuloItem(b)}, ${b.disciplina}`}
                  onClick={() => concluir(b.id)}
                  className="flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent text-mu hover:bg-bg hover:text-ok-tx"
                >
                  <Check size={16} strokeWidth={2.2} aria-hidden />
                </button>
              </div>
            )
          })}
          {motor && motor.totalHoje > motor.blocosHoje.filter((b) => b.kind !== 'deepening').length && (
            <p className="m-0 border-t border-bd py-2.5 text-[13px] text-mu">
              E mais {motor.totalHoje - motor.blocosHoje.length} na semana de hoje. Veja todos em Semana.
            </p>
          )}
          {motor?.aprofundamentoHoje && <p className="m-0 border-t border-bd py-2.5 text-[13px] text-mu">Hoje também: 30 min de aprofundamento opcional, você escolhe a disciplina.</p>}
        </Cartao>

        <div className="flex flex-col gap-4">
          {andamento && andamento.itens.length > 0 && (
            <Cartao aria-label="Compromissos da quinzena" className="flex flex-col gap-2 p-[18px]">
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
                <button type="button" onClick={() => abrirAvaliacao()} className="cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] text-fed-tx underline-offset-2 hover:underline">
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
              const janela = REGRAS_REFORCO[r.nivelReforco ?? 'leve'].horas * 3_600_000
              const resta = Math.max(0, Math.min(1, (Date.parse(r.expiresAt!) - Date.parse(agora)) / janela))
              return (
                <div key={r.id} className={cx('flex flex-col gap-1.5 rounded-lg border px-3 py-2.5', e.expirando ? 'border-al bg-al-bg' : 'border-bd')}>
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

          <Cartao aria-label="Arena hoje" className="flex flex-col gap-2.5 p-[18px]">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-titulo text-base font-bold">Arena</h2>
              <button type="button" onClick={() => navegar('arena')} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] text-fed-tx underline-offset-2 hover:underline">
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
                  <div className="h-1.5 rounded-full bg-neutro-bg" aria-hidden>
                    <div className="h-1.5 rounded-full bg-gold" style={{ width: `${Math.min(100, (motor.arena.minutosHoje / motor.arena.metaMin) * 100)}%` }} />
                  </div>
                  <span className="text-xs text-mu">
                    {motor.arena.minutosHoje} de {motor.arena.metaMin} min hoje
                  </span>
                </>
              )
            )}
          </Cartao>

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

          <Cartao className="flex flex-col gap-2.5 p-[18px]">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-titulo text-base font-bold">Alertas</h2>
              {motor && motor.alertas.length > 0 && (
                <span className="num text-xs font-bold text-al-tx">
                  {motor.alertas.length} {motor.alertas.length === 1 ? 'novo' : 'novos'}
                </span>
              )}
            </div>
            {motor && motor.alertas.length === 0 && <p className="m-0 text-sm text-mu">Nenhum alerta. Siga a ordem do dia.</p>}
            {motor?.alertas.slice(0, 3).map((a) => (
              <div key={a.id} className="flex flex-col gap-2 border-t border-bd pt-2.5 first-of-type:border-t-0 first-of-type:pt-0">
                <p className="m-0 text-[13px] leading-[1.45]">{a.texto}</p>
                <Botao tamanho="sm" className="self-start" onClick={() => ciente(a.id)}>
                  Ciente
                </Botao>
              </div>
            ))}
          </Cartao>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Cartao key={k.rotulo} className="flex flex-col gap-2 p-4">
            <span className="text-xs text-mu">{k.rotulo}</span>
            <span className={cx('num text-2xl font-bold tracking-[-0.5px]', k.cor)}>{k.valor}</span>
            <div className="h-1 rounded-sm bg-bd" aria-hidden>
              <div className={cx('h-1 rounded-sm', k.barra)} style={{ width: `${k.pct * 100}%` }} />
            </div>
            <span className="text-xs text-mu">{k.nota}</span>
          </Cartao>
        ))}
      </div>

      <Cartao className="flex flex-col p-5 pb-2">
        <h2 className="m-0 mb-2 font-titulo text-base font-bold">Projeção por bloco</h2>
        {p.porBloco.map((b) => (
          <div key={b.id} className="flex items-center gap-4 border-t border-bd py-2.5 text-sm">
            <span className="w-24 font-medium">Bloco {b.id}</span>
            <span className="num flex-1 text-[13px] text-mu">{b.itens} itens</span>
            <span className="num w-28 text-right text-[13px]">{b.AL === null ? 'sem dados' : `${formatarPct(b.AL)} ${p.formato === 'me' ? 'de acerto' : 'líquido'}`}</span>
            <span className="num w-24 text-right font-bold">{b.projetada === null ? '—' : `${formatarNumero(b.projetada)} pts`}</span>
            <span className={cx('w-24 text-right text-xs', b.antigo ? 'text-al-tx' : 'text-mu')}>{b.antigo ? 'dado antigo' : b.AL === null ? '' : 'últimos 28 dias'}</span>
          </div>
        ))}
      </Cartao>
    </>
  )
}
