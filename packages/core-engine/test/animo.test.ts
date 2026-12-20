import { describe, expect, it } from 'vitest'
import { FRASES, VERSICULOS, escolherPalavra } from '../src/index'

// Desenho 2026-12-19, seção 9: a palavra do Coruja no cronômetro
describe('9 Palavra do Coruja', () => {
  it('Josué 1:9 é o da Bíblia Livre', () => {
    expect(VERSICULOS.find((v) => v.ref === 'Josué 1:9')?.texto).toBe('Olha que te mando que te esforces e sejas valente: não temas nem desmaies, porque o SENHOR teu Deus será contigo onde quer que fores.')
  })
  it('as 29 referências, sem repetir', () => {
    expect(new Set(VERSICULOS.map((v) => v.ref)).size).toBe(29)
    expect(VERSICULOS).toHaveLength(29)
  })
  it('sobrou nada da página: sem referência cruzada, nota ou espaço antes da pontuação', () => {
    for (const v of VERSICULOS) {
      expect(v.texto, v.ref).not.toMatch(/\s[,.;:!?]|“\s|‘\s|[*†]|\d:\d|\s{2}|^\s|\s$/)
      expect(v.texto.split('“').length, v.ref).toBe(v.texto.split('”').length)
    }
  })
  it('24 frases próprias ou mais, sem repetir, sem referência e sem prometer aprovação', () => {
    expect(FRASES.length).toBeGreaterThanOrEqual(24)
    expect(new Set(FRASES.map((f) => f.texto)).size).toBe(FRASES.length)
    for (const f of FRASES) {
      expect(f.ref).toBeUndefined()
      expect(f.texto).not.toMatch(/aprova|vai passar|vaga (é|está) sua/i)
    }
  })
  it('desligados, nunca sai versículo; nunca repete o anterior', () => {
    for (let k = 0; k < 100; k++) {
      const p = escolherPalavra({ versiculos: false, anterior: FRASES[0]!.texto, sorteio: k / 100 })
      expect(p.ref).toBeUndefined()
      expect(p.texto).not.toBe(FRASES[0]!.texto)
    }
  })
  it('ligados, o sorteio alcança frases e versículos, do primeiro ao último', () => {
    const sai = (sorteio: number) => escolherPalavra({ versiculos: true, anterior: null, sorteio })
    expect(sai(0)).toEqual(FRASES[0])
    expect(sai(0.9999999)).toEqual(VERSICULOS.at(-1))
  })
})
