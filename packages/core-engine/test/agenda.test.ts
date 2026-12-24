// Google Agenda: o que vira evento e o que mudar na agenda (docs/superpowers/specs/2026-12-23-google-agenda-design.md).
import { describe, expect, it } from 'vitest'
import {
  compararAgenda, montarEventos, periodoDaAgenda, resumoPorDia, situacaoDaAgenda, somarDias,
  type BlocoAgenda, type EntradaAgenda, type Evento, type EventoNoGoogle, type OpcoesAgenda
} from '../src/index'

/** segunda-feira */
const HOJE = '2027-01-04'
const FIM = '2027-04-30'
const ENDERECO = 'https://exemplo.test'
const OPCOES: OpcoesAgenda = { cor: null, lembrete: 10, arena: true, revisoes: true }

const bloco = (chave: string, ini: number | null, fim = 0, mais: Partial<BlocoAgenda> = {}): BlocoAgenda => ({
  chave, dia: HOJE, horario: ini === null ? null : { ini, fim }, feito: false, reforco: false,
  disciplina: 'Português', topico: `Assunto ${chave}`, partes: [{ nome: 'Teoria', min: 40 }], ...mais
})
/** A segunda de EX-131: 06:00, 07:00, 19:00 e 20:00, com a Arena às 20:45. */
const SEGUNDA = [bloco('a', 360, 420), bloco('b', 420, 450), bloco('c', 1140, 1200), bloco('d', 1200, 1245)]
const ARENA = { dia: HOJE, horario: { ini: 1245, fim: 1260 } }
const entrada = (mais: Partial<EntradaAgenda> = {}): EntradaAgenda => ({
  hoje: HOJE, fim: FIM, blocos: SEGUNDA, arenas: [ARENA], revisoes: [], opcoes: OPCOES, endereco: ENDERECO, ...mais
})
const eventos = (mais: Partial<EntradaAgenda> = {}) => montarEventos(entrada(mais)).eventos
const noGoogle = (lista: Evento[], mais: Partial<EventoNoGoogle> = {}): EventoNoGoogle[] =>
  lista.map((e, i) => ({ ...e, id: `g${i}`, diaDaMarca: e.dia, ...mais }))
const NADA = { criar: [], corrigir: [], retirar: [] }

