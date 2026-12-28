// Etapa B, tarefa 10: uma entrada do calendário (card, estudo avulso, simulado ou Arena), no Mês e na Semana.
import type { DiaCal, EntradaCal, PlacarCal } from '@pf/core-engine'
import type { DragEvent } from 'react'
import type { Calendario } from '../../../../shared/canais'
import { useFormato } from '../../formato-tela'
import { diaMes } from '../../calendario'
import { horas } from '../../formato'
import { faixaTexto } from '../../horarios'
import { TIPOS_UI } from '../../tipos-estudo'
import { cx } from '../ui'

/** Atrasado e não cumprido aparecem iguais no calendário: "Não cumprido". */
export const naoCumprida = (e: EntradaCal): boolean => !e.marcada && (e.situacao === 'atrasado' || e.situacao === 'nao_cumprido')

/** Só se arrasta o que ainda está pendente num card: programado ou atrasado (a projeção do Ciclo e o feito não). */
export const arrastavel = (e: EntradaCal): boolean => e.origem === 'card' && !!e.itemId && (e.situacao === 'programado' || e.situacao === 'atrasado')

export const nomeDaEntrada = (e: EntradaCal): string => e.disciplina ?? e.titulo ?? TIPOS_UI[e.tipo].nome

export const placarTexto = (p: PlacarCal): string => `${p.certas} C · ${p.erradas} E${p.brancos > 0 ? ` · ${p.brancos} B` : ''}`

/** "Feito", "Parei no meio · 40 min", "Não cumprido", "Projeção do ciclo" ou nada. */
export function situacaoTexto(e: EntradaCal): string {
  // 6.38: já tem estudo e ainda falta
  if (e.aberto) return `${e.feitoMin} de ${e.previstoMin} min`
  // a marcada não vence: atrasada, ela espera em hoje
  if (e.marcada && e.situacao === 'atrasado') return e.eraDe ? `atrasada, era ${diaMes(e.eraDe)}` : 'atrasada'
  switch (e.situacao) {
    case 'feito':
      return 'feito'
    case 'parcial':
      return `parei · ${horas(e.feitoMin)}`
    case 'atrasado':
    case 'nao_cumprido':
      return 'não cumprido'
    case 'projecao':
      return 'projeção'
    default:
      return ''
  }
}

/** 6.31: a hora em que foi estudado; por fazer, a planejada; "sem horário" no que não coube. */
export function horaDaEntrada(e: EntradaCal): string | null {
  const hora = e.estudado ?? e.horario
  if (hora) return faixaTexto(hora)
  return e.horario === null ? 'sem horário' : null
}

/** "Teoria · Informática · Redes · 19:00–20:00 · 1h · feito": o nome acessível e a dica. */
export function descricaoDaEntrada(e: EntradaCal): string {
  const min = e.situacao === 'feito' || e.situacao === 'parcial' ? e.feitoMin : (e.previstoMin ?? e.feitoMin)
  return [TIPOS_UI[e.tipo].nome, nomeDaEntrada(e), e.disciplina ? e.topico : null, horaDaEntrada(e), min > 0 && !e.aberto ? horas(min) : null, situacaoTexto(e) || null, e.daPessoa ? 'seu' : null].filter(Boolean).join(' · ')
}

/** 6.16: o bloco que a pessoa pôs ou trocou, e que Refazer cronograma não tira. */
export const SeloSeu = () => <span className="cal-seu">Seu</span>

/** 6.38: quanto do bloco já foi estudado. */
export const BarraDoBloco = ({ feito, previsto }: { feito: number; previsto: number }) => (
  <span className="cal-barra" aria-hidden>
    <span style={{ width: `${Math.min(100, Math.round((feito / Math.max(1, previsto)) * 100))}%` }} />
  </span>
)

type Props = {
  e: EntradaCal
  modo: 'mes' | 'semana'
  aberto: boolean
  arrastando: boolean
  onAbrir(e: EntradaCal): void
  onArrastar(id: string | null): void
  /** 6.31: a hora do bloco de hoje já passou (só a Semana mostra) */
  passou?: boolean
}

