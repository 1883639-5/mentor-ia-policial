// Subir edital (desenho de 2026-12-27, seções 5 e 6): confere com o texto do PDF o que a IA copiou.
// Regra pura: recebe as páginas prontas. A resposta da IA é dado, nunca instrução.
import {
  novoId,
  type AssuntoDaPessoa,
  type EditalDaPessoa,
  type MateriaDaPessoa,
  type Numero,
  type Sobra
} from './edital-da-pessoa'

export type NumeroLido = { valor: number; pagina: number; trecho: string } | null
export type AssuntoLido = { numero: string; grupo: string; titulo: string; pagina: number }
export type MateriaLida = { nome: string; pagina: number; questoes: NumeroLido; assuntos: AssuntoLido[] }
export type CargoLido = { nome: string; paginasDoQuadroDeProvas: number[]; paginasDoConteudo: number[]; tituloDoConteudo: string; tituloSeguinte: string }
export type LeituraDosCargos = { instituicao: string; banca: string; cargos: CargoLido[] }
export type LeituraDoEdital = {
  totalDeQuestoes: NumeroLido
  formato: string
  pesosDiferentes: { pagina: number; trecho: string } | null
  blocos: { nome: string; questoes: NumeroLido; materias: MateriaLida[] }[]
}
export type Pagina = { numero: number; texto: string }

/** trechos sobrando a partir dos quais a matéria é pedida de novo */
const SOBRAS_PARA_REPESCAR = 5
/** até onde o nome da matéria pode estar antes do primeiro assunto, em letras e números */
const NOME_ATE = 400
/** até onde o próximo assunto pode estar do anterior */
const SALTO = 4000
const SOBRA_MINIMA = { comNumero: 4, semNumero: 20 }

/** sem acento, minúsculas, só letras e números: hífen de fim de linha, espaço e pontuação não contam */
const LIGADURAS: Record<string, string> = { ﬁ: 'fi', ﬂ: 'fl', ﬀ: 'ff' }
const chave = (s: string): string =>
  s
    .replace(/[ﬁﬂﬀ]/g, (c) => LIGADURAS[c]!)
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
const espacos = (s: string) => s.replace(/\s+/g, ' ').trim()
const letras = (s: string) => chave(s).replace(/\d/g, '').length

// ---------- as páginas que vão para a IA ----------

/** número de página sozinho na linha: "38", "- 38 -", "Página 57 de 60" */
const SO_PAGINA = /^\s*[-–—]?\s*(?:p[áa]g(?:ina|\.)?\s*)?(\d{1,4})\s*(?:(?:de|\/)\s*\d{1,4})?\s*[-–—]?\s*$/i

/** Tira as linhas que estão em mais da metade das páginas e o número de página na primeira ou na última linha. */
export function semRepetidas(paginas: string[]): string[] {
  const muitas = (n: number) => n >= 3 && n > paginas.length / 2
  const vezes = new Map<string, number>()
  for (const p of paginas) for (const l of new Set(p.split('\n').map(chave))) if (l) vezes.set(l, (vezes.get(l) ?? 0) + 1)
  const limpas = paginas.map((p) => p.split('\n').filter((l) => !muitas(vezes.get(chave(l)) ?? 0)))

  // o número impresso anda junto com a posição da página: a distância entre os dois é sempre a mesma
  const bordas = (ls: string[]) => {
    const cheias = ls.flatMap((l, i) => (l.trim() ? [i] : []))
    return [...new Set([cheias[0], cheias.at(-1)])].filter((i) => i !== undefined)
  }
  const distancia = (l: string, pagina: number) => {
    const m = SO_PAGINA.exec(l)
    return m ? Number(m[1]) - pagina : null
  }
  const distancias = new Map<number, number>()
  limpas.forEach((ls, p) => {
    for (const d of new Set(bordas(ls).map((i) => distancia(ls[i]!, p)))) if (d !== null) distancias.set(d, (distancias.get(d) ?? 0) + 1)
  })
  return limpas
    .map((ls, p) => {
      const fora = new Set(bordas(ls).filter((i) => muitas(distancias.get(distancia(ls[i]!, p) ?? NaN) ?? 0)))
      return ls.filter((_, i) => !fora.has(i))
    })
    .map((ls) => ls.join('\n'))
}

