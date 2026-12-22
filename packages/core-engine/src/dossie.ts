// SPEC 6.26 — dossiê: a incidência de cada tópico na prova, num arquivo que a pessoa importa. Regra pura.
import type { EditalDoConcurso } from './concurso'

export const FORMATO_DOSSIE = 'delogocon-dossie/1'
/** 900 KB: cabe com folga no limite de 1 MiB por documento do Firestore (versão web). */
export const LIMITE_DOSSIE = 900 * 1024

const INCIDENCIAS = ['alta', 'media', 'baixa'] as const
type Incidencia = (typeof INCIDENCIAS)[number]
const NOMES: Record<Incidencia, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

export type TopicoDoDossie = { id: string; incidencia: Incidencia; documento: string; pagina?: string; tema?: string }
export type Dossie = {
  formato: typeof FORMATO_DOSSIE
  concurso: string
  editalVersao: string
  topicos: TopicoDoDossie[]
  /** se vier, cobre todas as matérias e fecha com os itens de cada bloco */
  itensPorMateria?: Record<string, number>
  /** de onde vêm os itens por matéria; obrigatória junto com eles */
  notaDoPeso?: string
}
export type EditalDoDossie = EditalDoConcurso & { versao: string }

export type LeituraDoDossie =
  | { ok: true; dossie: Dossie; /** ids que não existem no edital: ficam de fora */ semCorrespondencia: string[]; editalDiferente: boolean }
  | { ok: false; erros: string[] }

/** `antes` e `depois` são textos prontos para a tela: "Alta · Dossiê X, p. 1: Tema". */
export type MudancasDoDossie = {
  novos: { id: string; titulo: string; depois: string }[]
  alterados: { id: string; titulo: string; antes: string; depois: string }[]
  retirados: { id: string; titulo: string; antes: string }[]
  semMudanca: number
  itens: { id: string; nome: string; antes: number; depois: number }[]
}

const texto = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const objeto = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null)

function jsonOuNulo(bruto: string): Record<string, unknown> | null {
  try {
    return objeto(JSON.parse(bruto.trim())) // trim também tira o BOM
  } catch {
    return null
  }
}

/** O Gemini costuma devolver o JSON dentro de uma cerca de código, às vezes com uma frase antes ou depois. */
function abrirJson(bruto: string): Record<string, unknown> | null {
  const cerca = /```[a-z]*\s*\n([\s\S]*?)\n\s*```/i.exec(bruto)
  return jsonOuNulo(bruto) ?? (cerca ? jsonOuNulo(cerca[1]!) : null)
}

/** "Média" → "media"; o que não for uma das três volta como null. */
function lerIncidencia(v: unknown): Incidencia | null {
  const n = texto(v).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return INCIDENCIAS.find((i) => i === n) ?? null
}

function lerTopico(x: unknown, numero: number, erros: string[]): TopicoDoDossie | null {
  const c = objeto(x) ?? {}
  const id = texto(c.id)
  const recusar = (m: string): null => {
    erros.push(m)
    return null
  }
  if (!id) return recusar(`O tópico número ${numero} da lista não tem "id".`)
  const falha = (m: string): null => recusar(`Tópico "${id}": ${m}`)
  const incidencia = lerIncidencia(c.incidencia)
  if (!incidencia) return falha(`incidência "${texto(c.incidencia)}" não existe. Use alta, media ou baixa.`)
  const documento = texto(c.documento)
  if (!documento) return falha('falta o documento.')
  // ": " separa o documento do tema na fonte (separarFonte)
  if (documento.includes(': ')) return falha('o documento não pode ter dois-pontos seguidos de espaço.')
  const pagina = texto(c.pagina)
  if (pagina.includes(': ')) return falha('a página não pode ter dois-pontos seguidos de espaço.')
  const tema = texto(c.tema)
  return { id, incidencia, documento, ...(pagina ? { pagina } : {}), ...(tema ? { tema } : {}) }
}

