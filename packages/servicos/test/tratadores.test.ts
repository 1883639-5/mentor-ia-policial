// Os canais comuns ao Windows e à web (plano da versão web, tarefa 3).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Dossie, PacoteTexto, Rico } from '@pf/core-engine'
import { aplicarSeed, criarPlanejamento, gravarBaralho, lerConfig, lerDossieGuardado, listarErros, salvarConfig, salvarDisponibilidade, salvarNiveis, type Banco, type BaralhoVisao, type CardFila, type Edital } from '@pf/database'
import { CANAIS, CANAIS_DO_APP, CANAIS_DO_WINDOWS, type Canal, type Onboarding, type Resposta } from '../src/canais'
import { importarTextos } from '../src/flashcards'
import { criarTratadores, responder, salvarFoto } from '../src/tratadores'
import { bancoDeTeste, EDITAL_DE_TESTE, motorParado } from './apoio'

const AGORA = '2026-12-21T15:00:00.000Z'
const comecoDoUso: Onboarding = { pastaMateriais: '', pastaBackup: '', regua: 0.7, niveis: {}, disponibilidade: [60, 60, 60, 60, 60, 0, 0] }

let b: Banco
beforeEach(async () => {
  b = await bancoDeTeste()
})
afterEach(() => b.fechar())

const criar = (extra: Partial<Parameters<typeof criarTratadores>[0]> = {}) =>
  criarTratadores({ b, motor: motorParado(), medidas: () => [], exigePastaDeBackup: false, concurso: { id: 'conc-x', edital: EDITAL_DE_TESTE }, agora: () => AGORA, ...extra })

describe('canais', () => {
  it('todo canal tem dono', () => {
    const donos = [...Object.keys(criar()), ...CANAIS_DO_WINDOWS, ...CANAIS_DO_APP]
    expect(new Set(donos).size).toBe(donos.length)
    expect([...donos].sort()).toEqual([...Object.values(CANAIS)].sort())
  })

  it('entrada inválida vira erro em português', async () => {
    const r = await responder(() => criar()[CANAIS.erroRegistrar]!({}))
    expect(r).toEqual({ ok: false, erro: expect.stringContaining('inválida') })
    expect(r).toEqual({ ok: false, erro: expect.not.stringContaining('Invalid') })
  })

  it('entrada válida chega ao banco', async () => {
    const t = criar()
    const r = await responder(() => t[CANAIS.erroRegistrar]!({ disciplinaId: 'portugues', motivo: 'chute', enunciado: 'Crase' }))
    expect(r.ok).toBe(true)
    expect((await listarErros(b, {}, AGORA)).itens).toHaveLength(1)
  })

  it('resposta sem valor vira null, para passar pela ponte', async () => {
    expect(await responder(() => undefined)).toEqual({ ok: true, valor: null })
  })

  it('erro lançado antes da primeira espera também vira resposta', async () => {
    const lanca = (): never => {
      throw new Error('Quebrou.')
    }
    expect(await responder(lanca)).toEqual({ ok: false, erro: 'Quebrou.' })
  })
})

describe('começo do uso', () => {
  it('começo do uso exige pasta de backup só no Windows', async () => {
    const windows = criar({ exigePastaDeBackup: true })
    expect(await responder(() => windows[CANAIS.onboardingConcluir]!(comecoDoUso))).toEqual({ ok: false, erro: 'Escolha a pasta de backup.' })
    expect((await lerConfig(b)).onboardingConcluido).toBe(false)

    const r = await responder(() => criar()[CANAIS.onboardingConcluir]!(comecoDoUso))
    expect(r).toMatchObject({ ok: true, valor: { onboardingConcluido: true, inicioUso: '2026-12-21' } })
  })

  it('o backup do Windows roda com o começo do uso já gravado, antes do motor', async () => {
    const motor = motorParado()
    let visto: unknown
    const t = criar({
      motor,
      depoisDoOnboarding: async () => {
        visto = { concluido: (await lerConfig(b)).onboardingConcluido, mudancas: motor.mudancas }
      }
    })
    await t[CANAIS.onboardingConcluir]!(comecoDoUso)
    expect(visto).toEqual({ concluido: true, mudancas: 0 })
    expect(motor.mudancas).toBe(1)
  })
})

