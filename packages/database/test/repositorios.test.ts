import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from '../../../data/perfis/pf-agente/edital.json'
import {
  abrirBanco,
  aplicarSeed,
  excluirSimulado,
  fazerBackup,
  importarCardsIA,
  listarCards,
  gerarMetaSemanal,
  lancarSimulado,
  lerConfig,
  lerDisponibilidade,
  lerSemana,
  listarDisciplinas,
  listarSimulados,
  migracoesPendentes,
  migrar,
  precisaBackup,
  registrarBateria,
  registrarTempo,
  resumoBriefing,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  ultimaDisciplina,
  type Banco,
  type Edital
} from '../src/index'
import { idDoTopico } from '@pf/core-engine'

let b: Banco
beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
})
afterEach(() => b.fechar())

const AGORA = '2026-12-14T13:00:00.000Z' // segunda, 10:00 em São Paulo

describe('migrações e seed', () => {
  it('aplica as migrações uma vez só', () => {
    expect(migracoesPendentes(b.raw)).toEqual([])
    expect(migrar(b.raw)).toEqual([])
  })
  it('semeia blocos, as 10 disciplinas e a configuração padrão', async () => {
    const d = await listarDisciplinas(b)
    expect(d).toHaveLength(10)
    expect(d[0]).toMatchObject({ id: 'portugues', bloco: 'I', nivelDeclarado: null })
    const cfg = await lerConfig(b)
    expect(cfg.regua).toBe(0.6)
    expect(cfg.itensProva).toBe(120)
    expect(cfg.onboardingConcluido).toBe(false)
  })
  it('o seed é idempotente e não apaga os níveis', async () => {
    await salvarNiveis(b, { portugues: 3 })
    await aplicarSeed(b, edital as Edital)
    expect((await listarDisciplinas(b))[0]!.nivelEfetivo).toBe(3)
  })
  it('o edital real tem tópicos com id único, em disciplinas que existem, e o seed grava todos', async () => {
    const e = edital as Edital
    const disc = new Set(e.disciplinas.map((d) => d.id))
    expect(e.topicos.length).toBeGreaterThan(0)
    expect(new Set(e.topicos.map((t) => t.id)).size).toBe(e.topicos.length)
    for (const t of e.topicos) expect(disc.has(t.disciplina), t.id).toBe(true)
    const n = (b.raw.prepare('select count(*) as n from topics').get() as { n: number }).n
    expect(n).toBe(e.topicos.length)
  })
  it('com o edital real, a semana sai com tópicos e sem disciplina de peso zero', async () => {
    await salvarNiveis(b, Object.fromEntries((edital as Edital).disciplinas.map((d) => [d.id, 2])))
    await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
    await salvarConfig(b, { onboardingConcluido: true, inicioUso: '2026-12-14' })
    await gerarMetaSemanal(b, AGORA)
    const s = await lerSemana(b, AGORA)
    const blocos = [...s.itens, ...s.bandeja].filter((i) => i.kind === 'activity')
    expect(blocos.length).toBeGreaterThan(0)
    expect(blocos.every((i) => i.topicoId !== null)).toBe(true)
    const pesoZero = (edital as Edital).disciplinas.filter((d) => d.itensEstimados === 0).map((d) => d.id)
    expect(blocos.some((i) => pesoZero.includes(i.disciplinaId!))).toBe(false)
  })
  it('o seed tira os tópicos que saíram do edital, menos os que já têm registro', async () => {
    const e = edital as Edital
    const comSessao = e.topicos[0]!
    await registrarBateria(
      b,
      { disciplinaId: comSessao.disciplina, topicoId: comSessao.id, certas: 5, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 0, esquecimento: 0, confusao_conceitual: 0, interpretacao: 0, falta_atencao: 0, falta_tempo: 0 }, duracaoMin: 10, source: 'manual' },
      AGORA
    )
    await aplicarSeed(b, { ...e, topicos: e.topicos.slice(2) })
    const ids = (b.raw.prepare('select id from topics').all() as { id: string }[]).map((x) => x.id)
    expect(ids).toContain(comSessao.id)
    expect(ids).not.toContain(e.topicos[1]!.id)
    expect(ids.length).toBe(e.topicos.length - 1)
  })
  it('itens estimados de cada bloco somam os itens do bloco', () => {
    const e = edital as Edital
    for (const bl of e.blocos) {
      const soma = e.disciplinas.filter((d) => d.bloco === bl.id).reduce((a, d) => a + d.itensEstimados, 0)
      expect(soma, `bloco ${bl.id}`).toBe(bl.itens)
    }
  })
})

