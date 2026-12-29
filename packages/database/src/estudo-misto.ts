// SPEC 6.42 — estudo misto: um lançamento que grava Teoria (tempo) e Questões (tempo e placar).
import type { ResultadoBateria } from '@pf/core-engine'
import type { Banco } from './conexao'
import { prepararBateria, prepararTempo, validarDuracao, type EntradaBateria } from './repositorios'

/** `duracaoMin` é o tempo em questões; `tipo` é ignorado. */
export type EntradaEstudoMisto = EntradaBateria & { teoriaMin: number }

export async function registrarEstudoMisto(b: Banco, e: EntradaEstudoMisto, agora: string): Promise<{ id: string; teoriaId: string; resultado: ResultadoBateria }> {
  const { teoriaMin, anotacao, revisoes, ...base } = e
  if (!(teoriaMin >= 1) || !(e.duracaoMin >= 1)) throw new Error('Teoria e questões precisam de 1 min ou mais cada.')
  const total = teoriaMin + e.duracaoMin
  validarDuracao(total)
  const iniciadaEm = e.iniciadaEm ?? new Date(Date.parse(agora) - total * 60_000).toISOString()
  const source = e.source ?? 'manual'
  const teoria = prepararTempo(b, { disciplinaId: e.disciplinaId, topicoId: e.topicoId, duracaoMin: teoriaMin, iniciadaEm, source, tipo: 'teoria', anotacao }, agora)
  const questoes = await prepararBateria(b, { ...base, iniciadaEm, source, tipo: 'questoes', revisoes }, agora)
  await b.transacao(async () => {
    await teoria.gravar()
    await questoes.gravar()
  })
  return { id: questoes.id, teoriaId: teoria.id, resultado: questoes.resultado }
}