describe('dossiê (SPEC 6.26)', () => {
  const edital: Edital = {
    ...EDITAL_DE_TESTE,
    topicos: [
      { id: 'p1', disciplina: 'portugues', titulo: 'Tópico P1' },
      { id: 'i1', disciplina: 'informatica', titulo: 'Tópico I1' }
    ]
  }
  const dossie: Dossie = { formato: 'delogocon-dossie/1', concurso: 'conc-x', editalVersao: edital.versao, topicos: [{ id: 'p1', incidencia: 'alta', documento: 'Dossiê Exemplo' }] }
  const incidencias = () => (b.raw.prepare('select id, incidencia as i from topics where incidencia is not null').all() as { id: string; i: string }[]).map((t) => [t.id, t.i])
  let motor: ReturnType<typeof motorParado>
  const chamar = (canal: 'dossieConferir' | 'dossieGuardar' | 'dossieRetirar', ...args: unknown[]) =>
    responder(() => criar({ motor, concurso: { id: 'conc-x', edital } })[CANAIS[canal]]!(...args))

  beforeEach(async () => {
    motor = motorParado()
    await aplicarSeed(b, edital)
  })

  it('conferir mostra o que muda e não altera nada', async () => {
    const extra = { ...dossie, editalVersao: 'outra', topicos: [...dossie.topicos, { id: 'zz', incidencia: 'baixa', documento: 'D' }] }
    expect(await chamar('dossieConferir', JSON.stringify(extra))).toEqual({
      ok: true,
      valor: {
        ok: true,
        topicos: 1,
        semCorrespondencia: ['zz'],
        editalDiferente: true,
        mudancas: { novos: [{ id: 'p1', titulo: 'Tópico P1', depois: 'Alta · Dossiê Exemplo' }], alterados: [], retirados: [], semMudanca: 0, itens: [] }
      }
    })
    expect(lerDossieGuardado(b)).toBeNull()
    expect(incidencias()).toEqual([])
    expect(motor.mudancas).toBe(0)
  })

  it('conferir compara com o que já está guardado', async () => {
    await chamar('dossieGuardar', JSON.stringify(dossie))
    expect(await chamar('dossieConferir', JSON.stringify(dossie))).toMatchObject({ valor: { mudancas: { novos: [], semMudanca: 1 } } })
  })

  it('conferir devolve os erros do arquivo, sem lançar', async () => {
    expect(await chamar('dossieConferir', 'oi')).toEqual({ ok: true, valor: { ok: false, erros: ['O arquivo não é um JSON válido.'] } })
  })

  it('guardar grava e avisa o motor uma vez; retirar desfaz', async () => {
    expect(await chamar('dossieGuardar', JSON.stringify(dossie))).toEqual({ ok: true, valor: null })
    expect(lerDossieGuardado(b)).toEqual({ dossie, guardadoEm: AGORA })
    expect(incidencias()).toEqual([['p1', 'alta']])
    expect(motor.mudancas).toBe(1)
    expect(await chamar('dossieRetirar')).toEqual({ ok: true, valor: null })
    expect(incidencias()).toEqual([])
    expect(motor.mudancas).toBe(2)
  })

  it('guardar confere de novo: arquivo de outro concurso não muda nada', async () => {
    await chamar('dossieGuardar', JSON.stringify(dossie))
    const r = await chamar('dossieGuardar', JSON.stringify({ ...dossie, concurso: 'conc-y', topicos: [] }))
    expect(r).toEqual({ ok: false, erro: 'Este dossiê é do concurso "conc-y", e o aberto é "conc-x".' })
    expect(incidencias()).toEqual([['p1', 'alta']])
    expect(motor.mudancas).toBe(1)
    expect(await chamar('dossieGuardar', undefined)).toMatchObject({ ok: false })
  })
})

describe('foto do perfil', () => {
  it('foto só aceita JPEG em data URL de até 200 KB', async () => {
    await expect(salvarFoto(b, 'data:image/svg+xml,<svg onload="alert(1)"/>')).rejects.toThrow('imagem')
    await expect(salvarFoto(b, `data:image/jpeg;base64,${'A'.repeat(300_000)}`)).rejects.toThrow('200 KB')
    await expect(salvarFoto(b, 'x'.repeat(300_000))).rejects.toThrow()
    await expect(salvarFoto(b, undefined)).rejects.toThrow()
    expect((await lerConfig(b)).avatar).not.toBe('foto')

    const foto = 'data:image/jpeg;base64,/9j/4AAQ=='
    expect(await salvarFoto(b, foto)).toMatchObject({ avatar: 'foto', fotoAvatar: foto })
  })
})

