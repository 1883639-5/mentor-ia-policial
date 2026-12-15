// SPEC 6.4 — Geração da Meta Semanal.
import { fator, PARAMETROS_PADRAO, type KindItem, type Parametros, type TipoAtividade } from './parametros'
import type { NivelReforco } from './reforcos'
import { diaDeEstudo, somarDias, FUSO } from './tempo'
import { ordenarTopicosMentor, tipoEstudo } from './planejamento'

export const BLOCO_MIN = 60
export const APROFUNDAMENTO_MIN = 30

/** Incidência do tópico na prova (dossiês); sem dado conta como média. */
export type Incidencia = 'alta' | 'media' | 'baixa'
/** SPEC 6.18: quem escolhe o assunto. Sem valor = ordem do edital (comportamento anterior). */
export type ConteudoPlano = 'mentor' | 'livre'
/** SPEC 6.16: Cronograma (datas e horários) ou Ciclo (sequência, sem blocos datados). */
export type ModoPlano = 'cronograma' | 'ciclo'

export type DisciplinaMeta = { id: string; w: number; nivel: number }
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
}

export type EntradaMeta = {
  /** segunda-feira da semana */
  semanaInicio: string
  /** primeiro dia com capacidade (geração no meio da semana) */
  aPartirDe: string
  /** minutos por dia, segunda (0) a domingo (6) */
  disponibilidade: number[]
  disciplinas: DisciplinaMeta[]
  reforcos: ReforcoMeta[]
  topicos: TopicoMeta[]
  semanasDeUso: number
  conteudo?: ConteudoPlano
  /** no Ciclo a meta só aloca reforços: os blocos vêm da volta (6.17) */
  modo?: ModoPlano
  fuso?: string
}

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
}

export type DiaMeta = { data: string; cap: number; blocos: number; sobra: number }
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
    for (let i = 0; i < nd; i++) add(i % 2 === 0 ? estudo : 'questoes', null)
    return out
  }

  const questoes = new Set<string>()
  // 1. infração → Questões do tópico
  for (const t of ts) if (t.infracao && !questoes.has(t.id)) add('questoes', t.id), questoes.add(t.id)
  // 2. no máximo uma Revisão por semana
  const rev = ts.find((t) => t.teoriaConcluidaEm && diasEntre(t.teoriaConcluidaEm, semanaInicio) >= 7 && (!t.revisaoEm || diasEntre(t.revisaoEm, semanaInicio) >= 30))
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

const ESTUDO: TipoAtividade[] = ['teoria', 'mapeamento', 'lei_seca']
const ehEstudo = (t: TipoAtividade | null): boolean => t !== null && ESTUDO.includes(t)

