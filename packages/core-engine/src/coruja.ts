// SPEC 9.6 — contrato do coruja-status.json lido pelo Escritório de Agentes (schemaVersion 1).
import { REGRAS_REFORCO, estadoReforco, type NivelReforco } from './reforcos'
import { diaDeEstudo } from './tempo'

export type EstadoCoruja = 'auditing_metrics' | 'scanning_drive' | 'building_meta' | 'alert_reinforcement' | 'forging_cards' | 'briefing_mode'

export type DadosCoruja = {
  agora: string
  evento: { estado: EstadoCoruja; em: string }
  metricas: { notaProjetada: number | null; sequenciaDias: number; minutosHoje: number; metaSemanaPct: number | null; cardsDevidos: number }
  reforcos: { id: string; disciplina: string; nivel: NivelReforco; expiraEm: string }[]
  /** só os alertas ainda sem ciência */
  alertas: { id: string; tipo: string; texto: string; criadoEm: string }[]
  modoAtraso: boolean
}

export type StatusCoruja = {
  schemaVersion: 1
  geradoEm: string
  diaDeEstudo: string
  evento: { estado: EstadoCoruja; em: string }
  fala: { texto: string; origem: 'regra'; expiraEm: string }
  metricas: DadosCoruja['metricas']
  reforcos: DadosCoruja['reforcos']
  alertas: DadosCoruja['alertas']
  modoAtraso: boolean
}

export function montarStatusCoruja(d: DadosCoruja): StatusCoruja {
  const reforcos = [...d.reforcos].sort((a, b) => Date.parse(a.expiraEm) - Date.parse(b.expiraEm))
  const urgente = reforcos.find((r) => estadoReforco(r.expiraEm, d.agora).expirando)
  const alerta = urgente !== undefined || d.alertas.length > 0

  let texto: string
  if (urgente) {
    const h = estadoReforco(urgente.expiraEm, d.agora).horasRestantes
    texto = `Reforço ${REGRAS_REFORCO[urgente.nivel].nome} de ${urgente.disciplina} expira em ${h < 1 ? 'menos de 1' : h} h. Prioridade máxima.`
  } else if (d.alertas[0]) texto = d.alertas[0].texto
  else if (d.modoAtraso) texto = 'Modo Atraso ligado: a semana passou da capacidade. Faça primeiro os itens Indispensáveis.'
  else if (d.metricas.minutosHoje < 30) texto = 'Nenhum dia sem estudo: comece um bloco de foco.'
  else texto = `Dia contado. Sequência de ${d.metricas.sequenciaDias} ${d.metricas.sequenciaDias === 1 ? 'dia' : 'dias'}.`

  return {
    schemaVersion: 1,
    geradoEm: d.agora,
    diaDeEstudo: diaDeEstudo(d.agora),
    evento: alerta ? { estado: 'alert_reinforcement', em: d.evento.em } : d.evento,
    fala: { texto, origem: 'regra', expiraEm: new Date(Date.parse(d.agora) + 24 * 3_600_000).toISOString() },
    metricas: d.metricas,
    reforcos,
    alertas: d.alertas,
    modoAtraso: d.modoAtraso
  }
}
