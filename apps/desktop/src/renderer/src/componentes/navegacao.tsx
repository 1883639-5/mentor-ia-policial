import { BarChart3, CalendarDays, ChevronsUp, CircleHelp, ClipboardCheck, FileSearch, FileText, History, Landmark, Layers, Lightbulb, ListOrdered, NotebookPen, RefreshCw, ShieldCheck, SlidersHorizontal, Sunrise, Timer, Users, type LucideIcon } from 'lucide-react'
import { useRef } from 'react'
import { useColegas } from '../colegas'
import { nomeComRecados } from '../colegas-textos'
import { useEstado, type Tela } from '../estado'
import { horas } from '../formato'
import { ItemInstalar } from './instalacao'
import { Logo, NomeDoApp } from './logo'
import type { Recursos } from '../../../shared/canais'
import { recursos } from '../recursos'
import { cx } from './ui'

type ItemNav = { id: Tela; nome: string; atalho: string; icone: LucideIcon }

const ITENS_NAV: ItemNav[] = [
  { id: 'briefing', nome: 'Briefing', atalho: 'Ctrl 1', icone: Sunrise },
  { id: 'semana', nome: 'Cronograma', atalho: 'Ctrl 3', icone: CalendarDays },
  { id: 'foco', nome: 'Cronômetro', atalho: 'Ctrl 2', icone: Timer },
  { id: 'arena', nome: 'Arena', atalho: 'Ctrl 4', icone: Layers },
  { id: 'paineis', nome: 'Painéis', atalho: 'Ctrl 5', icone: BarChart3 },
  { id: 'conquistas', nome: 'Conquistas', atalho: '', icone: ChevronsUp },
  { id: 'materiais', nome: 'Materiais', atalho: 'Ctrl 6', icone: FileSearch },
  { id: 'historico', nome: 'Histórico', atalho: 'Ctrl 7', icone: History },
  { id: 'bateria', nome: 'Registrar bateria', atalho: 'Ctrl B', icone: ClipboardCheck },
  { id: 'caderno', nome: 'Caderno de erros', atalho: 'Ctrl E', icone: NotebookPen },
  { id: 'simulados', nome: 'Simulados', atalho: 'Ctrl S', icone: FileText },
  { id: 'concurso', nome: 'Concurso', atalho: '', icone: Landmark },
  { id: 'edital', nome: 'Edital', atalho: '', icone: ListOrdered },
  { id: 'config', nome: 'Configurações', atalho: '', icone: SlidersHorizontal }
]

const COLEGAS: ItemNav = { id: 'colegas', nome: 'Colegas', atalho: '', icone: Users }
const ADMINISTRACAO: ItemNav = { id: 'administracao', nome: 'Administração', atalho: '', icone: ShieldCheck }

/** Sem a pasta de materiais (web), sobra da tela Materiais a lista de Bizus. A Administração entra logo antes de Configurações. */
export function itensNav(r: Recursos): ItemNav[] {
  const itens = ITENS_NAV.map((i) => (i.id === 'materiais' && !r.materiais ? { ...i, nome: 'Bizus', icone: Lightbulb } : i))
  return itens.flatMap((i) => (i.id === 'conquistas' && r.colegas ? [i, COLEGAS] : i.id === 'config' && r.administracao ? [ADMINISTRACAO, i] : [i]))
}

/** Em janela baixa os itens encolhem para a barra caber sem rolar. */
const item = 'relative flex h-10 w-full cursor-pointer items-center gap-3.5 border-0 text-[15px] transition-colors duration-150 [@media(max-height:860px)]:h-[34px]'
const cores = (sel: boolean) => (sel ? 'bg-gold font-medium text-sobre-gold' : 'bg-transparent text-mu hover:bg-hv hover:text-tx')
const dica = (sel: boolean) => cx('shrink-0 text-xs whitespace-nowrap', sel ? 'text-sobre-gold' : 'text-mu')

