// SPEC 6.4 — Geração da Meta Semanal.
import { agruparPorMateria } from './cronograma'
import { dividirComLimites, repartir } from './divisao'
import { dividirComFatia, FATIA_EXTRAS } from './extras'
import { descontar, juntarFaixas, minutoDoDia, somaDasFaixas, tamanhosPorFaixa, type Faixa } from './horarios'
import { fator, PARAMETROS_PADRAO, type KindItem, type Parametros, type TipoAtividade } from './parametros'
import type { NivelReforco } from './reforcos'
import { diaDeEstudo, somarDias, FUSO } from './tempo'
import { blocosDoFluxo, duracoesDoBloco, ordenarTopicosMentor, tamanhosDoDia, tipoEstudo, type ParteBloco, type SessaoPlanejada } from './planejamento'

export const BLOCO_MIN = 60
export const APROFUNDAMENTO_MIN = 30

/** Incidência do tópico na prova (dossiês); sem dado conta como média. */
export type Incidencia = 'alta' | 'media' | 'baixa'
/** SPEC 6.18: quem escolhe o assunto. Sem valor = ordem do edital (comportamento anterior). */
export type ConteudoPlano = 'mentor' | 'livre'
/** SPEC 6.16: Cronograma (datas e horários) ou Ciclo (sequência, sem blocos datados). */
export type ModoPlano = 'cronograma' | 'ciclo'

/**
 * `extra`: matéria que a pessoa acrescentou, fora do edital. `blocosAntes`: os que ela já teve (no banco e nos trechos
 * anteriores do cronograma), para a alternância de quem não tem tópicos continuar de onde parou; só a paridade importa.
 */
export type DisciplinaMeta = { id: string; w: number; nivel: number; extra?: boolean; blocosAntes?: number }
export type ReforcoMeta = { id: string; disciplinaId: string; topicoId: string | null; nivel: NivelReforco; duracaoMin: number; expiresAt: string }
export type TopicoMeta = {
  id: string
  disciplinaId: string
  ordem: number
  leiSeca: boolean
  prereqs: string[]
  /** dia (AAAA-MM-DD) em que Teoria ou Mapeamento foi concluído */
  teoriaConcluidaEm: string | null
  revisaoEm: string | null
  temBateria: boolean
  infracao: boolean
  incidencia?: Incidencia | null
  /** há um card de continuação pendente deste tópico (6.15): não agendar outro bloco de estudo */
  emAndamento?: boolean
  /** há revisão marcada pendente deste tópico (6.4): não criar a automática */
  revisaoMarcada?: boolean
}

export type EntradaMeta = {
  /** primeiro dia do período (de 1 a 7 dias, contados por `disponibilidade`) */
  semanaInicio: string
  /** primeiro dia com capacidade (geração no meio da semana) */
  aPartirDe: string
  /** minutos de cada dia do período, na ordem dos dias */
  disponibilidade: number[]
  /**
   * Horários fixos: data → intervalos livres, já sem a Arena, sem o que está ocupado e, hoje, só o que resta. Data
   * ausente = dia sem tempo. Com ele, os minutos de `disponibilidade` não contam, e `blocoMin` ausente vale 60.
   */
  livres?: Record<string, Faixa[]>
  disciplinas: DisciplinaMeta[]
  reforcos: ReforcoMeta[]
  topicos: TopicoMeta[]
  semanasDeUso: number
  conteudo?: ConteudoPlano
  /** no Ciclo a meta só aloca reforços: os blocos vêm da volta (6.17) */
  modo?: ModoPlano
  /** 6.20: duração do bloco (min). Sem valor = blocos de 60 sem bloco menor, como antes */
  blocoMin?: number
  /** 6.20: máximo de matérias diferentes por dia (reforços não contam); null/ausente = sem limite */
  maxMateriasDia?: number | null
  /** 6.16: peso de cada matéria na divisão dos blocos; ausente = s(d) */
  pesosBlocos?: Record<string, number>
  /** % dos blocos que vai para as matérias extras; ausente = 20. Com ajuste em `pesosBlocos`, não conta */
  fatiaExtras?: number
  /**
   * 6.20: cards pendentes que a regeração mantém no dia (Mapeamento de falso domínio e afins). Não ocupam bloco,
   * mas a matéria deles conta no limite de matérias do dia.
   */
  fixos?: { data: string; disciplinaId: string }[]
  /** 6.16: minutos do dia já tomados pelos blocos da pessoa e pelos que ela já começou; com `livres`, já vêm descontados */
  ocupados?: { data: string; minutos: number }[]
  /** 6.23: minutos que o mentor ainda pode somar a esta semana, além da disponibilidade */
  extraMin?: number
  fuso?: string
}