describe('importação de flashcards', () => {
  it('arquivo que não é CSV nem JSON é recusado, e os outros entram', async () => {
    const texto = 'Crase é fusão, sempre\n'
    const r = await importarTextos(
      b,
      [
        { arquivo: 'anotações.txt', disciplinaId: 'portugues', texto },
        { arquivo: 'crase.CSV', disciplinaId: 'portugues', texto }
      ],
      AGORA
    )
    expect(r[0]).toMatchObject({ arquivo: 'anotações.txt', novos: 0, erros: ['Este arquivo não é CSV nem JSON.'] })
    expect(r[1]).toMatchObject({ arquivo: 'crase.CSV', novos: 1 })
  })

  it('um JSON ruim não impede os outros arquivos', async () => {
    const r = await importarTextos(
      b,
      [
        { arquivo: 'ruim.json', disciplinaId: null, texto: '{ isto não é json' },
        { arquivo: 'crase.csv', disciplinaId: 'portugues', texto: 'pergunta,resposta\nO que é crase?,Fusão de a com a\n' }
      ],
      AGORA
    )
    expect(r).toHaveLength(2)
    expect(r[0]!.arquivo).toBe('ruim.json')
    expect(r[0]!.erros!.length).toBeGreaterThan(0)
    expect(r[1]).toMatchObject({ arquivo: 'crase.csv', disciplinaId: 'portugues', novos: 1 })
  })
})

describe('revisões marcadas nos canais', () => {
  it('o registro marca, a duração é conferida e os canais novos respondem', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    const tempo = { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: '2026-12-21T13:00:00.000Z' }
    const r = await responder(() => t[CANAIS.tempoRegistrar]!({ ...tempo, revisoes: { datas: ['2026-12-22'], minutos: 20 } }))
    expect(r.ok).toBe(true)
    expect(motor.mudancas).toBe(1)
    expect(await responder(() => t[CANAIS.revisoesDoAssunto]!('portugues', null))).toEqual({ ok: true, valor: ['2026-12-22'] })
    const errada = await responder(() => t[CANAIS.tempoRegistrar]!({ ...tempo, revisoes: { datas: ['2026-12-23'], minutos: 25 } }))
    expect(errada).toEqual({ ok: false, erro: 'A revisão dura 5, 10, 15 ou 20 min.' })
    const sessaoId = r.ok ? (r.valor as { id: string }).id : ''
    expect(await responder(() => t[CANAIS.revisoesMarcar]!({ sessaoId, pedido: { datas: ['2026-12-28'], minutos: 10 } }))).toEqual({ ok: true, valor: { marcadas: 1 } })
    expect(motor.mudancas).toBe(2)
  })

  it('o registro sem revisão continua sem avisar o motor, e a bateria e o bloco aceitam o pedido', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    await responder(() => t[CANAIS.tempoRegistrar]!({ disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: '2026-12-21T13:00:00.000Z' }))
    expect(motor.mudancas).toBe(0)
    const bateria = { disciplinaId: 'portugues', certas: 8, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 20, revisoes: { datas: ['2026-12-22'], minutos: 5 } }
    expect((await responder(() => t[CANAIS.bateriaRegistrar]!(bateria))).ok).toBe(true)
    expect(await responder(() => t[CANAIS.revisoesDoAssunto]!('portugues', null))).toEqual({ ok: true, valor: ['2026-12-22'] })
  })
})

