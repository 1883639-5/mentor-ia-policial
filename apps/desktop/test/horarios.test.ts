import { describe, expect, it } from 'vitest'
import type { ItemSemana } from '../src/shared/canais'
import { agoraOuProximo, type DiaCal, type EntradaCal, type Faixa, type Horario } from '@pf/core-engine'
import { copiarFaixas, erroDoDia, erroDoTempo, estudadoNoDia, faixaTexto, fraseDoAgora, horaTexto, lerHora, linhaDoTempo, novaFaixa, opcoesDeTroca, situacaoDaHora } from '../src/renderer/src/horarios'

const MANHA: Faixa = [360, 450]
const NOITE: Faixa = [1140, 1260]
const semana = (...dias: Faixa[][]): Faixa[][] => Array.from({ length: 7 }, (_, i) => dias[i] ?? [])
const MINUTOS = [210, 210, 210, 210, 210, 0, 0]

describe('horaTexto e lerHora', () => {
  it('escreve os minutos do dia como HH:MM, até 24:00', () => {
    expect(horaTexto(0)).toBe('00:00')
    expect(horaTexto(360)).toBe('06:00')
    expect(horaTexto(1165)).toBe('19:25')
    expect(horaTexto(1440)).toBe('24:00')
  })
  it('lê HH:MM; no fim, 00:00 vale 24:00', () => {
    expect(lerHora('06:00', false)).toBe(360)
    expect(lerHora('00:00', false)).toBe(0)
    expect(lerHora('00:00', true)).toBe(1440)
    expect(lerHora('23:55', true)).toBe(1435)
  })
  it('recusa o que não é uma hora', () => {
    expect(lerHora('', false)).toBeNull()
    expect(lerHora('7:3', false)).toBeNull()
    expect(lerHora('25:00', true)).toBeNull()
    expect(lerHora('12:60', false)).toBeNull()
  })
})

describe('erroDoDia e erroDoTempo', () => {
  it('campo apagado pede a hora, antes de qualquer outra recusa', () => {
    expect(erroDoDia([[Number.NaN, 450]])).toBe('Preencha a hora.')
    expect(erroDoDia([[360, Number.NaN], NOITE])).toBe('Preencha a hora.')
  })
  it('repassa a recusa das faixas do motor', () => {
    expect(erroDoDia([[1140, 1260], [1230, 1320]])).toBe('20:30–22:00 cruza com 19:00–21:00.')
    expect(erroDoDia([MANHA, NOITE])).toBeNull()
    expect(erroDoDia([])).toBeNull()
  })
  it('diz o dia da faixa recusada', () => {
    const t = { ativo: true, faixas: semana([MANHA], [], [[600, 610]]), minutos: MINUTOS }
    expect(erroDoTempo(t)).toBe('Quarta: Cada faixa precisa de pelo menos 30 min.')
  })
  it('ligado e sem nenhuma faixa: pede pelo menos uma', () => {
    expect(erroDoTempo({ ativo: true, faixas: semana(), minutos: MINUTOS })).toBe('Ponha pelo menos uma faixa.')
  })
  it('ligado com faixas válidas, ou desligado: sem erro', () => {
    expect(erroDoTempo({ ativo: true, faixas: semana([MANHA]), minutos: MINUTOS })).toBeNull()
    expect(erroDoTempo({ ativo: false, faixas: semana([[600, 610]]), minutos: MINUTOS })).toBeNull()
  })
})

describe('copiarFaixas', () => {
  const origem = semana([MANHA, NOITE], [], [], [], [], [[480, 660]], [])
  it('copia o dia para segunda a sexta, sem tocar no fim de semana', () => {
    const r = copiarFaixas(origem, 0, 'uteis')
    expect(r.slice(0, 5)).toEqual(Array(5).fill([MANHA, NOITE]))
    expect(r[5]).toEqual([[480, 660]])
    expect(r[6]).toEqual([])
  })
  it('copia para todos os dias', () => {
    expect(copiarFaixas(origem, 5, 'todos')).toEqual(Array(7).fill([[480, 660]]))
  })
  it('entrega cópias: mexer em um dia não mexe no outro nem na origem', () => {
    const r = copiarFaixas(origem, 0, 'todos')
    r[1]![0]![0] = 0
    expect(r[0]![0]![0]).toBe(360)
    expect(r[2]![0]![0]).toBe(360)
    expect(origem[0]![0]![0]).toBe(360)
  })
})

