// Matérias extras (desenho de 2026-12-26): o que a janela Adicionar matérias lista, o que o Resumo soma e avisa e
// o que o Edital, a janela de excluir, o assistente e o Histórico dizem delas.
import type { Partes } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import { avisoDaExclusao, avisoDaFatia, avisoDeAcrescentadas, avisoDosAssuntos, buscarMaterias, comAOpcaoDoRegistro, listasDaExclusao, marcadasAoAbrir, materiaExcluida, materiasComErro, oAssuntoOuNenhum, rotuloDoBloco, tempoPorRegistrar, vizinhoDe } from '../src/renderer/src/componentes/extras/contas'
import { acionar } from '@pf/core-engine'
import { acionarVisto, novoBloco, pararParaRegistrar } from '../src/renderer/src/cronometro'
import type { Cronometro } from '../src/renderer/src/estado'
import { PREFERENCIAS_PADRAO } from '../src/renderer/src/preferencias-cronometro'
import { somaNaUnidade, type Conta } from '../src/renderer/src/divisao-tempo'
import type { CatalogoVisao, ExclusaoExtra } from '../src/shared/canais'

const catalogo: CatalogoVisao = [
  {
    nome: 'Básicas',
    materias: [
      { nome: 'Informática', noEdital: true, fontes: [] },
      { nome: 'Atualidades', noEdital: false, fontes: [] }
    ]
  },
  { nome: 'Direito', materias: [{ nome: 'Direito Tributário', noEdital: false, fontes: [] }] }
]

const nomes = (r: ReturnType<typeof buscarMaterias>) => r.areas.flatMap((a) => a.materias.map((m) => m.nome))

describe('a busca da janela', () => {
  it('sem busca, lista por área, sem oferecer nome nenhum', () => {
    const r = buscarMaterias(catalogo, '', [], [])
    expect(r.areas.map((a) => a.nome)).toEqual(['Básicas', 'Direito'])
    expect(nomes(r)).toEqual(['Informática', 'Atualidades', 'Direito Tributário'])
    expect(r.digitadas).toEqual([])
    expect(r.oferecer).toBeNull()
  })

  it('não liga para acento nem maiúscula, e some a área sem resultado', () => {
    const r = buscarMaterias(catalogo, '  TRIBUTARIO ', [], [])
    expect(r.areas.map((a) => a.nome)).toEqual(['Direito'])
    expect(nomes(r)).toEqual(['Direito Tributário'])
    expect(r.oferecer).toBe('TRIBUTARIO')
  })

  it('o que está no edital ou já foi acrescentado aparece desligado', () => {
    const r = buscarMaterias(catalogo, '', ['atualidades'], [])
    expect(r.areas[0]!.materias.map((m) => m.fora)).toEqual(['já está no seu edital', 'já acrescentada'])
    expect(r.areas[1]!.materias[0]!.fora).toBeNull()
  })

  it('nome igual a um do catálogo não é oferecido, nem o do edital', () => {
    expect(buscarMaterias(catalogo, 'informatica', [], []).oferecer).toBeNull()
    expect(buscarMaterias(catalogo, 'direito  tributario', [], []).oferecer).toBeNull()
  })

  it('nome de matéria do edital que o catálogo chama de outro jeito não é oferecido: diz onde ela está', () => {
    const r = buscarMaterias(catalogo, 'contabilidade', [], [], ['Contabilidade'])
    expect(r.oferecer).toBeNull()
    expect(r.noEdital).toBe('Contabilidade')
    // a que o catálogo tem já aparece desligada na lista
    expect(buscarMaterias(catalogo, 'informatica', [], [], ['Informática']).noEdital).toBeNull()
    expect(buscarMaterias(catalogo, 'contab', [], [], ['Contabilidade']).noEdital).toBeNull()
  })

  it('só oferece com 2 letras ou mais, e junta os espaços do nome', () => {
    expect(buscarMaterias(catalogo, ' x ', [], []).oferecer).toBeNull()
    expect(buscarMaterias(catalogo, '  Ciência   do  Solo ', [], []).oferecer).toBe('Ciência do Solo')
  })

  it('a digitada marcada vem à parte, some com a busca de outra coisa e não é oferecida de novo', () => {
    const r = buscarMaterias(catalogo, 'meteorologia', [], ['Meteorologia'])
    expect(r.digitadas).toEqual([{ nome: 'Meteorologia', fora: null, fontes: [] }])
    expect(r.oferecer).toBeNull()
    expect(buscarMaterias(catalogo, 'trib', [], ['Meteorologia']).digitadas).toEqual([])
  })

  it('a digitada que já é uma extra aparece desligada quando procurada', () => {
    expect(buscarMaterias(catalogo, '', ['Meteorologia'], []).digitadas).toEqual([])
    const r = buscarMaterias(catalogo, 'meteoro', ['Meteorologia'], [])
    expect(r.digitadas).toEqual([{ nome: 'Meteorologia', fora: 'já acrescentada', fontes: [] }])
    expect(buscarMaterias(catalogo, 'METEOROLOGIA', ['Meteorologia'], []).oferecer).toBeNull()
  })
})