/** Onde o título começa e termina no texto, sem ligar para caixa, acento e quebra de linha. */
function acharTitulo(texto: string, titulo: string): { de: number; ate: number } | null {
  const k = chave(titulo)
  if (k.length < 6) return null
  const t = indexar([{ numero: 1, texto }])
  const i = t.T.indexOf(k)
  return i < 0 ? null : { de: t.onde[i]!, ate: t.onde[i + k.length - 1]! + 1 }
}

const PARTE_COMUM = /conhecimentos\s+(b[áa]sicos|gerais|comuns)|todos\s+os\s+cargos/i

/** Quadro de provas e conteúdo do cargo, com uma página de folga, cortados no título dele e no do cargo seguinte. */
export function paginasDoCargo(paginas: string[], c: CargoLido): Pagina[] {
  const existe = (q: number) => paginas[q - 1] !== undefined
  const comFolga = (ns: number[]) => new Set(ns.flatMap((q) => [q - 1, q, q + 1]).filter(existe))
  const quadro = comFolga(c.paginasDoQuadroDeProvas)
  const conteudo = [...new Set(c.paginasDoConteudo)].filter(existe).sort((a, b) => a - b)
  const todas = [...new Set([...quadro, ...comFolga(conteudo)])].sort((a, b) => a - b)
  const inteiras = () => todas.map((numero) => ({ numero, texto: paginas[numero - 1]! }))
  if (conteudo.length === 0) return inteiras()

  const texto = new Map(todas.map((q) => [q, paginas[q - 1]!]))
  const [primeira, ultima] = [conteudo[0]!, conteudo.at(-1)!]
  let de = 0
  let ate = Infinity
  // página que a IA listou como conteúdo nunca sai inteira: o que vem antes do título pode ser a parte comum
  for (const q of [primeira - 1, primeira]) {
    const i = acharTitulo(texto.get(q) ?? '', c.tituloDoConteudo)
    if (!i || PARTE_COMUM.test(texto.get(q)!.slice(0, i.de))) continue
    de = q
    texto.set(q, texto.get(q)!.slice(i.de))
    break
  }
  for (const q of [ultima, ultima + 1]) {
    const i = acharTitulo(texto.get(q) ?? '', c.tituloSeguinte)
    if (!i) continue
    if (texto.get(q)!.slice(0, i.de).trim() === '') {
      // o cargo seguinte abre a página: na de folga, ela toda é dele
      if (q === ultima) continue
      ate = q - 1
    } else {
      ate = q
      texto.set(q, texto.get(q)!.slice(0, i.de))
    }
    break
  }
  return inteiras()
    .filter((p) => quadro.has(p.numero) || (p.numero >= de && p.numero <= ate))
    .map((p) => (quadro.has(p.numero) ? p : { ...p, texto: texto.get(p.numero)! }))
}

// ---------- o texto corrido ----------

type Corrido = {
  /** o texto das páginas, uma depois da outra */
  R: string
  /** só as letras e os números de R, já na forma de comparar */
  T: string
  /** posição em R de cada letra de T */
  onde: number[]
  /** onde cada página começa e termina em T */
  paginas: { numero: number; de: number; ate: number }[]
}

function indexar(paginas: Pagina[]): Corrido {
  let R = ''
  const T: string[] = []
  const onde: number[] = []
  const marcas: Corrido['paginas'] = []
  for (const p of paginas) {
    const de = T.length
    for (let i = 0; i < p.texto.length; i++)
      for (const ch of chave(p.texto[i]!)) {
        T.push(ch)
        onde.push(R.length + i)
      }
    R += p.texto + '\n'
    marcas.push({ numero: p.numero, de, ate: T.length })
  }
  return { R, T: T.join(''), onde, paginas: marcas }
}

