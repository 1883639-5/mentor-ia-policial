// Subir edital (desenho de 2026-12-27, seção 6): o edital que a pessoa enviou, as contas da prova e a montagem do concurso.
// Regra pura: número que o edital não diz fica `null`; o que o app calcula sai só em `contasDoEdital`.
import type { EditalDoConcurso } from './concurso'

export const LIMITES_EDITAL = { concursos: 5, materias: 40, assuntos: 300, assunto: 600, nome: 80, paginas: 300, pdfMb: 14 } as const

/** 'pessoa': confirmado ou digitado por ela */
export type Situacao = 'confere' | 'conferir' | 'pessoa'
/** `valor` null: não informado no edital */
export type Numero = { valor: number | null; pagina: number | null; situacao: Situacao }
export type AssuntoDaPessoa = { id: string; titulo: string; pagina: number | null; leiSeca: boolean; situacao: Situacao; motivo?: 'nao-achei' | 'cortado' }
export type Sobra = { texto: string; pagina: number; ignorada: boolean }
export type MateriaDaPessoa = { id: string; nome: string; questoes: Numero; situacao: Situacao; assuntos: AssuntoDaPessoa[]; sobras: Sobra[] }
/** id: 'I', 'II'… */
export type BlocoDaPessoa = { id: string; nome: string; questoes: Numero; materias: MateriaDaPessoa[] }
export type EditalDaPessoa = {
  cargo: string
  instituicao: string
  banca: string | null
  formato: 'ce' | 'me' | null
  total: Numero
  pesos: { pagina: number; trecho: string } | null
  blocos: BlocoDaPessoa[]
  /** próximo número de código; nunca volta */
  proximo: number
}

export type ContasDoEdital = {
  total: number | null
  /** todo bloco tem total: só assim há nota projetada */
  porBloco: boolean
  /** por id de bloco e de matéria */
  itensDoBloco: Record<string, number>
  plano: Record<string, number>
  /** somas que não fecham */
  problemas: string[]
}

const somar = (v: number[]) => v.reduce((a, x) => a + x, 0)
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const questoes = (n: number) => plural(n, 'questão', 'questões')
const informadas = (ms: MateriaDaPessoa[]) => somar(ms.map((m) => m.questoes.valor ?? 0))
const semNumero = (ms: MateriaDaPessoa[]) => ms.filter((m) => m.questoes.valor === null)

/** Soma que só vale quando nenhum valor falta. */
const somaCompleta = (v: (number | null)[]): number | null => (v.length > 0 && v.every((x) => x !== null) ? somar(v as number[]) : null)

/** Divide por igual; a sobra vai para as primeiras, na ordem do edital. */
function dividir(resto: number, ms: MateriaDaPessoa[], plano: Record<string, number>): void {
  const r = Math.max(0, resto)
  ms.forEach((m, i) => (plano[m.id] = Math.floor(r / ms.length) + (i < r % ms.length ? 1 : 0)))
}

