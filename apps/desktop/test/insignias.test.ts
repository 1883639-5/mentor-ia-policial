// SPEC 4.15 — a arte das conquistas: tudo o que existe tem desenho.
import { BICHOS_AVATAR, PATENTES, TIPOS_ANTIGOS, TIPOS_NOVOS, TRILHAS } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import { AVATARES, svgAvatar } from '../src/renderer/src/arte/avatares'
import { svgBreve, svgGraduacao, svgMedalha } from '../src/renderer/src/arte/insignias'

const inteiro = (svg: string) => {
  expect(svg).toMatch(/^<svg[\s\S]*<\/svg>$/)
  expect(svg).not.toMatch(/undefined|NaN|null/)
}

describe('4.15 arte das conquistas', () => {
  it('cada trilha tem medalha em cada nível, com um passador por nível', () => {
    for (const t of TRILHAS)
      for (let nivel = 0; nivel <= 5; nivel++) {
        const svg = svgMedalha(t.id, nivel, true, t.nome)
        inteiro(svg)
        expect(svg.match(/passador-novo/g)?.length ?? 0).toBe(nivel ? 1 : 0)
        expect(svg).toContain(nivel ? `${t.nome}, nível ${nivel} de 5` : `${t.nome}, a conquistar`)
      }
  })

  it('cada tipo de desafio tem brevê; o que falta ganhar não mostra a dificuldade', () => {
    for (const tipo of [...TIPOS_ANTIGOS, ...TIPOS_NOVOS]) for (const dificuldade of [0, 1, 2, 3] as const) inteiro(svgBreve({ tipo, nome: 'Plantão da manhã', texto: '3 DIAS', dificuldade }))
    expect(svgBreve({ tipo: 'manha', nome: 'Plantão da manhã', texto: '3 DIAS', dificuldade: 3 })).toContain('aria-label="Brevê Plantão da manhã, Difícil"')
    expect(svgBreve({ tipo: 'manha', nome: 'Plantão da manhã', texto: '3 DIAS', dificuldade: 0 })).toContain('a conquistar')
  })

  it('cada graduação tem o seu símbolo, na ordem da escada', () => {
    const artes = PATENTES.map((p, i) => {
      const svg = svgGraduacao(i)
      inteiro(svg)
      expect(svg).toContain(`aria-label="${p.nome}: `)
      return svg.replace(/g\d+/g, 'g')
    })
    expect(new Set(artes).size).toBe(PATENTES.length)
  })

  it('cada bicho tem desenho e nome próprios; um desconhecido vira a onça', () => {
    for (const b of BICHOS_AVATAR) inteiro(svgAvatar(b))
    expect(new Set(BICHOS_AVATAR.map((b) => AVATARES[b][0])).size).toBe(10)
    expect(svgAvatar('de-uma-versao-nova')).toBe(svgAvatar('onca'))
  })

  it('duas medalhas na mesma tela não dividem os ids das cores', () => {
    const ids = [svgMedalha('horas', 5), svgMedalha('horas', 5)].flatMap((s) => [...s.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
