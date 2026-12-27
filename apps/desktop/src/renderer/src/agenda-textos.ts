// SPEC 6.32 — o que o quadro Google Agenda e a faixa do Cronograma dizem (prévia agenda). Sem React, para os testes.
import type { EstadoDaAgenda, FalhaDaAgenda } from '../../shared/canais'
import { hojeISO, horaSP } from './formato'

export type AvisoDaAgenda = { tom: 'neutro' | 'atencao' | 'erro'; titulo: string; texto: string; botao: string | null }

/** `id` é o `colorId` do evento no Google; null usa a cor da agenda. As amostras são as do Google, fora dos tokens do tema. */
export const CORES_DO_GOOGLE: { id: number | null; nome: string; amostra: string }[] = [
  { id: null, nome: 'Cor da agenda', amostra: '#4a6fa5' },
  { id: 1, nome: 'Lavanda', amostra: '#7986cb' },
  { id: 2, nome: 'Sálvia', amostra: '#33b679' },
  { id: 3, nome: 'Uva', amostra: '#8e24aa' },
  { id: 4, nome: 'Flamingo', amostra: '#e67c73' },
  { id: 5, nome: 'Banana', amostra: '#f6c026' },
  { id: 6, nome: 'Tangerina', amostra: '#f5511d' },
  { id: 7, nome: 'Pavão', amostra: '#039be5' },
  { id: 8, nome: 'Grafite', amostra: '#616161' },
  { id: 9, nome: 'Mirtilo', amostra: '#3f51b5' },
  { id: 10, nome: 'Manjericão', amostra: '#0b8043' },
  { id: 11, nome: 'Tomate', amostra: '#d60000' }
]

/** "31/1" */
const diaCurto = (dia: string): string => `${+dia.slice(8)}/${+dia.slice(5, 7)}`

/** "hoje às 14:20", "ontem às 14:20" ou "em 21/12 às 14:20". */
function quando(iso: string, agora: string): string {
  const dia = hojeISO(new Date(iso))
  const nome = dia === hojeISO(new Date(agora)) ? 'hoje' : dia === hojeISO(new Date(Date.parse(agora) - 86_400_000)) ? 'ontem' : `em ${diaCurto(dia)}`
  return `${nome} às ${horaSP(iso)}`
}

/** `titulo` null: "Nada foi enviado", ou o que couber à tela. */
const FALHAS: Record<FalhaDaAgenda, { titulo: string | null; texto: string }> = {
  'janela-fechada': { titulo: null, texto: 'A janela do Google foi fechada.' },
  'janela-bloqueada': { titulo: 'O navegador bloqueou a janela do Google', texto: 'Libere as janelas deste site e tente de novo.' },
  'outra-conta': { titulo: null, texto: 'Use a mesma conta com que você entrou no DelogoCon.' },
  permissao: { titulo: 'Falta a permissão da agenda', texto: 'Na janela do Google, marque a opção da agenda.' },
  excluida: { titulo: 'A agenda DelogoCon não está mais no seu Google', texto: 'Ela foi excluída por lá.' },
  'sem-internet': { titulo: null, texto: 'Você está sem internet.' },
  devagar: { titulo: null, texto: 'O Google não respondeu como devia. Tente daqui a pouco.' },
  outra: { titulo: null, texto: 'O Google não respondeu como devia. Tente daqui a pouco.' },
  vencida: { titulo: null, texto: 'O acesso ao Google venceu.' }
}

