// SPEC 4.8 — documento de uma página do Bizu. É o JSON do editor (ProseMirror), reduzido ao que o app conhece.
// Cor e fonte são guardadas por nome: cada tema (e o PDF) decide o tom.

export const FONTES_BIZU = ['inter', 'serif', 'mono', 'mao'] as const
export const CORES_BIZU = ['vermelho', 'azul', 'verde'] as const
export const MARCAS_BIZU = ['amarelo', 'verde', 'azul', 'rosa', 'laranja'] as const
/** À esquerda é o padrão e não se guarda. */
export const ALINHAMENTOS_BIZU = ['centro', 'justificado'] as const
export const TAMANHO_BIZU = { min: 12, max: 32, padrao: 16 } as const

export type FonteBizu = (typeof FONTES_BIZU)[number]
export type CorBizu = (typeof CORES_BIZU)[number]
export type MarcaTextoBizu = (typeof MARCAS_BIZU)[number]
export type AlinhamentoBizu = (typeof ALINHAMENTOS_BIZU)[number]

export type MarcaBizu =
  | { type: 'bold' | 'italic' | 'underline' }
  | { type: 'estilo'; attrs: { fonte?: FonteBizu; tamanho?: number; cor?: CorBizu } }
  | { type: 'marca'; attrs: { cor: MarcaTextoBizu } }
export type TrechoBizu = { type: 'text'; text: string; marks?: MarcaBizu[] } | { type: 'hardBreak' }
export type ItemBizu = { type: 'listItem'; content: BlocoBizu[] }
export type BlocoBizu =
  | { type: 'paragraph'; attrs?: { alinhar: AlinhamentoBizu }; content?: TrechoBizu[] }
  | { type: 'heading'; attrs: { level: 1 | 2; alinhar?: AlinhamentoBizu }; content?: TrechoBizu[] }
  | { type: 'bulletList'; content: ItemBizu[] }
  | { type: 'orderedList'; attrs?: { start: number }; content: ItemBizu[] }
export type DocBizu = { type: 'doc'; content: BlocoBizu[] }

export const DOC_VAZIO: DocBizu = { type: 'doc', content: [{ type: 'paragraph' }] }

type No = { type?: unknown; text?: unknown; attrs?: Record<string, unknown>; content?: unknown; marks?: unknown }
const ehNo = (x: unknown): x is No => typeof x === 'object' && x !== null && !Array.isArray(x)
const filhos = (n: No): No[] => (Array.isArray(n.content) ? n.content.filter(ehNo) : [])
const umDe = <T extends string>(lista: readonly T[], v: unknown): T | undefined => lista.find((x) => x === v)

function marcas(brutas: unknown): MarcaBizu[] {
  const saida: MarcaBizu[] = []
  for (const m of Array.isArray(brutas) ? brutas.filter(ehNo) : []) {
    const a = m.attrs ?? {}
    if (m.type === 'bold' || m.type === 'italic' || m.type === 'underline') saida.push({ type: m.type })
    else if (m.type === 'estilo') {
      const fonte = umDe(FONTES_BIZU, a.fonte)
      const cor = umDe(CORES_BIZU, a.cor)
      const tamanho = typeof a.tamanho === 'number' && Number.isFinite(a.tamanho) ? Math.min(TAMANHO_BIZU.max, Math.max(TAMANHO_BIZU.min, Math.round(a.tamanho))) : undefined
      if (fonte || cor || tamanho) saida.push({ type: 'estilo', attrs: { ...(fonte && { fonte }), ...(tamanho && { tamanho }), ...(cor && { cor }) } })
    } else if (m.type === 'marca') {
      const cor = umDe(MARCAS_BIZU, a.cor)
      if (cor) saida.push({ type: 'marca', attrs: { cor } })
    }
  }
  return saida
}

const ehTrecho = (n: No): boolean => n.type === 'text' || n.type === 'hardBreak'

function trechos(nos: No[]): TrechoBizu[] {
  return nos.flatMap((n): TrechoBizu[] => {
    if (n.type === 'hardBreak') return [{ type: 'hardBreak' }]
    if (n.type !== 'text') return trechos(filhos(n))
    if (typeof n.text !== 'string' || !n.text) return []
    const marks = marcas(n.marks)
    return [marks.length ? { type: 'text', text: n.text, marks } : { type: 'text', text: n.text }]
  })
}

