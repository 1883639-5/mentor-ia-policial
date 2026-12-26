// SPEC 6.32 — o que o quadro Google Agenda e a faixa do Cronograma dizem (desenho, seções 6 e 8; prévia agenda).
import { describe, expect, it } from 'vitest'
import type { EstadoDaAgenda, FalhaDaAgenda } from '../src/shared/canais'
import { avisoDaAgenda, CORES_DO_GOOGLE, erroDaJanela } from '../src/renderer/src/agenda-textos'

const AGORA = '2027-01-04T18:00:00.000Z' // 15:00 em São Paulo
const estado = (m: Partial<EstadoDaAgenda> = {}): EstadoDaAgenda => ({
  situacao: 'em-dia',
  opcoes: { cor: null, lembrete: 10, arena: true, revisoes: true },
  nome: 'DelogoCon · PF',
  semHorario: 0,
  enviado: { em: '2027-01-04T17:20:00.000Z', ate: '2027-01-31' },
  aRetirar: true,
  andamento: null,
  falha: null,
  ...m
})
const falha = (tipo: FalhaDaAgenda, faltam: number | null = null, total: number | null = null): Partial<EstadoDaAgenda> => ({ situacao: 'mudou', falha: { tipo, faltam, total } })
const config = (m: Partial<EstadoDaAgenda> = {}) => avisoDaAgenda(estado(m), 'config', AGORA)
const cronograma = (m: Partial<EstadoDaAgenda> = {}) => avisoDaAgenda(estado(m), 'cronograma', AGORA)

describe('quadro em Configurações', () => {
  it('em dia', () => {
    expect(config()).toEqual({ tom: 'neutro', titulo: 'Agenda em dia', texto: 'Atualizada hoje às 14:20, com os blocos até 31/1.', botao: 'Atualizar agenda' })
    expect(config({ enviado: { em: '2027-01-03T17:20:00.000Z', ate: '2027-01-31' } })?.texto).toBe('Atualizada ontem às 14:20, com os blocos até 31/1.')
    expect(config({ enviado: { em: '2026-12-21T17:20:00.000Z', ate: '2027-01-18' } })?.texto).toBe('Atualizada em 21/12 às 14:20, com os blocos até 18/1.')
  })
  it('conta os blocos que ficaram sem horário', () => {
    expect(config({ semHorario: 1 })?.texto).toBe('Atualizada hoje às 14:20, com os blocos até 31/1. 1 bloco ficou sem horário e não foi enviado.')
    expect(config({ semHorario: 3 })?.texto).toContain(' 3 blocos ficaram sem horário e não foram enviados.')
  })
  it('enviando', () => {
    expect(config({ andamento: { feitos: 34, total: 96 } })).toEqual({ tom: 'neutro', titulo: 'Enviando 34 de 96', texto: 'Deixe o app aberto até terminar.', botao: null })
  })
  it('o cronograma mudou', () => {
    expect(config({ situacao: 'mudou' })).toEqual({ tom: 'atencao', titulo: 'O cronograma mudou', texto: 'A agenda do Google está com os horários antigos.', botao: 'Atualizar agenda' })
  })
  it('o primeiro envio não terminou, e o app foi fechado', () => {
    expect(config({ situacao: 'mudou', enviado: null })).toEqual({ tom: 'atencao', titulo: 'A agenda ficou incompleta', texto: 'O envio não chegou ao fim.', botao: 'Continuar' })
  })
  it('perto do fim do que foi enviado', () => {
    expect(config({ situacao: 'acabando', enviado: { em: AGORA, ate: '2027-01-03' } })).toEqual({ tom: 'atencao', titulo: 'A agenda vai só até 3/1', texto: 'Atualize para continuar.', botao: 'Atualizar agenda' })
  })
  it('os blocos perderam a hora', () => {
    expect(config({ situacao: 'perdeu-a-hora' })).toEqual({
      tom: 'atencao', titulo: 'Os blocos não têm mais hora', texto: 'Os horários fixos estão desligados. Os eventos já enviados continuam no Google.', botao: 'Retirar da agenda'
    })
    expect(config({ situacao: 'perdeu-a-hora', aRetirar: false })).toEqual({ tom: 'neutro', titulo: 'Os blocos não têm mais hora', texto: 'Os horários fixos estão desligados. Não há mais o que atualizar no Google.', botao: null })
  })
  it('sem horários fixos ou desligada, o quadro fala por si', () => {
    expect(config({ situacao: 'sem-hora' })).toBeNull()
    expect(config({ situacao: 'desligada' })).toBeNull()
  })
})