describe('novaFaixa', () => {
  it('dia vazio começa às 19:00', () => {
    expect(novaFaixa([])).toEqual([1140, 1200])
  })
  it('depois da última, com uma hora de folga', () => {
    expect(novaFaixa([[1140, 1260]])).toEqual([1320, 1380])
    expect(novaFaixa([NOITE, MANHA])).toEqual([1320, 1380])
  })
  it('sem lugar depois da última, pega a primeira brecha de 30 min ou mais', () => {
    expect(novaFaixa([[1380, 1440]])).toEqual([0, 60])
    expect(novaFaixa([[0, 360], [400, 1440]])).toEqual([360, 400])
    expect(novaFaixa([[0, 360], [380, 600], [700, 1440]])).toEqual([600, 660])
  })
  it('não conta o campo apagado', () => {
    expect(novaFaixa([[Number.NaN, 450]])).toEqual([1140, 1200])
  })
})

/** A segunda de EX-131: dois blocos de manhã, dois à noite. */
const H: Horario[] = [{ ini: 360, fim: 420 }, { ini: 420, fim: 450 }, { ini: 1140, fim: 1200 }, { ini: 1200, fim: 1245 }]
const NOMES = ['Informática', 'Contabilidade', 'Português', 'Informática']
const blocos = (feitos = 0) => H.map((horario, i) => ({ nome: NOMES[i]!, horario: horario as Horario | null, feito: i < feitos }))
const frase = (l: ReturnType<typeof blocos>, minuto: number) => fraseDoAgora(agoraOuProximo(l, minuto))

describe('faixaTexto', () => {
  it('escreve o começo e o fim', () => {
    expect(faixaTexto({ ini: 360, fim: 420 })).toBe('06:00–07:00')
    expect(faixaTexto({ ini: 1380, fim: 1440 })).toBe('23:00–24:00')
  })
})

describe('fraseDoAgora', () => {
  it('dentro do bloco: agora, até o fim dele', () => {
    expect(frase(blocos(), 1150)).toEqual({ titulo: 'Agora: Português, até 20:00', botao: 'Iniciar' })
  })
  it('antes do bloco: o próximo, com quanto falta', () => {
    expect(frase(blocos(3), 1175)).toEqual({ titulo: 'Próximo: Informática às 20:00, em 25 min', botao: 'Adiantar' })
    expect(frase([{ nome: 'Informática', horario: { ini: 1140, fim: 1200 }, feito: false }], 1115)).toEqual({ titulo: 'Próximo: Informática às 19:00, em 25 min', botao: 'Adiantar' })
    expect(frase([{ nome: 'Português', horario: { ini: 1140, fim: 1200 }, feito: false }], 600)).toEqual({ titulo: 'Próximo: Português às 19:00, em 9h', botao: 'Adiantar' })
  })
  it('passada a última hora, com blocos por fazer', () => {
    expect(frase(blocos(2), 1290)).toEqual({ titulo: 'Os horários de hoje acabaram', botao: 'Fazer agora' })
  })
  it('tudo feito: sem quadro', () => {
    expect(frase(blocos(4), 600)).toBeNull()
  })
})

