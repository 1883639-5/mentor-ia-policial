// SPEC 6.36 — o texto dos cards do Anki, que é HTML, num formato próprio. O HTML original nunca vai para a tela.

export type Pedaco = { s: string; b?: true; i?: true; u?: true; h?: true; sub?: true; sup?: true; url?: string }
/** `m`: posição em PacoteTexto.midias; null = não veio no baralho. */
export type Bloco = { t: 'p' | 'li'; x: Pedaco[] } | { t: 'img'; m: number | null }
export type Rico = Bloco[]

const MARCAS = ['b', 'i', 'u', 'h', 'sub', 'sup'] as const
type Marcas = Partial<Record<(typeof MARCAS)[number], boolean>>
/** `false` desliga o que veio de fora: `<b>a<span style="font-weight: normal">b</span></b>`. */
type Aberta = { nome: string; marcas: Marcas; url?: string }

const DA_ETIQUETA: Record<string, Marcas> = {
  b: { b: true },
  strong: { b: true },
  i: { i: true },
  em: { i: true },
  u: { u: true },
  ins: { u: true },
  mark: { h: true },
  sub: { sub: true },
  sup: { sup: true }
}
const DE_BLOCO = new Set(['address', 'article', 'blockquote', 'center', 'dd', 'div', 'dl', 'dt', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'li', 'ol', 'p', 'pre', 'section', 'table', 'tbody', 'thead', 'tr', 'ul'])
/** Não têm fechamento: não ficam abertas. */
const SEM_FIM = new Set(['br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr'])

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '', zwnj: '', zwj: '',
  iexcl: '¡', cent: '¢', pound: '£', curren: '¤', yen: '¥', brvbar: '¦', sect: '§', uml: '¨', copy: '©', ordf: 'ª', laquo: '«', not: '¬', reg: '®', macr: '¯',
  deg: '°', plusmn: '±', sup1: '¹', sup2: '²', sup3: '³', acute: '´', micro: 'µ', para: '¶', middot: '·', cedil: '¸', ordm: 'º', raquo: '»',
  frac14: '¼', frac12: '½', frac34: '¾', iquest: '¿', times: '×', divide: '÷', szlig: 'ß',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', bull: '•', hellip: '…', permil: '‰', prime: '′', Prime: '″', euro: '€', trade: '™',
  larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔', rArr: '⇒', hArr: '⇔', forall: '∀', exist: '∃', empty: '∅', isin: '∈', notin: '∉', sum: '∑', minus: '−', radic: '√', infin: '∞',
  and: '∧', or: '∨', cap: '∩', cup: '∪', asymp: '≈', ne: '≠', equiv: '≡', le: '≤', ge: '≥', sub: '⊂', sup: '⊃', sube: '⊆', supe: '⊇',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', Sigma: 'Σ', omega: 'ω', Omega: 'Ω'
}
const ACENTOS: Record<string, string> = { grave: '\u0300', acute: '\u0301', circ: '\u0302', tilde: '\u0303', uml: '\u0308', ring: '\u030a', cedil: '\u0327' }

function decodificar(t: string): string {
  return t.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z][a-z\d]*));/gi, (tudo, hex?: string, dec?: string, nome?: string) => {
    if (nome) {
      const comAcento = /^([a-z])(grave|acute|circ|tilde|uml|ring|cedil)$/i.exec(nome)
      return ENTIDADES[nome] ?? (comAcento ? (comAcento[1]! + ACENTOS[comAcento[2]!.toLowerCase()]!).normalize('NFC') : tudo)
    }
    const n = hex ? parseInt(hex, 16) : Number(dec)
    if (n === 160) return ' '
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ''
  })
}

