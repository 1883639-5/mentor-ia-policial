// docs/plano-perfis.md, Etapa 2 — os textos que dependem do concurso vêm do perfil (data/perfis/<id>/perfil.json).
import { describe, expect, it } from 'vitest'
import type { Perfil } from '@pf/database'
import pf from '../../../data/perfis/pf-agente/perfil.json'
import prf from '../../../data/perfis/prf/perfil.json'
import pcpr from '../../../data/perfis/pcpr-delegado/perfil.json'
import pmpr from '../../../data/perfis/pmpr-cadete/perfil.json'
import { artigosDaAjuda } from '../src/renderer/src/ajuda/artigos'
import { exemploDeSimulado, nomeDaCalculadora, nomeDoBloco } from '../src/renderer/src/textos'

const PF = pf as Perfil
const PRF = prf as Perfil
const PCPR = pcpr as Perfil
const PMPR = pmpr as Perfil
const TODOS = [PF, PRF, PCPR, PMPR]
const WINDOWS = { pastas: true, materiais: true }

const tudo = (p: Perfil) => artigosDaAjuda(p, WINDOWS).map((a) => `${a.titulo}\n${a.texto}`).join('\n')
const artigo = (p: Perfil, id: string) => artigosDaAjuda(p, WINDOWS).find((a) => a.id === id)!

describe('Ajuda lê o perfil', () => {
  it('apresenta o app com o nome novo e o concurso do perfil aberto', () => {
    expect(artigo(PF, 'o-que-e').titulo).toBe('O que é o DelogoCon')
    expect(artigo(PF, 'o-que-e').texto).toContain('**Polícia Federal · Agente** (banca Cebraspe)')
    expect(artigo(PRF, 'o-que-e').texto).toContain('**Polícia Rodoviária Federal · Policial** (banca Cebraspe)')
    expect(artigo(PCPR, 'o-que-e').texto).toContain('**Polícia Civil do Paraná · Delegado** (banca FGV)')
    expect(artigo(PMPR, 'o-que-e').texto).toContain('**Polícia Militar do Paraná · Cadete** (banca Instituto AOCP)')
  })

  it('não cita a PF nem o nome antigo em outro concurso', () => {
    for (const p of [PRF, PCPR, PMPR]) expect(tudo(p)).not.toMatch(/\bPF\b|PF Mentor|Polícia Federal|Agente/)
    expect(tudo(PF)).not.toContain('PF Mentor')
  })

  it('só cita o Cebraspe quando é a banca do perfil', () => {
    expect(artigo(PF, 'bateria').titulo).toBe('Bateria de questões e calculadora Cebraspe')
    expect(artigo(PCPR, 'bateria').titulo).toBe('Bateria de questões e calculadora de nota líquida')
    expect(tudo(PCPR)).not.toContain('Cebraspe')
  })

  it('a nota líquida não leva o nome de banca de múltipla escolha (FGV e AOCP não descontam erro)', () => {
    for (const p of [PCPR, PMPR]) {
      expect(artigo(p, 'bateria').titulo).toBe('Bateria de questões e calculadora de nota líquida')
      expect(tudo(p)).not.toMatch(/(do|No) (FGV|Instituto AOCP)/)
    }
  })

  it('não tem mais o Coruja no Escritório, e todo "Veja também" existe', () => {
    for (const p of TODOS) {
      const ids = artigosDaAjuda(p, WINDOWS).map((a) => a.id)
      expect(ids).not.toContain('coruja')
      expect(tudo(p)).not.toContain('Escritório')
      expect(artigosDaAjuda(p, WINDOWS).flatMap((a) => a.veja ?? []).filter((id) => !ids.includes(id))).toEqual([])
    }
  })
})

describe('rótulos das telas lidos do perfil', () => {
  it('nome do bloco da prova, quando o perfil dá um', () => {
    expect(['I', 'II', 'III'].map((id) => nomeDoBloco(PF, id))).toEqual(['I · Gerais e Direitos', 'II · Informática', 'III · Contabilidade'])
    expect(nomeDoBloco(PRF, 'II')).toBe('II · Trânsito')
    expect(nomeDoBloco(PCPR, 'II')).toBe('Bloco II')
  })

  it('exemplo de título de simulado e nome da calculadora', () => {
    expect(exemploDeSimulado(PF)).toBe('Ex.: Simulado 4 · Agente PF')
    expect(exemploDeSimulado(PRF)).toBe('Ex.: Simulado 4 · Policial PRF')
    expect(nomeDaCalculadora(PF)).toBe('Calculadora Cebraspe')
    expect(nomeDaCalculadora(PCPR)).toBe('Calculadora de nota líquida')
    expect(nomeDaCalculadora(PMPR)).toBe('Calculadora de nota líquida')
  })
})
