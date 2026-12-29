// SPEC 6.15 a 6.18 — card aberto, planejamento (Ciclo ou Cronograma) e conteúdo do Mentor.
import { cobreOBloco } from './baixa'
import { fator, PARAMETROS_PADRAO, type KindItem, type Parametros } from './parametros'
import type { ConteudoPlano, Incidencia, TopicoMeta } from './meta'
import type { TipoAtividade } from './parametros'

export const SOBRA_MINIMA_PADRAO = 15
export const SESSAO_CICLO_MAX_MIN = 60
const PASSO_CICLO_MIN = 30
const EPS = 1e-9

// ───────────────────────── 6.15 Registro parcial do bloco ─────────────────────────

export type EntradaRegistro = {
  kind: KindItem
  previstoMin: number
  feitoMin: number
  /** "Terminei o conteúdo" (true) ou "Parei no meio" (false) */
  terminou: boolean
  sobraMinima?: number
}

export type ResultadoRegistro = {
  /** o card sai da lista de pendentes */
  concluido: boolean
  concluidoMin: number
  /** minutos do card de continuação que vai para a bandeja (0 = não nasce) */
  sobraMin: number
  /** reforço: minutos que ainda faltam, com o mesmo prazo */
  pendenteMin: number
  /** Teoria/Mapeamento contam como vistos no edital (6.10) */
  contaComoVisto: boolean
}

export function registrarParcial(e: EntradaRegistro): ResultadoRegistro {
  if (!(e.feitoMin > 0)) throw new Error('O tempo estudado precisa ser maior que zero.')
  const minima = e.sobraMinima ?? SOBRA_MINIMA_PADRAO
  const falta = Math.max(0, e.previstoMin - e.feitoMin)
  if (e.kind === 'reinforcement') {
    // um reforço não se divide: registro parcial mantém o reforço, com o que falta e o mesmo prazo
    const completo = e.terminou || falta === 0
    return { concluido: completo, concluidoMin: e.feitoMin, sobraMin: 0, pendenteMin: completo ? 0 : falta, contaComoVisto: false }
  }
  if (e.terminou) return { concluido: true, concluidoMin: e.feitoMin, sobraMin: 0, pendenteMin: 0, contaComoVisto: true }
  return { concluido: true, concluidoMin: e.feitoMin, sobraMin: falta >= minima ? falta : 0, pendenteMin: 0, contaComoVisto: falta === 0 }
}

export type EntradaEstorno = {
  kind: KindItem
  previstoMin: number
  /** tempo feito do card antes da mudança */
  feitoMin: number
  concluido: boolean
  /** minutos das outras sessões ligadas ao card */
  outrasMin: number
  /** duração da sessão antes e depois (0 = excluída) */
  antesMin: number
  depoisMin: number
  restamSessoes: boolean
  /** 6.38: concluído pela baixa automática, isto é, porque o tempo cobriu o previsto */
  porTempo?: boolean
}

export type ResultadoEstorno = { feitoMin: number; reabre: boolean; conclui: boolean }

/** 6.15: o que muda no card quando uma sessão dele é excluída ou tem a duração editada. */
export function estornarRegistro(e: EntradaEstorno): ResultadoEstorno {
  // no Ciclo parte da sessão pode ter transbordado para outros cards: aqui só sai o que ficou neste
  const ficouAqui = Math.min(e.antesMin, Math.max(0, e.feitoMin - e.outrasMin))
  const feitoMin = e.feitoMin - ficouAqui + Math.max(0, e.depoisMin - (e.antesMin - ficouAqui))
  const perdeuCobertura = e.kind === 'reinforcement' ? e.feitoMin >= e.previstoMin && feitoMin < e.previstoMin : !!e.porTempo && !cobreOBloco(e.previstoMin, feitoMin)
  return {
    feitoMin,
    reabre: e.concluido && (!e.restamSessoes || perdeuCobertura),
    conclui: !e.concluido && feitoMin > e.feitoMin && feitoMin >= e.previstoMin
  }
}

// ───────────────────────── 6.16 Matérias do planejamento ─────────────────────────

export type DisciplinaPeso = { id: string; w: number; nivel: number }

/** s(d) = w(d) · fatorNivel(ℓ(d)) */
export const prioridadeDisciplina = (d: DisciplinaPeso, p: Parametros = PARAMETROS_PADRAO): number => d.w * fator(p, d.nivel)

