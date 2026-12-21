// SPEC 6.19 — Avaliação do Coruja ao fim de cada cronograma: números, semáforo, padrão de erros, eficiência, ritmo, tom e orientações.
import { NOMES_CAUSAS, CAUSAS, formatarNumero, type Causa } from './cebraspe'
import { ABERTURAS, CONTRAMEDIDAS, CRITICOS, FECHOS, FORTES } from './frases-coruja'
import { NOMES_ATIVIDADE, type TipoAtividade } from './parametros'
import { NOMES_DESEMPENHO, type Formato } from './formato'
import { somarDias } from './tempo'

/** Avaliação só sai de um período com pelo menos estes dias; um legado olha no máximo os últimos 30. */
export const DIAS_MIN_AVALIACAO = 7
const DIAS_MAX_LEGADO = 30
/** Duração para a qual foram pensados os compromissos gravados antes de existir `Compromisso.dias`. */
const DIAS_ANTIGOS = 14

export type TomAvaliacao = 'reconhecimento' | 'ajuste' | 'alerta' | 'bronca'
export const NOMES_TOM: Record<TomAvaliacao, string> = { reconhecimento: 'Reconhecimento', ajuste: 'Ajuste', alerta: 'Alerta', bronca: 'Bronca' }

export type TipoCompromisso = 'horas' | 'al_geral' | 'al_disciplina' | 'reforcos' | 'duracao_tipo' | 'questoes_pct' | 'dias' | 'erros_repetidos'

export type Compromisso = {
  tipo: TipoCompromisso
  titulo: string
  alvo: number
  /** min = chegar pelo menos no alvo; max = ficar no alvo ou abaixo */
  sentido: 'min' | 'max'
  unidade: string
  disciplinaId?: string
  topicoId?: string | null
  tipoAtividade?: TipoAtividade
  causa?: Causa
  /** 6.21: formato em que o acerto é medido (sem formato, Certo ou Errado) */
  formato?: Formato
  /** horas e dias: duração do cronograma para a qual o alvo foi pensado; ausente = 14 */
  dias?: number
}
export type CompromissoMedido = Compromisso & { real: number | null }
export type ResultadoCompromisso = 'cumprido' | 'parcial' | 'nao' | 'sem_medida'
export type CompromissoAvaliado = CompromissoMedido & { resultado: ResultadoCompromisso; pct: number | null }

export type DisciplinaAvaliada = {
  id: string
  nome: string
  questoes: number
  /** desempenho do período, 0 a 100: acerto líquido no Certo ou Errado, acerto na múltipla escolha (6.21) */
  al: number | null
  /** 6.21: formato das baterias desta linha (sem formato, Certo ou Errado) */
  formato?: Formato
  /** 6.21: régua do formato, 0 a 100; sem ela, 60 (faixas 60, 70 e 80) */
  regua?: number
  piorTopico: { id?: string; titulo: string; al: number } | null
  erradas: number
  causas: Partial<Record<Causa, number>>
  repetidos: ErroDeTopico[]
}
export type ErroDeTopico = { topicoId: string; topico: string; causa: Causa; vezes: number }

export type TempoPorTipo = { tipo: TipoAtividade; reaisMin: number; previstoMin: number; cards: number }

export type EntradaAvaliacao = {
  periodo: { inicio: string; fim: string }
  dias: number
  /** minutos de estudo previstos para o período (disponibilidade menos Arena) */
  planoMin: number
  minutos: number
  diasEstudados: number
  diasComDisponibilidade: number
  sequencia: number
  atividades: { concluidas: number; previstas: number; ignoradas: number }
  /** acerto geral no formato padrão do perfil (6.21) */
  questoes: { total: number; al: number | null; alAnterior: number | null; formato?: Formato }
  disciplinas: DisciplinaAvaliada[]
  tempoPorTipo: TempoPorTipo[]
  reforcos: { pendentes: number; vencidos: number }
  metas: { emDia: number; comAtraso: number; diasAtraso: number }
  ritmo: { vistosPorSemana: number[]; faltam: number; hoje: string; fimPrimeiraPassada: string }
  /** compromissos da avaliação anterior, já medidos neste período */
  anteriores: CompromissoMedido[]
  /** tons das avaliações anteriores, a mais recente primeiro */
  tonsAnteriores: TomAvaliacao[]
  contexto: string
  /** só no modo Ciclo: voltas fechadas no período e o andamento da atual */
  ciclo?: CicloNoPeriodo | null
  /** dias do próximo cronograma e os minutos que ele prevê: os alvos novos são pensados para ele */
  proximoDias: number
  /** dias do próximo com disponibilidade: teto do alvo de dias */
  proximoDiasComDisponibilidade: number
  proximoPlanoMin: number
}
export type CicloNoPeriodo = { fechadas: number; atual: number; pct: number }