describe('o que vira evento', () => {
  it('EX-148: teoria e questões do mesmo bloco formam um evento, com as partes na descrição', () => {
    const b = bloco('a', 360, 420, { topico: 'Crase', partes: [{ nome: 'Teoria', min: 40 }, { nome: 'Questões', min: 20 }] })
    expect(eventos({ blocos: [b], arenas: [] })).toEqual([{
      chave: 'a', dia: HOJE, horario: { ini: 360, fim: 420 }, titulo: 'Português · Crase',
      descricao: `Teoria 40 min · Questões 20 min\n\n${ENDERECO}`, cor: null, lembrete: 10
    }])
  })
  it('EX-149: a segunda inteira dá cinco eventos com a Arena e quatro sem ela', () => {
    expect(eventos()).toHaveLength(5)
    expect(eventos().at(-1)).toMatchObject({ titulo: 'Arena', horario: { ini: 1245, fim: 1260 }, descricao: ENDERECO })
    expect(eventos({ opcoes: { ...OPCOES, arena: false } })).toHaveLength(4)
  })
  it('EX-150: revisão marcada vira evento de dia inteiro, sem lembrete, se a opção estiver marcada', () => {
    const revisoes = [{ chave: 'r', dia: '2027-01-06', disciplina: 'Português', topico: 'Crase', feita: false }]
    expect(eventos({ blocos: [], arenas: [], revisoes })).toEqual([
      { chave: 'r', dia: '2027-01-06', horario: null, titulo: 'Revisão · Crase', descricao: ENDERECO, cor: null, lembrete: 0 }
    ])
    expect(eventos({ blocos: [], arenas: [], revisoes, opcoes: { ...OPCOES, revisoes: false } })).toEqual([])
  })
  it('EX-151: bloco sem horário não vai e é contado', () => {
    const r = montarEventos(entrada({ blocos: [...SEGUNDA, bloco('e', null)], arenas: [] }))
    expect(r.eventos).toHaveLength(4)
    expect(r.semHorario).toBe(1)
  })
  it('só conta sem horário o que está por fazer e dentro do período', () => {
    const blocos = [bloco('e', null, 0, { feito: true }), bloco('f', null, 0, { dia: '2027-02-10' }), bloco('g', null, 0, { dia: '2027-01-03' })]
    expect(montarEventos(entrada({ blocos })).semHorario).toBe(0)
  })
  it('EX-152: vão 28 dias, sem passar do fim do cronograma', () => {
    expect(periodoDaAgenda(HOJE, FIM)).toEqual({ de: HOJE, ate: '2027-01-31' })
    expect(periodoDaAgenda(HOJE, '2027-01-15')).toEqual({ de: HOJE, ate: '2027-01-15' })
    const blocos = ['2027-01-03', HOJE, '2027-01-31', '2027-02-01'].map((dia) => bloco(dia, 360, 420, { dia }))
    const r = montarEventos(entrada({ blocos, arenas: [] }))
    expect(r.eventos.map((e) => e.dia)).toEqual([HOJE, '2027-01-31'])
    expect(r.ate).toBe('2027-01-31')
  })
  it('EX-158: bloco das 23:00 às 24:00 termina no minuto 1440 do mesmo dia', () => {
    expect(eventos({ blocos: [bloco('a', 1380, 1440)], arenas: [] })[0]!.horario).toEqual({ ini: 1380, fim: 1440 })
  })
  it('bloco feito fica no dia de hoje e sai dos outros', () => {
    const amanha = somarDias(HOJE, 1)
    const blocos = [bloco('a', 360, 420, { feito: true }), bloco('b', 360, 420, { dia: amanha, feito: true }), bloco('c', 420, 450, { dia: amanha })]
    expect(eventos({ blocos, arenas: [] }).map((e) => e.chave)).toEqual(['a', 'c'])
  })
  it('revisão feita só fica se for a de hoje; a atrasada não vai', () => {
    const r = (chave: string, dia: string, feita: boolean) => ({ chave, dia, disciplina: 'Português', topico: null, feita })
    const revisoes = [r('atrasada', '2027-01-02', false), r('hoje', HOJE, true), r('futura', '2027-01-08', true), r('certa', '2027-01-09', false)]
    expect(eventos({ blocos: [], arenas: [], revisoes }).map((e) => e.chave)).toEqual(['hoje', 'certa'])
  })
  it('título: sem assunto fica a matéria; reforço leva o nome dele', () => {
    const titulo = (mais: Partial<BlocoAgenda>) => eventos({ blocos: [bloco('a', 360, 420, mais)], arenas: [] })[0]!.titulo
    expect(titulo({ topico: null })).toBe('Português')
    expect(titulo({ topico: 'Crase', reforco: true })).toBe('Reforço · Crase')
    expect(titulo({ topico: null, reforco: true })).toBe('Reforço · Português')
  })
  it('assunto de 300 letras, com aspas e acentos, vai inteiro', () => {
    const topico = `"Ação" d'água & <crase> ${'ç'.repeat(280)}`
    expect(eventos({ blocos: [bloco('a', 360, 420, { topico })], arenas: [] })[0]!.titulo).toBe(`Português · ${topico}`)
  })
  it('a cor escolhida vai em todos; os eventos saem em ordem de dia e hora', () => {
    const blocos = [bloco('b', 420, 450, { dia: '2027-01-05' }), ...[...SEGUNDA].reverse()]
    const r = eventos({ blocos, opcoes: { ...OPCOES, cor: 3 } })
    expect(r.every((e) => e.cor === 3)).toBe(true)
    expect(r.map((e) => `${e.dia} ${e.horario!.ini}`)).toEqual([360, 420, 1140, 1200, 1245].map((m) => `${HOJE} ${m}`).concat('2027-01-05 420'))
  })
})