describe('horários fixos (SPEC 6.31)', () => {
  // segunda, 21/12/2026, 12:00 em Brasília
  const DIA = [[1140, 1260]]
  const tempo = (faixas: unknown = Array(7).fill(DIA)) => ({ ativo: true, faixas, minutos: Array(7).fill(0) })

  it('salva, avisa o motor e devolve o que ficou gravado', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    expect(await responder(() => t[CANAIS.tempoSalvar]!(tempo()))).toEqual({ ok: true, valor: { semHorario: 0 } })
    expect(motor.mudancas).toBe(1)
    expect(await responder(() => t[CANAIS.tempoLer]!())).toEqual({ ok: true, valor: { ...tempo(), minutos: Array(7).fill(120) } })
  })

  it('recusa 6 dias, mais de 4 faixas, minuto fora do dia e campo a mais, sem gravar', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    const ruins = [tempo(Array(6).fill(DIA)), tempo([Array(5).fill([360, 390]), ...Array(6).fill([])]), tempo(Array(7).fill([[1140, 1441]])), tempo(Array(7).fill([[1140.5, 1260]])), { ...tempo(), outro: 1 }]
    for (const ruim of ruins) expect((await responder(() => t[CANAIS.tempoSalvar]!(ruim))).ok).toBe(false)
    expect(motor.mudancas).toBe(0)
    expect(await responder(() => t[CANAIS.tempoLer]!())).toMatchObject({ valor: { ativo: false } })
  })

  it('cria com as faixas e troca dois blocos, avisando o motor só quando a troca vale', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    const e = { modo: 'cronograma', conteudo: 'mentor', disciplinas: ['portugues', 'informatica', 'rlm'], blocoMin: 60, tempo: tempo() }
    expect(await responder(() => t[CANAIS.planejamentoPrevia]!(e))).toMatchObject({ ok: true, valor: { totalSemanalMin: 7 * 105 } })
    expect((await responder(() => t[CANAIS.planejamentoCriar]!(e))).ok).toBe(true)
    const ler = async () => ((await responder(() => t[CANAIS.semanaLer]!())) as { valor: { itens: { id: string; data: string; horario: { ini: number } }[] } }).valor.itens.filter((i) => i.data === '2026-12-21').sort((x, y) => x.horario.ini - y.horario.ini)
    const [um, dois] = await ler()
    expect(await responder(() => t[CANAIS.itensTrocar]!(um!.id, um!.id))).toMatchObject({ ok: true, valor: { ok: false } })
    expect(motor.mudancas).toBe(1)
    expect(await responder(() => t[CANAIS.itensTrocar]!(um!.id, dois!.id))).toEqual({ ok: true, valor: { ok: true } })
    expect(motor.mudancas).toBe(2)
    expect((await ler()).map((i) => i.id)).toEqual([dois!.id, um!.id])
  })
})

describe('Google Agenda (SPEC 6.32)', () => {
  const OPCOES = { cor: 3, lembrete: 30, arena: false, revisoes: true }
  const enviado = { em: AGORA, ate: '2027-01-17', dias: { '2026-12-21': 'abc' } }

  it('lê a situação, a sigla do concurso e as escolhas', async () => {
    const t = criar({ concurso: { id: 'conc-x', edital: EDITAL_DE_TESTE, sigla: 'XYZ' } })
    expect(await responder(() => t[CANAIS.agendaLer]!('https://exemplo.test'))).toEqual({
      ok: true,
      valor: { hoje: '2026-12-21', config: { calendario: null, opcoes: { cor: null, lembrete: 10, arena: true, revisoes: true }, enviado: null }, situacao: 'sem-hora', eventos: [], semHorario: 0, ate: '2026-12-21', sigla: 'XYZ' }
    })
  })

  it('grava o que veio e devolve tudo', async () => {
    const t = criar()
    await responder(() => t[CANAIS.agendaGravar]!({ calendario: 'cal-1', opcoes: OPCOES }))
    expect(await responder(() => t[CANAIS.agendaGravar]!({ enviado }))).toEqual({ ok: true, valor: { calendario: 'cal-1', opcoes: OPCOES, enviado } })
  })

  it('recusa cor, lembrete ou campo que não existe, e nada muda', async () => {
    const t = criar()
    const ruins = [
      { opcoes: { ...OPCOES, cor: 12 } }, { opcoes: { ...OPCOES, cor: 0 } }, { opcoes: { ...OPCOES, lembrete: 7 } }, { opcoes: { cor: 3 } },
      { chaveDeAcesso: 'x' }, { calendario: 'cal-1', chaveDeAcesso: 'x' }, { calendario: '' }, { enviado: { ...enviado, chave: 'x' } }, { enviado: { ...enviado, ate: 'amanhã' } }
    ]
    for (const ruim of ruins) expect((await responder(() => t[CANAIS.agendaGravar]!(ruim))).ok).toBe(false)
    expect((await lerConfig(b)).agenda).toMatchObject({ calendario: null, opcoes: { cor: null, lembrete: 10 } })
  })
})