/** 6.21: chave de um assunto (e da orientação de acerto dele): a mesma matéria pode aparecer uma vez por formato. */
export const chaveDoAssunto = (disciplinaId: string, formato?: Formato): string => (formato === 'me' ? `al:${disciplinaId}:me` : `al:${disciplinaId}`)

export type Assunto = { disciplinaId: string; nome: string; nivel: 'critico' | 'atencao' | 'ajuste' | 'destaque' | 'amostra'; al: number; questoes: number; piorTopico: DisciplinaAvaliada['piorTopico']; formato?: Formato }
export type PadraoErro = { disciplinaId: string; nome: string; causa: Causa; nomeCausa: string; quantidade: number; total: number; contramedida: string }
export type ErroRepetido = { disciplinaId: string; nome: string } & ErroDeTopico
export type LinhaEficiencia = TempoPorTipo & { nome: string; razao: number | null }
export type CardSugerido = { disciplinaId: string; topicoId: string | null; tipo: TipoAtividade; minutos: number }
export type Orientacao = { id: string; titulo: string; detalhe: string; compromisso: Compromisso; card?: CardSugerido }
export type RitmoAvaliado = {
  porSemana: number[]
  media: number
  faltam: number
  tendencia: 'subindo' | 'estavel' | 'caindo'
  /** "mai/2027"; null sem tópico visto */
  fechaEm: string | null
  dentroDoPrazo: boolean
  precisaPorSemana: number | null
}

export type Avaliacao = {
  periodo: { inicio: string; fim: string }
  tom: TomAvaliacao
  motivoTom: string
  desempenho: {
    atividades: number
    previstas: number
    ignoradas: number
    minutos: number
    planoMin: number
    horasPct: number
    frequenciaPct: number
    diasEstudados: number
    diasComDisponibilidade: number
    sequencia: number
    questoes: number
    al: number | null
    deltaAl: number | null
    metas: EntradaAvaliacao['metas']
    /** 6.21: formato do acerto geral (o padrão do perfil); ausente = Certo ou Errado */
    formato?: Formato
  }
  compromissos: CompromissoAvaliado[]
  assuntos: { revisar: Assunto[]; destaques: Assunto[]; amostraPequena: Assunto[] }
  padraoErros: PadraoErro[]
  repetidos: ErroRepetido[]
  eficiencia: { linhas: LinhaEficiencia[]; questoesPct: number | null }
  ritmo: RitmoAvaliado
  ciclo: CicloNoPeriodo | null
  orientacoes: Orientacao[]
  recado: string
}

/** "45h36", "20h", "40 min" */
export function horasTexto(min: number): string {
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  return m % 60 === 0 ? `${m / 60}h` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
}

const pct = (x: number): string => `${formatarNumero(Math.round(x * 10) / 10)}%`
const dataCurtaBR = (d: string): string => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const diasEntre = (a: string, b: string): number => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

/**
 * O período da próxima avaliação: os dias do último cronograma fechado, se tiver 7 ou mais.
 * Um cronograma `legado` (a antiga meta semanal) vai do dia seguinte à última avaliação (ou do primeiro dia
 * de estudo) até o fim dele, no máximo os últimos 30 dias. Já avaliado → null.
 */
export function periodoAAvaliar(e: { fechado: { inicio: string; fim: string; legado: boolean } | null; ultimaFim: string | null; primeiroDia: string | null }): { inicio: string; fim: string } | null {
  const f = e.fechado
  if (!f || (e.ultimaFim && e.ultimaFim >= f.fim)) return null
  let inicio = f.inicio
  if (f.legado) {
    inicio = e.ultimaFim ? somarDias(e.ultimaFim, 1) : (e.primeiroDia ?? f.inicio)
    const limite = somarDias(f.fim, 1 - DIAS_MAX_LEGADO)
    if (inicio < limite) inicio = limite
  }
  return diasEntre(inicio, f.fim) + 1 >= DIAS_MIN_AVALIACAO ? { inicio, fim: f.fim } : null
}