describe('o que mudar na agenda', () => {
  it('EX-153: sem mudança, nada é criado, corrigido nem retirado', () => {
    expect(compararAgenda(eventos(), noGoogle(eventos()), HOJE)).toEqual(NADA)
  })
  it('Refazer que troca todos os ids sem mudar nada também não mexe na agenda', () => {
    const outros = SEGUNDA.map((b) => ({ ...b, chave: `novo-${b.chave}` }))
    expect(compararAgenda(eventos({ blocos: outros }), noGoogle(eventos()), HOJE)).toEqual(NADA)
  })
  it('EX-154: trocar dois blocos de lugar corrige dois eventos e não cria nenhum', () => {
    const trocados = SEGUNDA.map((b) => (b.chave === 'a' ? { ...b, horario: { ini: 1140, fim: 1200 } } : b.chave === 'c' ? { ...b, horario: { ini: 360, fim: 420 } } : b))
    const r = compararAgenda(eventos({ blocos: trocados }), noGoogle(eventos()), HOJE)
    expect(r.corrigir.map((c) => [c.id, c.evento.chave, c.evento.horario!.ini]).sort()).toEqual([['g0', 'a', 1140], ['g2', 'c', 360]])
    expect([r.criar, r.retirar]).toEqual([[], []])
  })
  it('EX-155: tirar 3 blocos e criar 2 dá 3 retirados e 2 criados', () => {
    const depois = [SEGUNDA[0]!, bloco('x', 1140, 1170), bloco('y', 1170, 1200)]
    const r = compararAgenda(eventos({ blocos: depois }), noGoogle(eventos()), HOJE)
    expect(r.retirar.sort()).toEqual(['g1', 'g2', 'g3'])
    expect(r.criar.map((e) => e.chave)).toEqual(['x', 'y'])
    expect(r.corrigir).toEqual([])
  })
  it('EX-156: atualizar na quarta não mexe nos eventos de segunda e terça', () => {
    const antigos = eventos({ blocos: [...SEGUNDA, bloco('t', 360, 420, { dia: '2027-01-05' })] })
    expect(compararAgenda([], noGoogle(antigos), '2027-01-06')).toEqual(NADA)
  })
  it('dois eventos iguais no Google e um desejado: um sai', () => {
    const [um] = eventos()
    const r = compararAgenda([um!], [...noGoogle([um!]), { ...um!, id: 'g9', diaDaMarca: HOJE }], HOJE)
    expect(r).toEqual({ ...NADA, retirar: ['g9'] })
  })
  it('evento de hoje arrastado para ontem volta, sem ser criado de novo', () => {
    const [um] = eventos()
    const r = compararAgenda([um!], noGoogle([um!], { dia: somarDias(HOJE, -1) }), HOJE)
    expect(r).toEqual({ ...NADA, corrigir: [{ id: 'g0', evento: um }] })
  })
  it('evento de ontem arrastado para amanhã não é tocado', () => {
    const [um] = eventos()
    expect(compararAgenda([], noGoogle([um!], { dia: somarDias(HOJE, 1), diaDaMarca: somarDias(HOJE, -1) }), HOJE)).toEqual(NADA)
  })
  it('evento arrastado para o lugar exato de outro bloco é corrigido, para a marca não ficar com o dia errado', () => {
    const [um] = eventos()
    const desejado = { ...um!, chave: 'z', dia: '2027-01-08' }
    const r = compararAgenda([desejado], noGoogle([desejado], { chave: 'z', diaDaMarca: '2027-01-05' }), HOJE)
    expect(r).toEqual({ ...NADA, corrigir: [{ id: 'g0', evento: desejado }] })
  })
  it('mudar a cor ou o lembrete corrige todos', () => {
    for (const opcoes of [{ ...OPCOES, cor: 3 }, { ...OPCOES, lembrete: 30 as const }]) {
      const r = compararAgenda(eventos({ opcoes }), noGoogle(eventos()), HOJE)
      expect([r.criar.length, r.corrigir.length, r.retirar.length]).toEqual([0, 5, 0])
    }
  })
})

