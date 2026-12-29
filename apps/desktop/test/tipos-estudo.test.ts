// Etapa B, tarefa 9: cores por tipo de estudo. Contraste mínimo de 4,5:1 nos quatro temas, sem verde, vermelho só no reforço.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { TipoCalendario } from '@pf/core-engine'
import { nomeDaOpcao, OPCOES_CRONOMETRO, OPCOES_MANUAIS } from '../src/renderer/src/cronometro'
import { TIPOS_UI } from '../src/renderer/src/tipos-estudo'

const css = readFileSync(new URL('../src/renderer/src/estilos.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Declarações `--nome: valor` do bloco cujo seletor é exatamente `seletor`. */
function bloco(seletor: string): Record<string, string> {
  const re = /([^{}]+)\{([^{}]*)\}/g
  const out: Record<string, string> = {}
  for (const m of css.matchAll(re)) {
    const sels = m[1]!.slice(m[1]!.lastIndexOf(';') + 1).split(',').map((s) => s.trim().replace(/\s+/g, ' '))
    if (!sels.includes(seletor)) continue
    for (const d of m[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]!] = d[2]!.trim()
  }
  return out
}

type Rgb = [number, number, number]
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
const mistura = (a: Rgb, pa: number, b: Rgb): Rgb => a.map((v, i) => v * pa + b[i]! * (1 - pa)) as Rgb
const lum = (c: Rgb) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contraste = (a: Rgb, b: Rgb) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x! + 0.05) / (y! + 0.05)
}

const BASE = bloco(':root')
const TEMAS: Record<string, Record<string, string>> = {
  'amarelo escuro': { ...BASE },
  'amarelo claro': { ...BASE, ...bloco("[data-tema='claro']") },
  'azul escuro': { ...BASE, ...bloco("[data-cor='azul'][data-tema='escuro']") },
  'azul claro': { ...BASE, ...bloco("[data-tema='claro']"), ...bloco("[data-cor='azul'][data-tema='claro']") }
}

/** Cor de um token do tema, resolvendo `var(--outro)`. */
function cor(tema: Record<string, string>, valor: string): Rgb {
  const v = valor.trim()
  const ref = v.match(/^var\((--[\w-]+)\)$/)
  if (ref) return cor(tema, tema[ref[1]!]!)
  return hex(v)
}

/** Token que o `.tipo-<id>` põe em `--t`. */
function tokenDoTipo(id: string): string {
  const t = bloco(`.tipo-${id}`)['--t']
  expect(t, `.tipo-${id} define --t`).toBeDefined()
  return t!
}

const IDS = Object.keys(TIPOS_UI) as TipoCalendario[]

describe('Cores por tipo de estudo (etapa B, tarefa 9)', () => {
  it('cada tipo tem sigla, nome e a classe que define --t', () => {
    for (const id of IDS) {
      expect(TIPOS_UI[id].sigla).toMatch(/^[A-Z]{3}$/)
      expect(TIPOS_UI[id].nome.length).toBeGreaterThan(2)
      expect(TIPOS_UI[id].cor).toBe(`tipo-${id}`)
      tokenDoTipo(id)
    }
    expect(TIPOS_UI.teoria.sigla).toBe('TEO')
    expect(TIPOS_UI.lei_seca.sigla).toBe('LEI')
    expect(TIPOS_UI.sem_tipo.sigla).toBe('CRO')
    expect(TIPOS_UI.reforco.nome).toBe('Reforço')
  })

  it('os quatro temas têm os tons da prévia aprovada', () => {
    expect(BASE['--teoria']).toBe('#79a9f2')
    expect(TEMAS['amarelo claro']!['--teoria']).toBe('#1b5cae')
    expect(TEMAS['azul claro']!['--lei']).toBe('#7a5200')
    expect(TEMAS['azul escuro']!['--revisao']).toBe('#ee86c6')
  })

  for (const [nomeTema, t] of Object.entries(TEMAS)) {
    describe(nomeTema, () => {
      for (const id of IDS) {
        it(`${id}: contraste ≥ 4,5:1 na entrada normal e no passado`, () => {
          const tom = cor(t, tokenDoTipo(id))
          const sf = cor(t, t['--sf']!)
          const sf2 = cor(t, t['--sf2']!)
          const tx = cor(t, t['--tx']!)
          // normal: --t a 14% sobre --sf (e sobre --sf2, onde a entrada também aparece)
          for (const fundo of [sf, sf2]) {
            const normal = mistura(tom, 0.14, fundo)
            expect(contraste(tom, normal), 'sigla').toBeGreaterThanOrEqual(4.5)
            expect(contraste(tx, normal), 'texto').toBeGreaterThanOrEqual(4.5)
          }
          // passado: --t a 6% e texto a 78% de --tx, sobre --sf2 (sem opacity)
          const passado = mistura(tom, 0.06, sf2)
          expect(contraste(tom, passado), 'sigla do passado').toBeGreaterThanOrEqual(4.5)
          expect(contraste(mistura(tx, 0.78, sf2), passado), 'texto do passado').toBeGreaterThanOrEqual(4.5)
        })
      }
    })
  }

  it('só o reforço usa o vermelho (--al*), e nenhum tipo usa verde', () => {
    for (const id of IDS) {
      const t = tokenDoTipo(id)
      if (id === 'reforco') expect(t).toBe('var(--al-tx)')
      else expect(t, id).not.toMatch(/--al|--ok|verde/)
    }
    const tipos = ['teoria', 'questoes', 'mapeamento', 'lei', 'revisao']
    for (const [nome, t] of Object.entries(TEMAS)) {
      for (const k of tipos) {
        const [r, g, b] = hex(t[`--${k}`]!)
        expect(g > r + 20 && g > b + 20, `${nome} ${k} não é verde`).toBe(false)
      }
    }
  })
})

describe('6.42 as opções da grade de tipos', () => {
  it('"Teoria + questões" entra logo depois de Teoria, no manual e no cronômetro', () => {
    expect(OPCOES_MANUAIS).toEqual(['teoria', 'misto', 'mapeamento', 'lei_seca', 'revisao', 'teste', 'livre', 'reforco'])
    expect(OPCOES_CRONOMETRO).toEqual(['questoes', ...OPCOES_MANUAIS])
  })
  it('o nome de cada opção', () => {
    expect(nomeDaOpcao('misto')).toBe('Teoria + questões')
    expect(nomeDaOpcao('lei_seca')).toBe('Lei Seca')
  })
})
