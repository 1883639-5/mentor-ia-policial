// Onde cada tela fica no celular e no tablet (SPEC 4.18). Sem React.
import type { Recursos } from '../../shared/canais'
import type { Tela } from './estado'

export type ItemToque = { id: Tela | 'registrar'; nome: string }
type Toque = 'celular' | 'tablet'

const HOJE: ItemToque = { id: 'briefing', nome: 'Hoje' }
const CRONOGRAMA: ItemToque = { id: 'semana', nome: 'Cronograma' }
const PAINEIS: ItemToque = { id: 'paineis', nome: 'Painéis' }
const REGISTRAR: ItemToque = { id: 'registrar', nome: 'Registrar' }
const MAIS: ItemToque = { id: 'mais', nome: 'Mais' }

const BARRA: Record<Toque, ItemToque[]> = {
  celular: [HOJE, CRONOGRAMA, REGISTRAR, PAINEIS, MAIS],
  tablet: [HOJE, CRONOGRAMA, { id: 'foco', nome: 'Cronômetro' }, { id: 'arena', nome: 'Cards' }, PAINEIS, REGISTRAR, MAIS]
}

/** A barra do pé (celular) ou o trilho do lado (tablet). */
export const itensDaBarra = (f: Toque): ItemToque[] => BARRA[f]

/** As outras telas, listadas em Mais; o que já está na barra ou no trilho fica de fora. A bateria abre por Registrar. */
export function itensDoMais(f: Toque, r: Recursos): { id: Tela; nome: string }[] {
  const todas: { id: Tela; nome: string }[] = [
    { id: 'arena', nome: 'Arena de flashcards' },
    { id: 'foco', nome: 'Cronômetro' },
    { id: 'simulados', nome: 'Simulados' },
    { id: 'caderno', nome: 'Caderno de erros' },
    { id: 'historico', nome: 'Histórico' },
    { id: 'conquistas', nome: 'Conquistas' },
    ...(r.colegas ? [{ id: 'colegas' as const, nome: 'Colegas' }] : []),
    { id: 'materiais', nome: r.materiais ? 'Materiais' : 'Bizus' },
    { id: 'edital', nome: 'Edital' },
    { id: 'concurso', nome: 'Concurso' },
    ...(r.administracao ? [{ id: 'administracao' as const, nome: 'Administração' }] : []),
    { id: 'config', nome: 'Configurações' },
    { id: 'perfil', nome: 'Seu perfil' },
    { id: 'atualizacoes', nome: 'Atualizações' },
    { id: 'ajuda', nome: 'Ajuda' }
  ]
  return todas.filter((i) => !BARRA[f].some((b) => b.id === i.id))
}

/** O item aceso: uma tela que está no Mais acende Mais; a avaliação é de Painéis, e a bateria, de Registrar. */
export function itemAceso(tela: Tela, f: Toque): ItemToque['id'] {
  if (tela === 'avaliacao') return 'paineis'
  if (tela === 'bateria') return 'registrar'
  return BARRA[f].some((i) => i.id === tela) ? tela : 'mais'
}