/** Os trechos de T que valem para a página: a anterior, ela e a seguinte, emendadas. */
function janela(t: Corrido, pagina: number): string {
  return t.paginas
    .filter((p) => Math.abs(p.numero - pagina) <= 1)
    .map((p) => t.T.slice(p.de, p.ate))
    .join('')
}
const esta = (t: Corrido, texto: string, pagina: number) => {
  const k = chave(texto)
  return k !== '' && janela(t, pagina).includes(k)
}
const paginaDe = (t: Corrido, i: number) => t.paginas.find((p) => i >= p.de && i < p.ate)!.numero

// ---------- os itens de uma matéria ----------

type Item = { numero: string; grupo: string; titulo: string; pagina: number; pai: boolean }

const semPonto = (numero: string) => numero.trim().replace(/[.)]+$/, '')
const temLista = (titulo: string) => /;|:\s*\S/.test(titulo)

/** Limpa a numeração, tira repetidos e marca os itens-pai, que viram o grupo dos filhos. */
function arrumarItens(materia: string, lidos: AssuntoLido[]): Item[] {
  const vistos = new Set<string>()
  const itens = lidos
    .map((a) => {
      const numero = semPonto(a.numero)
      const titulo = espacos(a.titulo)
      const junto = numero !== '' && titulo.startsWith(numero) ? /^[.)]*\s+(?=\S)/.exec(titulo.slice(numero.length)) : null
      const grupo = espacos(a.grupo).replace(/^\d+(\.\d+)*[.)]?\s+(?=\p{L})/u, '').replace(/[.:;]+$/, '')
      return {
        numero,
        titulo: junto ? titulo.slice(numero.length + junto[0].length) : titulo,
        // o nome da matéria não é um grupo dela
        grupo: chave(grupo) === chave(materia) ? '' : grupo,
        pagina: a.pagina,
        pai: false
      }
    })
    .filter((a) => {
      const k = [a.numero, chave(a.grupo), chave(a.titulo), a.pagina].join('|')
      if (a.titulo === '' || vistos.has(k)) return false
      vistos.add(k)
      return true
    })

  // de trás para a frente, para cada filho ficar com o pai mais próximo
  for (let i = itens.length - 1; i >= 0; i--) {
    const p = itens[i]!
    if (temLista(p.titulo)) continue
    if (p.numero !== '') for (let j = i + 1; itens[j]?.numero.startsWith(p.numero + '.'); j++) if (itens[j]!.grupo === '') itens[j]!.grupo = p.titulo.replace(/[.:]+$/, '')
    p.pai = itens.some((f) => f !== p && f.grupo !== '' && chave(f.grupo) === chave(p.titulo))
  }
  return itens
}

const juntar = (a: Item) => (a.grupo ? `${a.grupo}: ${a.titulo}` : a.titulo).replace(/\s*[.;:]+$/, '')

// ---------- o que cada matéria cobre no edital ----------

type Trecho = { de: number; ate: number }
/** posição de `k` a partir de `de`: a que vem com a numeração, a que começa e termina em palavra inteira ou qualquer uma */
function achar(t: Corrido, k: string, numero: string, de: number, ate: number): Trecho | null {
  if (k === '') return null
  const n = chave(numero)
  if (n !== '') {
    const i = t.T.indexOf(n + k, de)
    if (i >= 0 && i + n.length + k.length <= ate) return { de: i, ate: i + n.length + k.length }
  }
  const solta = (i: number) => i === 0 || i >= t.T.length || t.onde[i]! - t.onde[i - 1]! > 1
  let qualquer: Trecho | null = null
  for (let i = t.T.indexOf(k, de); i >= 0 && i + k.length <= ate; i = t.T.indexOf(k, i + 1)) {
    const aqui = { de: i, ate: i + k.length }
    if (solta(i) && solta(i + k.length)) return aqui
    qualquer ??= aqui
  }
  return qualquer
}