describe('onboarding', () => {
  it('grava níveis e disponibilidade', async () => {
    await salvarNiveis(b, { portugues: 2, informatica: 4 })
    await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
    expect(await lerDisponibilidade(b)).toEqual([150, 150, 150, 150, 150, 270, 180])
    const d = await listarDisciplinas(b)
    expect(d.find((x) => x.id === 'informatica')).toMatchObject({ nivelDeclarado: 4, nivelEfetivo: 4 })
  })
  it('recusa nível fora de 1–4 e configuração desconhecida', async () => {
    await expect(salvarNiveis(b, { portugues: 5 })).rejects.toThrow(/1 a 4/)
    await expect(salvarConfig(b, { inventada: 1 } as never)).rejects.toThrow(/desconhecida/)
  })
})

describe('4.3 registro de bateria', () => {
  const base = { disciplinaId: 'portugues', revisouAntes: true, gabarito: 'ao_final' as const, duracaoMin: 40 }

  it('EX-01 gravado com as causas e o resultado da calculadora', async () => {
    const r = await registrarBateria(b, { ...base, certas: 14, erradas: 4, brancos: 2, causas: { desconhecimento: 2, falta_atencao: 2 } }, AGORA)
    expect(r.resultado.L).toBe(10)
    const causas = b.raw.prepare('select cause, count from session_error_causes where session_id = ? order by cause').all(r.id)
    expect(causas).toEqual([
      { cause: 'desconhecimento', count: 2 },
      { cause: 'falta_atencao', count: 2 }
    ])
    expect(await ultimaDisciplina(b)).toBe('portugues')
  })

  it('recusa quando a soma das causas difere das erradas e não grava nada', async () => {
    await expect(registrarBateria(b, { ...base, certas: 14, erradas: 4, brancos: 2, causas: { desconhecimento: 3 } }, AGORA)).rejects.toThrow(/soma das causas está em 3/)
    expect(b.raw.prepare('select count(*) as n from study_sessions').get()).toEqual({ n: 0 })
  })

  it('o dia de estudo segue o fuso de São Paulo', async () => {
    await registrarBateria(b, { ...base, certas: 5, erradas: 0, brancos: 0, causas: {}, iniciadaEm: '2026-12-15T02:00:00.000Z' }, '2026-12-15T02:40:00.000Z')
    expect(b.raw.prepare('select dia_estudo from study_sessions').get()).toEqual({ dia_estudo: '2026-12-14' })
  })
})