const conta = (modo: Conta['modo']): Conta => ({
  modo,
  blocoMin: 60,
  linhas: [
    { id: 'inf', nome: 'Informática', s: 3 },
    { id: 'cont', nome: 'Contabilidade', s: 2 },
    { id: 'adm', nome: 'Administração Pública', s: 1, extra: true },
    { id: 'trib', nome: 'Direito Tributário', s: 1, extra: true }
  ]
})
const de = (v: number[], ajustadas: string[] = []): Partes => ({ valores: Object.fromEntries(['inf', 'cont', 'adm', 'trib'].map((id, i) => [id, v[i]!])), ajustadas })
const doGrupo = (c: Conta, extra: boolean) => c.linhas.filter((l) => !!l.extra === extra)

describe('as somas do Resumo', () => {
  it('edital e extras somam o total, na unidade pedida', () => {
    const c = conta('cronograma')
    const p = de([5, 4, 2, 1])
    expect([somaNaUnidade(c, p, 'blocos'), somaNaUnidade(c, p, 'pct')]).toEqual(['12 blocos', '100%'])
    expect([somaNaUnidade(c, p, 'blocos', 'edital'), somaNaUnidade(c, p, 'pct', 'edital')]).toEqual(['9 blocos', '75%'])
    expect([somaNaUnidade(c, p, 'blocos', 'extras'), somaNaUnidade(c, p, 'pct', 'extras')]).toEqual(['3 blocos', '25%'])
  })

  it('no Ciclo, também em sessões e horas', () => {
    const c = conta('ciclo')
    const p = de([5, 4, 2, 1])
    expect(somaNaUnidade(c, p, 'horas', 'extras')).toBe('1h30')
    expect(somaNaUnidade(c, p, 'sessoes', 'extras')).toBe('2 sessões')
  })
})

describe('a porcentagem de cada grupo vem do total do grupo', () => {
  it('EX-174: 4, 3, 1, 4 de edital e 2, 1 de extras dão 80% e 20%, sem frase', () => {
    const linhas = [4, 3, 1, 4, 2, 1].map((_, i) => ({ id: String(i), nome: String(i), s: 1, extra: i >= 4 }))
    const c: Conta = { modo: 'cronograma', blocoMin: 60, linhas }
    const p: Partes = { valores: { '0': 4, '1': 3, '2': 1, '3': 4, '4': 2, '5': 1 }, ajustadas: [] }
    expect([somaNaUnidade(c, p, 'pct', 'edital'), somaNaUnidade(c, p, 'pct', 'extras')]).toEqual(['80%', '20%'])
    expect(avisoDaFatia(c, p, 20)).toBeNull()
  })

  it('pode diferir em 1 ponto da soma das linhas: aqui elas somam 34% e o grupo tem 33%', () => {
    const c = conta('cronograma')
    const p = de([2, 2, 1, 1])
    expect([somaNaUnidade(c, p, 'pct', 'edital'), somaNaUnidade(c, p, 'pct', 'extras')]).toEqual(['67%', '33%'])
    expect(avisoDaFatia(c, p, 20)).toBe('Você pediu 20% para as extras. O cronograma anda em blocos inteiros, e ficaram 33%.')
    expect(avisoDaFatia({ ...c, modo: 'ciclo' }, p, 20)).toBe('Você pediu 20% para as extras. O ciclo anda de meia em meia hora, e ficaram 33%.')
  })
})

