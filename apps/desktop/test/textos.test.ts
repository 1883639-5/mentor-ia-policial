// docs/plano-perfis.md, Etapa 2 — os textos que dependem do concurso vêm do perfil (data/perfis/<id>/perfil.json).
import { describe, expect, it } from 'vitest'
import type { Perfil } from '@pf/database'
import pf from '../../../data/perfis/pf-agente/perfil.json'
import prf from '../../../data/perfis/prf/perfil.json'
import pcpr from '../../../data/perfis/pcpr-delegado/perfil.json'
import pmpr from '../../../data/perfis/pmpr-cadete/perfil.json'
import { artigosDaAjuda } from '../src/renderer/src/ajuda/artigos'
import { estilosDosBlocos, exemploDeSimulado, faltaParaProjecao, faltaParaProntidao, nomeDaCalculadora, nomeDoBloco, projecaoNoPanorama, resumoDasMudancas } from '../src/renderer/src/textos'

const PF = pf as Perfil
const PRF = prf as Perfil
const PCPR = pcpr as Perfil
const PMPR = pmpr as Perfil
const TODOS = [PF, PRF, PCPR, PMPR]
const WINDOWS = { pastas: true, materiais: true, importarDossie: true }

const tudo = (p: Perfil) => artigosDaAjuda(p, WINDOWS).map((a) => `${a.titulo}\n${a.texto}`).join('\n')
const artigo = (p: Perfil, id: string) => artigosDaAjuda(p, WINDOWS).find((a) => a.id === id)!

describe('resumoDasMudancas (SPEC 6.26)', () => {
  const lista = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), titulo: 'T', antes: 'a', depois: 'd' }))
  const resumo = (novos: number, alterados: number, retirados: number, semMudanca: number) =>
    resumoDasMudancas({ novos: lista(novos), alterados: lista(alterados), retirados: lista(retirados), semMudanca, itens: [] }).map((p) => `${p.n} ${p.rotulo}`)

  it('conta cada tipo, no singular e no plural', () => {
    expect(resumo(3, 1, 2, 40)).toEqual(['3 novos', '1 alterado', '2 retirados', '40 sem mudança'])
    expect(resumo(1, 2, 1, 1)).toEqual(['1 novo', '2 alterados', '1 retirado', '1 sem mudança'])
  })
  it('parte zerada some', () => {
    expect(resumo(3, 0, 0, 0)).toEqual(['3 novos'])
    expect(resumo(0, 0, 0, 0)).toEqual([])
  })
})

describe('Ajuda explica o dossiê', () => {
  const edital = (importarDossie: boolean) => artigosDaAjuda(PF, { ...WINDOWS, importarDossie }).find((a) => a.id === 'edital')!.texto
  it('onde dá para importar, diz como', () => {
    expect(edital(true)).toContain('**Importar dossiê**')
  })
  it('onde não dá, não cita o botão', () => {
    expect(edital(false)).not.toContain('Importar dossiê')
  })
})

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

describe('prova incompleta (Subir edital)', () => {
  const MEU = { daPessoa: true }
  const HOJE = 'A projeção aparece quando os três blocos tiverem baterias ou simulados. Hoje ela usa só o que já foi lançado.'
  it('nos quatro do app, o texto de sempre', () => {
    for (const p of TODOS) {
      expect(faltaParaProjecao(p, null, 3)).toBe(HOJE)
      expect(faltaParaProntidao(p, null, 3)).toBe('Falta a nota projetada dos três blocos.')
    }
  })
  it('no da pessoa, conforme os blocos do edital', () => {
    expect(faltaParaProjecao(MEU, null, 4)).toBe('A projeção aparece quando todos os blocos tiverem baterias ou simulados. Hoje ela usa só o que já foi lançado.')
    expect(faltaParaProjecao(MEU, null, 1)).toBe('A projeção aparece quando a prova tiver baterias ou simulados. Hoje ela usa só o que já foi lançado.')
    expect(faltaParaProntidao(MEU, null, 4)).toBe('Falta a nota projetada de todos os blocos.')
    expect(faltaParaProntidao(MEU, null, 1)).toBe('Falta a nota projetada da prova.')
  })
  it('o que o edital não informa vem antes', () => {
    expect(faltaParaProjecao(MEU, 'blocos', 2)).toBe('O edital não informa as questões de cada bloco.')
    expect(faltaParaProjecao(MEU, 'total', 1)).toBe('O edital não informa o total de questões.')
    expect(faltaParaProntidao(MEU, 'total', 1)).toBe('Falta a nota projetada. O edital não informa o total de questões.')
  })
  const p = (als: (number | null)[], falta: 'total' | 'blocos' | null = null) => ({ falta, total: 61.5, itensProva: 120, porBloco: als.map((AL) => ({ AL, antigo: false })) })
  it('panorama do Briefing: sem o dado do edital, nenhum número', () => {
    expect(projecaoNoPanorama(p([0.5, 0.6], 'total'))).toEqual({ v: '—', u: '', n: 'o edital não informa o total' })
    expect(projecaoNoPanorama(p([0.5, 0.6], 'blocos'))).toEqual({ v: '—', u: '', n: 'o edital não informa os blocos' })
  })
  it('panorama do Briefing: com a prova completa, como sempre foi', () => {
    expect(projecaoNoPanorama(p([null, null]))).toEqual({ v: '—', u: '', n: 'sem baterias nos blocos' })
    expect(projecaoNoPanorama(p([0.5, null]))).toEqual({ v: '61,5', u: 'de 120', n: '1 bloco(s) sem dados' })
    expect(projecaoNoPanorama(p([0.5, 0.6]))).toEqual({ v: '61,5', u: 'de 120', n: 'últimos 28 dias' })
    expect(projecaoNoPanorama({ ...p([0.5]), porBloco: [{ AL: 0.5, antigo: true }] }).n).toBe('há dado antigo')
  })
  it('I, II e III mantêm cor e traço; do quarto em diante, cada bloco tem o seu', () => {
    expect(estilosDosBlocos(['I', 'II', 'III'])).toEqual([
      { id: 'I', cor: 'var(--gold)', traco: undefined },
      { id: 'II', cor: 'var(--fed)', traco: '8 5' },
      { id: 'III', cor: 'var(--ok)', traco: '2 5' }
    ])
    const dez = estilosDosBlocos(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'])
    expect(new Set(dez.map((b) => b.traco)).size).toBe(10)
    expect(estilosDosBlocos(['III', 'IV'])[0]).toEqual({ id: 'III', cor: 'var(--ok)', traco: '2 5' })
  })
})
