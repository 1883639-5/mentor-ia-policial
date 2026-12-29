// SPEC 6.37: a ficha, os recados e o aviso dos colegas.
import { describe, expect, it } from 'vitest'
import { apelidoSugerido, bichoDaFicha, conferirApelido, conferirFrase, conferirRecado, lerNumeros, montarNumeros, ordenarColegas, parDe, temRecadoNovo, tituloDoAviso, type ConversaResumida } from '../src/colegas'
import { candidatosDesafio, faixaDoBreve, type Desafio } from '../src/desafios'

const desafio: Desafio = {
  chave: 'questoes:direito-penal',
  tipo: 'questoes',
  nome: 'Acerto de contas',
  texto: '45 questões de Direito Penal com 80% de acerto',
  porque: 'Você está com 52% em Direito Penal',
  dificuldade: 2,
  alvo: 45,
  unidade: 'questões',
  acerto: 0.8,
  formato: 'ce',
  hora: null,
  prazoDias: 7,
  extraMin: 60,
  disciplinaId: 'direito-penal'
}
const base = { divisas: 10, minutos: 3840, questoes: 430, sequencia: 11, trilhas: [{ id: 'horas' as const, nivel: 2 }, { id: 'simulados' as const, nivel: 0 }], cumpridos: [desafio] }

const materia = { id: 'penal', nome: 'Direito Penal', formato: 'ce' as const }
const TODOS = candidatosDesafio({
  nivel: 'medio',
  materias: [{ ...materia, N: 40, AL: 0.3, regua: 0.7, w: 1 }],
  descuidos: [{ ...materia, erros: 6, total: 10 }],
  diasTarde: 10,
  diasMedidos: 12,
  reforcosAbertos: 3,
  diasEstudados14: 5,
  arenaVencidos: 100,
  topicosNovos: 5
}).map((c) => c.desafio)