/** Horas e dias são medidos contra um alvo proporcional aos dias que o período teve de fato. */
export function alvoProporcional(c: Compromisso, dias: number): number {
  if (c.tipo !== 'horas' && c.tipo !== 'dias') return c.alvo
  const x = (c.alvo * dias) / (c.dias ?? DIAS_ANTIGOS)
  return c.tipo === 'dias' ? Math.round(x) : Math.round(x / 30) * 30 || Math.round(x)
}

/** "3h10 por dia, contra 2h40": horas de períodos de tamanhos diferentes só se comparam por dia. */
export function comparacaoPorDia(atual: { minutos: number; dias: number }, anterior: { minutos: number; dias: number }): string {
  const porDia = (p: { minutos: number; dias: number }) => horasTexto(p.dias > 0 ? p.minutos / p.dias : 0)
  return `${porDia(atual)} por dia, contra ${porDia(anterior)}`
}

export function resultadoCompromisso(c: Pick<Compromisso, 'alvo' | 'sentido'>, real: number): { resultado: Exclude<ResultadoCompromisso, 'sem_medida'>; pct: number } {
  const razao = c.sentido === 'min' ? (c.alvo > 0 ? real / c.alvo : 1) : real > 0 ? c.alvo / real : 1
  const cumprido = c.sentido === 'min' ? real >= c.alvo : real <= c.alvo
  return { resultado: cumprido ? 'cumprido' : razao >= 0.7 ? 'parcial' : 'nao', pct: Math.round(razao * 100) }
}

// ───────────────────────── diagnóstico ─────────────────────────

function assuntosDe(ds: DisciplinaAvaliada[]): Avaliacao['assuntos'] {
  const revisar: Assunto[] = []
  const destaques: Assunto[] = []
  const amostraPequena: Assunto[] = []
  for (const d of ds) {
    if (d.al === null || d.questoes === 0) continue
    const a = { disciplinaId: d.id, nome: d.nome, al: d.al, questoes: d.questoes, piorTopico: d.piorTopico, ...(d.formato ? { formato: d.formato } : {}) }
    // 6.21: faixas relativas à régua do formato (no Cebraspe, 60, 70 e 80)
    const r = d.regua ?? 60
    if (d.questoes < 10) amostraPequena.push({ ...a, nivel: 'amostra' })
    else if (d.al < r) revisar.push({ ...a, nivel: 'critico' })
    else if (d.al < r + 10) revisar.push({ ...a, nivel: 'atencao' })
    else if (d.al < r + 20) revisar.push({ ...a, nivel: 'ajuste' })
    else if (d.questoes >= 20) destaques.push({ ...a, nivel: 'destaque' })
  }
  revisar.sort((x, y) => x.al - y.al)
  destaques.sort((x, y) => y.al - x.al)
  return { revisar, destaques, amostraPequena }
}

const causaDominante = (d: DisciplinaAvaliada): { causa: Causa; quantidade: number } | null => {
  if (d.erradas < 5) return null
  const [causa] = [...CAUSAS].sort((a, b) => (d.causas[b] ?? 0) - (d.causas[a] ?? 0))
  const quantidade = d.causas[causa!] ?? 0
  return quantidade / d.erradas > 0.4 ? { causa: causa!, quantidade } : null
}

function padraoDe(ds: DisciplinaAvaliada[]): PadraoErro[] {
  return ds
    .flatMap((d) => {
      const c = causaDominante(d)
      if (!c) return []
      return [{ disciplinaId: d.id, nome: d.nome, causa: c.causa, nomeCausa: NOMES_CAUSAS[c.causa], quantidade: c.quantidade, total: d.erradas, contramedida: CONTRAMEDIDAS[c.causa](d.piorTopico?.titulo ?? d.nome) }]
    })
    .sort((a, b) => b.quantidade / b.total - a.quantidade / a.total)
}

function eficienciaDe(tempos: TempoPorTipo[]): Avaliacao['eficiencia'] {
  const linhas = tempos.filter((t) => t.reaisMin > 0 || t.previstoMin > 0).map((t) => ({ ...t, nome: NOMES_ATIVIDADE[t.tipo], razao: t.previstoMin > 0 ? t.reaisMin / t.previstoMin : null }))
  const total = linhas.reduce((a, l) => a + l.reaisMin, 0)
  const questoes = linhas.filter((l) => l.tipo === 'questoes' || l.tipo === 'teste').reduce((a, l) => a + l.reaisMin, 0)
  return { linhas, questoesPct: total > 0 ? (questoes / total) * 100 : null }
}