describe('situacaoDaHora', () => {
  const b = { horario: H[0]!, feito: false, min: 60 }
  it('EX-137: às 10:00, o bloco das 06:00 por fazer', () => {
    expect(situacaoDaHora(b, 600)).toBe('era às 06:00')
  })
  it('antes e durante o bloco, a duração', () => {
    expect(situacaoDaHora(b, 300)).toBe('1h')
    expect(situacaoDaHora(b, 419)).toBe('1h')
  })
  it('feito mostra a hora em que foi estudado', () => {
    expect(situacaoDaHora({ ...b, feito: true, estudado: { ini: 365, fim: 417 } }, 600)).toBe('feito 06:05–06:57')
    expect(situacaoDaHora({ ...b, feito: true }, 600)).toBe('feito')
  })
  it('sem hora: não coube nas faixas', () => {
    expect(situacaoDaHora({ ...b, horario: null }, 600)).toBe('sem horário')
  })
})

describe('linhaDoTempo', () => {
  const entrada = (chave: string, extra: Partial<EntradaCal> = {}): EntradaCal => ({
    chave, itemId: chave, origem: 'card', tipo: 'teoria', situacao: 'programado', disciplinaId: 'x', disciplina: 'X', topico: null, titulo: null,
    previstoMin: 60, feitoMin: 0, placar: null, nivelReforco: null, expiresAt: null, ordem: 0, marcada: false, eraDe: null, ...extra
  })
  const dia = (extra: Partial<DiaCal> = {}): DiaCal => ({
    data: '2026-12-28', estado: 'hoje', noCronograma: true, disponivelMin: 195, previstoMin: 195, revisoesMin: 0, feitoMin: 0,
    entradas: H.map((horario, i) => entrada(String(i), { horario })), arena: { ini: 1245, fim: 1260 }, ...extra
  })
  const tipos = (d: DiaCal, minuto: number | null) => linhaDoTempo(d, minuto).map((l) => l.tipo)

  it('às 10:00: a marca de agora e o intervalo livre entre a manhã e a noite', () => {
    const l = linhaDoTempo(dia(), 600)
    expect(l.map((x) => x.tipo)).toEqual(['bloco', 'bloco', 'agora', 'livre', 'bloco', 'bloco', 'arena'])
    expect(l[3]).toEqual({ tipo: 'livre', ini: 450, min: 690 })
    expect(l[2]).toEqual({ tipo: 'agora', minuto: 600 })
  })
  it('num dia futuro, sem a marca de agora', () => {
    expect(tipos(dia({ estado: 'futuro' }), null)).toEqual(['bloco', 'bloco', 'livre', 'bloco', 'bloco', 'arena'])
  })
  it('a marca de agora vai antes do primeiro bloco que ainda não começou', () => {
    expect(tipos(dia(), 300)).toEqual(['agora', 'bloco', 'bloco', 'livre', 'bloco', 'bloco', 'arena'])
    expect(tipos(dia(), 1150)).toEqual(['bloco', 'bloco', 'livre', 'bloco', 'agora', 'bloco', 'arena'])
    expect(tipos(dia(), 1300)).toEqual(['bloco', 'bloco', 'livre', 'bloco', 'bloco', 'arena', 'agora'])
  })
  it('intervalo de menos de 30 min não vira linha', () => {
    const d = dia({ entradas: [entrada('a', { horario: H[0]! }), entrada('b', { horario: { ini: 445, fim: 500 } })] })
    delete d.arena
    expect(tipos(d, null)).toEqual(['bloco', 'bloco'])
  })
  it('o que não coube e a revisão marcada vêm depois, sem hora', () => {
    const d = dia({ entradas: [entrada('a', { horario: H[0]! }), entrada('s', { horario: null }), entrada('r', { marcada: true })] })
    const l = linhaDoTempo(d, 300)
    expect(l.map((x) => x.tipo)).toEqual(['agora', 'bloco', 'arena', 'sem-hora', 'sem-hora'])
  })
  it('o feito mostra a hora planejada; sem ela, a estudada', () => {
    const d = dia({ entradas: [entrada('a', { situacao: 'feito', horario: H[0]!, estudado: { ini: 365, fim: 417 } }), entrada('av', { situacao: 'feito', origem: 'avulsa', estudado: { ini: 600, fim: 640 } })] })
    delete d.arena
    const l = linhaDoTempo(d, null)
    expect(l.flatMap((x) => (x.tipo === 'bloco' ? [x.hora] : []))).toEqual([H[0], { ini: 600, fim: 640 }])
  })
  it('no dia passado não há intervalo livre nem Arena reservada', () => {
    const d = dia({ estado: 'passado', entradas: [entrada('a', { situacao: 'feito', estudado: H[0]! }), entrada('b', { situacao: 'feito', estudado: H[2]! }), entrada('c', { situacao: 'nao_cumprido' })] })
    delete d.arena
    expect(tipos(d, null)).toEqual(['bloco', 'bloco', 'sem-hora'])
  })
  it('com a Arena já estudada, a hora reservada não se repete', () => {
    const d = dia({ entradas: [entrada('arena', { origem: 'arena', tipo: 'arena', situacao: 'feito', estudado: { ini: 1245, fim: 1255 } })] })
    expect(tipos(d, null)).toEqual(['bloco'])
  })
})