/** As N disciplinas de maior s(d); empate pelo peso e depois pelo id. */
export function sugerirDisciplinas<T extends DisciplinaPeso>(disciplinas: T[], n: number, p: Parametros = PARAMETROS_PADRAO): T[] {
  if (n <= 0) return []
  return [...disciplinas]
    .sort((a, b) => {
      const sa = prioridadeDisciplina(a, p)
      const sb = prioridadeDisciplina(b, p)
      if (Math.abs(sa - sb) > EPS) return sb - sa
      if (Math.abs(a.w - b.w) > EPS) return b.w - a.w
      return a.id.localeCompare(b.id)
    })
    .slice(0, n)
}

// ───────────────────────── 6.17 Modo Ciclo ─────────────────────────

export type VoltaDisciplina = { id: string; s: number; minutos: number }

/** Minutos de cada disciplina na volta: V · s/Σs arredondado para 30, mínimo 30; `ajustes` (min por id) prevalecem. */
export function calcularVolta(disciplinas: { id: string; s: number }[], totalMin: number, ajustes: Record<string, number> = {}): VoltaDisciplina[] {
  const soma = disciplinas.reduce((a, d) => a + d.s, 0)
  if (disciplinas.length === 0 || totalMin <= 0 || soma <= 0) return []
  return [...disciplinas]
    .sort((a, b) => b.s - a.s || a.id.localeCompare(b.id))
    .map((d) => {
      const calculado = Math.max(PASSO_CICLO_MIN, Math.round((totalMin * d.s) / soma / PASSO_CICLO_MIN) * PASSO_CICLO_MIN)
      return { id: d.id, s: d.s, minutos: ajustes[d.id] ?? calculado }
    })
}

/** 6.17: uma sessão da ordem que a pessoa guardou para as próximas voltas. */
export type SessaoGuardada = { disciplinaId: string; minutos: number }

/** Junta as linhas do mesmo bloco (6.20) no lugar da primeira. */
export function ordemDaVolta(linhas: { disciplinaId: string; minutos: number; grupo: number | null }[]): SessaoGuardada[] {
  const sessoes: SessaoGuardada[] = []
  const doGrupo = new Map<number, SessaoGuardada>()
  for (const l of linhas) {
    const ja = l.grupo === null ? undefined : doGrupo.get(l.grupo)
    if (ja) {
      ja.minutos += l.minutos
      continue
    }
    const s = { disciplinaId: l.disciplinaId, minutos: l.minutos }
    sessoes.push(s)
    if (l.grupo !== null) doGrupo.set(l.grupo, s)
  }
  return sessoes
}

export type SessaoCiclo = { disciplinaId: string; previstoMin: number; feitoMin: number; concluida: boolean }

/** Sessões de até `maxMin` (o tamanho do bloco, 6.20), intercaladas na proporção do tempo de cada disciplina (maior saldo relativo vai primeiro). */
export function montarSequenciaVolta(volta: { id: string; minutos: number }[], maxMin: number = SESSAO_CICLO_MAX_MIN): SessaoCiclo[] {
  const restante = volta.map((v) => v.minutos)
  const sequencia: SessaoCiclo[] = []
  for (;;) {
    let melhor = -1
    let razao = 0
    volta.forEach((v, i) => {
      const r = v.minutos > 0 ? restante[i]! / v.minutos : 0
      if (restante[i]! > 0 && r > razao + EPS) (melhor = i), (razao = r)
    })
    if (melhor < 0) break
    const previstoMin = Math.min(maxMin, restante[melhor]!)
    restante[melhor]! -= previstoMin
    sequencia.push({ disciplinaId: volta[melhor]!.id, previstoMin, feitoMin: 0, concluida: false })
  }
  return sequencia
}

export const proximaSessaoCiclo = <T extends SessaoCiclo>(sessoes: T[]): T | null => sessoes.find((s) => !s.concluida) ?? null

/**
 * Registra tempo de uma disciplina: abate a primeira sessão pendente dela (mesmo fora da ordem) e transborda para
 * as seguintes. `terminou` fecha a sessão em andamento mesmo com menos tempo; sem isso ela continua como a próxima.
 */