function ritmoDe(r: EntradaAvaliacao['ritmo']): RitmoAvaliado {
  const media = r.vistosPorSemana.length ? r.vistosPorSemana.reduce((a, b) => a + b, 0) / r.vistosPorSemana.length : 0
  const meio = Math.floor(r.vistosPorSemana.length / 2)
  const media2 = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
  const delta = meio ? media2(r.vistosPorSemana.slice(-meio)) - media2(r.vistosPorSemana.slice(0, meio)) : 0
  const tendencia = delta > 0.5 ? 'subindo' : delta < -0.5 ? 'caindo' : 'estavel'
  const base = { porSemana: r.vistosPorSemana, media: Math.round(media * 10) / 10, faltam: r.faltam, tendencia } as const
  if (r.faltam === 0) return { ...base, fechaEm: null, dentroDoPrazo: true, precisaPorSemana: null }
  const semanasAteOFim = Math.max(1, diasEntre(r.hoje, r.fimPrimeiraPassada) / 7)
  const precisa = Math.ceil((r.faltam / semanasAteOFim) * 10) / 10
  if (media <= 0) return { ...base, fechaEm: null, dentroDoPrazo: false, precisaPorSemana: precisa }
  const data = somarDias(r.hoje, Math.ceil((r.faltam / media) * 7))
  const dentro = data <= r.fimPrimeiraPassada
  return { ...base, fechaEm: `${MESES[Number(data.slice(5, 7)) - 1]}/${data.slice(0, 4)}`, dentroDoPrazo: dentro, precisaPorSemana: dentro ? null : precisa }
}

// ───────────────────────── tom ─────────────────────────

function tomDe(e: EntradaAvaliacao, horasPct: number, freqPct: number, compromissos: CompromissoAvaliado[]): { tom: TomAvaliacao; motivo: string } {
  const medidos = compromissos.filter((c) => c.resultado !== 'sem_medida')
  const naoCumpridos = medidos.filter((c) => c.resultado === 'nao').length
  const alertas: string[] = []
  if (horasPct < 70) alertas.push(`as horas ficaram em ${horasPct}% do plano`)
  if (e.questoes.al !== null && e.questoes.alAnterior !== null && e.questoes.alAnterior - e.questoes.al >= 5) alertas.push(`o acerto caiu de ${pct(e.questoes.alAnterior)} para ${pct(e.questoes.al)}`)
  if (e.reforcos.vencidos > 0) alertas.push(e.reforcos.vencidos === 1 ? 'um reforço venceu sem ser feito' : `${e.reforcos.vencidos} reforços venceram sem ser feitos`)

  const seguidos = e.tonsAnteriores.slice(0, 2)
  if (alertas.length && seguidos.length === 2 && seguidos.every((t) => t === 'alerta' || t === 'bronca')) return { tom: 'bronca', motivo: `é a terceira avaliação seguida em alerta: ${alertas[0]}` }
  if (freqPct < 50) return { tom: 'bronca', motivo: `você estudou em menos da metade dos dias (${e.diasEstudados} de ${e.diasComDisponibilidade})` }
  if (medidos.length >= 3 && naoCumpridos > medidos.length / 2) return { tom: 'bronca', motivo: `${naoCumpridos} de ${medidos.length} compromissos não foram cumpridos` }
  if (alertas.length) return { tom: 'alerta', motivo: alertas.join(' e ') }
  if (freqPct >= 85 && horasPct >= 90) return { tom: 'reconhecimento', motivo: `${freqPct}% de frequência e ${horasPct}% das horas do plano` }
  return { tom: 'ajuste', motivo: horasPct < 90 ? `as horas ficaram em ${horasPct}% do plano` : `a frequência ficou em ${freqPct}%` }
}

// ───────────────────────── orientações ─────────────────────────

const TIPOS_AFERIDOS: TipoAtividade[] = ['mapeamento', 'revisao', 'teoria', 'lei_seca']

