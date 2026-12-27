// Perfis embutidos no app (data/perfis/<id>/). Um perfil sem edital.json existe, mas ainda não pode ser escolhido.
import { resumirConcurso, type ComplementoDoConcurso, type Dossie, type ResumoConcurso } from '@pf/core-engine'
import type { Edital, Perfil } from '@pf/database/web'
import { lerComplemento } from './concurso'

const perfis = import.meta.glob('../../../data/perfis/*/perfil.json', { eager: true, import: 'default' }) as Record<string, Perfil>
const editais = import.meta.glob('../../../data/perfis/*/edital.json', { eager: true, import: 'default' }) as Record<string, Edital>
const complementos = import.meta.glob('../../../data/perfis/*/concurso.json', { eager: true, import: 'default' }) as Record<string, unknown>

export const PERFIS: Perfil[] = Object.values(perfis).sort((a, b) => a.ordem - b.ordem)

/** Os editais embutidos, pelo id do perfil. */
export const EDITAIS: Record<string, Edital> = Object.fromEntries(
  PERFIS.flatMap((p) => {
    const edital = editais[`../../../data/perfis/${p.id}/edital.json`]
    return edital ? [[p.id, edital]] : []
  })
)

/**
 * Etapas, datas e observações do edital (concurso.json), todas com fonte. Perfil sem o arquivo não tem nada disso.
 * Um arquivo inválido (sem fonte, data que não existe) lança: melhor falhar alto do que mostrar dado sem origem.
 */
export function complementoEmbutido(id: string): ComplementoDoConcurso | null {
  const embutido = complementos[`../../../data/perfis/${id}/concurso.json`]
  return embutido === undefined ? null : lerComplemento(embutido)
}

/** O que a página Concurso mostra (SPEC 6.22). */
export function resumoDoConcurso(aberto: string | Perfil, edital: Edital | null, complemento: ComplementoDoConcurso | null, dossie: Dossie | null): ResumoConcurso {
  const perfil = typeof aberto === 'string' ? PERFIS.find((p) => p.id === aberto) : aberto
  if (!perfil) throw new Error('Perfil aberto não encontrado.')
  return resumirConcurso({ perfil, edital, complemento, dossie })
}
