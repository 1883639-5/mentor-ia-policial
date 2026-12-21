import { describe, expect, it } from 'vitest'
import {
  ARENA,
  novoCartao,
  revisarCartao,
  notaDaResposta,
  filaDoDia,
  lerCsvFlashcards,
  disciplinaDaPasta,
  chaveDoCard,
  validarCard,
  previsaoCartao,
  lerCardsIA,
  idDoTopico
} from '../src/index'

const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo
const D = 86_400_000
const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / D)

// SPEC 6.9 — Arena (FSRS)
describe('6.9 Arena: agendamento FSRS', () => {
  it('parâmetros: retenção 0,90, intervalo máximo 180 dias, 20 novos por dia', () => {
    expect(ARENA).toEqual({ retencao: 0.9, intervaloMaxDias: 180, novosPorDia: 20 })
  })

  it('card novo vence na hora; o due bate com o snapshot do ts-fsrs', async () => {
    const c = await novoCartao('card-1', AGORA)
    expect(c.dueAt).toBe(AGORA)
    expect((await revisarCartao(c.fsrsJson, 1, AGORA)).dueAt).toBe('2026-12-14T13:01:00.000Z')
    expect((await revisarCartao(c.fsrsJson, 3, AGORA)).dueAt).toBe('2026-12-17T13:00:00.000Z') // fuzz semeado pelo id do card
    expect((await revisarCartao(c.fsrsJson, 4, AGORA)).dueAt).toBe('2027-02-02T13:00:00.000Z')
  })

  it('o estado sobrevive à gravação em JSON e o intervalo nunca passa de 180 dias', async () => {
    let { fsrsJson, dueAt } = await novoCartao('card-2', AGORA)
    let antes = AGORA
    for (let i = 0; i < 8; i++) {
      const r = await revisarCartao(fsrsJson, 4, dueAt)
      expect(dias(dueAt, r.dueAt)).toBeLessThanOrEqual(180)
      antes = dueAt
      ;({ fsrsJson, dueAt } = r)
    }
    expect(Date.parse(dueAt)).toBeGreaterThan(Date.parse(antes))
  })
})

describe('6.9 Arena: nota da resposta', () => {
  it('Cebraspe: errou o gabarito → Again (1), sem escolher', () => {
    expect(notaDaResposta({ tipo: 'cebraspe', gabarito: 'C', resposta: 'E' })).toBe(1)
  })
  it('Cebraspe: acertou → a confiança escolhida (Com dúvida 2, Certeza 3, Fácil 4)', () => {
    expect(notaDaResposta({ tipo: 'cebraspe', gabarito: 'E', resposta: 'E', confianca: 2 })).toBe(2)
    expect(notaDaResposta({ tipo: 'cebraspe', gabarito: 'E', resposta: 'E', confianca: 4 })).toBe(4)
    expect(() => notaDaResposta({ tipo: 'cebraspe', gabarito: 'E', resposta: 'E' })).toThrow('confiança')
  })
  it('pergunta e resposta: Errei 1 … Fácil 4', () => {
    expect(notaDaResposta({ tipo: 'pergunta_resposta', confianca: 1 })).toBe(1)
    expect(notaDaResposta({ tipo: 'pergunta_resposta', confianca: 3 })).toBe(3)
  })
})

describe('6.9 Arena: fila do dia', () => {
  const card = (id: string, dueAt: string, novo = false, criadoEm = '2026-12-01T00:00:00.000Z') => ({ id, dueAt, novo, criadoEm })

  it('entram os que vencem até o fim do dia em São Paulo; revisões antes dos novos', () => {
    const fila = filaDoDia(
      [
        card('amanha', '2026-12-15T03:00:00.000Z'), // 15/12 00:00 em SP
        card('hoje-noite', '2026-12-15T02:59:00.000Z'),
        card('atrasado', '2026-12-10T12:00:00.000Z'),
        card('novo', '2026-12-14T12:00:00.000Z', true)
      ],
      { agora: AGORA, novosHoje: 0 }
    )
    expect(fila).toEqual(['atrasado', 'hoje-noite', 'novo'])
  })

  it('limite de 20 novos por dia, descontando os já vistos hoje, na ordem de criação', () => {
    const novos = Array.from({ length: 30 }, (_, i) => card(`n${String(i).padStart(2, '0')}`, AGORA, true, `2026-12-01T00:00:${String(i).padStart(2, '0')}.000Z`))
    expect(filaDoDia(novos, { agora: AGORA, novosHoje: 0 })).toHaveLength(20)
    const f = filaDoDia(novos, { agora: AGORA, novosHoje: 15 })
    expect(f).toEqual(['n00', 'n01', 'n02', 'n03', 'n04'])
  })
})

