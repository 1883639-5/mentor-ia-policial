import { BarChart3, CircleHelp, Landmark, CalendarDays, History, ClipboardCheck, FileSearch, FileText, Layers, ListOrdered, Moon, NotebookPen, PanelLeftClose, PanelLeftOpen, RefreshCw, Search, SlidersHorizontal, Sun, Sunrise, Timer, type LucideIcon } from 'lucide-react'
import { useEstado, type Tela } from '../estado'
import { horas } from '../formato'
import { SeletorPerfil } from './seletor-perfil'
import { cx, Kbd } from './ui'

export const ITENS_NAV: { id: Tela; nome: string; atalho: string; icone: LucideIcon }[] = [
  { id: 'briefing', nome: 'Briefing', atalho: 'Ctrl 1', icone: Sunrise },
  { id: 'semana', nome: 'Semana', atalho: 'Ctrl 3', icone: CalendarDays },
  { id: 'foco', nome: 'Cronômetro', atalho: 'Ctrl 2', icone: Timer },
  { id: 'arena', nome: 'Arena', atalho: 'Ctrl 4', icone: Layers },
  { id: 'paineis', nome: 'Painéis', atalho: 'Ctrl 5', icone: BarChart3 },
  { id: 'materiais', nome: 'Materiais', atalho: 'Ctrl 6', icone: FileSearch },
  { id: 'historico', nome: 'Histórico', atalho: 'Ctrl 7', icone: History },
  { id: 'bateria', nome: 'Registrar bateria', atalho: 'Ctrl B', icone: ClipboardCheck },
  { id: 'caderno', nome: 'Caderno de erros', atalho: 'Ctrl E', icone: NotebookPen },
  { id: 'simulados', nome: 'Simulados', atalho: 'Ctrl S', icone: FileText },
  { id: 'concurso', nome: 'Concurso', atalho: '', icone: Landmark },
  { id: 'edital', nome: 'Edital', atalho: '', icone: ListOrdered },
  { id: 'config', nome: 'Configurações', atalho: '', icone: SlidersHorizontal }
]

/** Em janela baixa os itens encolhem para a barra caber sem rolar. */
const altura = 'h-9 [@media(max-height:880px)]:h-8'

