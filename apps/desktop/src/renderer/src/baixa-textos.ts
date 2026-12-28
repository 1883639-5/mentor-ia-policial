// SPEC 6.38 — o que a tela diz depois da baixa automática, sem React, para testar.
import { somarDias } from '@pf/core-engine'
import type { Baixa } from '../../shared/canais'
import { horas } from './formato'

/** "Português: 1h registrada." */
export function tempoRegistrado(disciplina: string, min: number): string {
  const fim = min === 1 ? 'registrado' : min < 60 ? 'registrados' : min === 60 ? 'registrada' : 'registradas'
  return `${disciplina}: ${horas(min)} ${fim}.`
}

export function textoDaBaixa({ blocos }: Baixa, hoje: string): string {
  const primeiro = blocos[0]!
  const { data } = primeiro
  const daVolta = data === null
  const quando = daVolta ? 'da volta' : data === hoje ? 'de hoje' : data === somarDias(hoje, -1) ? 'de ontem' : `de ${data.slice(8)}/${data.slice(5, 7)}`
  const concluidos = blocos.filter((b) => b.concluido)
  const aberto = blocos.find((b) => !b.concluido)
  const andamento = aberto ? `${aberto.feitoMin} de ${aberto.previstoMin} min.` : ''
  if (concluidos.length === 0) return `${daVolta ? 'Sessão' : 'Bloco'} ${quando}: ${andamento}`
  const topico = concluidos[0]!.topico
  const feito =
    concluidos.length > 1
      ? `${concluidos.length} ${daVolta ? 'sessões' : 'blocos'} ${quando} ${daVolta ? 'concluídas' : 'concluídos'}.`
      : `${daVolta ? 'Sessão' : 'Bloco'} ${quando} ${daVolta ? 'concluída' : 'concluído'}${topico ? `: ${topico}` : ''}.`
  return andamento ? `${feito} ${daVolta ? 'Na' : 'No'} seguinte, ${andamento}` : feito
}