export function gerarMeta(e: EntradaMeta, p: Parametros = PARAMETROS_PADRAO): Meta {
  const fuso = e.fuso ?? FUSO

  // Passo 1 — capacidade por dia
  const dias: DiaMeta[] = e.disponibilidade.slice(0, 7).map((disp, i) => {
    const data = somarDias(e.semanaInicio, i)
    const cap = data < e.aPartirDe ? 0 : Math.max(0, disp - p.arenaMinDia)
    const blocos = Math.floor(cap / BLOCO_MIN)
    return { data, cap, blocos, sobra: cap - BLOCO_MIN * blocos }
  })
  const porDia: ItemMeta[][] = dias.map(() => [])
  const bandeja: ItemMeta[] = []
  let seq = 0
  const chave = (k: string) => `${k}-${++seq}`

  // Passo 2 — reforços primeiro, por prazo
  for (const r of [...e.reforcos].sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt))) {
    const limite = diaDeEstudo(r.expiresAt, fuso)
    let candidatos = dias.map((d, i) => ({ d, i })).filter(({ d }) => d.data >= e.aPartirDe && d.data <= limite)
    if (candidatos.length === 0) candidatos = dias.map((d, i) => ({ d, i })).filter(({ d }) => d.data >= e.aPartirDe)
    const item: ItemMeta = { chave: chave('r'), kind: 'reinforcement', activityType: null, disciplinaId: r.disciplinaId, topicoId: r.topicoId, duracaoMin: r.duracaoMin, data: null, ordem: 0, reforcoId: r.id }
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

  // Passo 3 — aprofundamentos opcionais
  const aprofundamentos: ItemMeta[][] = dias.map(() => [])
  dias.forEach((d, i) => {
    if (e.modo !== 'ciclo' && d.sobra >= APROFUNDAMENTO_MIN) {
      d.sobra -= APROFUNDAMENTO_MIN
      aprofundamentos[i]!.push({ chave: chave('a'), kind: 'deepening', activityType: null, disciplinaId: '', topicoId: null, duracaoMin: APROFUNDAMENTO_MIN, data: d.data, ordem: 0 })
    }
  })

  // Passo 4 — blocos por disciplina
  const n = dias.reduce((a, d) => a + d.blocos, 0)
  const porDisciplina = distribuirBlocos(n, e.disciplinas, p)

  // Passo 5 — tipo de cada bloco
  const concluidos = new Set(e.topicos.filter((t) => t.teoriaConcluidaEm).map((t) => t.id))
  const agendados = new Set<string>()
  const filas = new Map<string, Bloco[]>()
  for (const d of e.disciplinas) filas.set(d.id, escolherTipos(d, porDisciplina[d.id] ?? 0, e.topicos, concluidos, agendados, e.semanaInicio, p, e.conteudo))
  const ordemDisc = [...e.disciplinas].sort((a, b) => (porDisciplina[b.id] ?? 0) - (porDisciplina[a.id] ?? 0) || b.w - a.w || a.id.localeCompare(b.id))
  if (e.conteudo !== 'livre' && e.semanasDeUso >= 3 && ordemDisc[0] && (porDisciplina[ordemDisc[0].id] ?? 0) > 0) {
    const fila = filas.get(ordemDisc[0].id)!
    fila[fila.length - 1] = { disciplinaId: ordemDisc[0].id, activityType: 'teste', topicoId: null }
  }

  // Passo 6 — alocar intercalando disciplinas
  const sequencia: Bloco[] = []
  for (let rodada = 0; sequencia.length < n; rodada++) {
    let algum = false
    for (const d of ordemDisc) {
      const b = filas.get(d.id)![rodada]
      if (b) sequencia.push(b), (algum = true)
    }
    if (!algum) break
  }
  const prereqs = new Map(e.topicos.map((t) => [t.id, t.prereqs]))
  const estudoNaSemana = new Set(sequencia.filter((b) => b.topicoId && ehEstudo(b.activityType)).map((b) => b.topicoId!))
  const diaDoEstudo = new Map<string, number>()
  const livres = dias.map((d) => d.blocos)
  const contagem = dias.map(() => new Map<string, number>())

  /** Menor dia possível para o bloco, ou null se ainda depende de algo não alocado. */
  const diaMinimo = (b: Bloco): number | null => {
    if (!b.topicoId) return 0
    const deps = ehEstudo(b.activityType) ? (prereqs.get(b.topicoId) ?? []) : [b.topicoId, ...(prereqs.get(b.topicoId) ?? [])]
    let min = 0
    for (const r of deps) {
      if (!estudoNaSemana.has(r) || (r === b.topicoId && ehEstudo(b.activityType))) continue
      const dia = diaDoEstudo.get(r)
      if (dia === undefined) return null
      min = Math.max(min, dia)
    }
    return min
  }
  const tentar = (b: Bloco): boolean => {
    const min = diaMinimo(b)
    if (min === null) return false
    for (let i = min; i < dias.length; i++) {
      if (livres[i]! <= 0 || (contagem[i]!.get(b.disciplinaId) ?? 0) >= 2) continue
      livres[i]!--
      contagem[i]!.set(b.disciplinaId, (contagem[i]!.get(b.disciplinaId) ?? 0) + 1)
      porDia[i]!.push({ chave: chave('b'), kind: 'activity', activityType: b.activityType, disciplinaId: b.disciplinaId, topicoId: b.topicoId, duracaoMin: BLOCO_MIN, data: dias[i]!.data, ordem: 0 })
      if (b.topicoId && ehEstudo(b.activityType)) diaDoEstudo.set(b.topicoId, i)
      return true
    }
    return false
  }
  const adiados: Bloco[] = []
  const semLugar: Bloco[] = []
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
  for (const b of [...adiados, ...semLugar]) bandeja.push({ chave: chave('b'), kind: 'activity', activityType: b.activityType, disciplinaId: b.disciplinaId, topicoId: b.topicoId, duracaoMin: BLOCO_MIN, data: null, ordem: 0 })

  // Ordem no dia: reforços, blocos, aprofundamento.
  const itens: ItemMeta[] = []
  porDia.forEach((lista, i) => {
    const doDia = [...lista.filter((x) => x.kind === 'reinforcement'), ...lista.filter((x) => x.kind === 'activity'), ...aprofundamentos[i]!]
    doDia.forEach((x, ordem) => itens.push({ ...x, ordem }))
  })
  bandeja.forEach((x, ordem) => (x.ordem = ordem))
  return { dias, itens, bandeja, n, porDisciplina }
}