function lerAtributos(etiqueta: string): Record<string, string> {
  const r: Record<string, string> = {}
  for (const [, nome, duplas, simples, solto] of etiqueta.matchAll(/(?<![\w-])([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) r[nome!.toLowerCase()] ??= decodificar(duplas ?? simples ?? solto ?? '')
  return r
}

/** true: chama a atenção; false: preto, branco ou cinza; undefined: não diz cor nenhuma. */
function temCor(valor: string | undefined): boolean | undefined {
  const v = valor?.trim().toLowerCase()
  if (!v || /^(transparent|inherit|initial|unset|revert|none|currentcolor|windowtext|canvastext)\b|var\(/.test(v)) return undefined
  if (/\b(black|white|whitesmoke|snow|gainsboro|(light|dark|dim|slate)?gr[ae]y|silver)\b/.test(v)) return false
  const hex = /#([\da-f]{3,8})\b/.exec(v)?.[1]
  const rgb = hex ? (hex.length < 6 ? [...hex.slice(0, 3)].map((c) => parseInt(c + c, 16)) : [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))) : /rgba?\(([^)]+)\)/.exec(v)?.[1]?.split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number)
  if (rgb?.length === 3 && rgb.every(Number.isFinite)) return Math.max(...rgb) - Math.min(...rgb) > 32
  return /^[a-z]+$/.test(v) || undefined
}

function marcasDoEstilo(a: Record<string, string>): Marcas {
  const e: Record<string, string> = {}
  for (const parte of (a.style ?? '').split(';')) {
    const [nome, ...valor] = parte.split(':')
    if (valor.length) e[nome!.trim().toLowerCase()] = valor.join(':').trim().toLowerCase()
  }
  const m: Marcas = {}
  const peso = e['font-weight']
  if (peso) m.b = /^bold/.test(peso) || Number(peso) >= 600
  if (e['font-style']) m.i = /^(italic|oblique)/.test(e['font-style'])
  if (/underline/.test(e['text-decoration'] ?? e['text-decoration-line'] ?? '')) m.u = true
  const letra = temCor(e.color ?? a.color)
  const cor = temCor(e['background-color'] ?? e.background) || letra
  if (cor !== undefined) m.h = cor
  return m
}

/** O endereço para assistir, ou null se o vídeo não for do YouTube. */
function enderecoDoVideo(src: string): string | null {
  const m = /^(?:https?:)?\/\/(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|watch\?(?:.*&)?v=)|youtu\.be\/)([\w-]+)/i.exec(src.trim())
  if (!m) return null
  const lista = /[?&]list=([\w-]+)/.exec(src)?.[1]
  return m[1] === 'videoseries' ? (lista ? `https://www.youtube.com/playlist?list=${lista}` : null) : `https://www.youtube.com/watch?v=${m[1]}`
}

function acharMidia(src: string, midia: (nome: string) => number | null): number | null {
  const direto = midia(src)
  if (direto !== null) return direto
  try {
    return midia(decodeURIComponent(src))
  } catch {
    return null
  }
}

/** Mais do que isso, uma dentro da outra, só em texto feito para travar a leitura. */
const ABERTAS_MAX = 200

/** De cada posição, onde está o próximo `>` fora de aspas; -1 se não houver. De trás para a frente, para passar uma vez só pelo texto. */
function finsDeEtiqueta(html: string): Int32Array {
  const fins = new Int32Array(html.length + 1).fill(-1)
  const aspas: Record<string, number> = { '"': -1, "'": -1 }
  for (let p = html.length - 1; p >= 0; p--) {
    const c = html[p]!
    if (c === '>') fins[p] = p
    else if (c === '"' || c === "'") {
      fins[p] = aspas[c]! < 0 ? -1 : fins[aspas[c]! + 1]!
      aspas[c] = p
    } else fins[p] = fins[p + 1]!
  }
  return fins
}

type Parte = { texto: string } | { etiqueta: string; nome: string; fecha: boolean }

/** O texto e as etiquetas, na ordem. A de aspas sem par some, como no navegador. */
function* partesDoHtml(html: string): Generator<Parte> {
  const fins = finsDeEtiqueta(html)
  const ultimoFim = html.lastIndexOf('>')
  for (let p = 0; p < html.length; ) {
    if (html[p] !== '<') {
      const fim = html.indexOf('<', p)
      yield { texto: html.slice(p, fim < 0 ? undefined : fim) }
      p = fim < 0 ? html.length : fim
      continue
    }
    const fecha = html[p + 1] === '/'
    const doNome = p + (fecha ? 2 : 1)
    if (doNome > ultimoFim || !/[a-z]/i.test(html[doNome]!)) {
      yield { texto: '<' }
      p++
      continue
    }
    const inteira = fins[doNome]!
    const fim = inteira < 0 ? html.indexOf('>', doNome) : inteira
    if (inteira >= 0) yield { etiqueta: html.slice(p, fim + 1), nome: /^[^\s/>]+/.exec(html.slice(doNome, fim))![0].toLowerCase(), fecha }
    p = fim + 1
  }
}

const mesmasMarcas = (a: Pedaco, b: Pedaco): boolean => a.url === b.url && MARCAS.every((m) => a[m] === b[m])

