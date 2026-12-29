// As linhas de matéria e de assunto da tela Edital (SPEC 6.10, 6.40, 4.8 e 6.26), as mesmas para o edital e para as matérias extras.
import { ChevronDown, ChevronRight, Lightbulb } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import type { SituacaoTopico } from '@pf/core-engine'
import type { DisciplinaEdital, Incidencia, TopicoEdital } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { formatarPct } from '../formato'
import { recursos } from '../recursos'
import { cx } from './ui'

/** Nome, nível, finalizados, barra e % da matéria; o clique abre. `semAssuntos`: o que dizer quando não há o que medir. */
export function CabecalhoMateria({ d, aberta, semAssuntos, onAlternar }: { d: DisciplinaEdital; aberta: boolean; semAssuntos: string; onAlternar(): void }) {
  const Seta = aberta ? ChevronDown : ChevronRight
  const dif = d.nivelDeclarado !== null && d.nivelEfetivo !== null && d.nivelDeclarado !== d.nivelEfetivo
  const finalizados = d.topicos.filter((t) => t.situacao === 'finalizado').length
  return (
    <button
      type="button"
      aria-expanded={aberta}
      onClick={onAlternar}
      className={cx('flex w-full cursor-pointer items-center gap-3 border-0 px-4 py-3 text-left text-tx celular:px-3.5', aberta ? 'bg-sf2' : 'bg-transparent hover:bg-hv')}
    >
      <Seta size={14} className="flex-none text-mu" aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">{d.nome}</strong>
          <span className={cx('rounded px-2 py-0.5 text-[11px] font-semibold', dif ? 'bg-al-bg text-al-tx' : 'bg-neutro-bg text-tx')}>
            {dif ? `nível ${d.nivelEfetivo} · declarado ${d.nivelDeclarado}` : `nível ${d.nivelEfetivo ?? d.nivelDeclarado ?? '—'}`}
          </span>
          {recursos().assuntos && d.topicos.length > 0 && (
            <span className="num ml-auto text-xs text-mu celular:ml-0 celular:w-full">
              {finalizados} de {d.topicos.length} finalizados
            </span>
          )}
        </span>
        <span className="block h-[5px] rounded bg-neutro-bg" aria-hidden>
          <span className="block h-[5px] rounded bg-fed" style={{ width: `${(d.pct ?? 0) * 100}%` }} />
        </span>
      </span>
      <span className={cx('text-right text-[13px]', d.pct === null ? 'w-[96px] text-mu' : 'num w-[56px] font-bold')}>{d.pct === null ? semAssuntos : formatarPct(d.pct)}</span>
    </button>
  )
}

/** A largura da coluna dos ícones: Bizu e lixeira no edital; nas extras, também o lápis. */
const larguraIcones = (extra: boolean): string => (extra ? 'w-[102px] toque:w-[144px]' : 'w-[66px] toque:w-[94px]')

/** Os nomes das colunas. No celular cada assunto é um bloco, e eles somem. */
export function CabecalhoColunas({ extra = false, fixo = false }: { extra?: boolean; fixo?: boolean }) {
  return (
    <div aria-hidden className={cx('flex items-center gap-4 border-b border-bd px-4 py-1.5 text-xs font-semibold text-mu celular:hidden', fixo && 'sticky top-0 z-10 bg-sf')}>
      <span className="flex-1">Assunto</span>
      {recursos().assuntos && <span className="w-[252px]">Situação</span>}
      <span className="w-[150px]">Incidência</span>
      <span className="w-[44px] text-right">Feito</span>
      <span className={larguraIcones(extra)} />
    </div>
  )
}

function Marca({ on, nome }: { on: boolean; nome: string }) {
  return (
    <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-semibold', on ? 'bg-ok-bg text-ok-tx' : 'border border-dashed border-bd2 text-mu')}>
      {on && <span aria-hidden>✓ </span>}
      {nome}
      <span className="sr-only">{on ? ' feito' : ' pendente'}</span>
    </span>
  )
}

