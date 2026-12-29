// SPEC 6.25 — a arte dos brevês novos e dos lendários.
import { IDS_LENDARIOS, TIPOS_ANTIGOS, TIPOS_NOVOS } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import { svgBreve, svgLendario } from '../src/renderer/src/arte/insignias'

describe('6.25 brevês dos desafios', () => {
  it('todo tipo semanal tem brevê desenhado', () => {
    for (const tipo of [...TIPOS_ANTIGOS, ...TIPOS_NOVOS]) {
      const svg = svgBreve({ tipo, nome: 'Nome', texto: '1 X', dificuldade: 2 })
      expect(svg).toContain('<svg class="breve"')
      expect(svg).not.toMatch(/undefined|NaN|null/)
    }
  })

  it('os seis lendários têm nome, ano e versão apagada', () => {
    for (const id of IDS_LENDARIOS) {
      expect(svgLendario({ id })).toContain('2027')
      expect(svgLendario({ id })).not.toMatch(/undefined|NaN|null/)
      expect(svgLendario({ id, apagado: true })).toContain('lendario apagada')
    }
    expect(svgLendario({ id: 'folia-2027' })).toContain('PLANTÃO DA FOLIA')
  })
})
