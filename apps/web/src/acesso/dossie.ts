// O dossiê publicado pelo administrador, da nuvem para o banco do concurso aberto (desenho da etapa 2, 5.1).
import type { Ponte } from '../ponte'
import type { Nuvem } from './nuvem'

/** Nunca rejeita: sem resposta da nuvem, vale o que já está guardado. */
export async function sincronizarDossie(nuvem: Pick<Nuvem, 'dossie'>, ponte: Pick<Ponte, 'api' | 'entregarDossie'>): Promise<void> {
  try {
    const perfis = await ponte.api.perfisLer()
    // o app pode não estar aberto nesta aba: a próxima abertura sincroniza
    if (!perfis.ok) return
    const { ativo } = perfis.valor
    await ponte.entregarDossie(ativo, await nuvem.dossie(ativo))
  } catch (e) {
    console.error(e)
  }
}

/** Termina junto com o trabalho ou no prazo, o que vier primeiro. O trabalho continua em segundo plano. */
export function esperarNoMaximo(trabalho: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout>
  return Promise.race([trabalho, new Promise<void>((ok) => (timer = setTimeout(ok, ms)))]).finally(() => clearTimeout(timer))
}
