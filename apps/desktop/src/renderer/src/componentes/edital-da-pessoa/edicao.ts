// Subir edital: o que a pessoa muda no edital, na tela de conferir (desenho de 2026-12-27, seção 6). Puro: cada função devolve um
// edital novo e mantém os códigos, que são o elo com o estudo. A recusa é um erro com o texto pronto para a tela.
import { citaNorma, LIMITES_EDITAL, novoId, type AssuntoDaPessoa, type BlocoDaPessoa, type EditalDaPessoa, type MateriaDaPessoa, type Numero, type Pagina } from '@pf/core-engine'

const L = LIMITES_EDITAL

const nosBlocos = (e: EditalDaPessoa, fn: (b: BlocoDaPessoa) => BlocoDaPessoa): EditalDaPessoa => ({ ...e, blocos: e.blocos.map(fn) })
const nasMaterias = (e: EditalDaPessoa, fn: (m: MateriaDaPessoa) => MateriaDaPessoa): EditalDaPessoa => nosBlocos(e, (b) => ({ ...b, materias: b.materias.map(fn) }))
const naMateria = (e: EditalDaPessoa, id: string, fn: (m: MateriaDaPessoa) => MateriaDaPessoa) => nasMaterias(e, (m) => (m.id === id ? fn(m) : m))
const noAssunto = (e: EditalDaPessoa, id: string, fn: (a: AssuntoDaPessoa) => AssuntoDaPessoa) =>
  nasMaterias(e, (m) => (m.assuntos.some((a) => a.id === id) ? { ...m, assuntos: m.assuntos.map((a) => (a.id === id ? fn(a) : a)) } : m))

function texto(v: string, vazio: string, limite: number): string {
  const t = v.trim().replace(/\s+/g, ' ')
  if (!t) throw new Error(vazio)
  if (t.length > limite) throw new Error(`O limite é de ${limite} letras; este texto tem ${t.length}.`)
  return t
}
const nomeDe = (v: string) => texto(v, 'Escreva o nome.', L.nome)
export const assuntoDe = (v: string) => texto(v, 'Escreva o assunto.', L.assunto)

// ---------- assuntos ----------

const daPessoa = ({ motivo: _, ...a }: AssuntoDaPessoa): AssuntoDaPessoa => ({ ...a, situacao: 'pessoa' })

export const confirmarAssunto = (e: EditalDaPessoa, id: string) => noAssunto(e, id, daPessoa)

export function corrigirAssunto(e: EditalDaPessoa, id: string, titulo: string): EditalDaPessoa {
  const novo = assuntoDe(titulo)
  // a marca de lei seca acompanha o texto, a não ser que a pessoa já tenha decidido diferente do app
  return noAssunto(e, id, (a) => ({ ...daPessoa(a), titulo: novo, leiSeca: a.leiSeca === citaNorma(a.titulo) ? citaNorma(novo) : a.leiSeca }))
}

export const mudarLeiSeca = (e: EditalDaPessoa, id: string, leiSeca: boolean) => noAssunto(e, id, (a) => ({ ...a, leiSeca }))

export const tirarAssunto = (e: EditalDaPessoa, id: string) => nasMaterias(e, (m) => (m.assuntos.some((a) => a.id === id) ? { ...m, assuntos: m.assuntos.filter((a) => a.id !== id) } : m))

function porAssunto(e: EditalDaPessoa, materia: string, titulo: string, pagina: number | null, onde: (m: MateriaDaPessoa) => number): EditalDaPessoa {
  const novo = assuntoDe(titulo)
  const { id, proximo } = novoId(e, 'a')
  return {
    ...naMateria(e, materia, (m) => {
      if (m.assuntos.length >= L.assuntos) throw new Error(`${m.nome} já tem ${L.assuntos} assuntos, o limite.`)
      return { ...m, assuntos: m.assuntos.toSpliced(onde(m), 0, { id, titulo: novo, pagina, leiSeca: citaNorma(novo), situacao: 'pessoa' }) }
    }),
    proximo
  }
}