export function Entrada({ e, modo, aberto, arrastando, onAbrir, onArrastar, passou }: Props) {
  const tipo = TIPOS_UI[e.tipo]
  const computador = useFormato() === 'computador'
  const pode = computador && arrastavel(e)
  const falha = naoCumprida(e)
  const feito = e.situacao === 'feito'
  const min = feito || e.situacao === 'parcial' ? e.feitoMin : (e.previstoMin ?? e.feitoMin)
  const assunto = e.disciplina ? e.topico : null
  const detalhe = [min > 0 && !e.aberto ? horas(min) : null, feito ? 'feito ✓' : situacaoTexto(e) || (passou ? 'passou da hora' : null)].filter(Boolean).join(' · ')
  const hora = e.estudado ?? e.horario
  const nome = nomeDaEntrada(e)
  return (
    <button
      type="button"
      aria-label={descricaoDaEntrada(e)}
      aria-pressed={aberto}
      title={descricaoDaEntrada(e)}
      draggable={pode}
      onDragStart={(ev) => {
        ev.dataTransfer.setData('text/plain', e.itemId!)
        ev.dataTransfer.effectAllowed = 'move'
        onArrastar(e.itemId)
      }}
      onDragEnd={() => onArrastar(null)}
      onClick={() => onAbrir(e)}
      className={cx('cal-ent', tipo.cor, falha && 'falha', arrastando && 'cal-arrastando')}
    >
      {modo === 'mes' ? (
        <>
          <span className="cal-sig" aria-hidden>
            {tipo.sigla}
          </span>
          <span className="n">{nomeDaEntrada(e)}</span>
          {e.daPessoa && <SeloSeu />}
          {feito && (
            <span className="cal-marca" aria-hidden>
              ✓
            </span>
          )}
        </>
      ) : (
        <>
          {hora && <span className="h num">{faixaTexto(hora)}</span>}
          <span className="cal-sig" aria-hidden>
            {tipo.nome}
          </span>
          {nome !== tipo.nome && <span className="n">{nome}</span>}
          {e.daPessoa && <SeloSeu />}
          {assunto && <small className="assunto">{assunto}</small>}
          {detalhe && <small className="num">{detalhe}</small>}
          {e.aberto && <BarraDoBloco feito={e.feitoMin} previsto={e.previstoMin ?? 0} />}
          {!hora && e.horario === null && <small className="font-semibold text-gold-tx">sem horário: não cabe</small>}
          {e.placar && <small className="num">{placarTexto(e.placar)}</small>}
        </>
      )}
    </button>
  )
}

/** Tudo o que Mês e Semana recebem de quem os monta (a tela do cronograma). */
export type PropsGrade = {
  cal: Calendario
  /** card aberto no painel */
  aberto: string | null
  /** card sendo arrastado */
  arrastando: string | null
  /** dia sob o arrasto */
  alvo: string | null
  onAbrirEntrada(e: EntradaCal, data: string): void
  onAbrirDia(data: string): void
  onArrastar(id: string | null): void
  onAlvo(data: string | null): void
  onSoltar(data: string, id: string): void
}

/** Do primeiro dia estudado ao fim do cronograma; o resto fica vazio. */
export const diaVazio = (d: DiaCal, cal: Calendario): boolean => d.data < cal.primeiroDia || (d.estado === 'futuro' && !d.noCronograma && !d.entradas.some((e) => e.marcada))

/** Um bloco só se solta de hoje até o fim do cronograma; a revisão marcada, de hoje em diante. */
export const diaSoltavel = (d: DiaCal, marcada = false): boolean => (marcada || d.noCronograma) && d.estado !== 'passado'

/** O que está sendo arrastado é uma revisão marcada? */
export const arrastandoMarcada = (cal: Calendario, id: string | null): boolean => !!id && cal.dias.some((d) => d.entradas.some((e) => e.itemId === id && e.marcada))

/** Total do dia: o estudado no passado, o previsto de hoje em diante. */
export const totalDoDia = (d: DiaCal): number => (d.estado === 'passado' ? d.feitoMin : d.previstoMin)

/** O que as revisões marcadas somam por cima do total; no passado, o total já as conta. */
export const maisRevisoes = (d: DiaCal): number => (d.estado === 'passado' ? 0 : d.revisoesMin)

/** Eventos de arrastar e soltar de um dia. */
export function alvoDoDia(d: DiaCal, p: Pick<PropsGrade, 'cal' | 'alvo' | 'arrastando' | 'onAlvo' | 'onSoltar'>) {
  if (!diaSoltavel(d, arrastandoMarcada(p.cal, p.arrastando))) return {}
  return {
    onDragOver: (ev: DragEvent) => {
      ev.preventDefault()
      ev.dataTransfer.dropEffect = 'move'
      if (p.alvo !== d.data) p.onAlvo(d.data)
    },
    onDragLeave: (ev: DragEvent) => {
      if (!(ev.currentTarget as HTMLElement).contains(ev.relatedTarget as Node)) p.onAlvo(null)
    },
    onDrop: (ev: DragEvent) => {
      ev.preventDefault()
      const id = ev.dataTransfer.getData('text/plain')
      if (id) p.onSoltar(d.data, id)
    }
  }
}