describe('a ficha', () => {
  it('leva os números, as medalhas ganhas e os brevês', () => {
    expect(montarNumeros(base)).toEqual({
      divisas: 10,
      minutos: 3840,
      questoes: 430,
      sequencia: 11,
      medalhas: { horas: 2 },
      breves: [{ tipo: 'questoes', nome: 'Acerto de contas', dificuldade: 2, alvo: 45, unidade: 'questões' }]
    })
  })

  it('nunca leva matéria, acerto nem o porquê do desafio', () => {
    expect(JSON.stringify(montarNumeros(base))).not.toMatch(/penal|0\.8|80|52/i)
  })

  it('leva só os 8 últimos brevês', () => {
    const n = montarNumeros({ ...base, cumpridos: Array.from({ length: 12 }, (_, i) => ({ ...desafio, alvo: i + 1 })) })
    expect(n.breves.map((b) => b.alvo)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('o que foi montado é lido igual', () => {
    expect(lerNumeros(JSON.stringify(montarNumeros(base)))).toEqual(montarNumeros(base))
  })

  it('EX-247: medalha e brevê de uma versão mais nova são ignorados, e o resto aparece', () => {
    const n = montarNumeros(base)
    const novo = { ...n, medalhas: { ...n.medalhas, voo: 3 }, breves: [{ tipo: 'mergulho', nome: 'X', dificuldade: 1, alvo: 1, unidade: 'x' }, ...n.breves], outro: 1 }
    expect(lerNumeros(JSON.stringify(novo))).toEqual(n)
  })

  it.each(['', '{', 'null', '[]', '{"divisas":"muitas","minutos":-5,"questoes":1.5,"medalhas":7,"breves":{}}'])('conteúdo estragado (%s) vira zeros, sem quebrar', (json) => {
    expect(lerNumeros(json)).toEqual({ divisas: 0, minutos: 0, questoes: 0, sequencia: 0, medalhas: {}, breves: [] })
  })

  it('nível fora da faixa não vira medalha, e brevê com número ou estrela impossível sai', () => {
    const json = JSON.stringify({ medalhas: { horas: 9, arena: 5, questoes: 0 }, breves: [{ tipo: 'arena', nome: 'A', dificuldade: 7, alvo: 10, unidade: 'cards' }] })
    expect(lerNumeros(json)).toMatchObject({ medalhas: { arena: 5 }, breves: [] })
  })
})

describe('ficha adulterada', () => {
  it('nome e unidade com marcação não passam: eles entram no desenho do brevê', () => {
    const breve = montarNumeros(base).breves[0]!
    for (const x of ['"><img src=x onerror=alert(1)>', '&lt;', "a'b", ''])
      for (const campo of ['nome', 'unidade']) expect(lerNumeros(JSON.stringify({ breves: [{ ...breve, [campo]: x }] })).breves).toEqual([])
  })
  it('o bicho desconhecido, ou nome de peça do JavaScript, vira onça', () => {
    expect([bichoDaFicha('mico'), bichoDaFicha('constructor'), bichoDaFicha('dragao')]).toEqual(['mico', 'onca', 'onca'])
  })
  it('todo desafio que o app cria passa inteiro', () => {
    const { breves } = montarNumeros({ ...base, cumpridos: TODOS })
    expect(TODOS.length).toBeGreaterThan(5)
    expect(lerNumeros(JSON.stringify({ breves })).breves).toEqual(breves)
  })
})

describe('apelido e frase', () => {
  it('tira os espaços que sobram', () => {
    expect(conferirApelido('  Ana   Lu ')).toEqual({ apelido: 'Ana Lu' })
    expect(conferirFrase('  um   bloco\npor dia ')).toEqual({ frase: 'um bloco por dia' })
  })
  it('recusa curto, longo, vazio e invisível', () => {
    for (const x of ['', ' A ', 'a'.repeat(17), '\u200b\u200b\u200b', '\u202e\u202e']) expect(conferirApelido(x)).toHaveProperty('erro')
    expect(conferirFrase('a'.repeat(81))).toHaveProperty('erro')
    expect(conferirFrase('')).toEqual({ frase: '' })
  })
  it('tira o caractere que inverte a escrita, usado para imitar outro nome', () => {
    expect(conferirApelido('Ana\u202e Lu')).toEqual({ apelido: 'Ana Lu' })
  })
})

describe('EX-243: o recado', () => {
  it('tem de 1 a 300 letras, sem contar os espaços das pontas', () => {
    expect(conferirRecado(`  ${'a'.repeat(300)}  `)).toEqual({ texto: 'a'.repeat(300) })
    expect(conferirRecado('oi\n\ntudo bem?')).toEqual({ texto: 'oi\n\ntudo bem?' })
    for (const x of ['', '   \n ', 'a'.repeat(301), '\u200b']) expect(conferirRecado(x)).toHaveProperty('erro')
  })
})

describe('a conversa', () => {
  const c = (x: Partial<ConversaResumida> = {}): ConversaResumida => ({ ultimoEm: '2026-12-28T12:00:00.000Z', ultimoDe: 'bruno', lido: {}, ...x })

  it('a mesma dupla tem sempre o mesmo nome', () => {
    expect(parDe('bruno', 'ana')).toBe('ana_bruno')
    expect(parDe('ana', 'bruno')).toBe('ana_bruno')
  })

  it('EX-245: é novo para quem recebeu e ainda não abriu, e nunca para quem escreveu', () => {
    expect(temRecadoNovo(c(), 'ana')).toBe(true)
    expect(temRecadoNovo(c(), 'bruno')).toBe(false)
    expect(temRecadoNovo(c({ lido: { ana: '2026-12-28T12:00:01.000Z' } }), 'ana')).toBe(false)
    expect(temRecadoNovo(c({ lido: { ana: '2026-12-28T11:59:59.000Z' } }), 'ana')).toBe(true)
    expect(temRecadoNovo(c({ ultimoEm: null, ultimoDe: null }), 'ana')).toBe(false)
  })

  it('a lista: recado novo, depois a conversa mais recente, depois o apelido', () => {
    const l = [
      { apelido: 'Zeca', novo: false, ultimoEm: null },
      { apelido: 'Érica', novo: false, ultimoEm: null },
      { apelido: 'Fábio', novo: false, ultimoEm: null },
      { apelido: 'Rocha', novo: false, ultimoEm: '2026-12-28T10:00:00.000Z' },
      { apelido: 'Téo', novo: false, ultimoEm: '2026-12-28T11:00:00.000Z' },
      { apelido: 'Marina', novo: true, ultimoEm: '2026-12-20T10:00:00.000Z' }
    ]
    expect(ordenarColegas(l).map((x) => x.apelido)).toEqual(['Marina', 'Téo', 'Rocha', 'Érica', 'Fábio', 'Zeca'])
  })

  it('EX-249: um aviso só para vários colegas', () => {
    expect(tituloDoAviso(['Bruno'])).toBe('Recado de Bruno')
    expect(tituloDoAviso(['Bruno', 'Carla', 'Téo'])).toBe('3 colegas deixaram recados')
  })
})

describe('EX-253: o apelido de quem aparece sozinho', () => {
  it.each([
    ['Jeff', 'Jefferson Silva', 'Jeff'],
    ['', 'Jefferson Silva', 'Jefferson'],
    ['  ', 'Maria Clara', 'Maria'],
    ['J', 'Ana Exemplo', 'Ana'],
    ['Um nome muito comprido demais', '', 'Um nome muito co'],
    ['Nome comprido e mais', '', 'Nome comprido e'],
    ['', '', 'Colega'],
    ['', 'X', 'Colega']
  ])('do Perfil "%s" e da conta "%s" sai "%s"', (perfil, conta, esperado) => expect(apelidoSugerido(perfil, conta)).toBe(esperado))
})

describe('6.25: os brevês novos na ficha', () => {
  it('a ficha leva o lendário e os tipos novos, e ignora lendário desconhecido', () => {
    const n = lerNumeros(
      JSON.stringify({
        breves: [
          { tipo: 'lendario', lendario: 'alvorada-2027', nome: 'Alvorada', dificuldade: 3, alvo: 10, unidade: 'dias' },
          { tipo: 'mira', nome: 'Zerar a mira', dificuldade: 2, alvo: 45, unidade: 'questões' },
          { tipo: 'lendario', lendario: 'outro-2030', nome: 'Outro', dificuldade: 3, alvo: 1, unidade: 'dias' }
        ]
      })
    )
    expect(n.breves.map((b) => b.tipo)).toEqual(['lendario', 'mira'])
    expect(n.breves[0]!.lendario).toBe('alvorada-2027')
  })

  it('o lendário ganho vai na ficha com o nome dele', () => {
    const ganho: Desafio = { ...desafio, chave: 'lendario:folia-2027', tipo: 'lendario', lendario: 'folia-2027', nome: 'Plantão da folia', dificuldade: 3, alvo: 5, unidade: 'dias seguidos' }
    const n = montarNumeros({ divisas: 0, minutos: 0, questoes: 0, sequencia: 0, trilhas: [], cumpridos: [ganho] })
    expect(lerNumeros(JSON.stringify(n)).breves).toEqual([{ tipo: 'lendario', lendario: 'folia-2027', nome: 'Plantão da folia', dificuldade: 3, alvo: 5, unidade: 'dias seguidos' }])
  })

  it('faixa do brevê', () => {
    expect(faixaDoBreve({ tipo: 'ordem', alvo: 9, unidade: 'blocos', dificuldade: 1 })).toBe('60% FEITO')
    expect(faixaDoBreve({ tipo: 'marcha', alvo: 840, unidade: 'min', dificuldade: 2 })).toBe('RITMO DE ANTES')
    expect(faixaDoBreve({ tipo: 'marcha', alvo: 960, unidade: 'min', dificuldade: 3 })).toBe('RITMO +15%')
    expect(faixaDoBreve({ tipo: 'mira', alvo: 45, unidade: 'questões', dificuldade: 2 })).toBe('45 QUESTÕES')
  })
})