export const acrescentarAssunto = (e: EditalDaPessoa, materia: string, titulo: string) => porAssunto(e, materia, titulo, null, (m) => m.assuntos.length)

// ---------- o que sobrou no edital ----------

const letras = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

/** Depois de quantos assuntos da matéria o trecho aparece no edital. Sem o texto da página, fica no fim dos assuntos dela. */
function lugarNoEdital(m: MateriaDaPessoa, trecho: { texto: string; pagina: number }, paginas: Pagina[]): number {
  const comeco = new Map<number, number>()
  let t = ''
  for (const p of paginas) {
    comeco.set(p.numero, t.length)
    t += letras(p.texto)
  }
  const da = (pagina: number | null) => comeco.get((pagina ?? 0) - 1) ?? comeco.get(pagina ?? 0) ?? 0
  const aqui = t.indexOf(letras(trecho.texto), comeco.get(trecho.pagina) ?? da(trecho.pagina))
  if (aqui >= 0) {
    let cursor = 0
    for (const [i, a] of m.assuntos.entries()) {
      // "grupo: título": no edital, o grupo está só no primeiro da lista
      const resto = a.titulo.includes(': ') ? letras(a.titulo.slice(a.titulo.indexOf(': ') + 2)) : ''
      const de = Math.max(cursor, da(a.pagina))
      const onde = [letras(a.titulo), resto].filter(Boolean).map((x) => t.indexOf(x, de)).find((x) => x >= 0)
      if (onde === undefined) continue
      if (onde > aqui) return i
      cursor = onde
    }
    return m.assuntos.length
  }
  const depois = m.assuntos.findIndex((a) => a.pagina !== null && a.pagina > trecho.pagina)
  return depois < 0 ? m.assuntos.length : depois
}

const mudarSobras = (e: EditalDaPessoa, materia: string, fn: (s: MateriaDaPessoa['sobras']) => MateriaDaPessoa['sobras']) => naMateria(e, materia, (m) => ({ ...m, sobras: fn(m.sobras) }))

export function sobraViraAssunto(e: EditalDaPessoa, materia: string, i: number, paginas: Pagina[]): EditalDaPessoa {
  const sobra = e.blocos.flatMap((b) => b.materias).find((m) => m.id === materia)?.sobras[i]
  if (!sobra) return e
  // "7.4 Perícia…" perde o número; "10.826/2003" é o nome de uma lei e fica
  const titulo = sobra.texto.replace(/^\s*\d+(\.\d+)*[.)]?\s+/, '').replace(/[\s.;,]+$/, '')
  return mudarSobras(porAssunto(e, materia, titulo, sobra.pagina, (m) => lugarNoEdital(m, sobra, paginas)), materia, (s) => s.toSpliced(i, 1))
}

export const ignorarSobra = (e: EditalDaPessoa, materia: string, i: number) => mudarSobras(e, materia, (s) => s.map((x, j) => (j === i ? { ...x, ignorada: true } : x)))
export const ignorarSobras = (e: EditalDaPessoa, materia: string) => mudarSobras(e, materia, (s) => s.map((x) => ({ ...x, ignorada: true })))

// ---------- números ----------

/** 'prova', o código do bloco ('I') ou o da matéria ('m1'). */
function noNumero(e: EditalDaPessoa, dono: string, fn: (n: Numero) => Numero): EditalDaPessoa {
  if (dono === 'prova') return { ...e, total: fn(e.total) }
  return nosBlocos(e, (b) => (b.id === dono ? { ...b, questoes: fn(b.questoes) } : { ...b, materias: b.materias.map((m) => (m.id === dono ? { ...m, questoes: fn(m.questoes) } : m)) }))
}
export const confirmarQuestoes = (e: EditalDaPessoa, dono: string) => noNumero(e, dono, (n) => ({ ...n, situacao: 'pessoa' }))
/** null: o edital não informa */
export const mudarQuestoes = (e: EditalDaPessoa, dono: string, valor: number | null) => noNumero(e, dono, () => ({ valor, pagina: null, situacao: 'pessoa' }))

