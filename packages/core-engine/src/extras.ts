// Matérias extras (desenho de 2026-12-26, seção 6): as que o edital não tem e a fatia do tempo que vai para elas.
// `meta.ts` também importa daqui: nada deste arquivo pode usar `blocosPorMateria` fora de função.
import { blocosPorMateria } from './meta'
import { fator, PARAMETROS_PADRAO, type Parametros } from './parametros'

/** % do tempo que vai para todas as extras juntas */
export const FATIA_EXTRAS = { min: 5, max: 50, passo: 5, padrao: 20 } as const
export const LIMITES_EXTRAS = { materias: 20, assuntos: 300, nomeMin: 2, nome: 80, assunto: 200 } as const

/** sem acento, minúsculas, espaços juntados */
export function chaveDoNome(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export type MateriaComFatia = { id: string; w: number; nivel: number; extra?: boolean }

/** Entre as extras o peso é igual: só o `fatorNivel` decide. */
const extrasDe = (ds: MateriaComFatia[]) => ds.filter((d) => d.extra).map((d) => ({ id: d.id, w: 1, nivel: d.nivel }))
const somar = (v: number[]) => v.reduce((a, x) => a + x, 0)

/** s(d) de todas, com a fórmula da seção 6 do desenho; na ordem recebida */
export function pesosComFatia(ds: MateriaComFatia[], fatia: number, p: Parametros = PARAMETROS_PADRAO): { id: string; s: number }[] {
  const sEdital = (d: MateriaComFatia) => d.w * fator(p, d.nivel)
  const edital = ds.filter((d) => !d.extra)
  // sem matéria do edital, a fatia não entra na conta
  const porFator = edital.length === 0 ? 1 : (somar(edital.map(sEdital)) * fatia) / (100 - fatia) / somar(extrasDe(ds).map((d) => fator(p, d.nivel)))
  return ds.map((d) => ({ id: d.id, s: d.extra ? porFator * fator(p, d.nivel) : sEdital(d) }))
}

/** blocos em dois passos: edital × extras, depois dentro de cada grupo */
export function dividirComFatia(n: number, ds: MateriaComFatia[], fatia: number, p: Parametros = PARAMETROS_PADRAO, maximo = Infinity): Record<string, number> {
  const edital = ds.filter((d) => !d.extra)
  const extras = extrasDe(ds)
  // cada grupo vai sem a marca de extra, e `blocosPorMateria` divide por s(d) até o máximo
  const dividir = (blocos: number, grupo: MateriaComFatia[]) => blocosPorMateria(blocos, grupo, undefined, p, maximo)
  if (extras.length === 0) return dividir(n, edital)
  if (edital.length === 0) return dividir(n, extras)

  const cabemNasExtras = maximo * extras.length
  const pedido = n >= 2 ? Math.min(n - 1, Math.max(1, Math.round((n * fatia) / 100))) : 0
  // o que não cabe nas extras fica no edital, e o que não cabe no edital vai para as extras
  const x = Math.min(cabemNasExtras, Math.max(pedido, n - maximo * edital.length))
  return { ...dividir(n - x, edital), ...dividir(x, extras) }
}