export function converterHtml(html: string, midia: (nome: string) => number | null): Rico {
  const limpo = html.replace(/<!--[\s\S]*?(?:-->|$)|<(script|style)\b[^>]*(?:>|$)[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
  const saida: Rico = []
  const abertas: Aberta[] = []
  let linha: Pedaco[] = []

  function fecharLinha(): void {
    const primeiro = linha[0]
    if (primeiro) primeiro.s = primeiro.s.trimStart()
    const ultimo = linha.at(-1)
    if (ultimo) ultimo.s = ultimo.s.trimEnd()
    const x = linha.filter((p) => p.s)
    if (x.some((p) => p.s.trim())) saida.push({ t: abertas.some((a) => a.nome === 'li') ? 'li' : 'p', x })
    linha = []
  }

  function escrever(texto: string): void {
    // o espaço que sobra entre um pedaço e outro é um só
    const s = decodificar(texto.replace(/[ \t\r\n\f]+/g, ' ')).replace(/ {2,}/g, ' ')
    const antes = linha.at(-1)
    const t = !antes || antes.s.endsWith(' ') ? s.trimStart() : s
    if (!t) return
    const p: Pedaco = { s: t }
    for (const m of MARCAS) if (abertas.reduce<boolean>((v, a) => a.marcas[m] ?? v, false)) p[m] = true
    const url = abertas.findLast((a) => a.url)?.url
    if (url) p.url = url
    if (antes && mesmasMarcas(antes, p)) antes.s += p.s
    else linha.push(p)
  }

  for (const parte of partesDoHtml(limpo)) {
    if ('texto' in parte) {
      escrever(parte.texto)
      continue
    }
    const { etiqueta, nome } = parte
    if (parte.fecha) {
      if (DE_BLOCO.has(nome)) fecharLinha()
      if (nome === 'td' || nome === 'th') escrever(' ')
      const i = abertas.findLastIndex((a) => a.nome === nome)
      if (i >= 0) abertas.splice(i)
      continue
    }
    if (DE_BLOCO.has(nome) || nome === 'br') fecharLinha()
    if (nome === 'img') {
      fecharLinha()
      saida.push({ t: 'img', m: acharMidia(lerAtributos(etiqueta).src ?? '', midia) })
    }
    if (nome === 'iframe') {
      const url = enderecoDoVideo(lerAtributos(etiqueta).src ?? '')
      if (url) {
        fecharLinha()
        saida.push({ t: 'p', x: [{ s: 'Abrir vídeo no YouTube', url }] })
      }
    }
    if (SEM_FIM.has(nome) || etiqueta.endsWith('/>') || abertas.length >= ABERTAS_MAX) continue
    const a = lerAtributos(etiqueta)
    const url = nome === 'a' && /^https:\/\//i.test(a.href?.trim() ?? '') ? a.href!.trim() : undefined
    abertas.push({ nome, marcas: { ...DA_ETIQUETA[nome], ...marcasDoEstilo(a) }, ...(url && { url }) })
  }
  fecharLinha()
  return saida
}

const textoDoBloco = (b: Bloco): string | null => (b.t === 'img' ? null : b.x.map((p) => p.s).join(''))

/** Um parágrafo por linha; imagem não conta. */
export const textoDe = (r: Rico): string => r.flatMap((b) => textoDoBloco(b) ?? []).join('\n')

const IMAGEM = /^\[imagem(?: (\d+))?\]$/
const imagensDe = (r: Rico): Rico => r.filter((b) => b.t === 'img')

/** Como `textoDe`, com uma linha `[imagem]` no lugar de cada imagem; havendo mais de uma, `[imagem 1]`, `[imagem 2]`… */
export function paraEditar(r: Rico): string {
  const imagens = imagensDe(r)
  return r.map((b) => textoDoBloco(b) ?? (imagens.length > 1 ? `[imagem ${imagens.indexOf(b) + 1}]` : '[imagem]')).join('\n')
}

/** O que a pessoa escreveu: linha igual à de antes mantém a formatação, e a linha de imagem traz a do número, ou a seguinte. */
export function deEditar(texto: string, antes: Rico): Rico {
  const imagens = imagensDe(antes)
  const sobram = [...antes]
  return texto.split('\n').flatMap((linha): Rico => {
    const s = linha.trim()
    if (!s) return []
    const m = IMAGEM.exec(s)
    const i = sobram.findIndex((b) => (m && b.t === 'img' ? !m[1] || b === imagens[Number(m[1]) - 1] : textoDoBloco(b) === s))
    return i < 0 ? [{ t: 'p', x: [{ s }] }] : sobram.splice(i, 1)
  })
}
