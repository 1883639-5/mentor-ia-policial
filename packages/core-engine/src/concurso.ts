// SPEC 6.22 — página Concurso. Regra pura: monta o resumo a partir do perfil.json, do edital.json e do concurso.json.
// Nada daqui lê arquivo nem relógio; o que não existe nos arquivos não aparece (nunca se inventa dado).
import { aplicarDossie, itensDoDossie, type Dossie } from './dossie'
import { NOMES_FORMATO, type Formato } from './formato'

export type PerfilDoConcurso = {
  instituicao: string
  sigla: string
  cargo: string
  cargoCompleto: string
  /** nome do concurso na página; sem ele, vale o cargo completo */
  titulo?: string
  /** null enquanto o edital do concurso não entrou no app */
  banca: string | null
  formato: Formato
  /** de onde vem a quantidade de questões de cada matéria, dita na página */
  notaDoPeso?: string
}

export type EditalDoConcurso = {
  itensProva: number
  duracaoMin: number
  blocos: { id: string; itens: number }[]
  disciplinas: { id: string; nome: string; bloco: string; itensEstimados: number }[]
  topicos: { id: string; disciplina: string; titulo: string; incidencia?: 'alta' | 'media' | 'baixa'; incidenciaFonte?: string }[]
  /** só no edital enviado pela pessoa: `total` false quando ele não diz quantas questões a prova tem */
  prova?: { total: boolean }
}

/** data/perfis/<id>/concurso.json: o que o edital diz fora da lista de matérias. Toda entrada traz a fonte. */
export type ComplementoDoConcurso = {
  etapas?: { nome: string; descricao?: string; fonte: string }[]
  /** `data` é uma data de calendário (AAAA-MM-DD), sem hora nem fuso */
  datas?: { rotulo: string; data: string; fonte: string }[]
  observacoes?: { texto: string; fonte: string }[]
}

export type EntradaConcurso = {
  perfil: PerfilDoConcurso
  /** null: o edital do concurso ainda não entrou no app */
  edital: EditalDoConcurso | null
  complemento?: ComplementoDoConcurso | null
  /** 6.26: o que a pessoa importou para este concurso */
  dossie?: Dossie | null
}

export type MateriaDoPeso = { id: string; nome: string; itens: number; largura: number }
export type TemaDeIncidencia = { tema: string; topicos: number; fonte: string | null }

export type ResumoConcurso = {
  titulo: string
  instituicao: string
  banca: { nome: string; correcao: string } | null
  prova: { itens: number; itensPorBloco: string; rotulo: 'itens' | 'questões' } | null
  duracao: { texto: string; porItem: string | null } | null
  conteudo: { materias: number; topicos: number } | null
  blocos: { id: string; itens: number; materias: MateriaDoPeso[] }[]
  incidencias: { id: string; nome: string; itens: number; temas: TemaDeIncidencia[] }[]
  /** matérias sem nenhum tópico de incidência alta nos dossiês */
  semIncidencia: string[]
  etapas: { nome: string; descricao?: string; fonte: string }[]
  datas: { rotulo: string; data: string; texto: string; fonte: string }[]
  observacoes: { texto: string; fonte: string }[]
  temEdital: boolean
  /** 6.26: tópicos deste edital com incidência no dossiê importado; null = sem dossiê */
  dossie: { topicos: number } | null
  /** de onde vem o peso das matérias; null se o perfil não diz */
  notaDoPeso: string | null
}

