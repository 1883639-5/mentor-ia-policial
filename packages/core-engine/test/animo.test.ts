import { describe, expect, it } from 'vitest'
import { FRASES, VERSICULOS, palavraDoDia, somarDias } from '../src/index'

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
  const dias = (n: number) => Array.from({ length: n }, (_, k) => somarDias('2026-12-30', k))
  it('o mesmo dia dá sempre a mesma palavra', () => {
    for (const dia of dias(60)) expect(palavraDoDia({ versiculos: true, dia })).toEqual(palavraDoDia({ versiculos: true, dia }))
  })
  it('o dia seguinte traz outra, também na virada do mês e do ano', () => {
    for (const versiculos of [true, false]) {
      for (const dia of dias(400)) expect(palavraDoDia({ versiculos, dia: somarDias(dia, 1) }), dia).not.toEqual(palavraDoDia({ versiculos, dia }))
    }
  })
  it('todas aparecem uma vez antes de qualquer uma voltar', () => {
    for (const [versiculos, total] of [[true, FRASES.length + VERSICULOS.length], [false, FRASES.length]] as const) {
      expect(new Set(dias(total).map((dia) => palavraDoDia({ versiculos, dia }).texto)).size).toBe(total)
    }
  })
  it('desligados, nunca sai versículo', () => {
    for (const dia of dias(100)) expect(palavraDoDia({ versiculos: false, dia }).ref).toBeUndefined()
  })
})