describe('a frase da fatia', () => {
  it('diz quanto ficou quando os blocos inteiros não dão o pedido', () => {
    expect(avisoDaFatia(conta('cronograma'), de([5, 4, 2, 1]), 20)).toBe('Você pediu 20% para as extras. O cronograma anda em blocos inteiros, e ficaram 25%.')
    expect(avisoDaFatia(conta('ciclo'), de([5, 4, 2, 1]), 20)).toBe('Você pediu 20% para as extras. O ciclo anda de meia em meia hora, e ficaram 25%.')
  })

  it('cala quando ficou o pedido, quando há ajuste e quando um dos grupos falta', () => {
    expect(avisoDaFatia(conta('cronograma'), de([5, 3, 1, 1]), 20)).toBeNull()
    expect(avisoDaFatia(conta('cronograma'), de([5, 4, 2, 1], ['inf']), 20)).toBeNull()
    const so = (extra: boolean): Conta => ({ ...conta('cronograma'), linhas: doGrupo(conta('cronograma'), extra) })
    expect(avisoDaFatia(so(true), de([0, 0, 2, 1]), 20)).toBeNull()
    expect(avisoDaFatia(so(false), de([5, 4, 0, 0]), 20)).toBeNull()
  })
})

describe('o que o Edital diz depois de cada passo', () => {
  it('avisa que a matéria acrescentada entra no próximo planejamento, no singular e no plural', () => {
    expect(avisoDeAcrescentadas(['Atualidades'])).toBe('Atualidades foi acrescentada. O cronograma de agora não muda: ela entra no próximo planejamento.')
    expect(avisoDeAcrescentadas(['Atualidades', 'Economia'])).toBe('2 matérias foram acrescentadas. O cronograma de agora não muda: elas entram no próximo planejamento.')
  })

  it('diz quantos assuntos entraram e quantos repetidos ficaram de fora; sem nada, cala', () => {
    expect(avisoDosAssuntos({ entraram: 1, repetidos: 0 }, 'Economia')).toBe('1 assunto entrou em Economia.')
    expect(avisoDosAssuntos({ entraram: 3, repetidos: 1 }, 'Economia')).toBe('3 assuntos entraram em Economia; 1 repetido ficou de fora.')
    expect(avisoDosAssuntos({ entraram: 0, repetidos: 2 }, 'Economia')).toBe('0 assuntos entraram em Economia; 2 repetidos ficaram de fora.')
    expect(avisoDosAssuntos({ entraram: 0, repetidos: 0 }, 'Economia')).toBe('')
  })

  it('depois de excluir, fala dos blocos livres só no Cronograma', () => {
    expect(avisoDaExclusao('Economia', 0, false)).toBe('Economia foi excluída.')
    expect(avisoDaExclusao('Economia', 1, false)).toBe('Economia foi excluída. 1 bloco ficou livre no cronograma.')
    expect(avisoDaExclusao('Economia', 4, false)).toBe('Economia foi excluída. 4 blocos ficaram livres no cronograma.')
    expect(avisoDaExclusao('Economia', 4, true)).toBe('Economia foi excluída.')
  })
})