describe('quando algo dá errado', () => {
  it.each<[FalhaDaAgenda, string, string, string]>([
    ['janela-fechada', 'Nada foi enviado', 'A janela do Google foi fechada.', 'Tentar de novo'],
    ['janela-bloqueada', 'O navegador bloqueou a janela do Google', 'Libere as janelas deste site e tente de novo.', 'Tentar de novo'],
    ['outra-conta', 'Nada foi enviado', 'Use a mesma conta com que você entrou no DelogoCon.', 'Tentar de novo'],
    ['permissao', 'Falta a permissão da agenda', 'Na janela do Google, marque a opção da agenda.', 'Tentar de novo'],
    ['excluida', 'A agenda DelogoCon não está mais no seu Google', 'Ela foi excluída por lá.', 'Criar de novo'],
    ['sem-internet', 'Nada foi enviado', 'Você está sem internet.', 'Tentar de novo'],
    ['devagar', 'Nada foi enviado', 'O Google não respondeu como devia. Tente daqui a pouco.', 'Tentar de novo'],
    ['outra', 'Nada foi enviado', 'O Google não respondeu como devia. Tente daqui a pouco.', 'Tentar de novo']
  ])('%s', (tipo, titulo, texto, botao) => {
    expect(config(falha(tipo))).toEqual({ tom: 'erro', titulo, texto, botao })
  })
  it('caiu no meio', () => {
    expect(config(falha('sem-internet', 62, 96))).toEqual({ tom: 'erro', titulo: 'Faltaram 62 de 96', texto: 'A internet caiu. O que já foi está certo.', botao: 'Continuar' })
    expect(config(falha('devagar', 62, 96))).toEqual({ tom: 'erro', titulo: 'Faltaram 62 de 96', texto: 'O que já foi está certo.', botao: 'Continuar' })
    expect(config(falha('sem-internet', 1, 96))?.titulo).toBe('Faltou 1 de 96')
  })
  it('excluída no Google no meio do envio: nada do que foi está certo', () => {
    expect(config(falha('excluida', 62, 96))?.titulo).toBe('A agenda DelogoCon não está mais no seu Google')
  })
  it('a falha ao ligar aparece mesmo com a agenda desligada', () => {
    expect(config({ ...falha('janela-fechada'), situacao: 'desligada' })?.texto).toBe('A janela do Google foi fechada.')
  })
  it('enviando de novo, a falha de antes não aparece', () => {
    expect(config({ ...falha('sem-internet', 62, 96), andamento: { feitos: 0, total: 62 } })?.titulo).toBe('Enviando 0 de 62')
  })
  it('nas janelas do app, só o motivo', () => {
    expect(erroDaJanela(estado(falha('janela-fechada')))).toBe('A janela do Google foi fechada.')
    expect(erroDaJanela(estado(falha('permissao')))).toBe('Falta a permissão da agenda. Na janela do Google, marque a opção da agenda.')
    expect(erroDaJanela(estado(falha('janela-bloqueada')))).toBe('O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo.')
    expect(erroDaJanela(estado())).toBeNull()
  })
})

describe('faixa no Cronograma', () => {
  it('só aparece com aviso', () => {
    for (const situacao of ['em-dia', 'desligada', 'sem-hora'] as const) {
      expect(cronograma({ situacao })).toBeNull()
      expect(cronograma({ ...falha('janela-fechada'), situacao })).toBeNull()
    }
    expect(cronograma({ situacao: 'perdeu-a-hora', aRetirar: false })).toBeNull()
  })
  it('longe do quadro, diz de que agenda fala', () => {
    expect(cronograma({ situacao: 'mudou' })).toEqual(config({ situacao: 'mudou' }))
    expect(cronograma({ situacao: 'perdeu-a-hora' })).toEqual(config({ situacao: 'perdeu-a-hora' }))
    expect(cronograma({ situacao: 'acabando' })?.titulo).toBe('A agenda do Google vai só até 31/1')
    expect(cronograma({ situacao: 'mudou', enviado: null })?.titulo).toBe('A agenda do Google ficou incompleta')
    expect(cronograma({ andamento: { feitos: 34, total: 96 } })).toEqual({ tom: 'neutro', titulo: 'Atualizando a agenda do Google', texto: '34 de 96', botao: null })
    expect(cronograma(falha('sem-internet', 62, 96))).toEqual({ tom: 'erro', titulo: 'A agenda do Google ficou incompleta', texto: 'Faltaram 62 de 96. A internet caiu.', botao: 'Continuar' })
    expect(cronograma(falha('devagar', 62, 96))?.texto).toBe('Faltaram 62 de 96.')
    expect(cronograma(falha('janela-fechada'))).toEqual({ tom: 'erro', titulo: 'A agenda do Google não foi atualizada', texto: 'A janela do Google foi fechada.', botao: 'Tentar de novo' })
    expect(cronograma(falha('excluida'))?.botao).toBe('Criar de novo')
  })
})

it('as 11 cores de evento do Google, na ordem dele, depois da cor da agenda', () => {
  expect(CORES_DO_GOOGLE.map((c) => c.id)).toEqual([null, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  expect(CORES_DO_GOOGLE.map((c) => c.nome)).toEqual(['Cor da agenda', 'Lavanda', 'Sálvia', 'Uva', 'Flamingo', 'Banana', 'Tangerina', 'Pavão', 'Grafite', 'Mirtilo', 'Manjericão', 'Tomate'])
})
