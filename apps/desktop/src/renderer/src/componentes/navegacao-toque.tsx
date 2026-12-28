// Navegação do celular (barra no pé) e do tablet (trilho do lado), e a folha "O que registrar?" (SPEC 4.18; prévia celular, 1, 3 e 8).
import { BarChart3, CalendarDays, Layers, Menu, Plus, Sunrise, Timer, type LucideIcon } from 'lucide-react'
import { useColegas } from '../colegas'
import { nomeComRecados } from '../colegas-textos'
import { useEstado } from '../estado'
import { itemAceso, itensDaBarra, type ItemToque } from '../itens-toque'
import { Modal } from './modal'
import { Botao, cx } from './ui'

const ICONES: Partial<Record<ItemToque['id'], LucideIcon>> = { briefing: Sunrise, semana: CalendarDays, foco: Timer, arena: Layers, paineis: BarChart3, registrar: Plus, mais: Menu }

function Item({ item, aceso, onRegistrar, className, cores, caixa }: { item: ItemToque; aceso: boolean; onRegistrar(): void; className: string; cores: string; caixa?: string }) {
  const { navegar } = useEstado()
  const Icone = ICONES[item.id]!
  const recados = useColegas()?.novos ?? 0
  const novos = item.id === 'mais' ? recados : 0
  return (
    <button
      type="button"
      aria-current={aceso ? 'page' : undefined}
      aria-label={novos ? nomeComRecados(item.nome, novos) : undefined}
      aria-haspopup={item.id === 'registrar' ? 'dialog' : undefined}
      onClick={() => (item.id === 'registrar' ? onRegistrar() : navegar(item.id))}
      className={cx('flex cursor-pointer flex-col items-center justify-center gap-1 border-0 text-[11px] leading-none', className, cores)}
    >
      <span className={cx('relative flex h-6 w-10 items-center justify-center rounded', caixa)}>
        <Icone size={19} strokeWidth={1.8} aria-hidden />
        {novos > 0 && <span className="num absolute -top-1 right-0 rounded bg-gold px-1 text-[11px] leading-4 font-semibold text-sobre-gold ring-1 ring-sf">{novos}</span>}
      </span>
      {item.nome}
    </button>
  )
}

export function BarraInferior({ onRegistrar }: { onRegistrar(): void }) {
  const { tela } = useEstado()
  const aceso = itemAceso(tela, 'celular')
  return (
    <nav aria-label="Navegação principal" className="flex h-[calc(64px+env(safe-area-inset-bottom))] shrink-0 items-stretch border-t border-bd bg-sf pb-[env(safe-area-inset-bottom)]">
      {itensDaBarra('celular').map((i) => (
        <Item
          key={i.id}
          item={i}
          aceso={aceso === i.id}
          onRegistrar={onRegistrar}
          className="min-w-0 flex-1 bg-transparent"
          cores={aceso === i.id ? 'font-semibold text-gold-tx' : 'text-mu'}
          {...(i.id === 'registrar' ? { caixa: 'bg-gold text-sobre-gold' } : {})}
        />
      ))}
    </nav>
  )
}

export function Trilho({ onRegistrar }: { onRegistrar(): void }) {
  const { tela } = useEstado()
  const aceso = itemAceso(tela, 'tablet')
  return (
    <nav aria-label="Navegação principal" className="flex w-[72px] shrink-0 flex-col overflow-y-auto border-r border-bd bg-sf py-1 [scrollbar-width:none] *:shrink-0">
      {itensDaBarra('tablet').map((i) => (
        <Item key={i.id} item={i} aceso={aceso === i.id} onRegistrar={onRegistrar} className="h-[52px] w-full" cores={aceso === i.id ? 'bg-gold font-semibold text-sobre-gold' : 'bg-transparent text-mu'} />
      ))}
    </nav>
  )
}

/** Os três caminhos de registro. Quem abre guarda o estado fora da barra: girar o aparelho troca a barra pelo trilho. */
export function FolhaRegistrar({ onFechar, onTempo }: { onFechar(): void; onTempo(): void }) {
  const { navegar } = useEstado()
  const ir = (tela: 'bateria' | 'simulados') => () => (navegar(tela), onFechar())
  return (
    <Modal titulo="O que registrar?" onFechar={onFechar} largura={420} folha>
      <div className="flex flex-col gap-2">
        <Botao tamanho="lg" variante="primario" onClick={ir('bateria')}>
          Bateria de questões
        </Botao>
        <Botao tamanho="lg" onClick={onTempo}>
          Tempo de estudo
        </Botao>
        <Botao tamanho="lg" onClick={ir('simulados')}>
          Placar de simulado
        </Botao>
      </div>
    </Modal>
  )
}
