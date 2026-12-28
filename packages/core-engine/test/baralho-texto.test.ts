import { describe, expect, it } from 'vitest'
import { converterHtml, deEditar, paraEditar, textoDe } from '../src'

const semMidia = () => null

describe('SPEC 6.36: texto do Anki no formato do app', () => {
  it('guarda as marcas e quebra em parágrafos', () =>
    expect(converterHtml('A <b>pena</b><br>CO<sub>2</sub>', semMidia)).toEqual([
      { t: 'p', x: [{ s: 'A ' }, { s: 'pena', b: true }] },
      { t: 'p', x: [{ s: 'CO' }, { s: '2', sub: true }] }
    ]))

  it('junta marcas aninhadas e aceita as equivalentes', () =>
    expect(converterHtml('<strong>a<em>b</em></strong><u>c</u><sup>d</sup>', semMidia)).toEqual([
      { t: 'p', x: [{ s: 'a', b: true }, { s: 'b', b: true, i: true }, { s: 'c', u: true }, { s: 'd', sup: true }] }
    ]))

  it('cor vira destaque; preto, branco e cinza, não', () => {
    expect(converterHtml('<span style="color: rgb(255,0,0)">x</span>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'x', h: true }] }])
    expect(converterHtml('<span style="background-color:#ff0">x</span>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'x', h: true }] }])
    expect(converterHtml('<font color="red">x</font>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'x', h: true }] }])
    for (const cor of ['#000000', 'black', '#fff', 'rgb(255, 255, 255)', '#333', 'transparent', 'inherit', 'var(--fg)'])
      expect(converterHtml(`<span style="color: ${cor}">x</span>`, semMidia)).toEqual([{ t: 'p', x: [{ s: 'x' }] }])
  })

  it('negrito e itálico também por estilo, e o estilo desliga o que veio de fora', () =>
    expect(converterHtml('<span style="font-weight: 700; font-style: italic">a</span><b>b<span style="font-weight: normal">c</span></b>', semMidia)).toEqual([
      { t: 'p', x: [{ s: 'a', b: true, i: true }, { s: 'b', b: true }, { s: 'c' }] }
    ]))

  it('lista', () =>
    expect(converterHtml('Requisitos:<ul><li>um</li><li>dois</li></ul>fim', semMidia)).toEqual([
      { t: 'p', x: [{ s: 'Requisitos:' }] },
      { t: 'li', x: [{ s: 'um' }] },
      { t: 'li', x: [{ s: 'dois' }] },
      { t: 'p', x: [{ s: 'fim' }] }
    ]))

  it('imagem que veio e imagem que falta', () => {
    const midia = (n: string) => (n === 'a b.jpg' ? 3 : n === 'c&d.png' ? 4 : null)
    expect(converterHtml('<img src="a%20b.jpg"><img src="falta.png">', midia)).toEqual([{ t: 'img', m: 3 }, { t: 'img', m: null }])
    expect(converterHtml("x<img alt='>' src='c&amp;d.png'>y", midia)).toEqual([{ t: 'p', x: [{ s: 'x' }] }, { t: 'img', m: 4 }, { t: 'p', x: [{ s: 'y' }] }])
    expect(converterHtml('<img src="100%.png">', (n) => (n === '100%.png' ? 1 : null))).toEqual([{ t: 'img', m: 1 }])
  })

  it('vídeo do YouTube vira link', () => {
    const link = [{ t: 'p', x: [{ s: 'Abrir vídeo no YouTube', url: 'https://www.youtube.com/watch?v=abc' }] }]
    expect(converterHtml('<iframe src="https://www.youtube.com/embed/abc?rel=0"></iframe>', semMidia)).toEqual(link)
    expect(converterHtml('<iframe src="//www.youtube-nocookie.com/embed/abc"></iframe>', semMidia)).toEqual(link)
  })

  it('nada executável passa', () => {
    expect(converterHtml('<script>x()</script><style>p{}</style><!-- <b>c</b> --><a href="javascript:x()">oi</a>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'oi' }] }])
    expect(converterHtml('<iframe src="https://exemplo.com"></iframe>', semMidia)).toEqual([])
    expect(converterHtml('<a href="https://exemplo.com/a?b=1&amp;c=2">oi</a>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'oi', url: 'https://exemplo.com/a?b=1&c=2' }] }])
  })

  it('etiqueta desconhecida some e o texto fica; entidades viram letras', () => {
    expect(textoDe(converterHtml('<exato>5 &lt; 7&nbsp;&amp; 8', semMidia))).toBe('5 < 7 & 8')
    expect(textoDe(converterHtml('&ccedil;&atilde;o &#233; &#xE9; &sect; &naoexiste;', semMidia))).toBe('ção é é § &naoexiste;')
    expect(textoDe(converterHtml('se 3 < 5 e x<y', semMidia))).toBe('se 3 < 5 e x<y')
  })

  it('espaços do HTML não viram linha, e bloco vazio some', () =>
    expect(converterHtml('<div>\n  um \n dois<br><br></div><div><br></div><p> </p>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'um dois' }] }]))

  it('editar preserva a formatação do que não mudou e as imagens', () => {
    const r = converterHtml('<b>um</b><br>dois<img src="i">', () => 0)
    expect(paraEditar(r)).toBe('um\ndois\n[imagem]')
    expect(deEditar('um\ntrês\n[imagem]', r)).toEqual([r[0], { t: 'p', x: [{ s: 'três' }] }, r[2]])
  })

  it('editar: imagem apagada some, e [imagem] a mais fica como texto', () => {
    const r = converterHtml('um<img src="i">', () => 0)
    expect(deEditar('um', r)).toEqual([r[0]])
    expect(deEditar('[imagem]\n[imagem]\n\n', r)).toEqual([r[1], { t: 'p', x: [{ s: '[imagem]' }] }])
  })

  it('editar: com duas imagens, cada linha leva o número, e apagar a primeira não tira a segunda', () => {
    const r = converterHtml('um<img src="a"><img src="b">', (n) => (n === 'a' ? 0 : 1))
    expect(paraEditar(r)).toBe('um\n[imagem 1]\n[imagem 2]')
    expect(deEditar('um\n[imagem 2]', r)).toEqual([r[0], r[2]])
    expect(deEditar('[imagem 2]\n[imagem 1]', r)).toEqual([r[2], r[1]])
    // a linha sem número pega a primeira que sobrou; número que não existe fica como texto
    expect(deEditar('[imagem]\n[imagem 7]', r)).toEqual([r[1], { t: 'p', x: [{ s: '[imagem 7]' }] }])
  })

  it('etiqueta sem fim ou com aspas soltas não come o texto seguinte', () => {
    expect(textoDe(converterHtml('a <b>c</b> d<i', semMidia))).toBe('a c d<i')
    expect(textoDe(converterHtml('<p title="x>um</p><p>dois</p>', semMidia))).toBe('um\ndois')
    expect(textoDe(converterHtml('um<style>p{}', semMidia))).toBe('um')
  })

  const N = 40_000
  it.each([
    ['etiquetas sem fim', '<a'.repeat(N)],
    ['aspas que nunca fecham', '<a ">"'.repeat(N)],
    ['estilos sem fim', '<style'.repeat(N)],
    ['atributo sem fim', `<a ${'a'.repeat(4 * N)}>`],
    ['etiquetas abertas umas dentro das outras', '<b>x'.repeat(N)]
  ])('texto feito para travar não trava: %s', (_nome, html) => {
    // folga para a máquina ocupada: a leitura que travava levava de 34 segundos para cima
    const inicio = performance.now()
    converterHtml(html, semMidia)
    expect(performance.now() - inicio).toBeLessThan(4000)
  })
})
