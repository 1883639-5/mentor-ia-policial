// A pasta de teste (só fora do instalador) por cima dos perfis embutidos em @pf/servicos.
import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ComplementoDoConcurso } from '@pf/core-engine'
import type { Edital } from '@pf/database'
import { complementoEmbutido, EDITAIS, lerComplemento, PERFIS } from '@pf/servicos'

/** O conteúdo de <pasta>/<nome>, ou undefined se não há pasta de teste ou arquivo. */
function lerDeTeste(pastaDeTeste: string | null, nome: string): unknown {
  if (!pastaDeTeste || app.isPackaged) return undefined
  const arquivo = join(pastaDeTeste, nome)
  return existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : undefined
}

/**
 * `pastaDeTeste` (--editais-teste=<pasta>): <pasta>/<id>.json vale como edital de um perfil que ainda não tem o seu.
 * É como o teste de fumaça consegue trocar de perfil.
 */
export function editaisDisponiveis(pastaDeTeste: string | null): Record<string, Edital> {
  const r: Record<string, Edital> = {}
  for (const { id } of PERFIS) {
    const edital = EDITAIS[id] ?? (lerDeTeste(pastaDeTeste, `${id}.json`) as Edital | undefined)
    if (edital) r[id] = edital
  }
  return r
}

/** `pastaDeTeste`: <pasta>/<id>.concurso.json vale no lugar do arquivo embutido. */
export function complementoDoPerfil(id: string, pastaDeTeste: string | null): ComplementoDoConcurso | null {
  const teste = lerDeTeste(pastaDeTeste, `${id}.concurso.json`)
  return teste === undefined ? complementoEmbutido(id) : lerComplemento(teste)
}