export function contasDoEdital(e: EditalDaPessoa): ContasDoEdital {
  const problemas: string[] = []
  const blocos = e.blocos.filter((b) => b.materias.length > 0)
  const materias = blocos.flatMap((b) => b.materias)
  const um = e.blocos.length === 1
  // bloco vazio já é um problema dito à parte: a soma dos outros não tem como fechar
  const temVazio = blocos.length < e.blocos.length

  const numeros: [string, Numero][] = [
    ['da prova', e.total],
    ...blocos.flatMap((b): [string, Numero][] => [[`do Bloco ${b.id}`, b.questoes], ...b.materias.map((m): [string, Numero] => [`de ${m.nome}`, m.questoes])])
  ]
  for (const [dono, n] of numeros)
    if (n.valor !== null && (!Number.isInteger(n.valor) || n.valor < 1)) problemas.push(`O número de questões ${dono} precisa ser inteiro, a partir de 1.`)
  const numerosBons = problemas.length === 0

  // o total do bloco: o informado, a soma das matérias todas informadas ou, no bloco único, o da prova
  const doBloco = new Map(blocos.map((b) => [b, b.questoes.valor ?? (um ? e.total.valor : null) ?? somaCompleta(b.materias.map((m) => m.questoes.valor))]))
  const comTotal = blocos.filter((b) => doBloco.get(b) !== null)
  const semTotal = blocos.filter((b) => doBloco.get(b) === null)
  const somaDosBlocos = somar(comTotal.map((b) => doBloco.get(b)!))
  const total = e.total.valor ?? (blocos.length > 0 && semTotal.length === 0 ? somaDosBlocos : null)

  const faltaResto = (resto: number, sem: MateriaDaPessoa[], jaSomam: string) => {
    if (resto === 0) problemas.push(`Não resta questão para ${sem.map((m) => m.nome).join(', ')}: ${jaSomam}.`)
    else if (resto < sem.length) problemas.push(`Resta${resto === 1 ? '' : 'm'} ${questoes(resto)} para ${sem.length} matérias sem número.`)
  }

  const plano: Record<string, number> = {}
  for (const m of materias) if (m.questoes.valor !== null) plano[m.id] = m.questoes.valor

  for (const b of comTotal) {
    const itens = doBloco.get(b)!
    const soma = informadas(b.materias)
    const sem = semNumero(b.materias)
    dividir(itens - soma, sem, plano)
    if (!numerosBons) continue
    if (soma > itens || (sem.length === 0 && soma < itens))
      problemas.push(`As matérias ${um ? '' : `do Bloco ${b.id} `}somam ${questoes(soma)}, e ${um ? 'a prova' : 'o bloco'} tem ${itens}.`)
    else if (sem.length > 0) faltaResto(itens - soma, sem, `as outras matérias já somam ${soma}`)
  }

  if (e.total.valor !== null && blocos.length > 0) {
    const sem = semTotal.flatMap((b) => semNumero(b.materias))
    const usadas = somaDosBlocos + informadas(semTotal.flatMap((b) => b.materias))
    dividir(e.total.valor - usadas, sem, plano)
    if (numerosBons) {
      if (semTotal.length === 0) {
        if (usadas !== e.total.valor && !temVazio) problemas.push(`${um ? 'O bloco tem' : 'Os blocos somam'} ${questoes(usadas)}, e a prova tem ${e.total.valor}.`)
      } else if (usadas > e.total.valor) problemas.push(`Os blocos e as matérias informadas somam ${questoes(usadas)}, e a prova tem ${e.total.valor}.`)
      else faltaResto(e.total.valor - usadas, sem, `o resto da prova já soma ${usadas}`)
    }
  }
  // prova sem total: todas as matérias pesam igual
  if (total === null) for (const m of materias) plano[m.id] = 1

  const itensDoBloco = Object.fromEntries(
    blocos.map((b) => [b.id, (total === null ? null : doBloco.get(b)) ?? somar(b.materias.map((m) => plano[m.id]!))])
  )
  return { total, porBloco: total !== null && semTotal.length === 0, itensDoBloco, plano, problemas }
}

