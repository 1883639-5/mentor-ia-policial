import type { ApiPf, Resposta } from '../../shared/canais'

declare global {
  interface Window {
    pf: ApiPf
  }
}

type Metodo = { [K in keyof ApiPf]-?: ApiPf[K] extends (...a: never[]) => Promise<Resposta<unknown>> ? K : never }[keyof ApiPf]
type Valor<K extends Metodo> = Awaited<ReturnType<ApiPf[K]>> extends Resposta<infer T> ? T : never

/** Chama o main e devolve o valor, ou lança Error com a mensagem em português. */
export async function pf<K extends Metodo>(metodo: K, ...args: Parameters<ApiPf[K]>): Promise<Valor<K>> {
  const f = window.pf[metodo] as (...a: unknown[]) => Promise<Resposta<Valor<K>>>
  const r = await f(...args)
  if (!r.ok) throw new Error(r.erro)
  return r.valor
}