describe('o que a janela de excluir lista', () => {
  const nada: ExclusaoExtra = { nome: 'Economia', apaga: true, unica: false, blocos: 0, reforcos: 0, revisoes: 0, assuntos: 0, minutos: 0, bizus: 0, erros: 0, cards: 0 }
  const semCiclo = { ciclo: false, naVolta: false }
  const DELA = 'Os reforços abertos e as revisões marcadas dela.'
  const VOLTA = 'Se você acrescentar a mesma matéria de novo, ela volta com os assuntos.'

  it('sem nada registrado nem assuntos, a matéria é apagada de vez', () => {
    expect(listasDaExclusao(nada, semCiclo)).toEqual({ sai: ['A matéria, do planejamento e das listas.', DELA, 'A matéria é apagada de vez: nada foi registrado nela.'], fica: [] })
  })

  it('sem registro, com blocos e assuntos, diz quantos saem', () => {
    expect(listasDaExclusao({ ...nada, blocos: 3, assuntos: 5 }, semCiclo).sai).toEqual(['3 blocos pendentes do cronograma. O tempo fica livre até você refazer.', DELA, '5 assuntos, apagados de vez.'])
    expect(listasDaExclusao({ ...nada, blocos: 1, assuntos: 1 }, semCiclo).sai).toEqual(['1 bloco pendente do cronograma. O tempo fica livre até você refazer.', DELA, '1 assunto, apagado de vez.'])
  })

  it('com estudo e Bizu, eles ficam, e nada é apagado', () => {
    const r = listasDaExclusao({ ...nada, apaga: false, assuntos: 5, minutos: 120, bizus: 1 }, semCiclo)
    expect(r.sai).toEqual(['A matéria, do planejamento e das listas.', DELA])
    expect(r.fica).toEqual(['2h00 de estudo e 1 Bizu, no Histórico, nos Painéis e em Bizus.', VOLTA])
  })

  it('só com estudo, a janela diz Histórico e Painéis, e nada mais', () => {
    expect(listasDaExclusao({ ...nada, apaga: false, minutos: 80 }, semCiclo).fica).toEqual(['1h20 de estudo, no Histórico e nos Painéis.', VOLTA])
  })

  it('erros ficam no caderno e os cards saem da Arena', () => {
    const r = listasDaExclusao({ ...nada, apaga: false, minutos: 45, bizus: 2, erros: 3, cards: 4 }, semCiclo)
    expect(r.sai).toEqual(['A matéria, do planejamento e das listas.', DELA, '4 cards dela, da fila da Arena.'])
    expect(r.fica[0]).toBe('45 min de estudo, 3 erros e 2 Bizus, no Histórico, nos Painéis, no caderno de erros e em Bizus.')
    expect(listasDaExclusao({ ...nada, apaga: false, cards: 1 }, semCiclo)).toEqual({ sai: ['A matéria, do planejamento e das listas.', DELA, '1 card dela, da fila da Arena.'], fica: [VOLTA] })
  })

  it('no Ciclo, o que sai são as sessões da volta, não blocos do cronograma', () => {
    expect(listasDaExclusao({ ...nada, blocos: 3 }, { ciclo: true, naVolta: true }).sai[0]).toBe('As sessões dela na volta do ciclo.')
    expect(listasDaExclusao(nada, { ciclo: true, naVolta: false }).sai[0]).toBe('A matéria, do planejamento e das listas.')
  })
})

describe('o que o assistente traz marcado ao abrir', () => {
  const ds = [{ id: 'inf', extra: false }, { id: 'por', extra: false }, { id: 'adm', extra: true }, { id: 'tri', extra: true }]

  it('com planejamento em uso, as matérias dele e também as extras que estão fora', () => {
    expect(marcadasAoAbrir(ds, ['inf', 'adm'], ['por'])).toEqual(['inf', 'adm', 'tri'])
  })

  it('sem planejamento, a sugestão do edital mais as extras', () => {
    expect(marcadasAoAbrir(ds, null, ['por'])).toEqual(['por', 'adm', 'tri'])
  })

  it('sem extra, é o de antes: o plano, ou a sugestão', () => {
    expect(marcadasAoAbrir(ds.slice(0, 2), ['por'], ['inf'])).toEqual(['por'])
    expect(marcadasAoAbrir(ds.slice(0, 2), null, ['inf'])).toEqual(['inf'])
  })
})

describe('as matérias da janela de exportar o caderno', () => {
  const edital = [
    { id: 'por', nome: 'Português', topicos: [{ id: 'crase', titulo: 'Crase' }, { id: 'verbo', titulo: 'Verbo' }] },
    { id: 'inf', nome: 'Informática', topicos: [] }
  ]
  const erro = (disciplinaId: string, disciplina: string, topicoId: string | null = null, topico: string | null = null) => ({ disciplinaId, disciplina, topicoId, topico })

  it('só as que têm erro, na ordem do edital, com os assuntos delas', () => {
    expect(materiasComErro(edital, [erro('inf', 'Informática'), erro('por', 'Português', 'verbo', 'Verbo')])).toEqual([edital[0], edital[1]])
    expect(materiasComErro(edital, [erro('inf', 'Informática')])).toEqual([edital[1]])
    expect(materiasComErro(edital, [])).toEqual([])
  })

  it('a excluída, que não está no edital, entra no fim com os assuntos dos erros, sem repetir', () => {
    const erros = [erro('adm', 'Economia', 'mic', 'Micro'), erro('por', 'Português'), erro('adm', 'Economia'), erro('adm', 'Economia', 'mac', 'Macro'), erro('adm', 'Economia', 'mic', 'Micro')]
    const adm = { id: 'adm', nome: 'Economia', topicos: [{ id: 'mic', titulo: 'Micro' }, { id: 'mac', titulo: 'Macro' }] }
    expect(materiasComErro(edital, erros)).toEqual([edital[0], adm])
    expect(materiasComErro(edital, erros.slice(0, 1))).toEqual([{ ...adm, topicos: [{ id: 'mic', titulo: 'Micro' }] }])
  })
})

