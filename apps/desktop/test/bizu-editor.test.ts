// SPEC 4.8: o que o editor produz é o que o banco guarda, sem perder formatação.
import { describe, expect, it } from 'vitest'
import { getSchema } from '@tiptap/core'
import { CORES_BIZU, FONTES_BIZU, MARCAS_BIZU, normalizarDoc, type DocBizu } from '@pf/core-engine'
import { extensoesBizu } from '../src/renderer/src/componentes/bizu/extensoes'

const schema = getSchema(extensoesBizu())
const idaEVolta = (d: DocBizu) => normalizarDoc(schema.nodeFromJSON(d).toJSON())
const p = (...content: object[]) => ({ type: 'paragraph' as const, content })

describe('editor do Bizu', () => {
  it('mantém títulos, listas, fontes, tamanho, cores e marca-texto', () => {
    const d = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Título' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Subtítulo' }] },
        p(
          ...FONTES_BIZU.map((fonte) => ({ type: 'text', text: fonte, marks: [{ type: 'estilo', attrs: { fonte } }] })),
          ...CORES_BIZU.map((cor) => ({ type: 'text', text: cor, marks: [{ type: 'bold' }, { type: 'estilo', attrs: { tamanho: 20, cor } }] })),
          { type: 'hardBreak' },
          ...MARCAS_BIZU.map((cor) => ({ type: 'text', text: cor, marks: [{ type: 'marca', attrs: { cor } }, { type: 'italic' }, { type: 'underline' }] }))
        ),
        { type: 'bulletList', content: [{ type: 'listItem', content: [p({ type: 'text', text: 'um' })] }] },
        { type: 'orderedList', attrs: { start: 5 }, content: [{ type: 'listItem', content: [p({ type: 'text', text: 'cinco' })] }] }
      ]
    } as unknown as DocBizu
    const volta = idaEVolta(d)
    const marcas = (x: DocBizu) => JSON.stringify(x, (chave, v) => (chave === 'marks' ? [...(v as object[])].map((m) => JSON.stringify(m)).sort() : v))
    expect(marcas(volta)).toBe(marcas(d))
  })

  it('o marca-texto fica por fora das outras marcas, para a cor do texto se ajustar dentro dele', () => {
    const d = { type: 'doc', content: [p({ type: 'text', text: 'x', marks: [{ type: 'estilo', attrs: { cor: 'azul' } }, { type: 'bold' }, { type: 'marca', attrs: { cor: 'verde' } }] })] } as unknown as DocBizu
    const [trecho] = (idaEVolta(d).content[0] as { content: { marks: { type: string }[] }[] }).content
    expect(trecho!.marks[0]!.type).toBe('marca')
  })

  it('mantém o texto centralizado ou justificado, no parágrafo e no título', () => {
    const d = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1, alinhar: 'centro' }, content: [{ type: 'text', text: 'T' }] },
        { type: 'paragraph', attrs: { alinhar: 'justificado' }, content: [{ type: 'text', text: 'a' }] },
        p({ type: 'text', text: 'esquerda' })
      ]
    } as unknown as DocBizu
    expect(idaEVolta(d)).toEqual(d)
  })

  it('não tem o que o banco não guarda', () => {
    for (const nome of ['strike', 'code', 'codeBlock', 'blockquote', 'horizontalRule', 'link']) expect(schema.marks[nome] ?? schema.nodes[nome]).toBeUndefined()
  })
})
