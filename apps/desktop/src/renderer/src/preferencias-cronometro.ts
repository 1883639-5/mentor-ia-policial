// Modo, mostrador, tempos e som do cronômetro neste aparelho (SPEC 4.3), sem React, para testar.
import type { ModoCronometro } from '@pf/core-engine'

export type Mostrador = 'circulo' | 'ponteiros' | 'digital' | 'placas' | 'animacao' | 'bits'
export type PreferenciasCronometro = {
  modo: ModoCronometro
  mostrador: Mostrador
  alvoMin: number | null
  tempoMin: number
  estudoMin: number
  descansoMin: number
  /** 6.45: meta de questões do estudo; null = sem meta */
  metaQuestoes: number | null
  som: boolean
  /** 6.44: a animação escolhida em cada concurso */
  cenas: Record<string, string>
  /** 6.44 e 6.47: a luz da animação e dos bits; `app` segue o tema do app */
  cenaTema: 'app' | 'dia' | 'noite'
}

export const MODOS: ModoCronometro[] = ['livre', 'regressivo', 'pomodoro']
export const MOSTRADORES: Mostrador[] = ['circulo', 'ponteiros', 'digital', 'placas', 'animacao', 'bits']
export const PREFERENCIAS_PADRAO: PreferenciasCronometro = { modo: 'livre', mostrador: 'circulo', alvoMin: 60, tempoMin: 60, estudoMin: 25, descansoMin: 5, metaQuestoes: null, som: true, cenas: {}, cenaTema: 'app' }

export type CampoDeNumero = 'alvoMin' | 'tempoMin' | 'estudoMin' | 'descansoMin' | 'metaQuestoes'
/** Os campos em que o vazio quer dizer livre. */
type CampoLivre = 'alvoMin' | 'metaQuestoes'
export const LIMITES: Record<CampoDeNumero, [number, number]> = { alvoMin: [5, 240], tempoMin: [5, 240], estudoMin: [5, 120], descansoMin: [1, 60], metaQuestoes: [1, 500] }

const dentro = (v: unknown, campo: CampoDeNumero): boolean => Number.isInteger(v) && (v as number) >= LIMITES[campo][0] && (v as number) <= LIMITES[campo][1]

const lerCenas = (v: unknown): Record<string, string> => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((par): par is [string, string] => typeof par[1] === 'string')) : {})

/** Campo ausente, fora do limite ou de outro formato volta ao padrão. */
export function lerPreferencias(salvo: string | null): PreferenciasCronometro {
  let v: Partial<Record<keyof PreferenciasCronometro, unknown>> = {}
  try {
    v = (JSON.parse(salvo ?? '{}') as typeof v | null) ?? {}
  } catch {
    // texto quebrado: tudo no padrão
  }
  const minutos = (campo: Exclude<CampoDeNumero, CampoLivre>): number => (dentro(v[campo], campo) ? (v[campo] as number) : PREFERENCIAS_PADRAO[campo])
  return {
    modo: MODOS.find((m) => m === v.modo) ?? PREFERENCIAS_PADRAO.modo,
    mostrador: MOSTRADORES.find((m) => m === v.mostrador) ?? PREFERENCIAS_PADRAO.mostrador,
    alvoMin: v.alvoMin === null || dentro(v.alvoMin, 'alvoMin') ? (v.alvoMin as number | null) : PREFERENCIAS_PADRAO.alvoMin,
    tempoMin: minutos('tempoMin'),
    estudoMin: minutos('estudoMin'),
    descansoMin: minutos('descansoMin'),
    metaQuestoes: dentro(v.metaQuestoes, 'metaQuestoes') ? (v.metaQuestoes as number) : null,
    som: typeof v.som === 'boolean' ? v.som : PREFERENCIAS_PADRAO.som,
    cenas: lerCenas(v.cenas),
    cenaTema: v.cenaTema === 'dia' || v.cenaTema === 'noite' ? v.cenaTema : 'app'
  }
}

/** O que ficou no campo quando a pessoa sai dele: cortado nos limites; vazio só vale no alvo e na meta de questões. */
export function minutosDoCampo(texto: string, campo: CampoDeNumero, anterior: number | null): number | null {
  if (texto.trim() === '') return campo === 'alvoMin' || campo === 'metaQuestoes' ? null : anterior
  const n = Math.round(Number(texto.replace(',', '.')))
  if (!Number.isFinite(n)) return anterior
  const [min, max] = LIMITES[campo]
  return Math.min(max, Math.max(min, n))
}
