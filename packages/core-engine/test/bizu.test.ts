// SPEC 4.8: o documento de uma página do Bizu (docs/plano-bizu.md, etapa 1).
import { describe, expect, it } from 'vitest'
import { DOC_VAZIO, docVazio, markdownParaDoc, normalizarDoc, textoDoDoc, type DocBizu } from '../src/index'

const p = (...content: unknown[]) => ({ type: 'paragraph', content })
const t = (text: string, ...marks: unknown[]) => (marks.length ? { type: 'text', text, marks } : { type: 'text', text })
const doc = (...content: unknown[]) => ({ type: 'doc', content })

describe('Bizu: normalizar o documento', () => {
  it('mantém títulos, listas, quebras e toda a formatação do editor', () => {
    const d = doc(
      { type: 'heading', attrs: { level: 1 }, content: [t('Reunião')] },
      { type: 'heading', attrs: { level: 2 }, content: [t('Art. 5º, XVI')] },
      p(
        t('aviso', { type: 'bold' }, { type: 'italic' }, { type: 'underline' }),
        { type: 'hardBreak' },
        t('prévio', { type: 'estilo', attrs: { fonte: 'serif', tamanho: 20, cor: 'vermelho' } }, { type: 'marca', attrs: { cor: 'amarelo' } })
      ),
      { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('sem armas'))] }] },
      { type: 'orderedList', content: [{ type: 'listItem', content: [p(t('um')), { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('dentro'))] }] }] }] }
    )
    expect(normalizarDoc(d)).toEqual(d)
  })

  it('tira o que o editor não conhece e guarda o texto', () => {
    const d = doc(
      { type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [p(t('célula', { type: 'link', attrs: { href: 'javascript:alert(1)' } }))] }] }] },
      { type: 'image', attrs: { src: 'http://exemplo/x.png' } },
      { type: 'paragraph', attrs: { style: 'position:fixed' }, content: [t('solto')] }
    )
    expect(normalizarDoc(d)).toEqual(doc(p(t('célula')), p(t('solto'))))
  })

  it('texto solto dentro de um bloco desconhecido vira parágrafo', () => {
    expect(normalizarDoc(doc({ type: 'codeBlock', content: [t('porta 53')] }))).toEqual(doc(p(t('porta 53'))))
  })

  it('descarta cor e fonte que não existem e limita o tamanho entre 12 e 32', () => {
    const com = (attrs: unknown) => normalizarDoc(doc(p(t('x', { type: 'estilo', attrs }))))
    expect(com({ cor: 'url(x)', fonte: 'Comic', tamanho: 14 })).toEqual(doc(p(t('x', { type: 'estilo', attrs: { tamanho: 14 } }))))
    expect(com({ tamanho: 400 })).toEqual(doc(p(t('x', { type: 'estilo', attrs: { tamanho: 32 } }))))
    expect(com({ tamanho: 3 })).toEqual(doc(p(t('x', { type: 'estilo', attrs: { tamanho: 12 } }))))
    expect(com({ cor: 'roxo', fonte: null })).toEqual(doc(p(t('x'))))
    expect(normalizarDoc(doc(p(t('x', { type: 'marca', attrs: { cor: 'preto' } }))))).toEqual(doc(p(t('x'))))
  })

  it('título fora dos níveis 1 e 2 vira subtítulo', () => {
    expect(normalizarDoc(doc({ type: 'heading', attrs: { level: 5 }, content: [t('x')] }))).toEqual(doc({ type: 'heading', attrs: { level: 2 }, content: [t('x')] }))
  })

  it('documento sem conteúdo vira o documento vazio', () => {
    expect(normalizarDoc({ type: 'doc' })).toEqual(DOC_VAZIO)
    expect(normalizarDoc(doc())).toEqual(DOC_VAZIO)
  })

  it('recusa o que não é um documento', () => {
    for (const x of [null, 'texto', 3, [], { type: 'paragraph' }]) expect(() => normalizarDoc(x)).toThrow('Bizu')
  })
})

