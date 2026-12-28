import { describe, expect, it } from 'vitest'
import { avisoDaAgendaAoApagar, confirma, diaDe, oQueSome, sobreAAgenda, sobreOBaralho, sobreOEdital } from '../src/telas/textos-da-privacidade'

describe('apagar meus dados (SPEC 6.29)', () => {
  it('só APAGAR acende o botão', () => {
    for (const s of ['APAGAR', 'apagar', ' Apagar ']) expect(confirma(s)).toBe(true)
    for (const s of ['', 'APAGA', 'APAGAR TUDO', 'SIM']) expect(confirma(s)).toBe(false)
  })

  it('bloqueada e quem administra leem o que fica', () => {
    expect(oQueSome.bloqueada.fica).toBe('O seu nome, o seu e-mail e o bloqueio. Apagar os registros não libera o acesso.')
    expect(oQueSome.admin.fica).toBe('O seu login e a administração do app. As outras pessoas não são afetadas.')
    expect(oQueSome.comum.fica).toBeNull()
  })

  it('só quem perde o cadastro lê que ele some, e como voltar', () => {
    expect(oQueSome.comum.some).toHaveLength(3)
    for (const quem of ['comum', 'bloqueada', 'admin'] as const) expect(oQueSome[quem].some.join()).toContain('também para os colegas')
    expect(oQueSome.comum.nota).toContain('espera a liberação')
    for (const quem of ['bloqueada', 'admin'] as const) {
      expect(oQueSome[quem].some.join()).not.toContain('cadastro')
      expect(oQueSome[quem].nota).toBeNull()
    }
  })

  it('com a agenda ligada, avisa que ela não some (SPEC 6.32)', () => {
    for (const s of ['em-dia', 'mudou', 'acabando', 'perdeu-a-hora'] as const) {
      expect(avisoDaAgendaAoApagar(s)).toEqual({
        titulo: 'A agenda DelogoCon continua no seu Google',
        texto: 'Para excluí-la, use Desligar antes, em Configurações. Se você ligou a agenda em outro concurso, desligue lá também.'
      })
    }
    for (const s of ['desligada', 'sem-hora', null] as const) expect(avisoDaAgendaAoApagar(s)).toBeNull()
  })

  it('o que o app guarda da agenda, e o que não grava', () => {
    expect(sobreAAgenda).toContain('não vê os seus outros compromissos')
    expect(sobreAAgenda).toContain('vale cerca de 1 hora e não é gravada')
  })

  it('o edital vai para o Google, que pode usá-lo e mostrá-lo a revisores (SPEC 6.34)', () => {
    expect(sobreOEdital).toContain('vai para o Gemini, do Google')
    expect(sobreOEdital).toContain('melhorar os produtos dele e mostrá-lo a revisores')
    expect(sobreOEdital).toContain('Envie só o edital')
  })

  it('o baralho do Anki sai junto, e só quem importou o lê no app (SPEC 6.36)', () => {
    for (const quem of ['comum', 'bloqueada', 'admin'] as const) expect(oQueSome[quem].some.join()).toContain('os baralhos que você importou')
    expect(sobreOBaralho).toContain('Ninguém mais os lê dentro do app')
    expect(sobreOBaralho).toContain('Nada dele vai para IA')
  })

  it('o dia é o de São Paulo', () => {
    expect(diaDe('2026-12-23T01:30:00.000Z')).toBe('22/12/2026')
  })
})
