// SPEC 6.41 — o que a janela Detalhes do cronograma escreve. Sem React.
import { datasEntre, somarDias } from '@pf/core-engine'
import type { DetalhesCronograma } from '../../shared/canais'
import { diaMes } from './calendario'
import { duracaoCurta, horas } from './formato'

export function modeloDe(d: Pick<DetalhesCronograma, 'modo' | 'conteudo'>): { titulo: string; explica: string } {
  const ciclo = d.modo === 'ciclo'
  const livre = d.conteudo === 'livre'
  const titulo = `${ciclo ? 'Ciclo' : 'Por dia'} · ${livre ? 'Livre' : 'O Mentor escolhe'}`
  if (ciclo)
    return { titulo, explica: `As matérias giram em sequência, sem dia marcado. ${livre ? 'O app reserva o tempo de cada uma, e você decide o assunto.' : 'O Mentor escolhe o assunto de cada sessão.'}` }
  return { titulo, explica: `Os blocos ficam em dias marcados. ${livre ? 'O app reserva o tempo de cada matéria, e você decide o assunto.' : 'O Mentor escolhe o assunto de cada um.'}` }
}

export type Caixa = { rotulo: string; valor: string; sub: string | null; /** 0 a 100 */ barra?: number }

const porcento = (feito: number, total: number): number => (total ? Math.min(100, Math.round((feito / total) * 100)) : 0)

const comBarra = (rotulo: string, feito: number, total: number, sub: string): Caixa => {
  const pct = porcento(feito, total)
  return { rotulo, valor: `${pct}%`, sub, barra: pct }
}

const faltam = (dias: number): string => (dias === 0 ? 'termina hoje' : dias === 1 ? 'falta 1 dia para o fim' : `faltam ${dias} dias para o fim`)

export function caixasDe(d: DetalhesCronograma): Caixa[] {
  const v = d.volta
  const feito = v
    ? comBarra(`Volta ${v.numero}`, v.feitoMin, v.totalMin, `${horas(v.feitoMin)} de ${horas(v.totalMin)} · ${v.sessoesFeitas} de ${v.sessoes} ${v.sessoes === 1 ? 'sessão' : 'sessões'}`)
    : comBarra('Programado já feito', d.programado?.feitoMin ?? 0, d.programado?.totalMin ?? 0, `${horas(d.programado?.feitoMin ?? 0)} de ${horas(d.programado?.totalMin ?? 0)}`)
  return [
    { rotulo: 'Tempo estudado', valor: horas(d.estudadoMin), sub: d.mediaMin === null ? null : `média de ${horas(d.mediaMin)} por dia estudado` },
    feito,
    { rotulo: 'Dias com estudo', valor: `${d.diasComEstudo} de ${d.diasPassados}`, sub: faltam(d.diasRestantes) }
  ]
}

const comAno = (data: string): string => `${diaMes(data)}/${data.slice(0, 4)}`

export function fatosDe(d: DetalhesCronograma): [string, string][] {
  const total = datasEntre(d.inicio, d.fim).length
  return [
    ['Período', `${diaMes(d.inicio)} a ${diaMes(d.fim)} · ${total} dias`],
    ['Hoje', `dia ${d.diasPassados} de ${total}`],
    ...(d.criadoEm ? [['Criado em', comAno(d.criadoEm)] as [string, string]] : []),
    ['Próximo cronograma', diaMes(somarDias(d.fim, 1))],
    ['Blocos', duracaoCurta(d.blocoMin)],
    ['Matérias por dia', d.maxMateriasDia ? `até ${d.maxMateriasDia}` : 'sem limite'],
    ['Tempo disponível', `${horas(d.semanaMin)} por semana`],
    d.volta ? ['Ordem da volta', d.volta.ordemDaPessoa ? 'a sua' : 'a do Mentor'] : ['Horários', d.horariosFixos ? 'fixos' : 'quantidade por dia']
  ]
}

/** A linha abaixo da tabela; null sem nada a dizer. */
export function foraDaTabela(d: Pick<DetalhesCronograma, 'aParteMin' | 'bandejaMin'>): string | null {
  const frases = [
    d.aParteMin > 0 ? `Reforços e revisões marcadas somam ${horas(d.aParteMin)} e ficam fora da proporção.` : null,
    d.bandejaMin > 0 ? `Na bandeja, sem dia: ${horas(d.bandejaMin)}.` : null
  ].filter((f) => f !== null)
  return frases.length ? frases.join(' ') : null
}