describe('opcoesDeTroca', () => {
  const HOJE = '2026-12-28'
  const card = (id: string, ini: number | null, extra: Partial<ItemSemana> = {}): ItemSemana =>
    ({
      id, kind: 'activity', activityType: 'teoria', nivelReforco: null, disciplina: id, duracaoMin: 60, data: HOJE, status: 'pendente',
      grupo: null, extra: false, revisaoMarcada: false, volta: null, horario: ini === null ? null : { ini, fim: ini + 60 }, ...extra
    }) as ItemSemana
  const ids = (itens: ItemSemana[], item: ItemSemana, minuto = 0) => opcoesDeTroca(itens, item, HOJE, minuto).map((o) => o.id)
  const eu = card('eu', 360)

  it('lista os outros blocos pendentes do dia, na ordem da hora', () => {
    expect(ids([card('b', 1200), eu, card('a', 1140)], eu)).toEqual(['a', 'b'])
  })
  it('sem os feitos, os do mentor, os de outro dia, os sem hora e as revisões marcadas', () => {
    const itens = [
      card('feito', 420, { status: 'concluido' }),
      card('mentor', 480, { extra: true }),
      card('amanha', 540, { data: '2026-12-29' }),
      card('sem', null),
      card('marcada', 600, { revisaoMarcada: true }),
      card('ciclo', 660, { volta: 1 })
    ]
    expect(ids(itens, eu)).toEqual([])
  })
  it('sem os de hora já passada, só no dia de hoje', () => {
    const itens = [card('manha', 420), card('noite', 1140)]
    expect(ids(itens, eu, 600)).toEqual(['noite'])
    const amanha = card('eu', 360, { data: '2026-12-29' })
    expect(opcoesDeTroca([card('manha', 420, { data: '2026-12-29' })], amanha, HOJE, 600)).toHaveLength(1)
  })
  it('teoria e questões do mesmo bloco viram uma opção só, e o próprio bloco fica de fora', () => {
    const meu = card('t', 360, { grupo: 1 })
    const itens = [meu, card('q', 420, { grupo: 1 }), card('t2', 1140, { grupo: 2, disciplina: 'Português' }), card('q2', 1200, { grupo: 2, disciplina: 'Português', activityType: 'questoes', duracaoMin: 40, horario: { ini: 1200, fim: 1240 } })]
    expect(opcoesDeTroca(itens, meu, HOJE, 0)).toEqual([{ id: 't2', hora: { ini: 1140, fim: 1240 }, nome: 'Português', tipos: 'Teoria e Questões', min: 100 }])
  })
})

describe('estudadoNoDia', () => {
  it('vai do começo da primeira sessão do dia ao fim da última, no fuso de São Paulo', () => {
    const s = [{ quando: '2026-12-28T22:05:00Z', minutos: 20 }, { quando: '2026-12-28T23:00:00Z', minutos: 30 }, { quando: '2026-12-27T12:00:00Z', minutos: 30 }]
    expect(estudadoNoDia(s, '2026-12-28')).toEqual({ ini: 1145, fim: 1230 })
    expect(estudadoNoDia(s, '2026-12-26')).toBeNull()
  })
})