describe('o assunto que a bateria trouxe do card', () => {
  it('fica quando ainda existe; excluído depois, sai', () => {
    expect(oAssuntoOuNenhum([{ id: 'crase' }], 'crase')).toBe('crase')
    expect(oAssuntoOuNenhum([{ id: 'verbo' }], 'crase')).toBe('')
    expect(oAssuntoOuNenhum([], 'crase')).toBe('')
    expect(oAssuntoOuNenhum([{ id: 'verbo' }], '')).toBe('')
  })
})

describe('o select de um registro de matéria excluída', () => {
  const lista = [{ id: 'inf', nome: 'Informática' }]

  it('a matéria do registro que não está na lista entra como opção', () => {
    expect(comAOpcaoDoRegistro(lista, 'adm', 'Economia')).toEqual([...lista, { id: 'adm', nome: 'Economia' }])
  })

  it('a que está na lista não repete, e sem registro a lista é a mesma', () => {
    expect(comAOpcaoDoRegistro(lista, 'inf', 'Informática')).toEqual(lista)
    expect(comAOpcaoDoRegistro(lista, null, null)).toEqual(lista)
    expect(comAOpcaoDoRegistro(lista, undefined, undefined)).toEqual(lista)
  })
})

describe('a matéria que já não está na lista', () => {
  const lista = [{ id: 'por' }, { id: 'adm' }]

  it('é a excluída: o card, o cronômetro ou o registro ainda apontam para ela', () => {
    expect(materiaExcluida(lista, 'tri')).toBe(true)
    expect(materiaExcluida(lista, 'adm')).toBe(false)
  })

  it('sem matéria, ou com a lista ainda por carregar, não', () => {
    expect(materiaExcluida(lista, null)).toBe(false)
    expect(materiaExcluida(lista, '')).toBe(false)
    expect(materiaExcluida([], 'tri')).toBe(false)
  })
})

describe('o que o cronômetro diz sob o nome da matéria', () => {
  it('o bloco do edital, e nunca o reservado das extras', () => {
    expect(rotuloDoBloco({ bloco: 'II', extra: false })).toBe('Bloco II')
    expect(rotuloDoBloco({ bloco: 'extras', extra: true })).toBe('Matéria extra')
  })
})

describe('o foco depois de excluir um assunto', () => {
  it('vai para o seguinte; no último, para o anterior', () => {
    expect(vizinhoDe(['a', 'b', 'c'], 'a')).toBe('b')
    expect(vizinhoDe(['a', 'b', 'c'], 'c')).toBe('b')
  })

  it('sem vizinho, nenhum', () => {
    expect(vizinhoDe(['a'], 'a')).toBeNull()
  })
})

describe('excluir a matéria que está no cronômetro', () => {
  const zerado = novoBloco({ disciplinaId: 'adm', tipo: 'questoes', reforcoId: null, abrirBateria: true } as Cronometro, PREFERENCIAS_PADRAO)
  const andando = acionar(zerado, 1_000)
  const pausado = acionarVisto(andando, 'estudando', 61_000)
  const aBateria = pararParaRegistrar(andando, 61_000)
  const pre = { disciplinaId: 'adm', source: 'cronometro' as const, iniciadaEm: aBateria.iniciadaEm! }

  it('com o tempo andando, pausado ou à espera da bateria, recusa', () => {
    expect(tempoPorRegistrar('adm', andando, null)).toBe(true)
    expect(tempoPorRegistrar('adm', pausado, null)).toBe(true)
    expect(tempoPorRegistrar('adm', aBateria, pre)).toBe(true)
  })

  it('zerado, deixa: a bateria pendente que sobrou não segura, nem com outra matéria andando', () => {
    expect(tempoPorRegistrar('adm', zerado, null)).toBe(false)
    expect(tempoPorRegistrar('adm', novoBloco(aBateria, PREFERENCIAS_PADRAO), pre)).toBe(false)
    const outra = acionar({ ...zerado, disciplinaId: 'por' }, 120_000)
    expect(tempoPorRegistrar('adm', outra, pre)).toBe(false)
  })

  it('o tempo de outra matéria e a bateria lançada de um card não contam', () => {
    expect(tempoPorRegistrar('tri', andando, null)).toBe(false)
    expect(tempoPorRegistrar('tri', andando, { disciplinaId: 'tri', source: 'manual', iniciadaEm: andando.iniciadaEm! })).toBe(false)
  })
})
