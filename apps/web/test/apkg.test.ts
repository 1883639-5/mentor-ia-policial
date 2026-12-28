import { textoDe } from '@pf/core-engine'
import { carregarSqlite } from '@pf/database/web'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { ApkgRecusado, lerApkg } from '../src/worker/apkg'
import { apkgInventado, PNG, type ApkgInventado } from './apoio/apkg-inventado'

const motor = await carregarSqlite()
const ler = (o: ApkgInventado) => lerApkg(motor, apkgInventado(o), 'Meu baralho.apkg')
const UM = { caminho: ['Curso', 'Direito', 'Atos'], notas: [['Frente', 'CERTO']] }
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

describe('SPEC 6.36: ler o .apkg', () => {
  it('lê os cards, os assuntos e a imagem', async () => {
    const x = await ler({ baralhos: [{ ...UM, notas: [['Frente <img src="f.png">', 'CERTO']] }], midias: { 'f.png': PNG } })
    expect(x.texto).toEqual({
      v: 1,
      nome: 'Meu baralho',
      assuntos: [{ caminho: 'Curso > Direito > Atos', nome: 'Atos', niveis: ['Curso', 'Direito', 'Atos'] }],
      midias: [[0, PNG.length, 'image/png']],
      cards: [{ codigo: 'g1', assunto: 0, tipo: 'cebraspe', gabarito: 'C', letras: [], frente: [{ t: 'p', x: [{ s: 'Frente' }] }, { t: 'img', m: 0 }], verso: [{ t: 'p', x: [{ s: 'CERTO' }] }] }]
    })
    expect(x.midia).toEqual(PNG)
    expect(x).toMatchObject({ fora: [], semGabarito: 0, imagensQueFaltam: 0 })
  })

  it('zip comprimido também serve', async () => expect((await lerApkg(motor, apkgInventado({ baralhos: [UM], midias: { a: PNG }, comprimirZip: true }), 'x')).texto.cards).toHaveLength(1))

  it('as imagens ficam em sequência; a que nenhum card usa, som e desenho com código não entram', async () => {
    const x = await ler({
      baralhos: [{ ...UM, notas: [['<img src="b.jpg"> [sound:s.mp3]', 'CERTO <img src="d.svg">'], ['<img src="a.png"><img src="b.jpg"><img src="nada.png">', 'ERRADO']] }],
      midias: { 'a.png': PNG, 'b.jpg': JPG, 'sobra.png': PNG.slice(), 's.mp3': new Uint8Array([1]), 'd.svg': Buffer.from('<svg onload="x()"/>') }
    })
    expect(x.texto.midias).toEqual([[0, JPG.length, 'image/jpeg'], [JPG.length, PNG.length, 'image/png']])
    expect(x.midia).toEqual(new Uint8Array([...JPG, ...PNG]))
    expect(x.texto.cards[1]!.frente).toEqual([{ t: 'img', m: 1 }, { t: 'img', m: 0 }, { t: 'img', m: null }])
    expect(x.imagensQueFaltam).toBe(2)
  })

  it('a mesma imagem com dois nomes é uma só, e os cards iguais contam como repetidos', async () => {
    const x = await ler({ baralhos: [{ ...UM, notas: [['q <img src=a.png>', 'CERTO'], ['q <img src=b.png>', 'CERTO']] }], midias: { 'a.png': PNG, 'b.png': PNG } })
    expect(x.texto.midias).toHaveLength(1)
    expect(x.fora).toEqual([{ motivo: 'repetido', quantos: 1 }])
  })

  it('imagem com %20 no nome conta uma vez só, e só se faltar', async () => {
    const x = await ler({ baralhos: [{ ...UM, notas: [['<img src="a%20b.png">', 'CERTO <img src="c%20d.png">']] }], midias: { 'a b.png': PNG } })
    expect(x.texto.cards[0]!.frente).toEqual([{ t: 'img', m: 0 }])
    expect(x.imagensQueFaltam).toBe(1)
  })

  it('segue a ordem do baralho, e os assuntos vêm pela numeração', async () => {
    const x = await ler({ baralhos: [{ caminho: ['C', '10 Fim'], notas: [['z', 'CERTO']] }, { caminho: ['C', '2 Meio'], notas: [['a', 'CERTO'], ['b', 'ERRADO'], ['c', 'CERTO']] }] })
    expect(x.texto.assuntos.map((a) => a.nome)).toEqual(['Meio', 'Fim'])
    expect(x.texto.cards.map((c) => textoDe(c.frente))).toEqual(['a', 'b', 'c', 'z'])
  })

  it('nota com dois cards (ida e volta) vira dois códigos', async () => {
    const x = await ler({ baralhos: [{ ...UM, notas: [['capital do Paraná', 'Curitiba']], modelos: [['{{Frente}}', '{{Verso}}'], ['{{Verso}}', '{{FrontSide}}<hr>{{Frente}}']] }] })
    expect(x.texto.cards.map((c) => [c.codigo, textoDe(c.frente), textoDe(c.verso)])).toEqual([['g1', 'capital do Paraná', 'Curitiba'], ['g1#1', 'Curitiba', 'capital do Paraná']])
  })

  it('lacuna e três campos', async () => {
    const x = await ler({
      baralhos: [
        { caminho: ['A'], notas: [['{{c1::Ana}} e {{c2::Bia}}', '']], campos: ['Texto', 'Extra'], modelos: [['{{cloze:Texto}}', '{{cloze:Texto}}<br>{{Extra}}']], cloze: true },
        { caminho: ['B'], notas: [['p?', 'r', 'n']], campos: ['P', 'R', 'N'], modelos: [['{{P}}', '{{R}} ({{N}})']] }
      ]
    })
    expect(x.texto.cards.map((c) => [textoDe(c.frente), textoDe(c.verso)])).toEqual([['[...] e Bia', 'Ana'], ['Ana e [...]', 'Bia'], ['p?', 'r (n)']])
  })

  it('conta o que ficou de fora e o que entrou sem gabarito', async () => {
    const x = await ler({
      baralhos: [
        { ...UM, notas: [['igual', 'CERTO'], ['igual', 'CERTO'], ['só frente', ''], ['A) um B) dois C) três', 'a segunda']] },
        { caminho: ['Fig'], notas: [['{{c1::image-occlusion:rect}}', '<img src=a>']], campos: ['Oclusão', 'Imagem'], modelos: [['{{cloze:Oclusão}}', '{{Imagem}}']], cloze: true }
      ]
    })
    expect(x.fora).toEqual([{ motivo: 'sem-frente-ou-verso', quantos: 1 }, { motivo: 'imagem-tapada', quantos: 1 }, { motivo: 'repetido', quantos: 1 }])
    expect(x.semGabarito).toBe(1)
    expect(x.texto.assuntos.map((a) => a.nome)).toEqual(['Atos']) // assunto que ficou sem card não aparece
  })

  it('card solto, de baralho ou modelo que não veio, fica de fora sem impedir os outros', async () => {
    const x = await ler({ baralhos: [UM], soltos: 2 })
    expect(x.texto.cards.map((c) => c.codigo)).toEqual(['g1'])
    expect(x.fora).toEqual([{ motivo: 'sem-frente-ou-verso', quantos: 2 }])
  })

  const inteiro = apkgInventado({ baralhos: [UM] })
  const estragado = inteiro.slice()
  estragado.fill(7, 120, 400)
  it.each([
    ['texto qualquer', new TextEncoder().encode('oi')],
    ['vazio', new Uint8Array()],
    ['cortado no meio', inteiro.slice(0, inteiro.length / 2)],
    ['sem o fim', inteiro.slice(0, -30)],
    ['estragado por dentro', estragado]
  ])('%s é recusado', async (_nome, bytes) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const p = lerApkg(motor, bytes, 'x')
    await expect(p).rejects.toThrow('Este arquivo não é um baralho do Anki, ou veio incompleto.')
    await expect(p).rejects.toBeInstanceOf(ApkgRecusado)
  })
  it('formato antigo', () =>
    expect(ler({ baralhos: [UM], formato: 'antigo' })).rejects.toThrow('Este baralho foi exportado no formato antigo do Anki. No Anki, exporte de novo sem marcar "Oferecer suporte a versões antigas".'))
  it('vazio', async () => {
    await expect(ler({ baralhos: [] })).rejects.toThrow('Este baralho não tem nenhum card.')
    await expect(ler({ baralhos: [{ ...UM, notas: [['', '']] }] })).rejects.toThrow('Este baralho não tem nenhum card.')
  })

  describe('arquivo que não é o que diz ser', () => {
    const recusa = async (bytes: Uint8Array, limite?: number): Promise<void> => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await expect(lerApkg(motor, bytes, 'x', limite)).rejects.toThrow('Este arquivo não é um baralho do Anki, ou veio incompleto.')
    }
    const grande = { baralhos: [{ ...UM, notas: [['<img src="z.png">', 'CERTO']] }], midias: { 'z.png': new Uint8Array([...PNG, ...new Uint8Array(3_000_000)]) } }

    it('o que sai da descompressão conta no limite, e não só o tamanho no zip', async () => {
      expect(apkgInventado(grande).length).toBeLessThan(200_000)
      await recusa(apkgInventado(grande), 2_000_000)
      expect((await lerApkg(motor, apkgInventado(grande), 'x', 8_000_000)).texto.cards).toHaveLength(1)
    })

    it('entrada do zip que mente o tamanho é recusada', () => recusa(apkgInventado({ ...grande, comprimirZip: true, mentirTamanho: true })))

    it('um byte trocado no meio de uma imagem é percebido', async () => {
      const b = apkgInventado({ baralhos: [{ ...UM, notas: [['<img src="a.jpg">', 'CERTO']] }], midias: { 'a.jpg': JPG } })
      const i = Buffer.from(b).indexOf(Buffer.from(JPG))
      expect(i).toBeGreaterThan(0)
      b[i + 5] = 99
      await recusa(b)
    })

    it.each([
      ['som sem fim', '[sound:'],
      ['sinais de menor', '<']
    ])('texto feito para travar não trava: %s', async (_nome, pedaco) => {
      const bytes = apkgInventado({ baralhos: [{ ...UM, notas: [[pedaco.repeat(80_000), 'CERTO']] }] })
      const inicio = performance.now()
      await lerApkg(motor, bytes, 'x')
      expect(performance.now() - inicio).toBeLessThan(2000)
    })
  })

  // só na máquina de quem tem o arquivo; imprime totais, nunca o texto de um card
  it.skipIf(!process.env.APKG_REAL)('o arquivo real', { timeout: 60_000 }, async () => {
    const t = performance.now()
    const x = await lerApkg(motor, new Uint8Array(readFileSync(process.env.APKG_REAL!)), 'real.apkg')
    const doTipo = (tipo: string) => x.texto.cards.filter((c) => c.tipo === tipo)
    console.log({
      ms: Math.round(performance.now() - t),
      cards: x.texto.cards.length,
      cebraspe: doTipo('cebraspe').length,
      multiplaEscolha: doTipo('multipla_escolha').length,
      perguntaEResposta: doTipo('pergunta_resposta').length,
      certos: doTipo('cebraspe').filter((c) => c.gabarito === 'C').length,
      assuntos: x.texto.assuntos.length,
      imagens: x.texto.midias.length,
      mb: (x.midia.length / 1e6).toFixed(1),
      faltam: x.imagensQueFaltam,
      semGabarito: x.semGabarito,
      fora: x.fora,
      videos: x.texto.cards.filter((c) => JSON.stringify([c.frente, c.verso]).includes('Abrir vídeo')).length
    })
    expect(x.texto.cards.length + x.fora.reduce((a, f) => a + f.quantos, 0)).toBe(7892)
  })
})