function orientacoesDe(e: EntradaAvaliacao, a: Avaliacao['assuntos'], eficiencia: Avaliacao['eficiencia'], horasPct: number, freqPct: number): Orientacao[] {
  const saida: Orientacao[] = []
  // 6.21: a mesma matéria pode aparecer uma vez por formato
  const porId = new Map(e.disciplinas.map((d) => [chaveDoAssunto(d.id, d.formato), d]))

  for (const x of a.revisar.filter((r) => r.nivel !== 'ajuste').slice(0, 2)) {
    const d = porId.get(chaveDoAssunto(x.disciplinaId, x.formato))!
    const teoria = causaDominante(d)?.causa === 'desconhecimento'
    // 6.21: alvo até a régua de domínio do formato (Certo ou Errado: 70%; múltipla escolha: régua + 10)
    const alvo = Math.min(d.formato === 'me' ? (d.regua ?? 70) + 10 : 70, Math.round(x.al + 10))
    const assunto = x.piorTopico?.titulo ?? x.nome
    const nomeAcerto = NOMES_DESEMPENHO[d.formato ?? 'ce']
    saida.push({
      id: chaveDoAssunto(x.disciplinaId, x.formato),
      titulo: teoria ? `Teoria de ${assunto}` : `Questões de ${x.nome}${x.piorTopico ? ` · ${x.piorTopico.titulo}` : ''}`,
      detalhe: teoria ? `Antes de qualquer nova bateria de ${x.nome}. Alvo: acerto de ${alvo}% ou mais.` : `2 baterias de 20 com o comando sublinhado. Alvo: acerto de ${alvo}% ou mais.`,
      compromisso: { tipo: 'al_disciplina', titulo: `${nomeAcerto} de ${x.nome} em ${alvo}% ou mais`, alvo, sentido: 'min', unidade: '%', disciplinaId: x.disciplinaId, ...(d.formato ? { formato: d.formato } : {}) },
      card: { disciplinaId: x.disciplinaId, topicoId: x.piorTopico?.id ?? null, tipo: teoria ? 'teoria' : 'questoes', minutos: 60 }
    })
  }

  // os alvos de horas e dias são pensados para o próximo cronograma, que pode ter outra duração
  const pd = e.proximoDias
  const tetoDias = Math.min(pd, e.proximoDiasComDisponibilidade)
  const proporcao = pd / DIAS_ANTIGOS
  if (horasPct < 90 && e.planoMin > 0 && e.proximoPlanoMin > 0) {
    const alvo = Math.min(e.proximoPlanoMin, Math.max(60, Math.ceil((e.minutos * 1.2 * pd) / e.dias / 30) * 30))
    saida.push({
      id: 'horas',
      titulo: `${horasTexto(alvo)} no cronograma`,
      detalhe: `${horasTexto(alvo / pd)} por dia, em ${pd} dias; você fez ${horasTexto(e.minutos)} em ${e.dias}.`,
      compromisso: { tipo: 'horas', titulo: `${horasTexto(alvo)} de estudo no cronograma`, alvo, sentido: 'min', unidade: 'min', dias: pd }
    })
  }

  const excesso = eficiencia.linhas.filter((l) => TIPOS_AFERIDOS.includes(l.tipo) && l.razao !== null && l.razao > 1.3 && l.cards > 0).sort((x, y) => y.razao! - x.razao!)[0]
  if (excesso) {
    const alvo = Math.round(excesso.previstoMin / excesso.cards)
    const titulo = `${excesso.nome} em até ${alvo} min`.replace('Mapeamento em', 'Mapeamentos em')
    saida.push({
      id: `duracao:${excesso.tipo}`,
      titulo,
      detalhe: `Neste cronograma levou ${formatarNumero(Math.round(excesso.razao! * 10) / 10)} vezes o previsto. Pare no tempo e passe para as questões.`,
      compromisso: { tipo: 'duracao_tipo', titulo, alvo, sentido: 'max', unidade: 'min', tipoAtividade: excesso.tipo }
    })
  }

  if (eficiencia.questoesPct !== null && eficiencia.questoesPct < 25) {
    saida.push({
      id: 'questoes_pct',
      titulo: 'Questões em 30% do tempo',
      detalhe: `Hoje estão em ${pct(Math.round(eficiencia.questoesPct))}.`,
      compromisso: { tipo: 'questoes_pct', titulo: 'Questões em 30% do tempo de estudo', alvo: 30, sentido: 'min', unidade: '%' }
    })
  }

  const repetido = e.disciplinas
    .flatMap((d) => d.repetidos.filter((r) => r.vezes >= 3))
    .sort((a, b) => b.vezes - a.vezes)[0]
  if (repetido) {
    const causa = NOMES_CAUSAS[repetido.causa].toLowerCase()
    saida.push({
      id: 'erros_repetidos',
      titulo: `Parar de repetir o erro em ${repetido.topico}`,
      detalhe: `${repetido.vezes} erros de ${causa} no mesmo tópico. Refaça-os no Caderno de Erros. Alvo: no máximo 2 na próxima.`,
      compromisso: { tipo: 'erros_repetidos', titulo: `No máximo 2 erros de ${causa} em ${repetido.topico}`, alvo: 2, sentido: 'max', unidade: 'erros', topicoId: repetido.topicoId, causa: repetido.causa }
    })
  }

  if (e.reforcos.pendentes > 0) {
    const n = e.reforcos.pendentes
    saida.push({
      id: 'reforcos',
      titulo: n === 1 ? 'Concluir o reforço pendente' : `Concluir os ${n} reforços pendentes`,
      detalhe: 'Reforço vence; faça no começo do dia, em bloco curto.',
      compromisso: { tipo: 'reforcos', titulo: n === 1 ? 'Concluir 1 reforço no prazo' : `Concluir ${n} reforços no prazo`, alvo: n, sentido: 'min', unidade: 'reforços' }
    })
  }

  const dias = (alvo: number): Orientacao => ({
    id: 'dias',
    titulo: `Estudar ao menos ${alvo} dias`,
    detalhe: `Você estudou em ${e.diasEstudados} de ${e.diasComDisponibilidade}.`,
    compromisso: { tipo: 'dias', titulo: `Estudar ao menos ${alvo} dias no cronograma`, alvo, sentido: 'min', unidade: 'dias', dias: pd }
  })
  if (freqPct < 85) saida.push(dias(Math.min(tetoDias, Math.max(Math.round(7 * proporcao), Math.round((e.diasEstudados * pd) / e.dias) + 2))))

  if (e.questoes.al !== null) {
    const alvo = Math.min(90, (Math.floor(e.questoes.al / 5) + 1) * 5)
    const titulo = `${NOMES_DESEMPENHO[e.questoes.formato ?? 'ce']} geral em ${alvo}% ou mais`
    saida.push({
      id: 'al_geral',
      titulo,
      detalhe: `Hoje ${pct(e.questoes.al)} em ${e.questoes.total} questões.`,
      compromisso: { tipo: 'al_geral', titulo, alvo, sentido: 'min', unidade: '%', ...(e.questoes.formato ? { formato: e.questoes.formato } : {}) }
    })
  }

  // Sem problema claro: mantém o ritmo, para sempre haver o que conferir.
  if (saida.length < 3 && !saida.some((o) => o.id === 'dias')) saida.push(dias(Math.min(tetoDias, Math.round(12 * proporcao))))
  if (saida.length < 3 && !saida.some((o) => o.id === 'horas') && e.proximoPlanoMin > 0) {
    const p = e.proximoPlanoMin
    saida.push({ id: 'horas', titulo: `Manter ${horasTexto(p)} no cronograma`, detalhe: 'O plano inteiro, sem buracos.', compromisso: { tipo: 'horas', titulo: `${horasTexto(p)} de estudo no cronograma`, alvo: p, sentido: 'min', unidade: 'min', dias: pd } })
  }
  return saida.slice(0, 7)
}

