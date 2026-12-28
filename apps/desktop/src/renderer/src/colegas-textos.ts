// Textos de Colegas (SPEC 6.37). Sem React.
import { patenteDe, RECADO_MAX } from '@pf/core-engine'
import type { NumerosDaFicha } from '@pf/core-engine'
import type { RecadoVisto } from '../../shared/canais'
import { dataBR, formatarNumero, hojeISO, horas, horaSP } from './formato'

/** "Colegas, 2 conversas com recado novo": o nome do item do menu para o leitor de tela. */
export function nomeComRecados(nome: string, novos: number): string {
  if (!novos) return nome
  const quantas = `${novos} ${novos === 1 ? 'conversa' : 'conversas'} com recado novo`
  return nome ? `${nome}, ${quantas}` : ` ${quantas}`
}

export function graduacaoEmTexto(divisas: number): string {
  return `${patenteDe(divisas).nome}, com ${formatarNumero(divisas)} ${divisas === 1 ? 'divisa' : 'divisas'}`
}

export function numerosDaFicha(n: NumerosDaFicha): [string, string][] {
  return [
    ['estudadas', horas(n.minutos)],
    ['questões', formatarNumero(n.questoes)],
    ['maior sequência', `${formatarNumero(n.sequencia)} ${n.sequencia === 1 ? 'dia' : 'dias'}`]
  ]
}

/** Os recados por dia, no calendário de São Paulo: "Hoje", "Ontem" ou "26/12". */
export function porDia(recados: readonly RecadoVisto[], agora: string): { dia: string; recados: (RecadoVisto & { hora: string })[] }[] {
  const hoje = hojeISO(new Date(agora))
  const ontem = hojeISO(new Date(Date.parse(agora) - 86_400_000))
  const dias: { dia: string; recados: (RecadoVisto & { hora: string })[] }[] = []
  for (const r of recados) {
    const data = hojeISO(new Date(r.em))
    const dia = data === hoje ? 'Hoje' : data === ontem ? 'Ontem' : data.slice(0, 4) === hoje.slice(0, 4) ? dataBR(data).slice(0, 5) : dataBR(data)
    const visto = { ...r, hora: horaSP(r.em).replace(':', 'h') }
    if (dias.at(-1)?.dia === dia) dias.at(-1)!.recados.push(visto)
    else dias.push({ dia, recados: [visto] })
  }
  return dias
}

/** `usadas`: o tamanho do texto sem os espaços das pontas, como o servidor vai contar. */
export function letrasQueFaltam(usadas: number): string {
  const n = RECADO_MAX - usadas
  if (n < 0) return n === -1 ? '1 letra a mais' : `${-n} letras a mais`
  return n === 1 ? '1 letra' : `${n} letras`
}

export function aparecendoPara(colegas: number): string {
  return colegas === 0 ? 'Nenhum colega apareceu ainda' : `Aparecendo para ${colegas} ${colegas === 1 ? 'colega' : 'colegas'}`
}

/** O que a janela "Deixar de aparecer?" diz das conversas. */
export function conversasQueSomem(n: number): string {
  if (n === 0) return 'Você não tem conversas para apagar.'
  return n === 1 ? 'A sua conversa é apagada, para os dois lados.' : `As suas ${n} conversas são apagadas, para os dois lados.`
}
