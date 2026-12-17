// SPEC 6.3 — Detector de Falso Domínio (rebaixamento e recuperação do nível efetivo).
import type { Parametros } from './parametros'
import { reguaDeDominio, type Formato } from './formato'

/** Bateria de uma disciplina. A lista chega da mais recente para a mais antiga. Sem formato, Certo ou Errado (6.21). */
export type BateriaFD = { id: string; N: number; certas: number; erradas: number; reviseiAntes: boolean; formato?: Formato }

export type EntradaFD = {
  nivelDeclarado: number | null
  nivelEfetivo: number | null
  baterias: BateriaFD[]
  /** Baterias que motivaram a última mudança de nível da disciplina (para não disparar duas vezes). */
  ultimoGatilho?: string[]
}

/** `limite`: a régua de domínio usada (fração), para a tela dizer o que falta para recuperar (6.21). */
export type DecisaoFD = { tipo: 'rebaixar' | 'recuperar'; de: number; para: number; sessoes: string[]; motivo: string; limite: number }

const pct = (x: number) => `${Math.round(x * 100)}%`
const lista = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)
const mesmas = (a: string[], b: string[] | undefined) => !!b && a.length === b.length && [...a].sort().join() === [...b].sort().join()

export function avaliarFalsoDominio(e: EntradaFD, p: Parametros): DecisaoFD | null {
  const declarado = e.nivelDeclarado
  const efetivo = e.nivelEfetivo ?? declarado
  if (declarado == null || efetivo == null) return null
  // 6.21: cada bateria no desempenho e na régua de domínio do seu formato (Certo ou Errado: líquido e 70%).
  const validas = e.baterias
    .filter((b) => b.N >= p.nMinBateria)
    .map((b) => ({ ...b, AL: (b.formato === 'me' ? b.certas : b.certas - b.erradas) / b.N, limite: reguaDeDominio(b.formato, p) }))
  const limite = validas[0]?.limite ?? p.reguaFalsoDominio

  // Gatilho: declarado 3 ou 4 e as duas válidas mais recentes sem revisão e abaixo da régua.
  const duas = validas.slice(0, 2)
  if (declarado >= 3 && duas.length === 2 && duas.every((b) => !b.reviseiAntes && b.AL < b.limite) && efetivo > 1) {
    const sessoes = duas.map((b) => b.id)
    if (mesmas(sessoes, e.ultimoGatilho)) return null
    return {
      tipo: 'rebaixar',
      de: efetivo,
      para: Math.max(1, efetivo - 1),
      sessoes,
      limite,
      motivo: `Falso domínio: duas baterias seguidas abaixo de ${pct(limite)} sem revisar antes (${lista(duas.map((b) => pct(b.AL)))}).`
    }
  }

  // Recuperação: as três válidas mais recentes com AL ≥ régua, até o declarado.
  const tres = validas.slice(0, 3)
  if (efetivo < declarado && tres.length === 3 && tres.every((b) => b.AL >= b.limite - 1e-9)) {
    const sessoes = tres.map((b) => b.id)
    if (mesmas(sessoes, e.ultimoGatilho)) return null
    return {
      tipo: 'recuperar',
      de: efetivo,
      para: Math.min(declarado, efetivo + 1),
      sessoes,
      limite,
      motivo: `Recuperação: três baterias seguidas com ${pct(limite)} ou mais (${lista(tres.map((b) => pct(b.AL)))}).`
    }
  }
  return null
}

export type ItemDoDia = { id: string; data: string; kind: 'activity' | 'reinforcement' | 'deepening'; disciplinaId: string | null; status: string; duracaoMin: number }

/**
 * 6.3 passo 3: onde entra o Mapeamento do Falso Domínio, de hoje até domingo.
 * 1) primeiro dia em que cabe, contando aprofundamentos pendentes como espaço livre (eles vão para a bandeja);
 * 2) senão, no lugar do primeiro bloco pendente da mesma disciplina (o bloco vai para a bandeja);
 * 3) senão, null (fica na bandeja).
 */
export function lugarDoMapeamento(
  dias: { data: string; disponivel: number; agendado: number }[],
  itens: ItemDoDia[],
  o: { hoje: string; disciplinaId: string; duracaoMin: number }
): { data: string; liberar: string[] } | null {
  for (const d of dias.filter((x) => x.data >= o.hoje)) {
    let livre = d.disponivel - d.agendado
    const liberar: string[] = []
    for (const a of itens.filter((x) => x.data === d.data && x.kind === 'deepening' && x.status === 'pendente')) {
      if (livre >= o.duracaoMin) break
      livre += a.duracaoMin
      liberar.push(a.id)
    }
    if (livre >= o.duracaoMin) return { data: d.data, liberar }
  }
  const bloco = itens
    .filter((x) => x.data >= o.hoje && x.kind === 'activity' && x.status === 'pendente' && x.disciplinaId === o.disciplinaId && x.duracaoMin >= o.duracaoMin)
    .sort((a, b) => a.data.localeCompare(b.data))[0]
  return bloco ? { data: bloco.data, liberar: [bloco.id] } : null
}