// ───────────────────────── recado ─────────────────────────

const semente = (s: string): number => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

function recadoDe(e: EntradaAvaliacao, tom: TomAvaliacao, horasPct: number, a: Avaliacao['assuntos'], ef: Avaliacao['eficiencia']): string {
  const n = semente(e.periodo.inicio)
  const escolhe = (frases: string[], desvio = 0) => frases[(n + desvio) % frases.length]!
  const preenche = (f: string, v: Record<string, string>) => f.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '')
  const valores = { freq: String(e.diasEstudados), dias: String(e.diasComDisponibilidade), horas: horasTexto(e.minutos), plano: horasTexto(e.planoMin), data: dataCurtaBR(somarDias(e.periodo.fim, e.proximoDias + 1)) }
  const partes = [preenche(escolhe(ABERTURAS[tom]), valores)]

  const calmo = tom === 'reconhecimento' || tom === 'ajuste'
  if (calmo) {
    if (e.questoes.al !== null && e.questoes.alAnterior !== null && e.questoes.al - e.questoes.alAnterior >= 1) partes.push(preenche(escolhe(FORTES.alSubiu, 1), { delta: formatarNumero(Math.round((e.questoes.al - e.questoes.alAnterior) * 10) / 10) }))
    else if (e.atividades.ignoradas === 0 && e.atividades.concluidas > 0) partes.push(escolhe(FORTES.semIgnoradas, 1))
    else if (e.reforcos.vencidos === 0) partes.push(escolhe(FORTES.reforcos, 1))
  }

  if (!calmo && horasPct < 90) partes.push(preenche(escolhe(CRITICOS.horas, 2), { faltam: horasTexto(e.planoMin - e.minutos) }))
  const fraca = a.revisar.find((x) => x.nivel !== 'ajuste')
  if (fraca) partes.push(preenche(escolhe(CRITICOS.disciplina, 2), { nome: fraca.nome, al: pct(fraca.al) }))
  const excesso = ef.linhas.filter((l) => TIPOS_AFERIDOS.includes(l.tipo) && l.razao !== null && l.razao > 1.3).sort((x, y) => y.razao! - x.razao!)[0]
  if (excesso) partes.push(preenche(escolhe(CRITICOS.excesso, 3), { tipo: excesso.nome, razao: `${formatarNumero(Math.round(excesso.razao! * 10) / 10)} vezes` }))
  else if (ef.questoesPct !== null && ef.questoesPct < 25) partes.push(preenche(escolhe(CRITICOS.poucaPratica, 3), { pct: pct(Math.round(ef.questoesPct)) }))

  const contexto = e.contexto.trim().replace(/[.\s]+$/, '')
  if (contexto && calmo) partes.push(`Levo em conta a sua rotina (${contexto.charAt(0).toLowerCase()}${contexto.slice(1)}); por isso eficiência pesa mais que hora a mais.`)
  partes.push(preenche(escolhe(FECHOS[tom], 4), valores))
  return partes.join(' ')
}