describe('situação da agenda', () => {
  const enviado = (lista: Evento[], ate = '2027-01-31') => ({ ate, dias: resumoPorDia(lista) })
  const situacao = (mais: Partial<Parameters<typeof situacaoDaAgenda>[0]> = {}) =>
    situacaoDaAgenda({ ligada: true, temHora: true, enviado: enviado(eventos()), desejados: eventos(), hoje: HOJE, fim: FIM, ...mais })

  it('o resumo tem só os dias com evento, e não muda com a ordem nem com os ids', () => {
    const outros = [...SEGUNDA].reverse().map((b) => ({ ...b, chave: `novo-${b.chave}` }))
    expect(Object.keys(resumoPorDia(eventos()))).toEqual([HOJE])
    expect(resumoPorDia([...eventos({ blocos: outros })].reverse())).toEqual(resumoPorDia(eventos()))
    expect(resumoPorDia([])).toEqual({})
  })
  it('desligada, sem hora, em dia', () => {
    expect(situacao({ ligada: false })).toBe('desligada')
    expect(situacao({ ligada: false, temHora: false })).toBe('sem-hora')
    expect(situacao()).toBe('em-dia')
  })
  it('ligada e sem hora: perdeu a hora, e tudo de hoje em diante sai', () => {
    expect(situacao({ temHora: false, desejados: [] })).toBe('perdeu-a-hora')
    expect(compararAgenda([], noGoogle(eventos()), HOJE).retirar).toHaveLength(5)
  })
  it('ligada e ainda sem envio completo: mudou', () => {
    expect(situacao({ enviado: null })).toBe('mudou')
  })
  it('mudar cor, lembrete ou um bloco: mudou; dia passado diferente, não', () => {
    expect(situacao({ desejados: eventos({ opcoes: { ...OPCOES, cor: 3 } }) })).toBe('mudou')
    expect(situacao({ desejados: eventos({ opcoes: { ...OPCOES, lembrete: 30 } }) })).toBe('mudou')
    expect(situacao({ desejados: eventos({ blocos: SEGUNDA.slice(1) }) })).toBe('mudou')
    expect(situacao({ hoje: '2027-01-05', desejados: [] })).toBe('em-dia')
  })
  it('EX-159: mudança só depois do período enviado não avisa', () => {
    const depois = eventos({ hoje: '2027-01-05', blocos: [bloco('z', 360, 420, { dia: '2027-02-01' })], arenas: [] })
    expect(depois).toHaveLength(1)
    expect(situacao({ hoje: '2027-01-05', desejados: depois })).toBe('em-dia')
  })
  it('cronograma encurtado: o que sobrou no Google depois do novo fim conta como mudança', () => {
    const longe = eventos({ blocos: [...SEGUNDA, bloco('z', 360, 420, { dia: '2027-01-20' })] })
    expect(situacao({ enviado: enviado(longe), desejados: eventos(), fim: '2027-01-15' })).toBe('mudou')
  })
  it('EX-160: enviado até 31/01 e hoje é 26/01: acabando; se o cronograma também acaba ali, não', () => {
    const e = { hoje: '2027-01-26', desejados: [] }
    expect(situacao(e)).toBe('acabando')
    expect(situacao({ ...e, hoje: '2027-01-24' })).toBe('em-dia')
    expect(situacao({ ...e, hoje: '2027-02-10' })).toBe('acabando')
    expect(situacao({ ...e, fim: '2027-01-31' })).toBe('em-dia')
  })
})