export function BarraLateral() {
  const { tela, navegar, config, salvarConfig, alternarTema, resumo, setPaletaAberta, abrirAjuda, atualizacao } = useEstado()
  const recolhida = config?.barraRecolhida ?? false
  const escuro = (config?.tema ?? 'escuro') === 'escuro'
  const seq = resumo?.sequencia ?? 0
  const versaoNova = atualizacao?.estado.fase === 'pronta'
  const nomeAtualizacoes = versaoNova ? 'Atualizações (versão nova pronta)' : 'Atualizações'

  return (
    <nav
      aria-label="Navegação principal"
      className={cx('flex h-full shrink-0 flex-col gap-3 overflow-y-auto border-r border-bd bg-sf py-[18px] transition-[width] duration-200 [scrollbar-width:thin] *:shrink-0', recolhida ? 'w-[68px] px-3' : 'w-[232px] px-3.5')}
    >
      <SeletorPerfil recolhida={recolhida} />

      <button
        type="button"
        onClick={() => setPaletaAberta(true)}
        aria-label="Buscar ou executar (Ctrl K)"
        className={cx('flex h-9 cursor-pointer items-center gap-2 rounded-md border border-bd bg-bg text-[13px] font-medium text-mu hover:text-tx', recolhida ? 'justify-center' : 'px-2.5')}
      >
        <Search size={15} aria-hidden />
        {!recolhida && (
          <>
            <span className="flex-1 truncate text-left whitespace-nowrap">Buscar…</span>
            <Kbd>Ctrl K</Kbd>
          </>
        )}
      </button>

      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {ITENS_NAV.map((i) => {
          // a avaliação aberta pertence a Painéis
          const sel = i.id === tela || (i.id === 'paineis' && tela === 'avaliacao')
          const Icone = i.icone
          return (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => navegar(i.id)}
                aria-current={sel ? 'page' : undefined}
                title={recolhida ? i.nome : undefined}
                aria-label={recolhida ? i.nome : undefined}
                className={cx(
                  'flex w-full cursor-pointer items-center gap-2 rounded-md border-0 text-sm',
                  altura,
                  recolhida ? 'justify-center' : 'px-2.5',
                  sel ? 'bg-gold-bg font-semibold text-gold-tx' : 'bg-transparent font-medium text-tx hover:bg-bg'
                )}
              >
                <Icone size={18} strokeWidth={1.8} aria-hidden />
                {!recolhida && (
                  <>
                    <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">{i.nome}</span>
                    {i.atalho && <kbd className="num shrink-0 text-[10px] font-medium whitespace-nowrap text-mu">{i.atalho}</kbd>}
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      <div className="flex-1" />

      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => navegar('atualizacoes')}
          aria-current={tela === 'atualizacoes' ? 'page' : undefined}
          title={recolhida ? nomeAtualizacoes : undefined}
          aria-label={recolhida ? nomeAtualizacoes : undefined}
          className={cx(
            'relative flex w-full cursor-pointer items-center gap-2 rounded-md border-0 text-sm',
            altura,
            recolhida ? 'justify-center' : 'px-2.5',
            tela === 'atualizacoes' ? 'bg-gold-bg font-semibold text-gold-tx' : 'bg-transparent font-medium text-tx hover:bg-bg'
          )}
        >
          <RefreshCw size={18} strokeWidth={1.8} aria-hidden />
          {!recolhida && <span className="min-w-0 flex-1 truncate text-left whitespace-nowrap">Atualizações</span>}
          {versaoNova && !recolhida && <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-semibold text-sobre-gold">nova</span>}
          {versaoNova && recolhida && <span aria-hidden className="absolute top-1.5 right-2 size-2 rounded-full bg-gold" />}
        </button>

        <button
          type="button"
          onClick={() => abrirAjuda()}
          aria-current={tela === 'ajuda' ? 'page' : undefined}
          title={recolhida ? 'Ajuda (F1)' : undefined}
          aria-label={recolhida ? 'Ajuda (F1)' : undefined}
          className={cx(
            'flex w-full cursor-pointer items-center gap-2 rounded-md border-0 text-sm',
            altura,
            recolhida ? 'justify-center' : 'px-2.5',
            tela === 'ajuda' ? 'bg-gold-bg font-semibold text-gold-tx' : 'bg-transparent font-medium text-tx hover:bg-bg'
          )}
        >
          <CircleHelp size={18} strokeWidth={1.8} aria-hidden />
          {!recolhida && (
            <>
              <span className="min-w-0 flex-1 text-left">Ajuda</span>
              <kbd className="num shrink-0 text-[10px] font-medium text-mu">F1</kbd>
            </>
          )}
        </button>
      </div>

      {!recolhida && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-bd bg-bg p-3">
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

      <div className={cx('flex gap-1.5', recolhida && 'flex-col')}>
        <button
          type="button"
          onClick={alternarTema}
          aria-label={escuro ? 'Mudar para o tema claro (Ctrl Shift L)' : 'Mudar para o tema escuro (Ctrl Shift L)'}
          className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-bd bg-transparent text-[13px] font-medium text-tx hover:bg-bg"
        >
          {escuro ? <Moon size={15} aria-hidden /> : <Sun size={15} aria-hidden />}
          {!recolhida && (escuro ? 'Tema escuro' : 'Tema claro')}
        </button>
        <button
          type="button"
          onClick={() => void salvarConfig({ barraRecolhida: !recolhida })}
          aria-label={recolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          className={cx('flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent text-mu hover:text-tx', recolhida ? 'w-full' : 'w-9')}
        >
          {recolhida ? <PanelLeftOpen size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
        </button>
      </div>
    </nav>
  )
}