export function montarAvaliacao(e: EntradaAvaliacao): Avaliacao {
  const horasPct = e.planoMin > 0 ? Math.round((e.minutos / e.planoMin) * 100) : 100
  const freq = e.diasComDisponibilidade > 0 ? (e.diasEstudados / e.diasComDisponibilidade) * 100 : 0
  const freqPct = Math.round(freq)
  const compromissos: CompromissoAvaliado[] = e.anteriores.map((c) => (c.real === null ? { ...c, resultado: 'sem_medida', pct: null } : { ...c, ...resultadoCompromisso(c, c.real) }))
  const assuntos = assuntosDe(e.disciplinas)
  const eficiencia = eficienciaDe(e.tempoPorTipo)
  const { tom, motivo } = tomDe(e, horasPct, freqPct, compromissos)
  return {
    periodo: e.periodo,
    tom,
    motivoTom: motivo,
    desempenho: {
      atividades: e.atividades.concluidas,
      previstas: e.atividades.previstas,
      ignoradas: e.atividades.ignoradas,
      minutos: e.minutos,
      planoMin: e.planoMin,
      horasPct,
      frequenciaPct: freq,
      diasEstudados: e.diasEstudados,
      diasComDisponibilidade: e.diasComDisponibilidade,
      sequencia: e.sequencia,
      questoes: e.questoes.total,
      al: e.questoes.al,
      deltaAl: e.questoes.al !== null && e.questoes.alAnterior !== null ? Math.round((e.questoes.al - e.questoes.alAnterior) * 10) / 10 : null,
      metas: e.metas,
      ...(e.questoes.formato ? { formato: e.questoes.formato } : {})
    },
    compromissos,
    assuntos,
    padraoErros: padraoDe(e.disciplinas),
    repetidos: e.disciplinas.flatMap((d) => d.repetidos.filter((r) => r.vezes >= 3).map((r) => ({ disciplinaId: d.id, nome: d.nome, ...r }))),
    eficiencia,
    ritmo: ritmoDe(e.ritmo),
    ciclo: e.ciclo ?? null,
    orientacoes: orientacoesDe(e, assuntos, eficiencia, horasPct, freqPct),
    recado: recadoDe(e, tom, horasPct, assuntos, eficiencia)
  }
}
