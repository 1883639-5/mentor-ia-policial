// SPEC 4.8 — o que o editor sabe fazer. Tem de bater com o documento de `packages/core-engine/src/bizu.ts`.
import { Extension, Mark, mergeAttributes, type Editor, type Extensions } from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import StarterKit from '@tiptap/starter-kit'
import type { AlinhamentoBizu } from '@pf/core-engine'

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

/** Vale para todos os parágrafos e títulos tocados pela seleção; `null` é à esquerda. */
export const alinhar = (editor: Editor, valor: AlinhamentoBizu | null): boolean =>
  editor.chain().focus().updateAttributes('paragraph', { alinhar: valor }).updateAttributes('heading', { alinhar: valor }).run()

/** Alinhamento de parágrafo e título, com os atalhos de editor de texto. */
const Alinhamento = Extension.create({
  name: 'alinhamento',
  addGlobalAttributes: () => [{ types: ['paragraph', 'heading'], attributes: { alinhar: dado('alinhar') } }],
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-l': () => alinhar(this.editor, null),
      'Mod-Shift-e': () => alinhar(this.editor, 'centro'),
      'Mod-Shift-j': () => alinhar(this.editor, 'justificado')
    }
  }
})

export const extensoesBizu = (dica = ''): Extensions => [
  // trailingNode fica de fora: ele acrescenta um parágrafo sozinho, e abrir a página contaria como edição
  StarterKit.configure({ strike: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: false, trailingNode: false, heading: { levels: [1, 2] } }),
  Estilo,
  MarcaTexto,
  Alinhamento,
  Placeholder.configure({ placeholder: dica })
]
