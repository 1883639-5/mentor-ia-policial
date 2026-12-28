// SPEC 6.24 — trilhas, divisas e patentes.

export const TRILHAS = [
  { id: 'constancia', nome: 'Constância', unidade: 'dias seguidos', marcas: [3, 7, 15, 30, 60] },
  { id: 'horas', nome: 'Horas', unidade: 'horas de estudo', marcas: [20, 60, 150, 300, 600] },
  { id: 'questoes', nome: 'Questões', unidade: 'questões', marcas: [100, 500, 1500, 4000, 10000] },
  { id: 'pontaria', nome: 'Pontaria', unidade: 'baterias na régua', marcas: [5, 20, 50, 120, 250] },
  { id: 'edital', nome: 'Edital', unidade: 'tópicos concluídos', marcas: [10, 30, 70, 120, 200] },
  { id: 'reforcos', nome: 'Reforços', unidade: 'reforços no prazo', marcas: [3, 10, 25, 60, 120] },
  { id: 'arena', nome: 'Arena', unidade: 'cards revisados', marcas: [100, 500, 1500, 4000, 10000] },
  { id: 'simulados', nome: 'Simulados', unidade: 'simulados', marcas: [1, 3, 6, 12, 20] }
] as const
export type IdTrilha = (typeof TRILHAS)[number]['id']
export type Totais = Record<IdTrilha, number>

export const PATENTES = [
  { nome: 'Novato', divisas: 0 },
  { nome: 'Vigia', divisas: 3 },
  { nome: 'Sentinela', divisas: 7 },
  { nome: 'Batedor', divisas: 11 },
  { nome: 'Rastreador', divisas: 18 },
  { nome: 'Veterano', divisas: 26 },
  { nome: 'Guardião', divisas: 35 }
] as const
export const DIVISAS_NO_TOTAL = TRILHAS.length * 5

/** "questoes:3" = nível 3 da trilha Questões */
export type ChaveDivisa = `${IdTrilha}:${number}`
export const chaveDivisa = (t: IdTrilha, nivel: number): ChaveDivisa => `${t}:${nivel}`

export function lerChaveDivisa(chave: string): { trilha: (typeof TRILHAS)[number]; nivel: number } | null {
  const [id, n] = chave.split(':')
  const trilha = TRILHAS.find((t) => t.id === id)
  const nivel = Number(n)
  return trilha && nivel >= 1 && nivel <= 5 ? { trilha, nivel } : null
}

/** Divisas que os totais alcançam e ainda não estão gravadas. */
export function divisasNovas(totais: Totais, gravadas: readonly string[]): ChaveDivisa[] {
  const tem = new Set(gravadas)
  return TRILHAS.flatMap((t) => t.marcas.map((m, i) => ({ m, chave: chaveDivisa(t.id, i + 1) })).filter((x) => totais[t.id] >= x.m && !tem.has(x.chave)).map((x) => x.chave))
}

export function patenteDe(divisas: number): { indice: number; nome: string; proxima: string | null; faltam: number } {
  let indice = 0
  PATENTES.forEach((p, i) => divisas >= p.divisas && (indice = i))
  const prox = PATENTES[indice + 1]
  return { indice, nome: PATENTES[indice]!.nome, proxima: prox?.nome ?? null, faltam: prox ? prox.divisas - divisas : 0 }
}

export type TrilhaVisao = { id: IdTrilha; nome: string; unidade: string; marcas: readonly number[]; valor: number; nivel: number; proximo: number | null; falta: number; fracao: number }
export type ResumoConquistas = { divisas: number; patente: ReturnType<typeof patenteDe>; trilhas: TrilhaVisao[]; maisPerto: TrilhaVisao | null }

/** Divisa gravada não se perde: o nível é o maior entre o dos totais e o gravado. */
export function resumoConquistas(totais: Totais, gravadas: readonly string[]): ResumoConquistas {
  const trilhas = TRILHAS.map((t): TrilhaVisao => {
    const valor = totais[t.id]
    const gravado = Math.max(0, ...gravadas.map(lerChaveDivisa).filter((c) => c?.trilha.id === t.id).map((c) => c!.nivel))
    const nivel = Math.max(gravado, t.marcas.filter((m) => valor >= m).length)
    const proximo = t.marcas[nivel] ?? null
    return { id: t.id, nome: t.nome, unidade: t.unidade, marcas: t.marcas, valor, nivel, proximo, falta: proximo === null ? 0 : proximo - valor, fracao: proximo === null ? 1 : valor / proximo }
  })
  const divisas = trilhas.reduce((s, t) => s + t.nivel, 0)
  const maisPerto = trilhas.filter((t) => t.proximo !== null).sort((a, b) => b.fracao - a.fracao)[0] ?? null
  return { divisas, patente: patenteDe(divisas), trilhas, maisPerto }
}

/** Os desenhos da foto do perfil (SPEC 4.15). */
export const BICHOS_AVATAR = ['pastor', 'onca', 'lobo', 'harpia', 'capivara', 'caramelo', 'mico', 'tucano', 'jacare', 'preguica'] as const
export type BichoAvatar = (typeof BICHOS_AVATAR)[number]