export function BarraLateral() {
  const { tela, navegar, config, resumo, abrirAjuda, atualizacao } = useEstado()
  const recolhida = config?.barraRecolhida ?? false
  const recados = useColegas()?.novos ?? 0
  const botaoAtualizacoes = useRef<HTMLButtonElement>(null)
  const seq = resumo?.sequencia ?? 0
  const versaoNova = atualizacao?.estado.fase === 'pronta'
  const nomeAtualizacoes = versaoNova ? 'Atualizações (versão nova pronta)' : 'Atualizações'

  return (
    <nav
      aria-label="Navegação principal"
      className={cx('flex h-full shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-bd bg-sf pb-3 transition-[width] duration-200 [scrollbar-width:none] *:shrink-0', recolhida ? 'w-[72px]' : 'w-[248px]')}
    >
      <span className={cx('mb-2 flex h-16 items-center gap-3.5', recolhida ? 'justify-center' : 'px-[22px]')}>
        <Logo tamanho={24} />
        {!recolhida && <NomeDoApp className="text-lg" />}
      </span>

      <ul className="m-0 flex list-none flex-col p-0">
        {itensNav(recursos()).map((i) => {
          // a avaliação aberta pertence a Painéis
          const sel = i.id === tela || (i.id === 'paineis' && tela === 'avaliacao')
          const Icone = i.icone
          const novos = i.id === 'colegas' ? recados : 0
          const nome = nomeComRecados(i.nome, novos)
          return (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => navegar(i.id)}
                aria-current={sel ? 'page' : undefined}
                title={recolhida ? nome : undefined}
                aria-label={recolhida || novos ? nome : undefined}
                className={cx(item, recolhida ? 'justify-center' : 'pr-4 pl-6', cores(sel))}
              >
                <Icone size={18} strokeWidth={1.8} aria-hidden />
                {!recolhida && (
                  <>
                    <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">{i.nome}</span>
                    {i.atalho && <kbd className={dica(sel)}>{i.atalho}</kbd>}
                    {novos > 0 && <span className={cx('num rounded px-1.5 text-xs font-semibold', sel ? 'border border-current' : 'bg-gold text-sobre-gold')}>{novos}</span>}
                  </>
                )}
                {novos > 0 && recolhida && <span aria-hidden className={cx('absolute top-1.5 right-2 size-2 rounded-full', sel ? 'bg-sobre-gold' : 'bg-gold-tx')} />}
              </button>
            </li>
          )
        })}
      </ul>

      <div className="min-h-3 flex-1" />

      <div className="flex flex-col">
        <ItemInstalar recolhida={recolhida} className={cx(item, recolhida ? 'justify-center' : 'pr-4 pl-6', cores(false))} aoSumir={() => botaoAtualizacoes.current?.focus()} />
        <button
          ref={botaoAtualizacoes}
          type="button"
          onClick={() => navegar('atualizacoes')}
          aria-current={tela === 'atualizacoes' ? 'page' : undefined}
          title={recolhida ? nomeAtualizacoes : undefined}
          aria-label={recolhida ? nomeAtualizacoes : undefined}
          className={cx(item, recolhida ? 'justify-center' : 'pr-4 pl-6', cores(tela === 'atualizacoes'))}
        >
          <RefreshCw size={18} strokeWidth={1.8} aria-hidden />
          {!recolhida && <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">Atualizações</span>}
          {versaoNova && !recolhida && <span className="rounded border border-current px-1.5 text-xs font-semibold">nova</span>}
          {versaoNova && recolhida && <span aria-hidden className="absolute top-1.5 right-2 size-2 rounded-full bg-gold-tx" />}
        </button>

        <button
          type="button"
          onClick={() => abrirAjuda()}
          aria-current={tela === 'ajuda' ? 'page' : undefined}
          title={recolhida ? 'Ajuda (F1)' : undefined}
          aria-label={recolhida ? 'Ajuda (F1)' : undefined}
          className={cx(item, recolhida ? 'justify-center' : 'pr-4 pl-6', cores(tela === 'ajuda'))}
        >
          <CircleHelp size={18} strokeWidth={1.8} aria-hidden />
          {!recolhida && (
            <>
              <span className="min-w-0 flex-1 text-left">Ajuda</span>
              <kbd className={dica(tela === 'ajuda')}>F1</kbd>
            </>
          )}
        </button>
      </div>

      {!recolhida && (
        <div className="mx-3 mt-3 flex flex-col gap-1.5 bg-sf2 px-[15px] py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-mu">Sequência</span>
            <span className={cx('num text-[15px] font-bold', seq > 0 ? 'text-ok-tx' : 'text-tx')}>
              {seq} {seq === 1 ? 'dia' : 'dias'}
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-mu">Hoje</span>
            <span className="num text-[15px] font-bold">{horas(resumo?.minutosHoje ?? 0)}</span>
          </div>
        </div>
      )}

    </nav>
  )
}