/** Um grupo de botões em que um fica marcado. `forte`: a opção que, marcada, leva a cor do tema. */
function Seletor<V extends string>({ rotulo, opcoes, atual, forte, dica, onEscolher, className }: { rotulo: string; opcoes: [V, string][]; atual: V | null; forte: V; dica?(v: V): string; onEscolher(v: V): void; className: string }) {
  return (
    <div role="group" aria-label={rotulo} className={cx('flex overflow-hidden rounded-md border border-bd text-[11.5px] font-semibold', className)}>
      {opcoes.map(([v, nome]) => {
        const on = atual === v
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            title={dica?.(v)}
            onClick={() => onEscolher(v)}
            className={cx('h-[28px] toque:h-11 flex-auto cursor-pointer border-0 px-1.5 whitespace-nowrap', on ? (v === forte ? 'bg-gold text-sobre-gold' : 'bg-neutro-bg text-tx') : 'bg-transparent text-mu hover:text-tx')}
          >
            {nome}
          </button>
        )
      })}
    </div>
  )
}

const NOMES_INC: Record<Incidencia, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }
const NOMES_SIT: Record<SituacaoTopico, string> = { nao_iniciado: 'Não iniciado', iniciado: 'Iniciado', finalizado: 'Finalizado' }
const OPCOES_INC = Object.entries(NOMES_INC) as [Incidencia, string][]
const OPCOES_SIT = Object.entries(NOMES_SIT) as [SituacaoTopico, string][]

/** Incidência: a do dossiê importado (6.26), com o ajuste do usuário por cima (SPEC 6.18). Sem nenhum dos dois, nada. */
function origemIncidencia(t: TopicoEdital): string {
  if (t.incidenciaUsuario) return `Você${t.incidenciaDossie ? ` · era ${NOMES_INC[t.incidenciaDossie].toLowerCase()}` : ''}`
  if (!t.incidenciaDossie) return ''
  return (t.incidenciaFonte ?? 'Dossiê').split(':')[0]!
}

/** O que há para dizer sobre o assunto, embaixo do nome. */
function notas(t: TopicoEdital): string {
  return [t.daPessoa && 'Acrescentado por você', t.situacaoMarcada && `Você marcou · pelo app: ${NOMES_SIT[t.situacaoAutomatica].toLowerCase()}`, origemIncidencia(t)].filter(Boolean).join(' · ')
}

/** Grava o ajuste, avisa o que passa a valer e lê a lista de novo. */
export function useMudarIncidencia(ler: () => unknown): (t: TopicoEdital, n: Incidencia | null) => void {
  const { avisar } = useEstado()
  return useCallback(
    (t, n) =>
      void pf('incidenciaDefinir', t.id, n)
        .then(() => (avisar('ok', n ? `Incidência de “${t.titulo}” ajustada para ${NOMES_INC[n].toLowerCase()}. O Mentor passa a usar a sua.` : t.incidenciaDossie ? 'Voltou ao valor do dossiê.' : 'Ajuste limpo: o tópico volta a contar como média.'), ler()))
        .catch((e: Error) => avisar('erro', e.message)),
    [avisar, ler]
  )
}

/** Marca a situação (6.40) e lê a lista de novo. Escolher o que já está marcado não faz nada. */
export function useMudarSituacao(ler: () => unknown): (t: TopicoEdital, s: SituacaoTopico) => void {
  const { avisar } = useEstado()
  return useCallback(
    (t, s) => {
      if (t.situacao === s) return
      void pf('situacaoDefinir', t.id, s)
        .then(() => ler())
        .catch((e: Error) => avisar('erro', e.message))
    },
    [avisar, ler]
  )
}