export function registrarNoCiclo<T extends SessaoCiclo>(sessoes: T[], disciplinaId: string, minutos: number, terminou: boolean): { sessoes: T[]; excedenteMin: number } {
  const novas = sessoes.map((s) => ({ ...s }))
  let resto = minutos
  for (const s of novas) {
    if (resto <= 0) break
    if (s.disciplinaId !== disciplinaId || s.concluida) continue
    const tomado = Math.min(s.previstoMin - s.feitoMin, resto)
    s.feitoMin += tomado
    resto -= tomado
    if (s.feitoMin >= s.previstoMin || (resto <= 0 && terminou)) s.concluida = true
  }
  return { sessoes: novas, excedenteMin: Math.max(0, resto) }
}

/** `indice` é a posição da sessão na lista recebida (null quando vem da volta seguinte, ainda sem card). */
export type SessaoProjetada = { disciplinaId: string; minutos: number; voltaNova: boolean; indice: number | null }

/**
 * Distribui o que falta da volta pelos dias (capacidade líquida em minutos, já sem Arena e reforços), na ordem da
 * sequência. Sobra de 30 min ou mais vira sessão parcial; acabou a volta, segue a seguinte. Com `maxMaterias` (6.20),
 * o dia fecha quando a próxima sessão traria uma matéria além do limite.
 */
export function projetarCiclo(pendentes: SessaoCiclo[], capacidades: number[], seguinte: SessaoCiclo[], maxMaterias: number | null = null): SessaoProjetada[][] {
  type Fila = { disciplinaId: string; saldo: number; voltaNova: boolean; indice: number | null }
  const fila: Fila[] = pendentes
    .map((s, indice) => ({ disciplinaId: s.disciplinaId, saldo: s.previstoMin - s.feitoMin, voltaNova: false, indice, concluida: s.concluida }))
    .filter((s) => !s.concluida && s.saldo > 0)
    .map(({ concluida: _c, ...s }) => s)
  const recarregar = () => {
    if (fila.length === 0) for (const s of seguinte) fila.push({ disciplinaId: s.disciplinaId, saldo: s.previstoMin - s.feitoMin, voltaNova: true, indice: null })
  }
  return capacidades.map((capacidade) => {
    const dia: SessaoProjetada[] = []
    const materias = new Set<string>()
    let cap = capacidade
    for (;;) {
      recarregar()
      const cabeca = fila[0]
      if (!cabeca) break
      if (maxMaterias && !materias.has(cabeca.disciplinaId) && materias.size >= maxMaterias) break
      if (cabeca.saldo <= cap || cap >= PASSO_CICLO_MIN) materias.add(cabeca.disciplinaId)
      if (cabeca.saldo <= cap) {
        dia.push({ disciplinaId: cabeca.disciplinaId, minutos: cabeca.saldo, voltaNova: cabeca.voltaNova, indice: cabeca.indice })
        cap -= cabeca.saldo
        fila.shift()
      } else if (cap >= PASSO_CICLO_MIN) {
        dia.push({ disciplinaId: cabeca.disciplinaId, minutos: cap, voltaNova: cabeca.voltaNova, indice: cabeca.indice })
        cabeca.saldo -= cap
        cap = 0
      } else break
    }
    return dia
  })
}

// ───────────────────────── 6.20 Blocos do planejamento ─────────────────────────

/** Atalhos de duração do bloco no assistente (min). */
export const DURACOES_BLOCO = [60, 80, 90, 120, 150, 180] as const
/** Duração livre do bloco (min): as partes dele saem em múltiplos de 5, então ele também. */
export const BLOCO_LIVRE = { min: 30, max: 24 * 60, passo: 5 } as const
export const blocoValido = (min: number): boolean => Number.isInteger(min) && min >= BLOCO_LIVRE.min && min <= BLOCO_LIVRE.max && min % BLOCO_LIVRE.passo === 0
export const BLOCO_MENOR_MIN = 30
const PARTE_MIN = 15

/** Blocos do dia: inteiros de `blocoMin` e, se sobrar 30 min ou mais, um último bloco menor. */
export function tamanhosDoDia(capMin: number, blocoMin: number): number[] {
  if (!(blocoMin > 0) || capMin <= 0) return []
  const inteiros = Math.floor(capMin / blocoMin)
  const sobra = capMin - inteiros * blocoMin
  return [...Array.from({ length: inteiros }, () => blocoMin), ...(sobra >= BLOCO_MENOR_MIN ? [sobra] : [])]
}

/** Uma parte de um bloco: um card, com a fração do tempo do bloco. */
export type ParteBloco = { topicoId: string | null; activityType: TipoAtividade; frac: number }