describe('Bizu: texto puro', () => {
  it('uma linha por bloco, com as quebras, para a busca', () => {
    const d = doc({ type: 'heading', attrs: { level: 1 }, content: [t('Sigilo')] }, p(t('ordem '), t('judicial', { type: 'bold' }), { type: 'hardBreak' }, t('sempre')), {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [p(t('telefônico'))] }]
    }) as DocBizu
    expect(textoDoDoc(d)).toBe('Sigilo\nordem judicial\nsempre\ntelefônico')
  })

  it('docVazio: verdadeiro sem nenhuma letra', () => {
    expect(docVazio(DOC_VAZIO)).toBe(true)
    expect(docVazio(doc(p(t('   '))) as DocBizu)).toBe(true)
    expect(docVazio(doc(p(t('a'))) as DocBizu)).toBe(false)
  })
})

describe('Bizu: converter o Markdown antigo', () => {
  it('títulos, parágrafos, listas, negrito, itálico e código', () => {
    expect(markdownParaDoc('# UDP\n### Portas\nSem **conexão** e *rápido*.\n\n- DNS `53`\n- DHCP\n\n1. um\n2. dois')).toEqual(
      doc(
        { type: 'heading', attrs: { level: 1 }, content: [t('UDP')] },
        { type: 'heading', attrs: { level: 2 }, content: [t('Portas')] },
        p(t('Sem '), t('conexão', { type: 'bold' }), t(' e '), t('rápido', { type: 'italic' }), t('.')),
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [p(t('DNS '), t('53', { type: 'estilo', attrs: { fonte: 'mono' } }))] },
            { type: 'listItem', content: [p(t('DHCP'))] }
          ]
        },
        { type: 'orderedList', content: [{ type: 'listItem', content: [p(t('um'))] }, { type: 'listItem', content: [p(t('dois'))] }] }
      )
    )
  })

  it('não perde linha nenhuma, nem tabela nem destaque', () => {
    expect(textoDoDoc(markdownParaDoc('> cuidado\r\n| a | b |\r\n5 * 3 = 15'))).toBe('cuidado\n| a | b |\n5 * 3 = 15')
    expect(markdownParaDoc('  \n')).toEqual(DOC_VAZIO)
  })
})

describe('lista numerada', () => {
  const lista = (attrs?: object) => ({ type: 'doc', content: [{ type: 'orderedList', ...(attrs && { attrs }), content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }] }] }] })

  it('guarda o número em que começa; começar em 1 (ou em valor inválido) não grava nada', () => {
    expect(normalizarDoc(lista({ start: 5, type: null })).content[0]).toMatchObject({ type: 'orderedList', attrs: { start: 5 } })
    for (const start of [1, 0, -3, 2.5, '7', null]) expect(normalizarDoc(lista({ start })).content[0]).not.toHaveProperty('attrs')
  })
})

// SPEC 4.8 — alinhamento do parágrafo e do título
describe('Bizu: alinhamento', () => {
  const doc = (...content: unknown[]) => normalizarDoc({ type: 'doc', content })
  const p = (attrs?: unknown) => ({ type: 'paragraph', ...(attrs ? { attrs } : {}), content: [{ type: 'text', text: 'a' }] })

  it('guarda centralizado e justificado, no texto e no título', () => {
    expect(doc(p({ alinhar: 'centro' }), p({ alinhar: 'justificado' })).content).toEqual([p({ alinhar: 'centro' }), p({ alinhar: 'justificado' })])
    expect(doc({ type: 'heading', attrs: { level: 1, alinhar: 'centro' }, content: [{ type: 'text', text: 'T' }] }).content).toEqual([
      { type: 'heading', attrs: { level: 1, alinhar: 'centro' }, content: [{ type: 'text', text: 'T' }] }
    ])
  })

  it('à esquerda é o padrão: não guarda nada, nem valor desconhecido', () => {
    expect(doc(p({ alinhar: null }), p({ alinhar: 'direita' })).content).toEqual([p(), p()])
  })

  it('vale dentro das listas', () => {
    const lista = { type: 'bulletList', content: [{ type: 'listItem', content: [p({ alinhar: 'centro' })] }] }
    expect(doc(lista).content).toEqual([lista])
  })
})
