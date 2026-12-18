// SPEC 4.8 — o que o editor sabe fazer. Tem de bater com o documento de `packages/core-engine/src/bizu.ts`.
import { Mark, mergeAttributes, type Extensions } from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import StarterKit from '@tiptap/starter-kit'

const dado = (nome: string, extra?: (valor: unknown) => Record<string, string>) => ({
  default: null,
  parseHTML: (el: HTMLElement) => el.getAttribute(`data-${nome}`),
  renderHTML: (a: Record<string, unknown>) => (a[nome === 'marca' ? 'cor' : nome] ? { [`data-${nome}`]: String(a[nome === 'marca' ? 'cor' : nome]), ...extra?.(a[nome]) } : {})
})

/** Fonte, tamanho e cor, guardados por nome: cada tema decide o tom. */
const Estilo = Mark.create({
  name: 'estilo',
  addAttributes: () => ({
    fonte: dado('fonte'),
    tamanho: { ...dado('tamanho', (v) => ({ style: `font-size:${Number(v)}px` })), parseHTML: (el: HTMLElement) => Number(el.getAttribute('data-tamanho')) || null },
    cor: dado('cor')
  }),
  parseHTML: () => [{ tag: 'span[data-fonte]' }, { tag: 'span[data-tamanho]' }, { tag: 'span[data-cor]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes), 0]
})

/** Prioridade alta = marca de fora: o texto colorido dentro dela usa o tom do tema claro. */
const MarcaTexto = Mark.create({
  name: 'marca',
  priority: 1000,
  addAttributes: () => ({ cor: dado('marca') }),
  parseHTML: () => [{ tag: 'mark[data-marca]' }],
  renderHTML: ({ HTMLAttributes }) => ['mark', mergeAttributes(HTMLAttributes), 0]
})

export const extensoesBizu = (dica = ''): Extensions => [
  // trailingNode fica de fora: ele acrescenta um parágrafo sozinho, e abrir a página contaria como edição
  StarterKit.configure({ strike: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: false, trailingNode: false, heading: { levels: [1, 2] } }),
  Estilo,
  MarcaTexto,
  Placeholder.configure({ placeholder: dica })
]