export const minutosOcupados = (ocupados: { data: string; minutos: number }[] | undefined, data: string): number => (ocupados ?? []).reduce((a, x) => a + (x.data === data ? x.minutos : 0), 0)

export type ItemMeta = {
  chave: string
  kind: KindItem
  activityType: TipoAtividade | null
  /** '' no aprofundamento: você escolhe a disciplina */
  disciplinaId: string
  topicoId: string | null
  duracaoMin: number
  /** null = bandeja (não coube na semana) */
  data: string | null
  ordem: number
  reforcoId?: string
  /** 6.20: cards do mesmo bloco têm o mesmo número (só quando o planejamento define a duração do bloco) */
  bloco?: number
  /** 6.23: somado à semana pelo mentor, fora do limite da pessoa */
  extra?: boolean
}

export type DiaMeta = { data: string; cap: number; blocos: number; sobra: number; tamanhos?: number[] }
export type Meta = { dias: DiaMeta[]; itens: ItemMeta[]; bandeja: ItemMeta[]; n: number; porDisciplina: Record<string, number> }

const EPS = 1e-9
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000)

/** Passo 4: método do maior resto sobre s(d) = w(d) · fatorNivel(ℓ(d)). */
export function distribuirBlocos(n: number, disciplinas: DisciplinaMeta[], p: Parametros = PARAMETROS_PADRAO): Record<string, number> {
  const s = disciplinas.map((d) => d.w * fator(p, d.nivel))
  const soma = s.reduce((a, x) => a + x, 0)
  const r: Record<string, number> = Object.fromEntries(disciplinas.map((d) => [d.id, 0]))
  if (n <= 0 || soma <= 0) return r
  const q = disciplinas.map((d, i) => ({ d, q: (n * s[i]!) / soma }))
  for (const x of q) r[x.d.id] = Math.floor(x.q + EPS)
  let resto = n - Object.values(r).reduce((a, x) => a + x, 0)
  const ordem = [...q].sort((a, b) => {
    const ra = a.q - Math.floor(a.q + EPS)
    const rb = b.q - Math.floor(b.q + EPS)
    if (Math.abs(ra - rb) > EPS) return rb - ra
    if (Math.abs(a.d.w - b.d.w) > EPS) return b.d.w - a.d.w
    return a.d.id.localeCompare(b.d.id)
  })
  for (const x of ordem) {
    if (resto <= 0) break
    r[x.d.id]!++
    resto--
  }
  return r
}

/**
 * Passo 4: pelo ajuste da pessoa (6.16), como proporção; sem ele, por s(d), com a `fatia` (%) das extras quando há alguma.
 * Com `maximo`, quem passa para nele e o resto vai para as outras.
 */
export function blocosPorMateria(n: number, disciplinas: DisciplinaMeta[], pesos: Record<string, number> | undefined, p: Parametros = PARAMETROS_PADRAO, maximo = Infinity, fatia: number = FATIA_EXTRAS.padrao): Record<string, number> {
  const v = disciplinas.map((d) => pesos?.[d.id] ?? 0)
  const ajustado = v.some((x) => x > 0)
  if (!ajustado && disciplinas.some((d) => d.extra)) return dividirComFatia(n, disciplinas, fatia, p, maximo)
  const partes = ajustado ? repartir(Math.max(0, n), v) : null
  const r = partes ? Object.fromEntries(disciplinas.map((d, i) => [d.id, partes[i]!])) : distribuirBlocos(n, disciplinas, p)
  if (!Object.values(r).some((x) => x > maximo)) return r
  const itens = disciplinas.map((d, i) => ({ id: d.id, s: ajustado ? v[i]! : d.w * fator(p, d.nivel) }))
  return dividirComLimites(Math.min(n, maximo * itens.length), itens, 0, maximo)
}

type Bloco = { disciplinaId: string; activityType: TipoAtividade | null; topicoId: string | null }