export function lerQuestoes(s: string): number | null {
  const t = s.trim()
  if (!t) return null
  if (!/^[1-9]\d{0,3}$/.test(t)) throw new Error('Escreva só o número de questões, ou deixe em branco se o edital não informa.')
  return Number(t)
}

// ---------- matérias e blocos ----------

/** PDF digitalizado: a pessoa conferiu a matéria inteira à mão. */
export const confirmarMateria = (e: EditalDaPessoa, id: string) => confirmarQuestoes(naMateria(e, id, (m) => ({ ...m, situacao: 'pessoa' })), id)

export function acrescentarMateria(e: EditalDaPessoa, bloco: string, nome: string): EditalDaPessoa {
  if (e.blocos.flatMap((b) => b.materias).length >= L.materias) throw new Error(`O edital já tem ${L.materias} matérias, o limite.`)
  const novo = nomeDe(nome)
  const { id, proximo } = novoId(e, 'm')
  const nova: MateriaDaPessoa = { id, nome: novo, questoes: { valor: null, pagina: null, situacao: 'pessoa' }, situacao: 'pessoa', assuntos: [], sobras: [] }
  return { ...nosBlocos(e, (b) => (b.id === bloco ? { ...b, materias: [...b.materias, nova] } : b)), proximo }
}

export function mudarMateria(e: EditalDaPessoa, id: string, { nome, bloco }: { nome: string; bloco: string }): EditalDaPessoa {
  const novo = nomeDe(nome)
  const antes = e.blocos.find((b) => b.materias.some((m) => m.id === id))
  const m = antes?.materias.find((x) => x.id === id)
  if (!antes || !m) return e
  if (antes.id === bloco) return naMateria(e, id, () => ({ ...m, nome: novo }))
  return nosBlocos(e, (b) => ({ ...b, materias: [...b.materias.filter((x) => x.id !== id), ...(b.id === bloco ? [{ ...m, nome: novo }] : [])] }))
}

export const tirarMateria = (e: EditalDaPessoa, id: string) => nosBlocos(e, (b) => ({ ...b, materias: b.materias.filter((m) => m.id !== id) }))

export function mudarBloco(e: EditalDaPessoa, id: string, nome: string): EditalDaPessoa {
  // um bloco pode ficar sem nome: a tela mostra o número dele
  const novo = nome.trim() ? nomeDe(nome) : ''
  return nosBlocos(e, (b) => (b.id === id ? { ...b, nome: novo } : b))
}

function romano(n: number): string {
  let s = ''
  for (const [v, letra] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) for (; n >= v; n -= v) s += letra
  return s
}
export function acrescentarBloco(e: EditalDaPessoa, nome: string): EditalDaPessoa {
  if (e.blocos.length >= L.materias) throw new Error('O edital já tem blocos demais.')
  let n = 1
  while (e.blocos.some((b) => b.id === romano(n))) n++
  return { ...e, blocos: [...e.blocos, { id: romano(n), nome: nome.trim() ? nomeDe(nome) : '', questoes: { valor: null, pagina: null, situacao: 'pessoa' }, materias: [] }] }
}
export function tirarBloco(e: EditalDaPessoa, id: string): EditalDaPessoa {
  if (e.blocos.find((b) => b.id === id)?.materias.length) throw new Error('Este bloco ainda tem matéria. Mude as matérias de bloco ou tire-as antes.')
  return { ...e, blocos: e.blocos.filter((b) => b.id !== id) }
}

// ---------- dados do concurso ----------

export type DadosDoConcurso = Pick<EditalDaPessoa, 'cargo' | 'instituicao' | 'banca' | 'formato'>
export function mudarDados(e: EditalDaPessoa, d: DadosDoConcurso): EditalDaPessoa {
  return {
    ...e,
    cargo: texto(d.cargo, 'Escreva o nome do concurso.', L.nome),
    instituicao: texto(d.instituicao, 'Escreva a instituição.', L.nome),
    banca: d.banca?.trim() ? nomeDe(d.banca) : null,
    formato: d.formato
  }
}