const ESTUDOS: TipoAtividade[] = ['teoria', 'mapeamento', 'lei_seca']
const ehEstudoTipo = (t: TipoAtividade) => ESTUDOS.includes(t)
const solo = (s: SessaoPlanejada) => s.activityType === 'livre' || s.activityType === 'teste' || (s.activityType === 'questoes' && s.topicoId === null)

/**
 * Monta `n` blocos longos a partir do fluxo de uma matéria: estudo de um tópico seguido das questões dele vira
 * ⅔ + ⅓; pendências (questões de tópico visto, revisão) se juntam de 3 em 3 (ou 2 metades); uma pendência sozinha
 * divide o bloco com o estudo do tópico seguinte, e as questões dele abrem o bloco seguinte. Sem fluxo, questões da matéria.
 */
export function blocosDoFluxo(fluxo: SessaoPlanejada[], n: number): ParteBloco[][] {
  const fila = [...fluxo]
  const out: ParteBloco[][] = []
  const parte = (s: SessaoPlanejada, frac: number): ParteBloco => ({ topicoId: s.topicoId, activityType: s.activityType, frac })
  const par = () => !!fila[0] && ehEstudoTipo(fila[0].activityType) && fila[1]?.activityType === 'questoes' && fila[1].topicoId === fila[0].topicoId
  while (out.length < n) {
    const h = fila[0]
    if (!h) {
      out.push([{ topicoId: null, activityType: 'questoes', frac: 1 }])
      continue
    }
    if (solo(h)) {
      out.push([parte(fila.shift()!, 1)])
      continue
    }
    if (ehEstudoTipo(h.activityType)) {
      if (par()) out.push([parte(fila.shift()!, 2 / 3), parte(fila.shift()!, 1 / 3)])
      else out.push([parte(fila.shift()!, 1)])
      continue
    }
    const pend: SessaoPlanejada[] = []
    while (pend.length < 3 && fila[0] && !solo(fila[0]) && !ehEstudoTipo(fila[0].activityType)) pend.push(fila.shift()!)
    if (pend.length === 3) out.push(pend.map((s) => parte(s, 1 / 3)))
    else if (pend.length === 2) out.push(pend.map((s) => parte(s, 1 / 2)))
    else if (par()) out.push([parte(pend[0]!, 1 / 3), parte(fila.shift()!, 2 / 3)])
    else out.push([parte(pend[0]!, 1)])
  }
  return out
}

/** Minutos de cada parte de um bloco de `min`, em múltiplos de 5; parte com menos de 15 min passa o tempo para a vizinha (fica 0). */
export function duracoesDoBloco(min: number, partes: ParteBloco[]): number[] {
  if (partes.length === 0) return []
  const d = partes.map((p) => Math.round((min * p.frac) / 5) * 5)
  d[d.length - 1] = min - d.slice(0, -1).reduce((a, x) => a + x, 0)
  for (let i = d.length - 1; i >= 0; i--) {
    if (d[i]! >= PARTE_MIN || d.length === 1) continue
    const viz = i > 0 ? i - 1 : d.findIndex((x, k) => k > i && x > 0)
    if (viz < 0) continue
    d[viz]! += d[i]!
    d[i] = 0
  }
  return d
}

// ───────────────────────── 6.18 Conteúdo do Mentor ─────────────────────────

const RANK_INCIDENCIA: Record<Incidencia, number> = { alta: 0, media: 1, baixa: 2 }
export const rankIncidencia = (i: Incidencia | null | undefined): number => RANK_INCIDENCIA[i ?? 'media']

/**
 * Ordem de estudo escolhida pelo Mentor: mais cobrado (incidência), ainda não visto antes de já visto, e o
 * pré-requisito (introdutório) logo antes do tópico que ele destrava. Empate pela ordem do edital.
 */
export function ordenarTopicosMentor<T extends TopicoMeta>(topicos: T[]): T[] {
  const porId = new Map(topicos.map((t) => [t.id, t]))
  const visto = (t: T) => !!t.teoriaConcluidaEm
  const base = [...topicos].sort((a, b) => Number(visto(a)) - Number(visto(b)) || rankIncidencia(a.incidencia) - rankIncidencia(b.incidencia) || a.ordem - b.ordem)
  const saida: T[] = []
  const incluidos = new Set<string>()
  const emAndamento = new Set<string>()
  const incluir = (t: T) => {
    if (incluidos.has(t.id) || emAndamento.has(t.id)) return
    emAndamento.add(t.id)
    for (const r of t.prereqs) {
      const pre = porId.get(r)
      if (pre && !visto(pre)) incluir(pre)
    }
    emAndamento.delete(t.id)
    if (!incluidos.has(t.id)) (incluidos.add(t.id), saida.push(t))
  }
  for (const t of base) incluir(t)
  return saida
}