/** Passo 5: escolhe o tipo (e o tópico) de cada bloco de uma disciplina. */
function escolherTipos(d: DisciplinaMeta, nd: number, topicos: TopicoMeta[], concluidos: Set<string>, agendados: Set<string>, semanaInicio: string, p: Parametros, conteudo?: ConteudoPlano): Bloco[] {
  const out: Bloco[] = []
  const add = (activityType: TipoAtividade | null, topicoId: string | null) => out.length < nd && out.push({ disciplinaId: d.id, activityType, topicoId })
  if (conteudo === 'livre') {
    // Livre: só disciplina e tempo; o tópico e o tipo são escolhidos ao registrar.
    for (let i = 0; i < nd; i++) add('livre', null)
    return out
  }
  const doEdital = topicos.filter((t) => t.disciplinaId === d.id).sort((a, b) => a.ordem - b.ordem)
  const ts = conteudo === 'mentor' ? ordenarTopicosMentor(doEdital) : doEdital

  if (ts.length === 0) {
    // Sem tópicos no edital: alterna estudo (Teoria se ℓ ≤ 2, Mapeamento se ℓ ≥ 3) e Questões.
    const estudo: TipoAtividade = d.nivel <= 2 ? 'teoria' : 'mapeamento'
    for (let i = 0; i < nd; i++) add(((d.blocosAntes ?? 0) + i) % 2 === 0 ? estudo : 'questoes', null)
    return out
  }

  const questoes = new Set<string>()
  // 1. infração → Questões do tópico
  for (const t of ts) if (t.infracao && !questoes.has(t.id)) add('questoes', t.id), questoes.add(t.id)
  // 2. no máximo uma Revisão por semana
  const rev = ts.find((t) => t.teoriaConcluidaEm && diasEntre(t.teoriaConcluidaEm, semanaInicio) >= 7 && (!t.revisaoEm || diasEntre(t.revisaoEm, semanaInicio) >= 30) && !t.revisaoMarcada)
  // 3. Teoria concluída e sem bateria válida → Questões
  const semBateria = ts.filter((t) => t.teoriaConcluidaEm && !t.temBateria && !questoes.has(t.id))
  // 4. próximo tópico liberado (recomeça após cada inclusão para liberar dependentes)
  const estudar = (limite: number) => {
    let progresso = true
    while (out.length < limite && progresso) {
      progresso = false
      for (const t of ts) {
        if (t.teoriaConcluidaEm || agendados.has(t.id) || t.emAndamento) continue
        if (!t.prereqs.every((r) => concluidos.has(r) || agendados.has(r))) continue
        add(tipoEstudo(t.leiSeca, d.nivel), t.id)
        agendados.add(t.id)
        progresso = true
        break
      }
    }
  }
  const reforcar = () => {
    if (rev) add('revisao', rev.id)
    for (const t of semBateria) if (!questoes.has(t.id)) add('questoes', t.id), questoes.add(t.id)
  }
  if (conteudo === 'mentor') {
    // Mentor: estudo por prioridade; revisões e questões de reforço por último, com a última vaga reservada a elas
    const reserva = (rev || semBateria.length > 0) && nd - out.length >= 2 ? 1 : 0
    estudar(nd - reserva)
    reforcar()
    estudar(nd)
  } else {
    reforcar()
    estudar(nd)
  }
  // Sem mais tópicos para estudar: o resto vira Questões da disciplina.
  while (out.length < nd) add('questoes', null)
  return out
}

type BlocoP = { disciplinaId: string; partes: ParteBloco[] }
const umaParte = (b: Bloco): BlocoP => ({ disciplinaId: b.disciplinaId, partes: [{ activityType: b.activityType as TipoAtividade, topicoId: b.topicoId, frac: 1 }] })

/**
 * 6.20: fluxo de uma matéria para blocos longos (estudo + questões do mesmo tópico). Infração primeiro; no Mentor,
 * tópicos novos por prioridade e as pendências (revisão, questões de tópico visto) perto do fim; sem conteúdo, pendências antes.
 */