/** Blocos conhecidos passam; os outros são abertos, para nenhum texto se perder. */
function blocos(nos: No[]): BlocoBizu[] {
  const saida: BlocoBizu[] = []
  let soltos: No[] = []
  const fechar = () => {
    const content = trechos(soltos)
    if (content.length) saida.push({ type: 'paragraph', content })
    soltos = []
  }
  for (const n of nos) {
    if (ehTrecho(n)) {
      soltos.push(n)
      continue
    }
    fechar()
    if (n.type === 'paragraph' || n.type === 'heading') {
      const content = trechos(filhos(n))
      const corpo = content.length ? { content } : {}
      const alinhar = umDe(ALINHAMENTOS_BIZU, n.attrs?.alinhar)
      saida.push(
        n.type === 'heading'
          ? { type: 'heading', attrs: { level: n.attrs?.level === 1 ? 1 : 2, ...(alinhar && { alinhar }) }, ...corpo }
          : { type: 'paragraph', ...(alinhar && { attrs: { alinhar } }), ...corpo }
      )
    } else if (n.type === 'bulletList' || n.type === 'orderedList') {
      const itens = filhos(n)
        .map((i): ItemBizu => ({ type: 'listItem', content: blocos(i.type === 'listItem' ? filhos(i) : [i]) }))
        .filter((i) => i.content.length)
      // todo item começa por um parágrafo (regra do editor)
      for (const i of itens) if (i.content[0]!.type !== 'paragraph') i.content.unshift({ type: 'paragraph' })
      const start = n.attrs?.start
      if (!itens.length) continue
      if (n.type === 'bulletList') saida.push({ type: 'bulletList', content: itens })
      else saida.push({ type: 'orderedList', ...(typeof start === 'number' && Number.isInteger(start) && start > 1 && { attrs: { start } }), content: itens })
    } else saida.push(...blocos(filhos(n)))
  }
  fechar()
  return saida
}

/** Deixa só o que o editor conhece. Lança se não for um documento. */
export function normalizarDoc(x: unknown): DocBizu {
  if (!ehNo(x) || x.type !== 'doc') throw new Error('O conteúdo do Bizu chegou num formato que não reconheço.')
  const content = blocos(filhos(x))
  return content.length ? { type: 'doc', content } : DOC_VAZIO
}

/** Texto puro, uma linha por bloco (busca). */
export function textoDoDoc(d: DocBizu): string {
  const linhas = (bs: BlocoBizu[]): string[] =>
    bs.flatMap((b) =>
      b.type === 'bulletList' || b.type === 'orderedList' ? b.content.flatMap((i) => linhas(i.content)) : [(b.content ?? []).map((t) => (t.type === 'text' ? t.text : '\n')).join('')]
    )
  return linhas(d.content).join('\n')
}

export const docVazio = (d: DocBizu): boolean => !textoDoDoc(d).trim()

// ---------- Markdown antigo (até a 0.5.0)

const trecho = (text: string, mark?: MarcaBizu): TrechoBizu => (mark ? { type: 'text', text, marks: [mark] } : { type: 'text', text })

function emLinha(s: string): TrechoBizu[] {
  return s
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
    .filter(Boolean)
    .map((p) => {
      if (/^\*\*[^*]+\*\*$/.test(p)) return trecho(p.slice(2, -2), { type: 'bold' })
      if (/^\*[^*]+\*$/.test(p)) return trecho(p.slice(1, -1), { type: 'italic' })
      if (/^`[^`]+`$/.test(p)) return trecho(p.slice(1, -1), { type: 'estilo', attrs: { fonte: 'mono' } })
      return trecho(p)
    })
}

/** Converte o Bizu em Markdown para o documento novo. O que não tem equivalente (tabela) fica como linha de texto. */
export function markdownParaDoc(md: string): DocBizu {
  const content: BlocoBizu[] = []
  type Lista = { type: 'bulletList' | 'orderedList'; content: ItemBizu[] }
  let lista: Lista | undefined
  for (const linha of md.split(/\r?\n/)) {
    const item = /^\s*(?:([-*])|\d+[.)])\s+(.+)$/.exec(linha)
    if (item) {
      const type = item[1] ? 'bulletList' : 'orderedList'
      if (!lista || lista.type !== type) {
        lista = { type, content: [] }
        content.push(lista)
      }
      lista.content.push({ type: 'listItem', content: [{ type: 'paragraph', content: emLinha(item[2]!) }] })
      continue
    }
    lista = undefined
    if (!linha.trim()) continue
    const titulo = /^(#{1,6})\s+(.+)$/.exec(linha)
    if (titulo) content.push({ type: 'heading', attrs: { level: titulo[1]!.length === 1 ? 1 : 2 }, content: emLinha(titulo[2]!) })
    else content.push({ type: 'paragraph', content: emLinha(linha.replace(/^>\s?/, '').trim()) })
  }
  return normalizarDoc({ type: 'doc', content })
}