/** Tipo do bloco de estudo de um tópico (6.4 passo 5): Lei Seca (ℓ ≥ 2), Mapeamento (ℓ ≥ 3) ou Teoria. */
export const tipoEstudo = (leiSeca: boolean, nivel: number): TipoAtividade => (leiSeca && nivel >= 2 ? 'lei_seca' : nivel >= 3 ? 'mapeamento' : 'teoria')

export type SessaoPlanejada = { topicoId: string | null; activityType: TipoAtividade }

/**
 * Conteúdo das próximas `quantidade` sessões de uma disciplina no Ciclo. Livre: sem tópico. Mentor: questões dos tópicos
 * vistos sem bateria, depois cada tópico novo (na ordem de prioridade) como estudo e questões; no fim, questões soltas.
 * `alternarDe` é para a extra sem assuntos: alterna estudo e questões da matéria, a partir desse tipo.
 */
export function fluxoDeSessoes(topicos: TopicoMeta[], nivel: number, conteudo: ConteudoPlano, quantidade: number, alternarDe?: 'estudo' | 'questoes'): SessaoPlanejada[] {
  if (quantidade <= 0) return []
  if (conteudo === 'livre') return Array.from({ length: quantidade }, () => ({ topicoId: null, activityType: 'livre' as const }))
  if (alternarDe && topicos.length === 0) {
    const estudo = tipoEstudo(false, nivel)
    const primeira = alternarDe === 'estudo' ? 0 : 1
    return Array.from({ length: quantidade }, (_, i) => ({ topicoId: null, activityType: (i + primeira) % 2 === 0 ? estudo : 'questoes' }))
  }
  const ordenados = ordenarTopicosMentor(topicos)
  const fluxo: SessaoPlanejada[] = []
  for (const t of ordenados) if (t.teoriaConcluidaEm && !t.temBateria) fluxo.push({ topicoId: t.id, activityType: 'questoes' })
  for (const t of ordenados) if (!t.teoriaConcluidaEm && !t.emAndamento) fluxo.push({ topicoId: t.id, activityType: tipoEstudo(t.leiSeca, nivel) }, { topicoId: t.id, activityType: 'questoes' })
  while (fluxo.length < quantidade) fluxo.push({ topicoId: null, activityType: 'questoes' })
  return fluxo.slice(0, quantidade)
}

export type EntradaMotivo = {
  kind: KindItem
  activityType: TipoAtividade | null
  incidencia: Incidencia | null
  /** 'usuario': a pessoa ajustou em Edital */
  incidenciaOrigem?: 'dossie' | 'usuario'
  visto: boolean
  infracao: boolean
  /** títulos dos tópicos pendentes que este tópico destrava (pré-requisito) */
  abre: string[]
  continuacao: boolean
}

const NOME_INCIDENCIA: Record<Incidencia, string> = { alta: 'alta', media: 'média', baixa: 'baixa' }

/** Frases curtas de "Por que este bloco" (6.15), da mais para a menos importante. */
export function motivosDoBloco(e: EntradaMotivo): string[] {
  if (e.kind === 'reinforcement') return ['Reforço com prazo']
  if (e.kind === 'deepening') return ['Aprofundamento opcional: você escolhe a disciplina']
  const m: string[] = []
  if (e.continuacao) m.push('Continuação do bloco anterior')
  if (e.activityType === 'livre') return [...m, 'Estudo livre: você escolhe o assunto']
  if (e.infracao && e.activityType === 'questoes') m.push('Reforço vencido: questões obrigatórias')
  else if (e.activityType === 'questoes') m.push('Fixar o que você já estudou')
  else if (e.activityType === 'revisao') m.push('Revisão do que você já estudou')
  else if (e.activityType === 'teste') m.push('Teste da semana')
  else {
    if (e.incidencia) m.push(`Incidência ${NOME_INCIDENCIA[e.incidencia]}${e.incidenciaOrigem === 'usuario' ? ', ajustada por você' : ' nos dossiês'}`)
    if (!e.visto) m.push('Ainda não visto')
  }
  if (e.abre.length > 0) m.push(`Abre ${e.abre.join(', ')}`)
  return m
}