describe('SPEC 6.36: baralho do Anki', () => {
  const rico = (s: string): Rico => [{ t: 'p', x: [{ s }] }]
  const pacote: PacoteTexto = {
    v: 1,
    nome: 'Inventado',
    assuntos: [{ caminho: 'Curso > Crase', nome: 'Crase', niveis: ['Curso', 'Crase'] }],
    midias: [],
    cards: [
      { codigo: 'a', assunto: 0, tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C'], frente: rico('A) um B) dois C) três'), verso: rico('Letra B') },
      { codigo: 'b', assunto: 0, tipo: 'cebraspe', gabarito: 'C', letras: [], frente: rico('certo?'), verso: rico('CERTO') }
    ]
  }
  const comBaralho = async () => {
    await gravarBaralho(b, { id: 'x1', pacote, ligacoes: [{ caminho: 'Curso > Crase', disciplinaId: 'portugues', topicos: [] }] }, AGORA)
    const t = criar({ pacotes: async () => new Map([['x1', pacote]]) })
    const pedir = <T,>(canal: Canal, ...args: unknown[]) => responder(() => t[canal]!(...args)) as Promise<Resposta<T>>
    const valor = async <T,>(canal: Canal, ...args: unknown[]): Promise<T> => {
      const r = await pedir<T>(canal, ...args)
      if (!r.ok) throw new Error(r.erro)
      return r.valor
    }
    const [{ assuntos }] = (await valor<BaralhoVisao[]>(CANAIS.baralhosLer)) as [BaralhoVisao]
    return { pedir, valor, assunto: assuntos[0]!.id }
  }

  it('liga, libera, responde pela letra, tira da fila, devolve e corrige', async () => {
    const { valor, assunto } = await comBaralho()
    expect(await valor(CANAIS.arenaFila)).toEqual([])
    await valor(CANAIS.baralhoLigar, assunto, { disciplinaId: 'portugues', topicos: [] })
    await valor(CANAIS.baralhoLiberar, assunto)
    expect((await valor<CardFila[]>(CANAIS.arenaFila)).map((c) => c.id)).toEqual(['bk:x1:a', 'bk:x1:b'])
    expect(await valor(CANAIS.arenaResponder, { cardId: 'bk:x1:a', resposta: 'B', confianca: 3, elapsedMs: 5000 })).toMatchObject({ acertou: true })
    await valor(CANAIS.arenaTirar, 'bk:x1:b', { motivo: 'errado', nota: 'gabarito trocado' })
    expect((await valor<CardFila[]>(CANAIS.arenaFila)).map((c) => c.id)).not.toContain('bk:x1:b')
    await valor(CANAIS.cardCorrigir, 'bk:x1:b', { frente: 'errado?', verso: 'ERRADO', gabarito: 'E' })
    await valor(CANAIS.arenaDevolver, 'bk:x1:b')
    expect((await valor<CardFila[]>(CANAIS.arenaFila)).find((c) => c.id === 'bk:x1:b')).toMatchObject({ frente: 'errado?', gabarito: 'E' })
    expect(await valor(CANAIS.arenaEstatistica, 7)).toMatchObject({ cards: { vistos: 1 } })
    expect(await valor(CANAIS.arenaEstatistica, null)).toMatchObject({ cards: { vistos: 1 } })
  })

  it('entrada inválida é recusada', async () => {
    const { pedir, assunto } = await comBaralho()
    const ruins: [Canal, ...unknown[]][] = [
      [CANAIS.arenaTirar, 'bk:x1:b', { motivo: 'chato' }],
      [CANAIS.arenaTirar, 'bk:x1:b', { motivo: 'errado', nota: 'x'.repeat(501) }],
      [CANAIS.arenaResponder, { cardId: 'bk:x1:a', resposta: 'F', confianca: 3, elapsedMs: 5 }],
      [CANAIS.cardCorrigir, 'bk:x1:b', { frente: 'a', verso: 'b', gabarito: 'F' }],
      [CANAIS.arenaEstatistica, 8],
      [CANAIS.baralhoLigar, assunto, { disciplinaId: 'portugues' }],
      [CANAIS.baralhoLiberar, '']
    ]
    for (const [canal, ...args] of ruins) expect(await pedir(canal, ...args), JSON.stringify([canal, args]).slice(0, 80)).toEqual({ ok: false, erro: expect.stringMatching(/inválid|esperad|até|no máximo|pequeno|grande/i) })
  })
})