/** O que impede os itens por matéria de valerem neste edital; vazio = fecham. */
function errosDosItens(itens: Record<string, unknown>, edital: EditalDoConcurso): string[] {
  const erros: string[] = []
  for (const { id } of edital.disciplinas) {
    if (!Object.hasOwn(itens, id)) erros.push(`Falta a quantidade de itens da matéria "${id}".`)
    else if (!Number.isInteger(itens[id]) || (itens[id] as number) < 0) erros.push(`Itens da matéria "${id}" precisam ser um número inteiro, de 0 em diante.`)
  }
  if (erros.length > 0) return erros
  for (const b of edital.blocos) {
    const soma = edital.disciplinas.filter((d) => d.bloco === b.id).reduce((s, d) => s + (itens[d.id] as number), 0)
    if (soma !== b.itens) erros.push(`Bloco ${b.id}: os itens somam ${soma}, e o edital tem ${b.itens}.`)
  }
  return erros
}

/** Lê e confere o arquivo para o concurso aberto. Não muda nada. */
export function lerDossie(bruto: string, concurso: string, edital: EditalDoDossie): LeituraDoDossie {
  const recusar = (...erros: string[]): LeituraDoDossie => ({ ok: false, erros })
  if (new TextEncoder().encode(bruto).length > LIMITE_DOSSIE) return recusar('O arquivo passa de 900 KB.')
  const j = abrirJson(bruto)
  if (!j) return recusar('O arquivo não é um JSON válido.')
  if (j.formato !== FORMATO_DOSSIE) return recusar(`Formato desconhecido: "${texto(j.formato)}". O esperado é "${FORMATO_DOSSIE}".`)
  if (j.concurso !== concurso) return recusar(`Este dossiê é do concurso "${texto(j.concurso)}", e o aberto é "${concurso}".`)
  if (!Array.isArray(j.topicos)) return recusar('O arquivo precisa ter a lista "topicos".')

  const erros: string[] = []
  const lidos = new Map<string, TopicoDoDossie>()
  const repetidos = new Set<string>()
  j.topicos.forEach((x, i) => {
    const t = lerTopico(x, i + 1, erros)
    if (!t) return
    if (!lidos.has(t.id)) lidos.set(t.id, t)
    else if (!repetidos.has(t.id)) {
      repetidos.add(t.id)
      erros.push(`Tópico "${t.id}" aparece mais de uma vez.`)
    }
  })

  const notaDoPeso = texto(j.notaDoPeso)
  let itensPorMateria: Record<string, number> | undefined
  if (j.itensPorMateria !== undefined && j.itensPorMateria !== null) {
    const itens = objeto(j.itensPorMateria) ?? {}
    const errados = errosDosItens(itens, edital)
    erros.push(...errados)
    if (!notaDoPeso) erros.push('Falta "notaDoPeso", que diz de onde vêm os itens por matéria.')
    if (errados.length === 0) itensPorMateria = Object.fromEntries(edital.disciplinas.map((d) => [d.id, itens[d.id] as number]))
  }
  if (erros.length > 0) return { ok: false, erros }

  const doEdital = new Set(edital.topicos.map((t) => t.id))
  const editalVersao = texto(j.editalVersao)
  return {
    ok: true,
    dossie: {
      formato: FORMATO_DOSSIE,
      concurso,
      editalVersao,
      topicos: [...lidos.values()].filter((t) => doEdital.has(t.id)),
      ...(itensPorMateria ? { itensPorMateria, notaDoPeso } : {})
    },
    semCorrespondencia: [...lidos.keys()].filter((id) => !doEdital.has(id)),
    editalDiferente: editalVersao !== edital.versao
  }
}

/** O dossiê já conferido que está no banco ou foi publicado, com os tópicos normalizados; null se estragou, para o concurso abrir sem ele. */
export function abrirDossieGuardado(bruto: string): Dossie | null {
  const j = jsonOuNulo(bruto)
  if (!j || !Array.isArray(j.topicos)) return null
  const erros: string[] = []
  const topicos = j.topicos.map((x, i) => lerTopico(x, i + 1, erros))
  return erros.length === 0 ? ({ ...j, topicos } as Dossie) : null
}

/** "Dossiê X, p. 1: Tema"; `separarFonte` desfaz. */
export function fonteDoTopico({ documento, pagina, tema }: Pick<TopicoDoDossie, 'documento' | 'pagina' | 'tema'>): string {
  return `${documento}${pagina ? `, p. ${pagina}` : ''}${tema ? `: ${tema}` : ''}`
}