/** O que impede criar: somas, limites, formato, matéria sem assunto, itens para conferir, sobras sem decisão. */
export function pendencias(e: EditalDaPessoa): { quantos: number; textos: string[] } {
  const L = LIMITES_EDITAL
  const textos: string[] = []
  let quantos = 0
  const anotar = (n: number, texto: string) => {
    if (n === 0) return
    quantos += n
    textos.push(texto)
  }
  const se = (condicao: boolean, texto: string) => anotar(condicao ? 1 : 0, texto)
  const nome = (valor: string, vazio: string, qual: string) => {
    se(valor.trim() === '', vazio)
    se(valor.length > L.nome, `${qual} "${valor.slice(0, 30)}…" passa de ${L.nome} letras.`)
  }

  nome(e.cargo, 'Escreva o nome do concurso.', 'O nome do concurso')
  nome(e.instituicao, 'Escreva a instituição.', 'O nome da instituição')
  se(e.formato === null, 'Escolha o formato da prova.')
  const materias = e.blocos.flatMap((b) => b.materias)
  se(materias.length === 0, 'O edital está sem matéria.')
  if (materias.length > 0) for (const b of e.blocos) se(b.materias.length === 0, `O Bloco ${b.id} está sem matéria.`)
  se(materias.length > L.materias, `O edital tem ${materias.length} matérias; o limite é ${L.materias}.`)
  for (const p of contasDoEdital(e).problemas) anotar(1, p)

  se(e.total.situacao === 'conferir', 'Confira o total de questões da prova.')
  for (const b of e.blocos) {
    se(b.questoes.situacao === 'conferir', `Confira o total de questões do Bloco ${b.id}.`)
    for (const m of b.materias) {
      nome(m.nome, 'Há uma matéria sem nome.', 'O nome da matéria')
      if (m.assuntos.length === 0) anotar(1, `${m.nome} está sem assunto.`)
      else se(m.situacao === 'conferir', `Confira a matéria ${m.nome}.`)
      se(m.questoes.situacao === 'conferir', `Confira as questões de ${m.nome}.`)
      se(m.assuntos.length > L.assuntos, `${m.nome} tem ${m.assuntos.length} assuntos; o limite é ${L.assuntos}.`)
      const quantosAssuntos = (f: (a: AssuntoDaPessoa) => boolean, resto: string) => {
        const n = m.assuntos.filter(f).length
        anotar(n, `${m.nome}: ${plural(n, 'assunto', 'assuntos')} ${resto}.`)
      }
      quantosAssuntos((a) => a.titulo.trim() === '', 'sem texto')
      quantosAssuntos((a) => a.titulo.length > L.assunto, `com mais de ${L.assunto} letras`)
      quantosAssuntos((a) => a.situacao === 'conferir', 'para conferir')
      const sobras = m.sobras.filter((s) => !s.ignorada).length
      anotar(sobras, `${m.nome}: ${plural(sobras, 'trecho que sobrou', 'trechos que sobraram')} no edital.`)
    }
  }
  return { quantos, textos }
}

/** 'm1', 'a2'… O contador é um só e nunca volta: código de item tirado não é reaproveitado. */
export function novoId(e: EditalDaPessoa, tipo: 'm' | 'a'): { id: string; proximo: number } {
  return { id: `${tipo}${e.proximo}`, proximo: e.proximo + 1 }
}

export type ConcursoMontado = {
  perfil: {
    instituicao: string
    sigla: string
    cargo: string
    cargoCompleto: string
    banca: string | null
    formato: 'ce' | 'me'
    blocos: Record<string, string>
    notaDoEdital: string
    notaDoPeso: string
  }
  edital: Omit<EditalDoConcurso, 'topicos' | 'blocos'> & {
    versao: string
    blocos: { id: string; itens: number; minimoLiquido: null }[]
    topicos: { id: string; disciplina: string; titulo: string; leiSeca: boolean }[]
    prova: { total: boolean; porBloco: boolean }
  }
}

/** O perfil e o edital no formato dos concursos do app. Questão não informada entra com o número calculado. */
export function montarConcurso(e: EditalDaPessoa, versao: string): ConcursoMontado {
  if (e.formato === null) throw new Error('Escolha o formato da prova.')
  const c = contasDoEdital(e)
  const materias = e.blocos.flatMap((b) => b.materias.map((m) => ({ ...m, bloco: b.id })))
  return {
    perfil: {
      instituicao: e.instituicao,
      sigla: e.instituicao,
      cargo: e.cargo,
      cargoCompleto: e.cargo,
      banca: e.banca,
      formato: e.formato,
      blocos: Object.fromEntries(e.blocos.filter((b) => b.nome.trim() !== '').map((b) => [b.id, b.nome])),
      notaDoEdital: 'Assuntos do edital que você enviou e conferiu.',
      notaDoPeso:
        semNumero(materias).length > 0
          ? 'Questões não informadas no edital foram divididas por igual para montar o plano.'
          : 'Questões de cada matéria conforme o edital.'
    },
    edital: {
      versao,
      itensProva: c.total ?? materias.length,
      duracaoMin: 0,
      blocos: e.blocos.filter((b) => b.materias.length > 0).map((b) => ({ id: b.id, itens: c.itensDoBloco[b.id]!, minimoLiquido: null })),
      disciplinas: materias.map((m) => ({ id: m.id, nome: m.nome, bloco: m.bloco, itensEstimados: c.plano[m.id]! })),
      topicos: materias.flatMap((m) => m.assuntos.map((a) => ({ id: a.id, disciplina: m.id, titulo: a.titulo, leiSeca: a.leiSeca }))),
      prova: { total: c.total !== null, porBloco: c.porBloco }
    }
  }
}