describe('SPEC 6.36: ajustes da Arena', () => {
  const salvar = (valor: Record<string, number>) => responder(() => criar()[CANAIS.configSalvar]!(valor))

  it('cards novos por dia vão de 0 (só revisões) a 100, sem fração', async () => {
    for (const novosPorDia of [0, 100]) {
      expect((await salvar({ novosPorDia })).ok).toBe(true)
      expect((await lerConfig(b)).novosPorDia).toBe(novosPorDia)
    }
    for (const novosPorDia of [-1, 101, 1.5]) expect((await salvar({ novosPorDia })).ok).toBe(false)
  })

  it('minutos por dia da Arena vão de 5 a 120', async () => {
    for (const arenaMinDia of [5, 120]) {
      expect((await salvar({ arenaMinDia })).ok).toBe(true)
      expect((await lerConfig(b)).arenaMinDia).toBe(arenaMinDia)
    }
    for (const arenaMinDia of [4, 121, 7.5]) expect((await salvar({ arenaMinDia })).ok).toBe(false)
  })
})

describe('SPEC 6.39: a anotação nos canais', () => {
  const anotacao = { paginaDe: 42, paginaAte: 57, observacao: 'súmulas' }
  const tempo = { disciplinaId: 'portugues', duracaoMin: 30, iniciadaEm: '2026-12-21T13:00:00.000Z', tipo: 'teoria' }
  const bateria = { disciplinaId: 'portugues', certas: 8, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 20 }
  type Item = { id: string; paginas: number | null; observacao: string | null }
  const historico = async (t: ReturnType<typeof criar>) => {
    const r = await responder(() => t[CANAIS.historicoListar]!({ de: '2026-12-01', ate: '2026-12-31' }))
    if (!r.ok) throw new Error(r.erro)
    return (r.valor as { itens: Item[] }).itens
  }
  const idDe = (r: Resposta<unknown>) => {
    if (!r.ok) throw new Error(r.erro)
    return (r.valor as { id?: string; sessaoId?: string }).id ?? (r.valor as { sessaoId: string }).sessaoId
  }

  it('tempo, bateria e bloco levam a anotação ao banco', async () => {
    await salvarNiveis(b, Object.fromEntries(EDITAL_DE_TESTE.disciplinas.map((d) => [d.id, 3])))
    await salvarDisponibilidade(b, [240, 240, 240, 240, 240, 240, 240])
    await salvarConfig(b, { inicioUso: '2026-12-14' })
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: ['portugues'] }, AGORA)
    const t = criar()
    const tempoId = idDe(await responder(() => t[CANAIS.tempoRegistrar]!({ ...tempo, anotacao })))
    const bateriaId = idDe(await responder(() => t[CANAIS.bateriaRegistrar]!({ ...bateria, anotacao: { observacao: 'crase' } })))
    const bloco = b.raw.prepare("select id from meta_items where kind = 'activity' and status = 'pendente' order by scheduled_date, day_order limit 1").get() as { id: string }
    const blocoId = idDe(await responder(() => t[CANAIS.blocoRegistrar]!({ itemId: bloco.id, minutos: 15, terminou: false, anotacao: { paginas: 3 } })))
    const itens = await historico(t)
    expect(itens.find((i) => i.id === tempoId)).toMatchObject({ paginas: 16, observacao: 'súmulas' })
    expect(itens.find((i) => i.id === bateriaId)).toMatchObject({ paginas: null, observacao: 'crase' })
    expect(itens.find((i) => i.id === blocoId)).toMatchObject({ paginas: 3 })
  })

  it('anotar um estudo gravado avisa o motor; a última e a edição respondem', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    const id = idDe(await responder(() => t[CANAIS.tempoRegistrar]!(tempo)))
    const antes = motor.mudancas
    expect(await responder(() => t[CANAIS.sessaoAnotar]!(id, anotacao))).toEqual({ ok: true, valor: { paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'súmulas' } })
    expect(motor.mudancas).toBe(antes + 1)
    expect(await responder(() => t[CANAIS.anotacaoUltima]!('portugues', null))).toEqual({ ok: true, valor: { paginaDe: 42, paginaAte: 57, paginas: 16, observacao: 'súmulas', dia: '2026-12-21' } })
    expect((await responder(() => t[CANAIS.sessaoEditar]!(id, { anotacao: { paginas: 2 } }))).ok).toBe(true)
    expect((await historico(t))[0]).toMatchObject({ paginas: 2, observacao: null })
  })

  it('os detalhes do cronograma só leem: o motor não é avisado (SPEC 6.41)', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    expect(await responder(() => t[CANAIS.cronogramaDetalhes]!())).toMatchObject({ ok: true, valor: { estudadoMin: 0 } })
    expect(motor.mudancas).toBe(0)
  })

  it('o Mural só lê: os cards de hoje, sem avisar o motor (SPEC 6.43)', async () => {
    const motor = motorParado()
    const t = criar({ motor })
    expect(await responder(() => t[CANAIS.muralLer]!())).toMatchObject({ ok: true, valor: { ciclo: false, volta: null, cards: [] } })
    expect(motor.mudancas).toBe(0)
  })

  it('anotar leva o assunto escolhido para o estudo', async () => {
    await aplicarSeed(b, { ...EDITAL_DE_TESTE, topicos: [{ id: 'p1', disciplina: 'portugues', titulo: 'Crase' }] })
    const t = criar()
    const id = idDe(await responder(() => t[CANAIS.tempoRegistrar]!(tempo)))
    expect((await responder(() => t[CANAIS.sessaoAnotar]!(id, { paginas: 3 }, 'p1'))).ok).toBe(true)
    expect((await historico(t))[0]).toMatchObject({ topicoId: 'p1', paginas: 3 })
  })

  it('texto longo demais volta com a mensagem da regra; campo desconhecido é recusado', async () => {
    const t = criar()
    expect(await responder(() => t[CANAIS.tempoRegistrar]!({ ...tempo, anotacao: { observacao: 'a'.repeat(501) } }))).toEqual({ ok: false, erro: 'A observação passa de 500 caracteres.' })
    expect((await responder(() => t[CANAIS.tempoRegistrar]!({ ...tempo, anotacao: { pagina: 3 } }))).ok).toBe(false)
    const id = idDe(await responder(() => t[CANAIS.tempoRegistrar]!(tempo)))
    expect((await responder(() => t[CANAIS.sessaoAnotar]!(id, { pagina: 3 }))).ok).toBe(false)
    expect((await responder(() => t[CANAIS.sessaoAnotar]!(id, undefined))).ok).toBe(false)
    expect(await historico(t)).toHaveLength(1)
  })
})