const antesDe = (T: string, k: string, i: number) => (k === '' || i <= 0 ? -1 : T.lastIndexOf(k, i - 1))

/** Começo da matéria: o nome dela logo antes do primeiro assunto achado. */
function comecoDaMateria(t: Corrido, nome: string, itens: Item[], usados: Set<number>): number | null {
  const kNome = chave(nome)
  for (const a of itens) {
    const paginas = t.paginas.filter((p) => Math.abs(p.numero - a.pagina) <= 1)
    if (paginas.length === 0) continue
    const [de, ate] = [paginas[0]!.de, paginas.at(-1)!.ate]
    let semNome: number | null = null
    for (let p = achar(t, chave(a.titulo), a.numero, de, ate); p; p = achar(t, chave(a.titulo), a.numero, p.de + 1, ate)) {
      let perto: number | null = null
      for (let n = antesDe(t.T, kNome, p.de); n >= 0 && p.de - n < NOME_ATE; n = antesDe(t.T, kNome, n)) {
        if (usados.has(n)) continue
        // o título da matéria termina em dois-pontos ou no fim da linha; dentro de um assunto, o texto continua
        if (/^[ \t]*(?:[:\n–—-]|$)/.test(t.R.slice(t.onde[n + kNome.length - 1]! + 1))) return n
        perto ??= n
      }
      if (perto !== null) return perto
      if (semNome === null && !usados.has(p.de)) semNome = p.de
    }
    if (semNome !== null) return semNome
  }
  return null
}

/** Um número que vem depois do outro na mesma lista: 7.4 depois de 7.3, 8 depois de 7.3, 7.3.1 depois de 7.3. */
function segue(antes: string, depois: string): boolean {
  const [a, d] = [antes, depois].map((s) => s.split('.').map(Number)) as [number[], number[]]
  if (d.length > a.length) return d.length === a.length + 1 && d.at(-1) === 1 && a.every((x, i) => x === d[i])
  return d.every((x, i) => (i === d.length - 1 ? x === a[i]! + 1 : x === a[i]))
}