/** Um botão de ícone da linha. `nome`: o que o leitor de tela diz; `dica`: o que aparece ao passar o mouse. */
export function BotaoIcone({ nome, dica, cor = 'text-mu hover:text-tx', botaoRef, onClick, children }: { nome: string; dica: string; cor?: string; botaoRef?: (el: HTMLButtonElement | null) => void; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      ref={botaoRef}
      aria-label={nome}
      title={dica}
      onClick={onClick}
      className={cx('flex h-[30px] w-[30px] toque:h-11 toque:w-11 cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent hover:bg-hv', cor)}
    >
      {children}
    </button>
  )
}

// fora do componente: assim só rola quando o aviso aparece, não a cada desenho da linha
const aVista = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** `campo`: entra no lugar do título (o de renomear). `acoes`: botões depois do Bizu. `extra`: a matéria tem um ícone a mais. */
export function LinhaAssunto({
  t,
  onIncidencia,
  onSituacao,
  campo,
  acoes,
  recusa,
  extra = false
}: {
  t: TopicoEdital
  onIncidencia(t: TopicoEdital, n: Incidencia | null): void
  onSituacao(t: TopicoEdital, s: SituacaoTopico): void
  campo?: ReactNode
  acoes?: ReactNode
  recusa?: string | null
  extra?: boolean
}) {
  const { abrirBizu } = useEstado()
  const nota = notas(t)
  const pct = formatarPct(t.pct)
  return (
    <div data-linha className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-2.5 celular:px-3.5 celular:py-3.5">
      <div className="flex min-w-[260px] flex-1 flex-col gap-1.5 celular:min-w-0">
        {campo ?? <span className="text-sm leading-snug [overflow-wrap:anywhere]">{t.titulo}</span>}
        <span className="flex flex-wrap items-center gap-1">
          <Marca on={t.estudo} nome="Estudo" />
          <Marca on={t.bateria} nome="Bateria" />
          <Marca on={t.revisao} nome="Revisão" />
          {nota && <span className="ml-1 text-[11px] text-mu">{nota}</span>}
        </span>
      </div>
      <span className="num hidden w-[44px] text-right text-sm font-bold celular:block">{pct}</span>
      <div className="ml-auto flex items-center gap-4 celular:ml-0 celular:w-full celular:flex-wrap celular:gap-2.5">
        {recursos().assuntos && <Seletor rotulo={`Situação de ${t.titulo}`} opcoes={OPCOES_SIT} atual={t.situacao} forte="finalizado" onEscolher={(s) => onSituacao(t, s)} className="w-[252px] celular:w-full" />}
        <Seletor
          rotulo={`Incidência de ${t.titulo}`}
          opcoes={OPCOES_INC}
          atual={t.incidencia}
          forte="alta"
          dica={(n) => (t.incidencia === n && t.incidenciaUsuario ? (t.incidenciaDossie ? 'Clique para voltar ao valor do dossiê' : 'Clique para limpar o seu ajuste') : `Marcar como ${NOMES_INC[n].toLowerCase()}`)}
          onEscolher={(n) => onIncidencia(t, t.incidencia === n && t.incidenciaUsuario ? null : n)}
          className="w-[150px] celular:w-auto celular:flex-1"
        />
        <span className="num w-[44px] text-right text-[13px] font-bold celular:hidden">{pct}</span>
        <span className={cx('flex justify-end gap-1.5 celular:w-auto', larguraIcones(extra))}>
          <BotaoIcone nome={`Bizu do tópico ${t.titulo}`} dica="Bizu" cor={t.temBizu ? 'text-gold-tx' : undefined} onClick={() => abrirBizu({ topicoId: t.id })}>
            <Lightbulb size={15} aria-hidden />
          </BotaoIcone>
          {acoes}
        </span>
      </div>
      {recusa && (
        <p role="alert" ref={aVista} className="m-0 w-full text-[13px] font-medium text-al-tx">
          {recusa}
        </p>
      )}
    </div>
  )
}
