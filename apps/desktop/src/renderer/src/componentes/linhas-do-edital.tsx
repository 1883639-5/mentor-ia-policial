// As linhas de matéria e de assunto da tela Edital (SPEC 6.10, 4.8 e 6.26), as mesmas para o edital e para as matérias extras.
import { ChevronDown, ChevronRight, Lightbulb } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import type { DisciplinaEdital, Incidencia, TopicoEdital } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { formatarPct } from '../formato'
import { cx } from './ui'

/** Nome, nível, barra e % da matéria; o clique abre. `semAssuntos`: o que dizer quando não há o que medir. */
export function CabecalhoMateria({ d, aberta, semAssuntos, onAlternar }: { d: DisciplinaEdital; aberta: boolean; semAssuntos: string; onAlternar(): void }) {
  const Seta = aberta ? ChevronDown : ChevronRight
  const dif = d.nivelDeclarado !== null && d.nivelEfetivo !== null && d.nivelDeclarado !== d.nivelEfetivo
  return (
    <button
      type="button"
      aria-expanded={aberta}
      onClick={onAlternar}
      className={cx('flex w-full cursor-pointer items-center gap-3 border-0 px-4 py-3 text-left text-tx', aberta ? 'bg-sf2' : 'bg-transparent hover:bg-hv')}
    >
      <Seta size={14} className="flex-none text-mu" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">{d.nome}</strong>
          <span className={cx('rounded px-2 py-0.5 text-[11px] font-semibold', dif ? 'bg-al-bg text-al-tx' : 'bg-neutro-bg text-tx')}>
            {dif ? `nível ${d.nivelEfetivo} · declarado ${d.nivelDeclarado}` : `nível ${d.nivelEfetivo ?? d.nivelDeclarado ?? '—'}`}
          </span>
        </div>
        <div className="h-[5px] rounded bg-neutro-bg" aria-hidden>
          <div className="h-[5px] rounded bg-fed" style={{ width: `${(d.pct ?? 0) * 100}%` }} />
        </div>
      </div>
      <span className={cx('w-[96px] text-right text-[13px]', d.pct === null ? 'text-mu' : 'num font-bold')}>{d.pct === null ? semAssuntos : formatarPct(d.pct)}</span>
    </button>
  )
}

function Marca({ on, nome }: { on: boolean; nome: string }) {
  return (
    <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-semibold', on ? 'bg-ok-bg text-ok-tx' : 'bg-neutro-bg text-mu')}>
      {nome}
      <span className="sr-only">{on ? ' feito' : ' pendente'}</span>
    </span>
  )
}

const NOMES_INC: Record<Incidencia, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

/** Incidência: a do dossiê importado (6.26), com o ajuste do usuário por cima (SPEC 6.18). */
function origemIncidencia(t: TopicoEdital): string {
  if (t.incidenciaUsuario) return `Você${t.incidenciaDossie ? ` · era ${NOMES_INC[t.incidenciaDossie].toLowerCase()}` : ''}`
  if (!t.incidenciaDossie) return 'sem dado'
  return (t.incidenciaFonte ?? 'Dossiê').split(':')[0]!
}

function SeletorIncidencia({ t, onMudar }: { t: TopicoEdital; onMudar(n: Incidencia | null): void }) {
  return (
    <div role="group" aria-label={`Incidência de ${t.titulo}`} className="flex overflow-hidden rounded-md border border-bd text-[11.5px] font-semibold">
      {(['alta', 'media', 'baixa'] as const).map((n) => {
        const on = t.incidencia === n
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            title={on && t.incidenciaUsuario ? (t.incidenciaDossie ? 'Clique para voltar ao valor do dossiê' : 'Clique para limpar o seu ajuste') : `Marcar como ${NOMES_INC[n].toLowerCase()}`}
            onClick={() => onMudar(on && t.incidenciaUsuario ? null : n)}
            className={cx('h-[26px] min-w-[44px] cursor-pointer border-0 px-1.5', on ? (n === 'alta' ? 'bg-gold text-sobre-gold' : 'bg-neutro-bg text-tx') : 'bg-transparent text-mu hover:text-tx')}
          >
            {NOMES_INC[n]}
          </button>
        )
      })}
    </div>
  )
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

/** `campo`: entra no lugar do título (o de renomear). `acoes`: botões depois do Bizu. */
// fora do componente: assim só rola quando o aviso aparece, não a cada desenho da linha
const aVista = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

export function LinhaAssunto({ t, onIncidencia, campo, acoes, recusa }: { t: TopicoEdital; onIncidencia(t: TopicoEdital, n: Incidencia | null): void; campo?: ReactNode; acoes?: ReactNode; recusa?: string | null }) {
  const { abrirBizu } = useEstado()
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-md px-2.5 py-2">
      {campo ?? (
        <span className="flex min-w-[240px] flex-1 flex-col">
          <span className="text-sm">{t.titulo}</span>
          <span className="text-[11px] text-mu">{origemIncidencia(t)}</span>
        </span>
      )}
      <SeletorIncidencia t={t} onMudar={(n) => onIncidencia(t, n)} />
      <span className="flex gap-1">
        <Marca on={t.estudo} nome="Estudo" />
        <Marca on={t.bateria} nome="Bateria" />
        <Marca on={t.revisao} nome="Revisão" />
      </span>
      <span className="num w-[52px] text-right text-xs font-bold">{formatarPct(t.pct)}</span>
      <button
        type="button"
        aria-label={`Bizu do tópico ${t.titulo}`}
        onClick={() => abrirBizu({ topicoId: t.id })}
        className={cx('flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent', t.temBizu ? 'text-gold-tx' : 'text-mu hover:text-tx')}
      >
        <Lightbulb size={15} aria-hidden />
      </button>
      {acoes}
      {recusa && (
        <p role="alert" ref={aVista} className="m-0 w-full text-[13px] font-medium text-al-tx">
          {recusa}
        </p>
      )}
    </div>
  )
}
