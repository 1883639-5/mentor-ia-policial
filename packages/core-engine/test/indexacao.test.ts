import { describe, expect, it } from 'vitest'
import { consultaFts, fatiar, paginasSemTexto, removerRepetidas, separarCaderno } from '../src/index'

// SPEC 6.14 — Indexação de materiais
describe('6.14 Cabeçalhos e rodapés', () => {
  it('descarta a linha que se repete em mais da metade das páginas', () => {
    const pags = ['gran.com.br\nO inquérito é inquisitivo.\n1 de 6', 'gran.com.br\nA prisão preventiva exige fundamento.\n2 de 6', 'gran.com.br\nO flagrante tem três espécies.\n3 de 6', 'gran.com.br\nA busca depende de mandado.\n4 de 6']
    const r = removerRepetidas(pags)
    expect(r.every((p) => !p.includes('gran.com.br'))).toBe(true)
    expect(r[0]).toBe('O inquérito é inquisitivo.\n1 de 6')
  })
  it('não mexe em documentos curtos demais para saber o que se repete', () => {
    const pags = ['Título\ntexto a', 'Título\ntexto b']
    expect(removerRepetidas(pags)).toEqual(pags)
  })
  it('linha que aparece em até metade das páginas fica', () => {
    const pags = ['Art. 5º', 'x', 'Art. 5º', 'y'].map((l) => `${l}\ncorpo ${l}`)
    expect(removerRepetidas(pags)[0]).toContain('Art. 5º')
  })
})

describe('6.14 Página sem texto', () => {
  it('menos de 50 caracteres em média marca o documento como sem texto', () => {
    expect(paginasSemTexto(['', ' ', 'ab'])).toBe(true)
    expect(paginasSemTexto(['x'.repeat(200), 'y'.repeat(300)])).toBe(false)
    expect(paginasSemTexto([])).toBe(true)
  })
})

describe('6.14 Fatias', () => {
  const paragrafo = (n: number, c: string) => `${c.repeat(n)}.`
  it('um texto curto vira uma fatia só, com as páginas inicial e final', () => {
    const f = fatiar(['Primeira página.\n\nSegundo parágrafo.', 'Segunda página.'])
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ paginaIni: 1, paginaFim: 2 })
    expect(f[0]!.texto).toContain('Segunda página.')
  })
  it('fatias de cerca de 3.000 caracteres, com 300 de sobreposição e quebra em parágrafo', () => {
    const pags = Array.from({ length: 6 }, (_, i) => Array.from({ length: 5 }, (_, j) => paragrafo(600, String.fromCharCode(97 + i * 5 + j))).join('\n\n'))
    const f = fatiar(pags)
    expect(f.length).toBeGreaterThan(3)
    for (const x of f) expect(x.texto.length).toBeLessThanOrEqual(3400)
    // sobreposição: a fatia seguinte começa repetindo os últimos 300 caracteres da anterior
    expect(f[1]!.texto.startsWith(f[0]!.texto.slice(-300))).toBe(true)
    expect(f[0]!.paginaIni).toBe(1)
    expect(f[f.length - 1]!.paginaFim).toBe(6)
  })
  it('cada fatia guarda o último título visto', () => {
    const pags = ['1. Inquérito policial\n\n' + 'a'.repeat(1500) + '.', 'b'.repeat(1900) + '.\n\n2. Prisões\n\n' + 'c'.repeat(1500) + '.']
    const f = fatiar(pags)
    expect(f[0]!.titulo).toBe('1. Inquérito policial')
    expect(f[f.length - 1]!.titulo).toBe('2. Prisões')
  })
  it('um parágrafo maior que a fatia é cortado sem perder texto', () => {
    const f = fatiar(['z'.repeat(7000)])
    expect(f.length).toBeGreaterThanOrEqual(3)
    expect(f.every((x) => x.texto.length <= 3000)).toBe(true)
  })
  it('sem texto, sem fatias', () => {
    expect(fatiar(['', '  '])).toEqual([])
  })
})

describe('6.14 Consulta do FTS5', () => {
  it('cada palavra vira um termo entre aspas e a última aceita prefixo', () => {
    expect(consultaFts('cadeia de custódia')).toBe('"cadeia" "de" "custódia"*')
  })
  it('caracteres especiais do FTS5 são descartados', () => {
    expect(consultaFts('art. 33, § 4º "tráfico" -x (y) *')).toBe('"art" "33" "4º" "tráfico" "x" "y"*')
  })
  it('consulta vazia vira texto vazio', () => {
    expect(consultaFts('  ?? ')).toBe('')
  })
})

describe('6.14 Caderno de Erros', () => {
  const texto = [
    'Caderno de Erros — Contabilidade',
    '',
    '004. (QUADRIX/CRO-DF/CONTADOR/2023)',
    'A provisão para créditos de liquidação duvidosa é conta redutora do ativo.',
    'Gabarito: C',
    '',
    '005. (CEBRASPE/PF/AGENTE/2021) Em relação à depreciação, julgue o item.',
    'O terreno deprecia.',
    '17. (FGV / TJ-SP / ESCREVENTE / 2024)',
    'Outra questão.'
  ].join('\n')
  it('separa cada erro pelo padrão NNN. (BANCA/ÓRGÃO/CARGO/ANO)', () => {
    const r = separarCaderno(texto)
    expect(r).toHaveLength(3)
    expect(r[0]).toEqual({
      numero: 4,
      banca: 'QUADRIX',
      orgao: 'CRO-DF',
      cargo: 'CONTADOR',
      ano: 2023,
      enunciado: 'A provisão para créditos de liquidação duvidosa é conta redutora do ativo.\nGabarito: C'
    })
  })
  it('o enunciado pode começar na mesma linha do cabeçalho', () => {
    const r = separarCaderno(texto)
    expect(r[1]).toMatchObject({ numero: 5, banca: 'CEBRASPE', orgao: 'PF', cargo: 'AGENTE', ano: 2021 })
    expect(r[1]!.enunciado).toBe('Em relação à depreciação, julgue o item.\nO terreno deprecia.')
  })
  it('aceita espaços em volta das barras', () => {
    expect(separarCaderno(texto)[2]).toMatchObject({ numero: 17, banca: 'FGV', orgao: 'TJ-SP', cargo: 'ESCREVENTE', ano: 2024 })
  })
  it('aceita o cabeçalho sem espaço depois do ponto e barras a mais no órgão ou cargo', () => {
    const r = separarCaderno('006.(CESPE/FUB/CONTADOR/2022) \n\nTexto.\n021. (CEBRASPE/MPU/CNMP/ANALISTA/2020)\nOutro.')
    expect(r[0]).toMatchObject({ numero: 6, banca: 'CESPE', orgao: 'FUB', cargo: 'CONTADOR', ano: 2022, enunciado: 'Texto.' })
    expect(r[1]).toMatchObject({ numero: 21, banca: 'CEBRASPE', orgao: 'MPU', cargo: 'CNMP/ANALISTA', ano: 2020 })
  })
  it('parêntese que não é cabeçalho (sem ano) não abre registro', () => {
    expect(separarCaderno('3. (ver adiante)\n4. (a/b/c/d)')).toEqual([])
  })
  it('título e texto antes do primeiro erro são ignorados', () => {
    expect(separarCaderno('CONTABILIDADE\n\nPDF CONCEITOS\n\n004. (QUADRIX/CRO-DF/CONTADOR/2023)\nx')).toHaveLength(1)
  })
  it('texto sem o padrão não gera registros', () => {
    expect(separarCaderno('Só anotações soltas.\n1. item de lista')).toEqual([])
  })
})