describe('6.8 lançamento de simulado', () => {
  const placar = [
    ['portugues', 10, 3, 2],
    ['direito-administrativo', 5, 2, 1],
    ['direito-constitucional', 5, 1, 2],
    ['direito-penal', 4, 2, 2],
    ['legislacao-especial', 3, 1, 1],
    ['direitos-humanos', 2, 1, 1],
    ['rlm', 4, 1, 1],
    ['estatistica', 5, 1, 0],
    ['informatica', 18, 10, 8],
    ['contabilidade', 10, 6, 8]
  ] as const
  const linhas = placar.map(([disciplinaId, certas, erradas, brancos]) => ({ disciplinaId, certas, erradas, brancos }))

  it('EX-19 grava um simulado e uma sessão por disciplina, com a duração dividida', async () => {
    const r = await lancarSimulado(b, { titulo: 'Simulado PF 03', data: '2026-12-13', duracaoMin: 270, linhas }, AGORA)
    expect(r.resultado.total.L).toBe(38)
    const sessoes = b.raw.prepare("select source, reviewed_before, dia_estudo, duration_min from study_sessions where simulado_id = ?").all(r.id) as { duration_min: number }[]
    expect(sessoes).toHaveLength(10)
    expect(sessoes.reduce((a, s) => a + s.duration_min, 0)).toBe(270)
    expect(sessoes[0]).toMatchObject({ source: 'simulado', reviewed_before: 0, dia_estudo: '2026-12-13' })
    expect(await listarSimulados(b)).toEqual([expect.objectContaining({ titulo: 'Simulado PF 03', N: 120, L: 38 })])
  })

  it('recusa bloco acima do limite e não grava', async () => {
    const demais = linhas.map((l) => (l.disciplinaId === 'portugues' ? { ...l, brancos: 3 } : l))
    await expect(lancarSimulado(b, { titulo: 'X', data: '2026-12-13', linhas: demais }, AGORA)).rejects.toThrow(/Bloco I tem 61/)
    expect(await listarSimulados(b)).toEqual([])
  })

  it('excluir o simulado apaga as sessões dele', async () => {
    const r = await lancarSimulado(b, { titulo: 'X', data: '2026-12-13', linhas }, AGORA)
    await excluirSimulado(b, r.id, AGORA)
    expect(b.raw.prepare('select count(*) as n from study_sessions').get()).toEqual({ n: 0 })
  })
})

describe('Briefing básico', () => {
  it('soma minutos de hoje e da semana, sequência e nota projetada', async () => {
    await salvarDisponibilidade(b, [150, 150, 150, 150, 150, 270, 180])
    await registrarTempo(b, { disciplinaId: 'informatica', duracaoMin: 60, iniciadaEm: '2026-12-13T12:00:00.000Z' }, AGORA) // domingo
    await registrarTempo(b, { disciplinaId: 'informatica', duracaoMin: 45, iniciadaEm: '2026-12-12T12:00:00.000Z' }, AGORA) // sábado
    await registrarBateria(b, { disciplinaId: 'portugues', certas: 14, erradas: 4, brancos: 2, revisouAntes: true, gabarito: 'ao_final', causas: { esquecimento: 4 }, duracaoMin: 50, iniciadaEm: '2026-12-14T11:00:00.000Z' }, AGORA)

    const r = await resumoBriefing(b, AGORA)
    expect(r.hoje).toBe('2026-12-14')
    expect(r.minutosHoje).toBe(50)
    expect(r.minutosSemana).toBe(110) // o domingo já é desta semana
    expect(r.metaSemanaMin).toBe(1200)
    expect(r.sequencia).toBe(3)
    expect(r.projecao.porBloco.find((x) => x.id === 'I')!.AL).toBeCloseTo(0.5, 10)
    expect(r.projecao.total).toBeCloseTo(30, 10)
    expect(r.projecao.completa).toBe(false)
    expect(r.sessoesHoje).toHaveLength(1)
  })

  it('bloco sem dados nos últimos 28 dias usa a última janela e marca dado antigo', async () => {
    await registrarBateria(b, { disciplinaId: 'contabilidade', certas: 6, erradas: 2, brancos: 2, revisouAntes: false, gabarito: 'ao_final', causas: { desconhecimento: 2 }, duracaoMin: 30, iniciadaEm: '2026-10-01T12:00:00.000Z' }, '2026-10-01T13:00:00.000Z')
    const r = await resumoBriefing(b, AGORA)
    expect(r.projecao.porBloco.find((x) => x.id === 'III')).toMatchObject({ antigo: true, projetada: expect.closeTo(9.6, 10) })
  })
})