function avisoDaFalha({ tipo, faltam, total }: NonNullable<EstadoDaAgenda['falha']>, noQuadro: boolean): AvisoDaAgenda {
  if (faltam && tipo !== 'excluida' && tipo !== 'permissao') {
    const quantos = `${faltam === 1 ? 'Faltou' : 'Faltaram'} ${faltam} de ${total}`
    const motivo = tipo === 'sem-internet' ? 'A internet caiu.' : ''
    return noQuadro
      ? { tom: 'erro', titulo: quantos, texto: `${motivo} O que já foi está certo.`.trim(), botao: 'Continuar' }
      : { tom: 'erro', titulo: 'A agenda do Google ficou incompleta', texto: `${quantos}. ${motivo}`.trim(), botao: 'Continuar' }
  }
  const { titulo, texto } = FALHAS[tipo]
  return { tom: 'erro', titulo: titulo ?? (noQuadro ? 'Nada foi enviado' : 'A agenda do Google não foi atualizada'), texto, botao: tipo === 'excluida' ? 'Criar de novo' : 'Tentar de novo' }
}

/** null quando não há o que avisar: no quadro, desligada ou sem horários fixos; no Cronograma, também em dia. */
export function avisoDaAgenda(e: EstadoDaAgenda, onde: 'config' | 'cronograma', agora = new Date().toISOString()): AvisoDaAgenda | null {
  const noQuadro = onde === 'config'
  const daAgenda = noQuadro ? 'A agenda' : 'A agenda do Google'
  if (e.andamento) {
    const quantos = `${e.andamento.feitos} de ${e.andamento.total}`
    return noQuadro
      ? { tom: 'neutro', titulo: `Enviando ${quantos}`, texto: 'Deixe o app aberto até terminar.', botao: null }
      : { tom: 'neutro', titulo: 'Atualizando a agenda do Google', texto: quantos, botao: null }
  }
  const parada = e.situacao === 'desligada' || e.situacao === 'sem-hora'
  // no Cronograma, desistir de uma atualização que nem fazia falta não é aviso
  const calar = !noQuadro && (parada || (e.situacao === 'em-dia' && !e.falha?.faltam && e.falha?.tipo !== 'excluida'))
  if (calar) return null
  if (e.falha) return avisoDaFalha(e.falha, noQuadro)

  switch (e.situacao) {
    case 'sem-hora':
    case 'desligada':
      return null
    case 'em-dia': {
      if (!e.enviado) return null
      const fora = e.semHorario === 0 ? '' : e.semHorario === 1 ? ' 1 bloco ficou sem horário e não foi enviado.' : ` ${e.semHorario} blocos ficaram sem horário e não foram enviados.`
      return { tom: 'neutro', titulo: 'Agenda em dia', texto: `Atualizada ${quando(e.enviado.em, agora)}, com os blocos até ${diaCurto(e.enviado.ate)}.${fora}`, botao: 'Atualizar agenda' }
    }
    case 'mudou':
      return e.enviado
        ? { tom: 'atencao', titulo: 'O cronograma mudou', texto: 'A agenda do Google está com os horários antigos.', botao: 'Atualizar agenda' }
        : { tom: 'atencao', titulo: `${daAgenda} ficou incompleta`, texto: 'O envio não chegou ao fim.', botao: 'Continuar' }
    case 'acabando':
      return { tom: 'atencao', titulo: `${daAgenda} vai só até ${diaCurto(e.enviado?.ate ?? hojeISO(new Date(agora)))}`, texto: 'Atualize para continuar.', botao: 'Atualizar agenda' }
    case 'perdeu-a-hora':
      if (e.aRetirar) return { tom: 'atencao', titulo: 'Os blocos não têm mais hora', texto: 'Os horários fixos estão desligados. Os eventos já enviados continuam no Google.', botao: 'Retirar da agenda' }
      return noQuadro ? { tom: 'neutro', titulo: 'Os blocos não têm mais hora', texto: 'Os horários fixos estão desligados. Não há mais o que atualizar no Google.', botao: null } : null
  }
}

/** Nas janelas de ligar e desligar, só o motivo: elas já dizem o que se tentava. */
export function erroDaJanela(e: EstadoDaAgenda): string | null {
  if (!e.falha) return null
  const { titulo, texto } = FALHAS[e.falha.tipo]
  return titulo ? `${titulo}. ${texto}` : texto
}