function fluxoLongo(d: DisciplinaMeta, nd: number, topicos: TopicoMeta[], concluidos: Set<string>, semanaInicio: string, conteudo?: ConteudoPlano): SessaoPlanejada[] {
  if (nd <= 0) return []
  if (conteudo === 'livre') return Array.from({ length: nd }, () => ({ topicoId: null, activityType: 'livre' as const }))
  const doEdital = topicos.filter((t) => t.disciplinaId === d.id).sort((a, b) => a.ordem - b.ordem)
  const ts = conteudo === 'mentor' ? ordenarTopicosMentor(doEdital) : doEdital
  if (ts.length === 0) {
    const estudo: TipoAtividade = d.nivel <= 2 ? 'teoria' : 'mapeamento'
    return Array.from({ length: nd }, () => [{ topicoId: null, activityType: estudo }, { topicoId: null, activityType: 'questoes' as const }]).flat()
  }
  const infracao = ts.filter((t) => t.infracao).map((t) => ({ topicoId: t.id, activityType: 'questoes' as const }))
  const rev = ts.find((t) => t.teoriaConcluidaEm && diasEntre(t.teoriaConcluidaEm, semanaInicio) >= 7 && (!t.revisaoEm || diasEntre(t.revisaoEm, semanaInicio) >= 30) && !t.revisaoMarcada)
  const pend: SessaoPlanejada[] = [
    ...(rev ? [{ topicoId: rev.id, activityType: 'revisao' as const }] : []),
    ...ts.filter((t) => t.teoriaConcluidaEm && !t.temBateria && !t.infracao).map((t) => ({ topicoId: t.id, activityType: 'questoes' as const }))
  ]
  const vistos = new Set(concluidos)
  const novos = (k: number): SessaoPlanejada[] => {
    const out: SessaoPlanejada[] = []
    for (let progresso = true; out.length < 2 * k && progresso; ) {
      progresso = false
      for (const t of ts) {
        if (t.teoriaConcluidaEm || vistos.has(t.id) || t.emAndamento || !t.prereqs.every((r) => vistos.has(r))) continue
        out.push({ topicoId: t.id, activityType: tipoEstudo(t.leiSeca, d.nivel) }, { topicoId: t.id, activityType: 'questoes' })
        vistos.add(t.id)
        progresso = true
        break
      }
    }
    return out
  }
  const blocosPend = (xs: unknown[]) => Math.ceil(xs.length / 3)
  const livres = nd - blocosPend(infracao)
  if (conteudo === 'mentor') {
    const reserva = pend.length > 0 && livres >= 2 ? blocosPend(pend) : 0
    const primeiro = novos(Math.max(0, livres - reserva))
    return [...infracao, ...primeiro, ...pend, ...novos(nd)]
  }
  return [...infracao, ...pend, ...novos(nd)]
}

const ESTUDO: TipoAtividade[] = ['teoria', 'mapeamento', 'lei_seca']
const ehEstudo = (t: TipoAtividade | null): boolean => t !== null && ESTUDO.includes(t)