/** Depois do último assunto achado, vai até onde a numeração da lista continua. */
function fimDaLista(t: Corrido, fim: number, limite: number, numero: string): number {
  if (numero === '' || fim >= limite) return fim
  const [r0, r1] = [t.onde[fim - 1]! + 1, t.onde[limite - 1]! + 1]
  const resto = t.R.slice(r0, r1)
  let atual = numero
  let ultimo = -1
  for (const m of resto.matchAll(/(\d+(?:\.\d+)*)\.?\s+["“(]?\p{Lu}/gu)) {
    if (!segue(atual, m[1]!)) {
      if (ultimo < 0) break
      continue
    }
    // o primeiro da continuação vem logo depois do último achado
    if (ultimo < 0 && letras(resto.slice(0, m.index)) > SALTO / 10) break
    atual = m[1]!
    ultimo = m.index
  }
  if (ultimo < 0) return fim
  const ponto = /(?<!\b(?:n|nº|art|arts|inc|al))[.;](?=\s|$)/i.exec(resto.slice(ultimo).replace(/^\d+(?:\.\d+)*\.?/, (x) => ' '.repeat(x.length)))
  const rFim = r0 + (ponto ? ultimo + ponto.index + 1 : resto.length)
  let i = fim
  while (i < limite && t.onde[i]! < rFim) i++
  return i
}

/** Parte o texto que sobrou nos itens numerados: "2 Dolo. 3 Culpa." são dois trechos. */
const ITEM_NUMERADO = /(?:(?<=^|[.;:]\s+|\n\s*)(?=\d{1,3}(?:\.\d{1,3})*\.?\s+["“(]?\p{Lu}))|(?<=\s)(?=\d{1,2}(?:\.\d{1,2})+\.?\s+["“(]?\p{Lu})/u
/** a numeração do próximo assunto, que ficou no fim do trecho */
const NUMERO_NO_FIM = /(?:^|(?<=[.;:])\s+|\n\s*)\d+(?:\.\d+)*\.?\s*$|\s\d{1,2}(?:\.\d{1,2})+\.?\s*$/

function trechosQueSobraram(t: Corrido, de: number, ate: number): Sobra[] {
  const r0 = t.onde[de]!
  let r1 = t.onde[ate - 1]! + 1
  while (r1 < t.R.length && /[^\s\p{L}\p{N}]/u.test(t.R[r1]!)) r1++
  const bruto = t.R.slice(r0, r1).replace(NUMERO_NO_FIM, '')
  const sobras: Sobra[] = []
  let r = r0
  for (const parte of bruto.split(ITEM_NUMERADO)) {
    const texto = espacos(
      parte
        .split('\n')
        .filter((l) => !SO_PAGINA.test(l))
        .join('\n')
    )
    const comNumero = /^\d+(?:\.\d+)*\.?\s+["“(]?\p{L}/u.test(texto) && !SO_PAGINA.test(texto)
    if (letras(texto) >= (comNumero ? SOBRA_MINIMA.comNumero : SOBRA_MINIMA.semNumero)) {
      let i = de
      while (i < ate - 1 && t.onde[i]! < r) i++
      sobras.push({ texto, pagina: paginaDe(t, i), ignorada: false })
    }
    r += parte.length
  }
  return sobras
}

type Conferida = { sobras: Sobra[]; /** onde cada item termina em T */ fins: Map<Item, number> }

function conferirMaterias(t: Corrido, materias: { nome: string; itens: Item[] }[]): Conferida[] {
  const usados = new Set<number>()
  const comecos = materias.map((m) => {
    const de = comecoDaMateria(t, m.nome, m.itens, usados)
    if (de !== null) usados.add(de)
    return de
  })
  const ordem = comecos.flatMap((de, i) => (de === null ? [] : [{ de, i }])).sort((a, b) => a.de - b.de)

  /** até onde as páginas seguem sem salto */
  const fimDoGrupoDePaginas = (i: number) => {
    let p = t.paginas.findIndex((x) => i >= x.de && i < x.ate)
    while (t.paginas[p + 1]?.numero === t.paginas[p]!.numero + 1) p++
    return t.paginas[p]!.ate
  }

  const saida: Conferida[] = materias.map(() => ({ sobras: [], fins: new Map() }))
  ordem.forEach(({ de, i }, posicao) => {
    const { nome, itens } = materias[i]!
    const conferida = saida[i]!
    const grupoDePaginas = fimDoGrupoDePaginas(de)
    const proxima = ordem[posicao + 1]?.de ?? Infinity
    const ultimaDoGrupo = proxima > grupoDePaginas
    const paginaFinal = Math.max(...itens.map((a) => a.pagina)) + 1
    const limite = ultimaDoGrupo ? Math.min(grupoDePaginas, Math.max(de + 1, ...t.paginas.filter((p) => p.numero <= paginaFinal).map((p) => p.ate))) : proxima

    // cada assunto cobre um lugar só, na ordem do edital
    const coberto = new Uint8Array(limite - de)
    const livre = (x: Trecho) => !coberto.subarray(x.de - de, x.ate - de).some(Boolean)
    let cursor = de
    const cobrir = (texto: string, numero = ''): Trecho | null => {
      const k = chave(texto)
      let p = achar(t, k, numero, cursor, limite)
      if (p && p.de - cursor <= SALTO) cursor = p.ate
      else for (p = achar(t, k, numero, de, limite); p && !livre(p); ) p = achar(t, k, numero, p.de + 1, limite)
      if (p) coberto.fill(1, p.de - de, p.ate - de)
      return p
    }

    if (t.T.startsWith(chave(nome), de)) cobrir(nome)
    let grupo = ''
    let ultimo = { ate: de, numero: '' }
    for (const a of itens) {
      const g = chave(a.grupo)
      if (g !== '' && g !== grupo && !itens.some((x) => chave(x.titulo) === g)) cobrir(a.grupo)
      grupo = g
      const p = cobrir(a.titulo, a.numero)
      if (!p) continue
      conferida.fins.set(a, p.ate)
      if (p.ate > ultimo.ate) ultimo = { ate: p.ate, numero: a.numero }
    }

    const fim = ultimaDoGrupo ? fimDaLista(t, ultimo.ate, limite, ultimo.numero) : limite
    for (let j = de; j < fim; ) {
      if (coberto[j - de]) {
        j++
        continue
      }
      let e = j
      while (e < fim && !coberto[e - de]) e++
      conferida.sobras.push(...trechosQueSobraram(t, j, e))
      j = e
    }
  })
  return saida
}

// ---------- a conferência inteira ----------

/** Lei, decreto e parecidos com número, ou a Constituição: o assunto é marcado como lei seca. */
export function citaNorma(titulo: string): boolean {
  const comNumero =
    /(?<!\p{L})(?:leis?|decretos?(?:-lei)?|resoluç(?:ão|ões)|portarias?|instruç(?:ão|ões) normativas?|emendas? constituciona(?:l|is)|medidas? provisórias?)(?:\s+(?:complementar|delegada|ordinária|federa|estadua|municipa|distrita|constituciona|nacional)\p{L}*)*\s*(?:n\s*[.º°ªos]*\s*)?\d/iu
  const constituicao = /(?<!\p{L})constituição\s+(?:federal|estadual|da república|do estado|do brasil|brasileira|de 1988)|(?<!\p{L})CF(?:RB)?\s*(?:\/|de\s)\s*(?:19)?88/iu
  return comNumero.test(titulo) || constituicao.test(titulo)
}

const ROMANOS: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
function romano(n: number): string {
  let s = ''
  for (const [v, r] of ROMANOS) for (; n >= v; n -= v) s += r
  return s
}

export function conferirLeitura(
  l: LeituraDoEdital,
  q: { cargo: string; instituicao: string; banca: string; paginas: Pagina[]; digitalizado: boolean }
): EditalDaPessoa {
  const t = indexar([...q.paginas].sort((a, b) => a.numero - b.numero))
  // a IA às vezes manda 0 no lugar da página que não achou
  const ultimaPagina = Math.max(0, ...q.paginas.map((p) => p.numero))
  const existe = (pagina: number) => pagina >= 1 && pagina <= ultimaPagina

  const numero = (n: NumeroLido): Numero => {
    if (!n || !Number.isInteger(n.valor) || n.valor < 1) return { valor: null, pagina: null, situacao: 'confere' }
    // inteiro no trecho: o 20 de "120" e o 200 de "1.200" não valem
    const aparece = new RegExp(`(?<!\\d|\\d[.,])0*${n.valor}(?!\\d|[.,]\\d)`).test(n.trecho)
    return { valor: n.valor, pagina: existe(n.pagina) ? n.pagina : null, situacao: !q.digitalizado && aparece && esta(t, n.trecho, n.pagina) ? 'confere' : 'conferir' }
  }
  const pesos = (): EditalDaPessoa['pesos'] => {
    const p = l.pesosDiferentes
    if (!p || p.trecho.trim() === '') return null
    const trecho = espacos(p.trecho)
    if (q.digitalizado) return { pagina: existe(p.pagina) ? p.pagina : 1, trecho }
    const i = t.T.indexOf(chave(trecho))
    return chave(trecho) === '' || i < 0 ? null : { pagina: esta(t, trecho, p.pagina) && t.paginas.some((x) => x.numero === p.pagina) ? p.pagina : paginaDe(t, i), trecho }
  }

  const blocos = l.blocos.filter((b) => b.materias.length > 0 || b.questoes !== null || b.nome.trim() !== '')
  const nomesDosBlocos = new Set(blocos.map((b) => chave(b.nome)))
  /** Sem página que exista, vale a do assunto anterior ou a da matéria; 0 se nem ela. */
  const comPagina = (m: MateriaLida): AssuntoLido[] => {
    let anterior = existe(m.pagina) ? m.pagina : 0
    return m.assuntos.map((a) => ({ ...a, pagina: (anterior = existe(a.pagina) ? a.pagina : anterior) }))
  }
  const materias = blocos.flatMap((b) => b.materias.map((m) => ({ nome: espacos(m.nome), itens: arrumarItens(m.nome, comPagina(m)) })))
  const conferidas = q.digitalizado ? null : conferirMaterias(t, materias)
  // o que pode vir logo depois de um assunto inteiro numa lista sem ponto nem número
  const conhecidos = new Set(materias.flatMap((m) => [m.nome, ...m.itens.flatMap((a) => [a.titulo, a.grupo])]).map(chave).filter((k) => k.length >= 3))
  const tamanhos = [...new Set([...conhecidos].map((k) => k.length))]

  const continua = (a: Item, fim: number | undefined): boolean => {
    if (/[.;:]$/.test(a.titulo)) return false
    let ate = fim
    if (ate === undefined) {
      const ps = t.paginas.filter((p) => Math.abs(p.numero - a.pagina) <= 1)
      ate = ps.length === 0 ? undefined : achar(t, chave(a.titulo), a.numero, ps[0]!.de, ps.at(-1)!.ate)?.ate
    }
    if (ate === undefined || ate >= t.T.length) return false
    if (paginaDe(t, ate) > paginaDe(t, ate - 1) + 1) return false
    if (!/^\s*\p{L}/u.test(t.R.slice(t.onde[ate - 1]! + 1, t.onde[ate]! + 1))) return false
    return !tamanhos.some((n) => conhecidos.has(t.T.slice(ate, ate + n)))
  }

  let proximo = 1
  let ordem = 0
  const saida: EditalDaPessoa = {
    cargo: espacos(q.cargo).replace(/^cargo\s*\d+\s*[:–—-]\s*/i, ''),
    instituicao: espacos(q.instituicao),
    banca: espacos(q.banca) || null,
    formato: /m[uú]ltipla/i.test(l.formato) ? 'me' : /certo/i.test(l.formato) && /errado/i.test(l.formato) ? 'ce' : null,
    total: numero(l.totalDeQuestoes),
    pesos: pesos(),
    blocos: blocos.map((b, iBloco) => ({
      id: romano(iBloco + 1),
      nome: espacos(b.nome),
      questoes: numero(b.questoes),
      materias: b.materias.map((m): MateriaDaPessoa => {
        const i = ordem++
        const conferida = conferidas?.[i]
        const id = `m${proximo++}`
        const assuntos = materias[i]!.itens
          .filter((a) => !a.pai)
          .map((a): AssuntoDaPessoa => {
            const titulo = juntar(a)
            const base = { id: `a${proximo++}`, titulo, pagina: a.pagina || null, leiSeca: citaNorma(titulo) }
            // sem texto para comparar, quem confere é a pessoa, matéria por matéria: nada aqui aparece como "confere"
            if (q.digitalizado) return { ...base, situacao: 'pessoa' }
            const achou = esta(t, a.titulo, a.pagina) && (a.grupo === '' || esta(t, a.grupo, a.pagina) || esta(t, a.grupo, a.pagina - 1))
            if (!achou) return { ...base, situacao: 'conferir', motivo: 'nao-achei' }
            return continua(a, conferida!.fins.get(a)) ? { ...base, situacao: 'conferir', motivo: 'cortado' } : { ...base, situacao: 'confere' }
          })
        return {
          id,
          nome: materias[i]!.nome,
          questoes: numero(m.questoes),
          situacao: q.digitalizado ? 'conferir' : 'confere', // a vazia já pede os assuntos dela
          assuntos,
          // o título do bloco seguinte fica entre duas matérias, e já está no edital
          sobras: conferida?.sobras.filter((s) => !nomesDosBlocos.has(chave(s.texto))) ?? []
        }
      })
    })),
    proximo: 0
  }
  return { ...saida, proximo }
}

// ---------- repescagem ----------

/** Matérias que vieram sem assunto ou com muito texto sobrando. */
export function paraRepescar(e: EditalDaPessoa): string[] {
  return e.blocos.flatMap((b) => b.materias.filter((m) => m.assuntos.length === 0 || m.sobras.length >= SOBRAS_PARA_REPESCAR).map((m) => m.id))
}

/** A leitura com as matérias pedidas de novo no lugar das antigas. `posicoes`: contando todas as matérias, bloco a bloco. Versão vazia não entra. */
export function trocarMaterias(l: LeituraDoEdital, nova: LeituraDoEdital, posicoes: number[]): LeituraDoEdital {
  const pedidas = new Set(posicoes)
  const nomes = l.blocos.flatMap((b) => b.materias.map((m) => chave(m.nome)))
  const novas = new Map<string, MateriaLida[]>()
  for (const m of nova.blocos.flatMap((b) => b.materias)) novas.set(chave(m.nome), [...(novas.get(chave(m.nome)) ?? []), m])
  /** Com o mesmo nome em dois blocos: se vieram as duas, vale a ordem do edital; se não, a ordem do pedido. */
  const versao = (i: number): MateriaLida | undefined => {
    const vieram = novas.get(nomes[i]!) ?? []
    const iguais = nomes.flatMap((n, j) => (n === nomes[i] ? [j] : []))
    return vieram[(vieram.length >= iguais.length ? iguais : iguais.filter((j) => pedidas.has(j))).indexOf(i)]
  }
  let posicao = 0
  return {
    ...l,
    blocos: l.blocos.map((b) => ({
      ...b,
      materias: b.materias.map((m) => {
        const i = posicao++
        const outra = pedidas.has(i) ? versao(i) : undefined
        return outra && outra.assuntos.length > 0 ? { ...m, pagina: outra.pagina, assuntos: outra.assuntos } : m
      })
    }))
  }
}

/** Fica, em cada matéria pedida de novo, com a versão que deixa menos sobra. As duas têm as mesmas matérias, na mesma ordem. */
export function juntarRepescagem(antes: EditalDaPessoa, depois: EditalDaPessoa, ids: string[]): EditalDaPessoa {
  const novas = depois.blocos.flatMap((b) => b.materias)
  const pedidas = new Set(ids)
  const peso = (m: MateriaDaPessoa) => m.sobras.reduce((s, x) => s + letras(x.texto), 0)
  const melhor = (m: MateriaDaPessoa, nova: MateriaDaPessoa | undefined): nova is MateriaDaPessoa =>
    nova !== undefined && nova.assuntos.length > 0 && (m.assuntos.length === 0 || peso(nova) < peso(m))
  const todas = antes.blocos.flatMap((b) => b.materias)
  const todasTrocadas = todas.every((m, i) => !pedidas.has(m.id) || melhor(m, novas[i]))

  let e = antes
  let i = 0
  const blocos = antes.blocos.map((b) => ({
    ...b,
    materias: b.materias.map((m) => {
      const nova = novas[i++]
      if (!pedidas.has(m.id)) return todasTrocadas && nova ? { ...m, sobras: nova.sobras } : m
      if (!melhor(m, nova)) return m
      const assuntos = nova.assuntos.map((a) => {
        const { id, proximo } = novoId(e, 'a')
        e = { ...e, proximo }
        return { ...a, id }
      })
      return { ...m, situacao: nova.situacao, assuntos, sobras: nova.sobras }
    })
  }))
  return { ...antes, blocos, proximo: e.proximo }
}