/** Os itens por matéria do dossiê, se ainda fecham com os blocos deste edital. */
export function itensDoDossie(edital: EditalDoConcurso, dossie: Dossie | null): Record<string, number> | null {
  const itens = dossie?.itensPorMateria
  return itens && errosDosItens(itens, edital).length === 0 ? itens : null
}

/**
 * O edital com a incidência do dossiê no lugar da que houver. Um dossiê guardado pode ser mais velho que o edital:
 * tópico que não existe mais e itens que não fecham são ignorados, para o app sempre abrir.
 */
export function aplicarDossie<E extends EditalDoConcurso>(edital: E, dossie: Dossie | null): E {
  if (!dossie) return edital
  const porId = new Map(dossie.topicos.map((t) => [t.id, t]))
  const itens = itensDoDossie(edital, dossie)
  return {
    ...edital,
    disciplinas: itens ? edital.disciplinas.map((d) => ({ ...d, itensEstimados: itens[d.id]! })) : edital.disciplinas,
    topicos: edital.topicos.map(({ incidencia: _i, incidenciaFonte: _f, ...t }) => {
      const d = porId.get(t.id)
      return d ? { ...t, incidencia: d.incidencia, incidenciaFonte: fonteDoTopico(d) } : t
    })
  }
}

/** O que muda ao trocar um dossiê por outro (ou por nenhum antes), na ordem do edital. */
export function compararDossies(antes: Dossie | null, depois: Dossie, edital: EditalDoDossie): MudancasDoDossie {
  const descrever = (t: TopicoDoDossie): string => `${NOMES[t.incidencia]} · ${fonteDoTopico(t)}`
  const deAntes = new Map((antes?.topicos ?? []).map((t) => [t.id, descrever(t)]))
  const deDepois = new Map(depois.topicos.map((t) => [t.id, descrever(t)]))
  const m: MudancasDoDossie = { novos: [], alterados: [], retirados: [], semMudanca: 0, itens: [] }
  for (const { id, titulo } of edital.topicos) {
    const a = deAntes.get(id)
    const d = deDepois.get(id)
    if (a === undefined && d === undefined) continue
    if (a === undefined) m.novos.push({ id, titulo, depois: d! })
    else if (d === undefined) m.retirados.push({ id, titulo, antes: a })
    else if (a !== d) m.alterados.push({ id, titulo, antes: a, depois: d })
    else m.semMudanca++
  }
  const itensAntes = itensDoDossie(edital, antes)
  const itensDepois = itensDoDossie(edital, depois)
  for (const { id, nome, itensEstimados } of edital.disciplinas) {
    const a = itensAntes?.[id] ?? itensEstimados
    const d = itensDepois?.[id] ?? itensEstimados
    if (a !== d) m.itens.push({ id, nome, antes: a, depois: d })
  }
  return m
}

const INSTRUCAO_DA_LISTA =
  'Preencha incidencia (alta, media ou baixa) e documento em cada tópico que o material mostrar que cai; pagina e tema são opcionais. Não use dois-pontos seguidos de espaço em documento nem em pagina. Apague da lista os tópicos sem dado. Não mude id, formato, concurso nem editalVersao, e não invente tópicos. Se o material trouxer a quantidade de itens por matéria, acrescente itensPorMateria (um número por id de materias, fechando com a soma de cada bloco) e notaDoPeso, dizendo de onde veio. Responda só com o JSON.'

/** O arquivo para preencher (no Gemini, por exemplo): já no formato do dossiê, com os tópicos do edital em branco. */
export function listaParaDossie(concurso: string, edital: EditalDoDossie): object {
  const nomes = new Map(edital.disciplinas.map((d) => [d.id, d.nome]))
  return {
    formato: FORMATO_DOSSIE,
    concurso,
    editalVersao: edital.versao,
    instrucao: INSTRUCAO_DA_LISTA,
    materias: edital.disciplinas.map(({ id, nome, bloco, itensEstimados }) => ({ id, nome, bloco, itens: itensEstimados })),
    topicos: edital.topicos.map(({ id, disciplina, titulo }) => ({ id, materia: nomes.get(disciplina), titulo, incidencia: '', documento: '', pagina: '', tema: '' }))
  }
}