const CORRECAO: Record<Formato, string> = {
  ce: `${NOMES_FORMATO.ce} · erro anula acerto`,
  me: `${NOMES_FORMATO.me} · sem desconto por erro`
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** 270 → "4h30"; 240 → "4h"; 45 → "45 min". */
export function duracaoEmTexto(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = Math.round(minutos - h * 60)
  if (h === 0) return `${m} min`
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`
}

/** 270 min em 120 itens → "2 min e 15 s". Sem itens, não há como dividir. */
export function tempoPorItem(minutos: number, itens: number): string | null {
  if (!(itens > 0) || !(minutos > 0)) return null
  const total = Math.round((minutos * 60) / itens)
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m === 0) return `${s} s`
  return s === 0 ? `${m} min` : `${m} min e ${s} s`
}

/** "2026-03-09" → "9 de março de 2026". Data de calendário: nenhuma conversão de fuso. */
export function dataPorExtenso(data: string): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number]
  return `${d} de ${MESES[m - 1]} de ${a}`
}

/** "Dossiê Exemplo, p. 1: Tema" → documento "Dossiê Exemplo, p. 1" e tema "Tema". */
export function separarFonte(fonte: string): { documento: string; tema: string | null } {
  const i = fonte.indexOf(': ')
  if (i < 0) return { documento: fonte.trim(), tema: null }
  return { documento: fonte.slice(0, i).trim(), tema: fonte.slice(i + 2).trim() || null }
}

function temasDaMateria(topicos: EditalDoConcurso['topicos'], disciplina: string): TemaDeIncidencia[] {
  const temas = new Map<string, TemaDeIncidencia>()
  for (const t of topicos) {
    if (t.disciplina !== disciplina || t.incidencia !== 'alta') continue
    const { documento, tema } = t.incidenciaFonte ? separarFonte(t.incidenciaFonte) : { documento: null, tema: null }
    const nome = tema ?? t.titulo
    const chave = `${documento ?? ''}|${nome}`
    const atual = temas.get(chave)
    if (atual) atual.topicos++
    else temas.set(chave, { tema: nome, topicos: 1, fonte: documento })
  }
  // do tema com mais tópicos altos para o com menos; a ordem do dossiê desempata (o sort do JS é estável)
  return [...temas.values()].sort((a, b) => b.topicos - a.topicos)
}

export function resumirConcurso({ perfil, edital: original, complemento, dossie = null }: EntradaConcurso): ResumoConcurso {
  const edital = original && aplicarDossie(original, dossie)
  const rotulo = perfil.formato === 'me' ? 'questões' : 'itens'
  const unidade = perfil.formato === 'me' ? 'questão' : 'item'

  const resumo: ResumoConcurso = {
    titulo: perfil.titulo ?? perfil.cargoCompleto,
    instituicao: perfil.instituicao,
    banca: perfil.banca ? { nome: perfil.banca, correcao: CORRECAO[perfil.formato] } : null,
    prova: null,
    duracao: null,
    conteudo: null,
    blocos: [],
    incidencias: [],
    semIncidencia: [],
    etapas: (complemento?.etapas ?? []).map((e) => ({ ...e })),
    datas: [...(complemento?.datas ?? [])]
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((d) => ({ rotulo: d.rotulo, data: d.data, texto: dataPorExtenso(d.data), fonte: d.fonte })),
    observacoes: (complemento?.observacoes ?? []).map((o) => ({ ...o })),
    temEdital: edital !== null,
    dossie: null,
    notaDoPeso: perfil.notaDoPeso ?? null
  }
  if (!edital) return resumo
  if (dossie) {
    const doEdital = new Set(edital.topicos.map((t) => t.id))
    resumo.dossie = { topicos: dossie.topicos.filter((t) => doEdital.has(t.id)).length }
    if (itensDoDossie(edital, dossie)) resumo.notaDoPeso = dossie.notaDoPeso ?? null
  }

  const porItem = tempoPorItem(edital.duracaoMin, edital.itensProva)
  if (edital.prova?.total !== false) resumo.prova = {
    itens: edital.itensProva,
    itensPorBloco: `em ${edital.blocos.length} ${edital.blocos.length === 1 ? 'bloco' : 'blocos'}`,
    rotulo
  }
  // 0: o edital da pessoa não traz a duração
  if (edital.duracaoMin > 0) resumo.duracao = { texto: duracaoEmTexto(edital.duracaoMin), porItem: porItem ? `${porItem} por ${unidade}` : null }
  resumo.conteudo = { materias: edital.disciplinas.length, topicos: edital.topicos.length }

  const maior = Math.max(0, ...edital.disciplinas.map((d) => d.itensEstimados))
  resumo.blocos = edital.blocos.map((b) => ({
    id: b.id,
    itens: b.itens,
    materias: edital.disciplinas
      .filter((d) => d.bloco === b.id)
      .map((d) => ({ id: d.id, nome: d.nome, itens: d.itensEstimados, largura: maior > 0 ? d.itensEstimados / maior : 0 }))
  }))

  // mais itens primeiro; a ordem do edital desempata
  const porPeso = [...edital.disciplinas].sort((a, b) => b.itensEstimados - a.itensEstimados)
  for (const d of porPeso) {
    const temas = temasDaMateria(edital.topicos, d.id)
    if (temas.length > 0) resumo.incidencias.push({ id: d.id, nome: d.nome, itens: d.itensEstimados, temas })
    else resumo.semIncidencia.push(d.nome)
  }
  return resumo
}
