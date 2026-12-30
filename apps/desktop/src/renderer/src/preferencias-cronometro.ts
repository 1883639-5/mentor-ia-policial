// Modo, mostrador, tempos e som do cronômetro neste aparelho (SPEC 4.3), sem React, para testar.
import type { ModoCronometro } from '@pf/core-engine'

export type Mostrador = 'circulo' | 'ponteiros' | 'digital' | 'placas' | 'animacao'
export type PreferenciasCronometro = {
  modo: ModoCronometro
  mostrador: Mostrador
  alvoMin: number | null
  tempoMin: number
  estudoMin: number
  descansoMin: number
  som: boolean
  /** 6.44: a animação escolhida em cada concurso */
  cenas: Record<string, string>
  /** 6.44: a luz da animação; `app` segue o tema do app */
  cenaTema: 'app' | 'dia' | 'noite'
}

export const MODOS: ModoCronometro[] = ['livre', 'regressivo', 'pomodoro']
export const MOSTRADORES: Mostrador[] = ['circulo', 'ponteiros', 'digital', 'placas', 'animacao']
export const PREFERENCIAS_PADRAO: PreferenciasCronometro = { modo: 'livre', mostrador: 'circulo', alvoMin: 60, tempoMin: 60, estudoMin: 25, descansoMin: 5, som: true, cenas: {}, cenaTema: 'app' }

export type CampoDeMinutos = 'alvoMin' | 'tempoMin' | 'estudoMin' | 'descansoMin'
export const LIMITES: Record<CampoDeMinutos, [number, number]> = { alvoMin: [5, 240], tempoMin: [5, 240], estudoMin: [5, 120], descansoMin: [1, 60] }

const dentro = (v: unknown, campo: CampoDeMinutos): boolean => Number.isInteger(v) && (v as number) >= LIMITES[campo][0] && (v as number) <= LIMITES[campo][1]

const lerCenas = (v: unknown): Record<string, string> => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((par): par is [string, string] => typeof par[1] === 'string')) : {})

/** Campo ausente, fora do limite ou de outro formato volta ao padrão. */
export function lerPreferencias(salvo: string | null): PreferenciasCronometro {
  let v: Partial<Record<keyof PreferenciasCronometro, unknown>> = {}
  try {
    v = (JSON.parse(salvo ?? '{}') as typeof v | null) ?? {}
  } catch {
    // texto quebrado: tudo no padrão
  }
  const minutos = (campo: Exclude<CampoDeMinutos, 'alvoMin'>): number => (dentro(v[campo], campo) ? (v[campo] as number) : PREFERENCIAS_PADRAO[campo])
  return {
    modo: MODOS.find((m) => m === v.modo) ?? PREFERENCIAS_PADRAO.modo,
    mostrador: MOSTRADORES.find((m) => m === v.mostrador) ?? PREFERENCIAS_PADRAO.mostrador,
    alvoMin: v.alvoMin === null || dentro(v.alvoMin, 'alvoMin') ? (v.alvoMin as number | null) : PREFERENCIAS_PADRAO.alvoMin,
    tempoMin: minutos('tempoMin'),
    estudoMin: minutos('estudoMin'),
    descansoMin: minutos('descansoMin'),
    som: typeof v.som === 'boolean' ? v.som : PREFERENCIAS_PADRAO.som,
    cenas: lerCenas(v.cenas),
    cenaTema: v.cenaTema === 'dia' || v.cenaTema === 'noite' ? v.cenaTema : 'app'
  }
}

/** O que ficou no campo quando a pessoa sai dele: cortado nos limites; vazio só vale no alvo. */
export function minutosDoCampo(texto: string, campo: CampoDeMinutos, anterior: number | null): number | null {
  if (texto.trim() === '') return campo === 'alvoMin' ? null : anterior
  const n = Math.round(Number(texto.replace(',', '.')))
  if (!Number.isFinite(n)) return anterior
  const [min, max] = LIMITES[campo]
  return Math.min(max, Math.max(min, n))
}