describe('11 backup', () => {
  it('precisa de backup quando o último tem 24 h ou mais', () => {
    expect(precisaBackup('', AGORA)).toBe(true)
    expect(precisaBackup('2026-12-13T14:00:00.000Z', AGORA)).toBe(false)
    expect(precisaBackup('2026-12-13T13:00:00.000Z', AGORA)).toBe(true)
  })
  it('VACUUM INTO na pasta e mantém só os 14 mais recentes', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'pf-backup-'))
    for (let d = 1; d <= 15; d++) writeFileSync(join(pasta, `pf-mentor-2026-11-${String(d).padStart(2, '0')}.db`), '')
    writeFileSync(join(pasta, 'outro-arquivo.txt'), '')
    const r = fazerBackup(b.raw, pasta, '2026-12-14')
    expect(r.arquivo.endsWith('pf-mentor-2026-12-14.db')).toBe(true)
    expect(r.removidos).toEqual(['pf-mentor-2026-11-02.db', 'pf-mentor-2026-11-01.db'])
    const r2 = fazerBackup(b.raw, pasta, '2026-12-14')
    expect(r2.arquivo.endsWith('pf-mentor-2026-12-14-2.db')).toBe(true)
    expect(readdirSync(pasta)).toContain('outro-arquivo.txt')
  })
})

describe('cards da IA em arquivo (6.9)', () => {
  const e = edital as Edital
  const arquivo = (cards: object[], extra: object = {}) => JSON.stringify({ disciplina: 'informatica', fonte: 'Dossiê de Informática', cards, ...extra })
  const c1 = { tipo: 'cebraspe', frente: 'A chave estrangeira não aceita nulo.', gabarito: 'E', pegadinha: 'Só a primária.', pagina: 2, topico: '9.4 e 21.1' }
  const c2 = { tipo: 'pergunta_resposta', frente: 'O que é DORA?', verso: 'Discover, Offer, Request, Acknowledge.', pagina: 3, topico: '99.9' }

  it('entram como rascunho, com fonte e tópico do edital; tópico desconhecido vira aviso e o card fica sem tópico', async () => {
    const r = await importarCardsIA(b, { arquivo: 'IA/info.json', texto: arquivo([c1, c2]) }, AGORA)
    expect(r).toMatchObject({ disciplinaId: 'informatica', novos: 2, repetidos: 0, erros: [] })
    expect(r.avisos).toEqual(['Card 2: o tópico "99.9" não existe no edital; o card ficou sem tópico.'])
    const lista = await listarCards(b, { status: 'rascunho' })
    expect(lista).toHaveLength(2)
    expect(lista[0]).toMatchObject({ criadoPor: 'ia', status: 'rascunho', fonteTexto: 'Dossiê de Informática, p. 2', topicoId: 'informatica-9-4-e-21-1', gabarito: 'E', origem: 'IA/info.json' })
    expect(lista[1]!.topicoId).toBeNull()
    expect(await listarCards(b, { status: 'ativo' })).toHaveLength(0)
  })
  it('importar de novo não duplica, e erros de um card não barram os outros', async () => {
    await importarCardsIA(b, { arquivo: 'a.json', texto: arquivo([c1]) }, AGORA)
    const r = await importarCardsIA(b, { arquivo: 'a.json', texto: arquivo([c1, c2, { ...c2, frente: 'Sem gabarito', tipo: 'cebraspe' }]) }, AGORA)
    expect(r.novos).toBe(1)
    expect(r.repetidos).toBe(1)
    expect(r.erros).toHaveLength(1)
    expect(r.erros[0]).toMatch(/^Card 3: /)
  })
  it('disciplina que não existe recusa o arquivo', async () => {
    await expect(importarCardsIA(b, { arquivo: 'x.json', texto: arquivo([c1], { disciplina: 'tarot' }) }, AGORA)).rejects.toThrow(/disciplina/i)
  })
  it('os ids dos tópicos do edital seguem a regra de idDoTopico', () => {
    for (const t of e.topicos) expect(t.id, t.numero).toBe(idDoTopico(t.disciplina, t.numero!))
  })
})