describe('SPEC 6.42: o estudo misto no canal da bateria', () => {
  const misto = { disciplinaId: 'portugues', teoriaMin: 60, duracaoMin: 30, certas: 8, erradas: 0, brancos: 0, revisouAntes: true, gabarito: 'ao_final', causas: {} }
  const sessoes = () => (b.raw.prepare('select tipo, duration_min as min from study_sessions order by tipo desc, duration_min desc').all() as { tipo: string; min: number }[]).map((s) => [s.tipo, s.min])

  it('grava teoria e questões e devolve uma baixa só', async () => {
    await salvarNiveis(b, Object.fromEntries(EDITAL_DE_TESTE.disciplinas.map((d) => [d.id, 3])))
    await salvarDisponibilidade(b, [240, 240, 240, 240, 240, 240, 240])
    await salvarConfig(b, { inicioUso: '2026-12-14' })
    await criarPlanejamento(b, { modo: 'cronograma', conteudo: 'livre', disciplinas: ['portugues'] }, AGORA)
    const r = await responder(() => criar()[CANAIS.bateriaRegistrar]!(misto))
    if (!r.ok) throw new Error(r.erro)
    const { id, baixa } = r.valor as { id: string; baixa: { sessaoIds: string[]; blocos: unknown[] } | null }
    expect(baixa!.sessaoIds).toContain(id)
    expect(sessoes().reduce((a, [, min]) => a + Number(min), 0)).toBe(90)
    expect(new Set(sessoes().map(([tipo]) => tipo))).toEqual(new Set(['teoria', 'questoes']))
  })

  it('não se liga a um card, e as questões precisam de tempo', async () => {
    const t = criar()
    expect(await responder(() => t[CANAIS.bateriaRegistrar]!({ ...misto, metaItemId: 'x' }))).toEqual({ ok: false, erro: 'Teoria + questões não se liga a um card.' })
    expect((await responder(() => t[CANAIS.bateriaRegistrar]!({ ...misto, duracaoMin: 0 }))).ok).toBe(false)
    expect(sessoes()).toEqual([])
  })
})