describe('6.9 Arena: importação do CSV pergunta,resposta', () => {
  it('lê campos entre aspas, vírgulas e quebras de linha dentro do campo, BOM e CRLF', () => {
    const csv =
      '﻿O que é UDP?,"Não orientado à conexão, sem confirmação"\r\n' +
      '"Diga ""oi""",Resposta simples\r\n' +
      '"Pergunta, com vírgula","Linha 1\nLinha 2"\r\n' +
      '\r\n'
    expect(lerCsvFlashcards(csv)).toEqual({
      cards: [
        { frente: 'O que é UDP?', verso: 'Não orientado à conexão, sem confirmação' },
        { frente: 'Diga "oi"', verso: 'Resposta simples' },
        { frente: 'Pergunta, com vírgula', verso: 'Linha 1\nLinha 2' }
      ],
      ignoradas: []
    })
  })

  it('pula o cabeçalho pergunta,resposta e aponta as linhas que não têm duas colunas', () => {
    const r = lerCsvFlashcards('pergunta,resposta\nSó uma coluna\nA,B\nX,Y,Z\n,vazia\n')
    expect(r.cards).toEqual([{ frente: 'A', verso: 'B' }])
    expect(r.ignoradas).toEqual([2, 4, 5])
  })

  it('a disciplina vem da pasta, sem depender de acento ou caixa', () => {
    const ds = [
      { id: 'informatica', nome: 'Informática', pasta: 'INFORMÁTICA' },
      { id: 'portugues', nome: 'Português', pasta: 'PORTUGUES' }
    ]
    expect(disciplinaDaPasta('INFORMATICA', ds)).toBe('informatica')
    expect(disciplinaDaPasta('Português', ds)).toBe('portugues')
    expect(disciplinaDaPasta('Flashcards', ds)).toBeNull()
  })

  it('a chave do card ignora caixa e espaços, para não importar duas vezes', () => {
    expect(chaveDoCard('  O que é  UDP? ')).toBe(chaveDoCard('o que é udp?'))
  })
})

describe('6.9 Arena: validação do card', () => {
  it('card da IA sem fonte é recusado', () => {
    expect(validarCard({ tipo: 'cebraspe', frente: 'A PF é órgão da União.', gabarito: 'C', criadoPor: 'ia' })).toEqual({
      ok: false,
      erro: 'Card da IA precisa de fonte (documento e página, ou trecho).'
    })
    expect(validarCard({ tipo: 'cebraspe', frente: 'A PF é órgão da União.', gabarito: 'C', criadoPor: 'ia', fonteTexto: 'CF, art. 144' }).ok).toBe(true)
  })
  it('Cebraspe exige gabarito C ou E; pergunta e resposta exige verso', () => {
    expect(validarCard({ tipo: 'cebraspe', frente: 'Afirmativa', criadoPor: 'manual' }).ok).toBe(false)
    expect(validarCard({ tipo: 'pergunta_resposta', frente: 'Pergunta', criadoPor: 'manual' }).ok).toBe(false)
    expect(validarCard({ tipo: 'pergunta_resposta', frente: 'Pergunta', verso: 'Resposta', criadoPor: 'importado' }).ok).toBe(true)
  })
})

describe('6.9 Arena: quando o card volta em cada nota', () => {
  it('a previsão é igual ao que a resposta vai gravar', async () => {
    const c = await novoCartao('card-prev', AGORA)
    const p = await previsaoCartao(c.fsrsJson, AGORA)
    for (const nota of [1, 2, 3, 4] as const) expect(p[nota]).toBe((await revisarCartao(c.fsrsJson, nota, AGORA)).dueAt)
  })
})

describe('6.9 cards da IA em arquivo JSON', () => {
  const arquivo = (cards: unknown[], extra: object = {}) => JSON.stringify({ disciplina: 'informatica', fonte: 'Apostila de Informática', cards, ...extra })
  const ce = { tipo: 'cebraspe', frente: 'A chave estrangeira não aceita valor nulo.', gabarito: 'E', pegadinha: 'Quem não aceita nulo é a chave primária.', fundamento: 'Integridade referencial.', pagina: 2, topico: '9.4 e 21.1' }

  it('lê os cards e monta a fonte com documento e página', () => {
    const r = lerCardsIA(arquivo([ce, { tipo: 'pergunta_resposta', frente: 'O que é DORA?', verso: 'Discover, Offer, Request, Acknowledge.', pagina: 3 }]))
    expect(r.disciplinaId).toBe('informatica')
    expect(r.erros).toEqual([])
    expect(r.cards).toHaveLength(2)
    expect(r.cards[0]).toMatchObject({ tipo: 'cebraspe', gabarito: 'E', criadoPor: 'ia', fonteTexto: 'Apostila de Informática, p. 2', topico: '9.4 e 21.1' })
    expect(r.cards[1]).toMatchObject({ tipo: 'pergunta_resposta', verso: 'Discover, Offer, Request, Acknowledge.', fonteTexto: 'Apostila de Informática, p. 3' })
  })
  it('card sem fonte, sem gabarito ou de tipo desconhecido vira erro com o número do card; os outros seguem', () => {
    const sem = { ...ce, frente: 'Outra afirmativa.' }
    const r = lerCardsIA(JSON.stringify({ disciplina: 'informatica', cards: [sem, { ...ce, gabarito: undefined }, { ...ce, tipo: 'lacuna' }, { ...ce, fonte: 'Dossiê, p. 5' }] }))
    expect(r.cards).toHaveLength(1)
    expect(r.erros).toHaveLength(3)
    expect(r.erros[0]).toMatch(/^Card 1: .*fonte/)
    expect(r.erros[1]).toMatch(/^Card 2: .*gabarito/i)
    expect(r.erros[2]).toMatch(/^Card 3: .*tipo/i)
  })
  it('JSON inválido ou sem disciplina é recusado inteiro', () => {
    expect(() => lerCardsIA('{ não é json')).toThrow(/JSON/)
    expect(() => lerCardsIA(JSON.stringify({ cards: [] }))).toThrow(/disciplina/)
    expect(() => lerCardsIA(JSON.stringify({ disciplina: 'informatica' }))).toThrow(/cards/)
  })
  it('o id do tópico é a disciplina mais o número do edital sem pontuação', () => {
    expect(idDoTopico('informatica', '9.4 e 21.1')).toBe('informatica-9-4-e-21-1')
    expect(idDoTopico('direito-penal', '8.1')).toBe('direito-penal-8-1')
    expect(idDoTopico('legislacao-especial', 's/n 3')).toBe('legislacao-especial-s-n-3')
  })
})