export function gerarMeta(e: EntradaMeta, p: Parametros = PARAMETROS_PADRAO): Meta {
  const fuso = e.fuso ?? FUSO
  const longo = e.blocoMin !== undefined || e.livres !== undefined
  const blocoMin = e.blocoMin ?? BLOCO_MIN

  // Passo 1 — capacidade por dia; com horários fixos, os intervalos livres de cada data
  const faixas = e.livres && e.disponibilidade.slice(0, 7).map((_, i) => {
    const data = somarDias(e.semanaInicio, i)
    return data < e.aPartirDe ? [] : juntarFaixas(e.livres![data] ?? [])
  })
  const dias: DiaMeta[] = e.disponibilidade.slice(0, 7).map((disp, i) => {
    const data = somarDias(e.semanaInicio, i)
    const cap = data < e.aPartirDe ? 0 : faixas ? somaDasFaixas(faixas[i]!) : Math.max(0, disp - p.arenaMinDia - minutosOcupados(e.ocupados, data))
    if (longo) return { data, cap, blocos: 0, sobra: cap }
    const blocos = Math.floor(cap / BLOCO_MIN)
    return { data, cap, blocos, sobra: cap - BLOCO_MIN * blocos }
  })
  const porDia: ItemMeta[][] = dias.map(() => [])
  const bandeja: ItemMeta[] = []
  let seq = 0
  const chave = (k: string) => `${k}-${++seq}`

  // Passo 2 — reforços primeiro, por prazo; os mais urgentes cabem no tempo do mentor (6.23)
  let extraLivre = e.extraMin ?? 0
  const extraNoDia = dias.map(() => 0)
  for (const r of [...e.reforcos].sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt))) {
    const limite = diaDeEstudo(r.expiresAt, fuso)
    let candidatos = dias.map((d, i) => ({ d, i })).filter(({ d }) => d.data >= e.aPartirDe && d.data <= limite)
    if (candidatos.length === 0) candidatos = dias.map((d, i) => ({ d, i })).filter(({ d }) => d.data >= e.aPartirDe)
    const item: ItemMeta = { chave: chave('r'), kind: 'reinforcement', activityType: null, disciplinaId: r.disciplinaId, topicoId: r.topicoId, duracaoMin: r.duracaoMin, data: null, ordem: 0, reforcoId: r.id }
    if (r.duracaoMin <= extraLivre) {
      const comTempo = candidatos.filter(({ d, i }) => (faixas ? d.cap : (e.disponibilidade[i] ?? 0)) > 0)
      const [dia] = [...(comTempo.length ? comTempo : candidatos)].sort((a, b) => extraNoDia[a.i]! - extraNoDia[b.i]! || a.i - b.i)
      if (dia) {
        extraLivre -= r.duracaoMin
        extraNoDia[dia.i]! += r.duracaoMin
        porDia[dia.i]!.push({ ...item, data: dia.d.data, extra: true })
        continue
      }
    }
    if (faixas) {
      // no começo do primeiro intervalo em que cabe inteiro; no dia em que vence, só se terminar antes do prazo
      const inicioEm = ({ d, i }: { d: DiaMeta; i: number }) => {
        const ate = d.data === limite ? minutoDoDia(r.expiresAt, fuso) : Infinity
        return faixas[i]!.find(([ini, fim]) => ini + r.duracaoMin <= Math.min(fim, ate))?.[0]
      }
      const onde = candidatos.find((c) => inicioEm(c) !== undefined)
      if (!onde) {
        bandeja.push(item)
        continue
      }
      const ini = inicioEm(onde)!
      faixas[onde.i] = descontar(faixas[onde.i]!, [{ ini, fim: ini + r.duracaoMin }])
      onde.d.sobra -= r.duracaoMin
      porDia[onde.i]!.push({ ...item, data: onde.d.data })
      continue
    }
    let alvo = candidatos.find(({ d }) => d.sobra >= r.duracaoMin)
    if (!alvo) {
      alvo = candidatos.find(({ d }) => d.blocos > 0)
      if (alvo) {
        alvo.d.blocos--
        alvo.d.sobra += BLOCO_MIN
      }
    }
    if (!alvo) {
      bandeja.push(item)
      continue
    }
    alvo.d.sobra -= r.duracaoMin
    porDia[alvo.i]!.push({ ...item, data: alvo.d.data })
  }

  // 6.20: com a duração do bloco definida, o que sobra depois dos reforços vira blocos (e um bloco menor)
  if (longo && e.modo !== 'ciclo')
    for (const [i, d] of dias.entries()) {
      d.tamanhos = faixas ? tamanhosPorFaixa(faixas[i]!, blocoMin) : tamanhosDoDia(d.sobra, blocoMin)
      d.blocos = d.tamanhos.length
      d.sobra -= d.tamanhos.reduce((a, x) => a + x, 0)
    }

  // Passo 3 — aprofundamentos opcionais
  const aprofundamentos: ItemMeta[][] = dias.map(() => [])
  dias.forEach((d, i) => {
    if (!longo && e.modo !== 'ciclo' && d.sobra >= APROFUNDAMENTO_MIN) {
      d.sobra -= APROFUNDAMENTO_MIN
      aprofundamentos[i]!.push({ chave: chave('a'), kind: 'deepening', activityType: null, disciplinaId: '', topicoId: null, duracaoMin: APROFUNDAMENTO_MIN, data: d.data, ordem: 0 })
    }
  })

  // Passo 4 — blocos por disciplina
  const n = dias.reduce((a, d) => a + d.blocos, 0)
  const porDisciplina = blocosPorMateria(n, e.disciplinas, e.pesosBlocos, p, Infinity, e.fatiaExtras)

  // Passo 5 — tipo de cada bloco
  const concluidos = new Set(e.topicos.filter((t) => t.teoriaConcluidaEm).map((t) => t.id))
  const agendados = new Set<string>()
  const filas = new Map<string, BlocoP[]>()
  for (const d of e.disciplinas) {
    const nd = porDisciplina[d.id] ?? 0
    if (longo && blocoMin > 60) {
      const blocos = blocosDoFluxo(fluxoLongo(d, nd, e.topicos, concluidos, e.semanaInicio, e.conteudo), nd)
      for (const b of blocos) for (const x of b) if (x.topicoId && ehEstudo(x.activityType)) agendados.add(x.topicoId)
      filas.set(d.id, blocos.map((partes) => ({ disciplinaId: d.id, partes })))
    } else filas.set(d.id, escolherTipos(d, nd, e.topicos, concluidos, agendados, e.semanaInicio, p, e.conteudo).map(umaParte))
  }
  const ordemDisc = [...e.disciplinas].sort((a, b) => (porDisciplina[b.id] ?? 0) - (porDisciplina[a.id] ?? 0) || b.w - a.w || a.id.localeCompare(b.id))
  if (e.conteudo !== 'livre' && e.semanasDeUso >= 3 && ordemDisc[0] && (porDisciplina[ordemDisc[0].id] ?? 0) > 0) {
    const fila = filas.get(ordemDisc[0].id)!
    fila[fila.length - 1] = { disciplinaId: ordemDisc[0].id, partes: [{ activityType: 'teste', topicoId: null, frac: 1 }] }
  }

  // Passo 6 — alocar intercalando disciplinas
  const sequencia: BlocoP[] = []
  for (let rodada = 0; sequencia.length < n; rodada++) {
    let algum = false
    for (const d of ordemDisc) {
      const b = filas.get(d.id)![rodada]
      if (b) sequencia.push(b), (algum = true)
    }
    if (!algum) break
  }
  const prereqs = new Map(e.topicos.map((t) => [t.id, t.prereqs]))
  const materiaDo = new Map(e.topicos.map((t) => [t.id, t.disciplinaId]))
  const estudosDo = (b: BlocoP) => b.partes.filter((x) => x.topicoId && ehEstudo(x.activityType)).map((x) => x.topicoId!)
  const estudoNaSemana = new Set(sequencia.flatMap(estudosDo))
  const diaDoEstudo = new Map<string, number>()
  const usados = dias.map(() => 0)
  const contagem = dias.map(() => new Map<string, number>())
  const fixas = dias.map((d) => new Set((e.fixos ?? []).filter((f) => f.data === d.data).map((f) => f.disciplinaId)))
  /** matérias distintas do dia: as dos blocos alocados e as dos cards mantidos */
  const materiasDoDia = (i: number) => new Set([...contagem[i]!.keys(), ...fixas[i]!]).size
  let nBloco = 0

  /** Menor dia possível para o bloco, ou null se ainda depende de algo não alocado. */
  const diaMinimo = (b: BlocoP): number | null => {
    const proprios = new Set(estudosDo(b))
    let min = 0
    for (const x of b.partes) {
      if (!x.topicoId) continue
      const deps = ehEstudo(x.activityType) ? (prereqs.get(x.topicoId) ?? []) : [x.topicoId, ...(prereqs.get(x.topicoId) ?? [])]
      for (const r of deps) {
        if (proprios.has(r) || !estudoNaSemana.has(r)) continue
        const dia = diaDoEstudo.get(r)
        if (dia === undefined) return null
        // no mesmo dia as matérias são reagrupadas: só dentro da própria matéria a ordem é garantida
        min = Math.max(min, materiaDo.get(r) === b.disciplinaId ? dia : dia + 1)
      }
    }
    return min
  }
  const cards = (b: BlocoP, min: number, data: string | null): ItemMeta[] => {
    const durs = duracoesDoBloco(min, b.partes)
    const num = longo ? { bloco: ++nBloco } : {}
    return b.partes.flatMap((x, k) => (durs[k]! > 0 ? [{ chave: chave('b'), kind: 'activity' as const, activityType: x.activityType, disciplinaId: b.disciplinaId, topicoId: x.topicoId, duracaoMin: durs[k]!, data, ordem: 0, ...num }] : []))
  }
  // o lugar de cada bloco, na ordem em que entrou; os cards só são criados depois, porque um bloco ainda pode trocar de dia
  const postos: { bloco: BlocoP; dia: number; vaga: number }[] = []
  const cabeNaMateria = (i: number, disciplina: string): boolean => {
    const ja = contagem[i]!.get(disciplina) ?? 0
    if (ja >= 2) return false
    return !(e.maxMateriasDia && ja === 0 && !fixas[i]!.has(disciplina) && materiasDoDia(i) >= e.maxMateriasDia)
  }
  const contar = (i: number, disciplina: string, mais: number) => {
    const n = (contagem[i]!.get(disciplina) ?? 0) + mais
    if (n > 0) contagem[i]!.set(disciplina, n)
    else contagem[i]!.delete(disciplina)
  }
  const por = (b: BlocoP, i: number, vaga: number) => {
    postos.push({ bloco: b, dia: i, vaga })
    contar(i, b.disciplinaId, 1)
    for (const t of estudosDo(b)) diaDoEstudo.set(t, i)
  }
  /** tópicos de que outro bloco da semana depende: quem os carrega não troca de dia */
  const dependidos = new Set(
    sequencia.flatMap((b) => {
      const proprios = new Set(estudosDo(b))
      return b.partes.flatMap((x) => (x.topicoId ? [...(ehEstudo(x.activityType) ? [] : [x.topicoId]), ...(prereqs.get(x.topicoId) ?? [])].filter((r) => !proprios.has(r)) : []))
    })
  )
  /** Os dias com vaga já têm 2 blocos da matéria: um bloco de outra matéria vai para um deles e abre lugar para este. */
  const trocar = (b: BlocoP, min: number): boolean => {
    for (let i = min; i < dias.length; i++)
      for (const q of postos) {
        if (q.dia !== i || q.bloco.disciplinaId === b.disciplinaId || estudosDo(q.bloco).some((t) => dependidos.has(t))) continue
        const outro = q.bloco.disciplinaId
        contar(i, outro, -1)
        if (cabeNaMateria(i, b.disciplinaId)) {
          const minimo = diaMinimo(q.bloco)!
          const j = dias.findIndex((d, k) => k !== i && k >= minimo && usados[k]! < d.blocos && cabeNaMateria(k, outro))
          if (j >= 0) {
            const vaga = q.vaga
            q.dia = j
            q.vaga = usados[j]!++
            contar(j, outro, 1)
            for (const t of estudosDo(q.bloco)) diaDoEstudo.set(t, j)
            por(b, i, vaga)
            return true
          }
        }
        contar(i, outro, 1)
      }
    return false
  }
  const tentar = (b: BlocoP): boolean => {
    const min = diaMinimo(b)
    if (min === null) return false
    for (let i = min; i < dias.length; i++) {
      if (usados[i]! >= dias[i]!.blocos || !cabeNaMateria(i, b.disciplinaId)) continue
      por(b, i, usados[i]!++)
      return true
    }
    return trocar(b, min)
  }
  const adiados: BlocoP[] = []
  const semLugar: BlocoP[] = []
  for (const b of sequencia) {
    if (!tentar(b)) (diaMinimo(b) === null ? adiados : semLugar).push(b)
    for (let mudou = true; mudou; ) {
      mudou = false
      for (let k = 0; k < adiados.length; k++) {
        if (diaMinimo(adiados[k]!) !== null) {
          const [x] = adiados.splice(k, 1)
          if (!tentar(x!)) semLugar.push(x!)
          mudou = true
          break
        }
      }
    }
  }
  for (const q of postos) porDia[q.dia]!.push(...cards(q.bloco, longo ? dias[q.dia]!.tamanhos![q.vaga]! : BLOCO_MIN, dias[q.dia]!.data))
  for (const b of [...adiados, ...semLugar]) bandeja.push(...cards(b, blocoMin, null))

  // 6.20: blocos que ficaram vazios (limite de matérias) viram aprofundamento
  if (longo && e.modo !== 'ciclo')
    dias.forEach((d, i) => {
      const vagos = (d.tamanhos ?? []).slice(usados[i]!)
      // com horários fixos, um por bloco vago: a soma de blocos de faixas diferentes não caberia em nenhuma
      for (const vago of faixas ? vagos : [vagos.reduce((a, x) => a + x, 0)]) {
        if (vago >= APROFUNDAMENTO_MIN) aprofundamentos[i]!.push({ chave: chave('a'), kind: 'deepening', activityType: null, disciplinaId: '', topicoId: null, duracaoMin: vago, data: d.data, ordem: 0 })
      }
    })

  // Ordem no dia: uma matéria de cada vez, a que tem reforço primeiro; aprofundamento no fim.
  const itens: ItemMeta[] = []
  porDia.forEach((lista, i) => {
    agruparPorMateria([...lista, ...aprofundamentos[i]!]).forEach((x, ordem) => itens.push({ ...x, ordem }))
  })
  bandeja.forEach((x, ordem) => (x.ordem = ordem))
  return { dias, itens, bandeja, n, porDisciplina }
}
