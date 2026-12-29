// SPEC 6.41 — junta o que a janela Detalhes do cronograma mostra. A conta é do core-engine; aqui só se lê.
import { BLOCO_MIN, detalharCronograma, programadoDoCronograma, type ContaDetalhes, type ConteudoPlano, type ModoPlano } from '@pf/core-engine'
import type { Banco } from './conexao'
import { lerTempo } from './horarios'
import { lerPlanejamento, lerSemanaCompleta } from './planejamento'

export type DetalhesCronograma = ContaDetalhes & {
  modo: ModoPlano
  conteudo: ConteudoPlano
  /** início do planejamento; null sem planejamento criado */
  criadoEm: string | null
  inicio: string
  fim: string
  hoje: string
  blocoMin: number
  maxMateriasDia: number | null
  /** soma dos 7 dias */
  semanaMin: number
  horariosFixos: boolean
  /** só Por dia: minutos dos blocos, como no alto do Cronograma */
  programado: { feitoMin: number; totalMin: number } | null
  /** só no Ciclo */
  volta: { numero: number; feitoMin: number; totalMin: number; sessoesFeitas: number; sessoes: number; ordemDaPessoa: boolean } | null
}

const somar = <T>(xs: T[], f: (x: T) => number): number => xs.reduce((a, x) => a + f(x), 0)

export async function lerDetalhesCronograma(b: Banco, agora: string): Promise<DetalhesCronograma> {
  const s = await lerSemanaCompleta(b, agora)
  const plano = await lerPlanejamento(b, agora)
  const tempo = await lerTempo(b)
  const ciclo = s.ciclo
  const naBandeja = new Set(s.bandeja.map((i) => i.id))
  const blocos = [...s.itens, ...s.bandeja]
    .filter((i) => i.kind !== 'deepening' && i.disciplinaId !== null)
    .map((i) => ({ disciplinaId: i.disciplinaId!, minutos: i.duracaoMin, aParte: i.kind === 'reinforcement' || i.revisaoMarcada, naBandeja: naBandeja.has(i.id) }))
  const registros = b.raw
    .prepare('select discipline_id as disciplinaId, dia_estudo as dia, duration_min as minutos, source from study_sessions where dia_estudo >= ?')
    .all(s.semanaInicio) as { disciplinaId: string; dia: string; minutos: number; source: string }[]

  const conta = detalharCronograma({
    materias: plano.disciplinas,
    blocos,
    volta: ciclo ? ciclo.resumo.map((r) => ({ disciplinaId: r.disciplinaId, minutos: r.previstoMin })) : null,
    registros,
    inicio: s.semanaInicio,
    fim: s.fim,
    hoje: s.hoje
  })

  return {
    ...conta,
    modo: s.planejamento?.modo ?? plano.padrao.modo,
    conteudo: s.planejamento?.conteudo ?? plano.padrao.conteudo,
    criadoEm: s.planejamento?.inicio ?? null,
    inicio: s.semanaInicio,
    fim: s.fim,
    hoje: s.hoje,
    blocoMin: s.planejamento?.blocoMin ?? BLOCO_MIN,
    maxMateriasDia: s.planejamento?.maxMateriasDia ?? null,
    semanaMin: somar(tempo.minutos, (m) => m),
    horariosFixos: tempo.ativo,
    programado: ciclo ? null : programadoDoCronograma(s.itens),
    volta: ciclo
      ? {
          numero: ciclo.volta,
          feitoMin: somar(ciclo.resumo, (r) => r.feitoMin),
          totalMin: somar(ciclo.resumo, (r) => r.previstoMin),
          sessoesFeitas: ciclo.sequencia.filter((x) => x.status === 'feita').length,
          sessoes: ciclo.sequencia.length,
          ordemDaPessoa: ciclo.ordemGuardada === 'ligada'
        }
      : null
  }
}
