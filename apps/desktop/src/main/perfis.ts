// Perfis embutidos no app (data/perfis/<id>/). Um perfil sem edital.json existe, mas ainda não pode ser escolhido.
import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ComplementoDoConcurso } from '@pf/core-engine'
import type { Edital, Perfil } from '@pf/database'
import { lerComplemento } from '../shared/concurso'

const perfis = import.meta.glob('../../../../data/perfis/*/perfil.json', { eager: true, import: 'default' }) as Record<string, Perfil>
const editais = import.meta.glob('../../../../data/perfis/*/edital.json', { eager: true, import: 'default' }) as Record<string, Edital>

const complementos = import.meta.glob('../../../../data/perfis/*/concurso.json', { eager: true, import: 'default' }) as Record<string, unknown>

export const PERFIS: Perfil[] = Object.values(perfis).sort((a, b) => a.ordem - b.ordem)

/**
 * `pastaDeTeste` (--editais-teste=<pasta>, só fora do instalador): <pasta>/<id>.json vale como edital de um perfil
 * que ainda não tem o seu. É como o teste de fumaça consegue trocar de perfil.
 */
export function editaisDisponiveis(pastaDeTeste: string | null): Record<string, Edital> {
  const r: Record<string, Edital> = {}
  for (const p of PERFIS) {
    const embutido = editais[`../../../../data/perfis/${p.id}/edital.json`]
    const teste = pastaDeTeste && !app.isPackaged ? join(pastaDeTeste, `${p.id}.json`) : null
    if (embutido) r[p.id] = embutido
    else if (teste && existsSync(teste)) r[p.id] = JSON.parse(readFileSync(teste, 'utf8')) as Edital
  }
  return r
}

/**
 * Etapas, datas e observações do edital (concurso.json), todas com fonte. Perfil sem o arquivo não tem nada disso.
 * `pastaDeTeste` (só fora do instalador): <pasta>/<id>.concurso.json faz o papel do arquivo embutido, como nos editais.
 * Um arquivo inválido (sem fonte, data que não existe) lança: melhor falhar alto do que mostrar dado sem origem.
 */
export function complementoDoPerfil(id: string, pastaDeTeste: string | null): ComplementoDoConcurso | null {
  const embutido = complementos[`../../../../data/perfis/${id}/concurso.json`]
  const teste = pastaDeTeste && !app.isPackaged ? join(pastaDeTeste, `${id}.concurso.json`) : null
  if (teste && existsSync(teste)) return lerComplemento(JSON.parse(readFileSync(teste, 'utf8')))
  return embutido === undefined ? null : lerComplemento(embutido)
}
