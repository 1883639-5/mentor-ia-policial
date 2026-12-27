import { describe, expect, it } from 'vitest'
import {
  PARAMETROS_PADRAO,
  calcularVolta,
  estornarRegistro,
  fluxoDeSessoes,
  motivosDoBloco,
  tipoEstudo,
  gerarMeta,
  montarSequenciaVolta,
  ordenarTopicosMentor,
  projetarCiclo,
  proximaSessaoCiclo,
  registrarNoCiclo,
  registrarParcial,
  sugerirDisciplinas,
  type EntradaMeta,
  type SessaoCiclo,
  type TopicoMeta
} from '../src/index'

describe('SPEC 6.15 — registro parcial do bloco', () => {
  it('EX-20: Teoria 60, registra 45 e "parei no meio" → concluído com 45 e sobra de 15', () => {
    const r = registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 45, terminou: false })
    expect(r).toEqual({ concluido: true, concluidoMin: 45, sobraMin: 15, pendenteMin: 0, contaComoVisto: false })
  })

  it('EX-21: Teoria 60, registra 50 e "parei no meio" → sem sobra (10 < 15)', () => {
    const r = registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 50, terminou: false })
    expect(r.sobraMin).toBe(0)
    expect(r.concluido).toBe(true)
  })

  it('"terminei o conteúdo" nunca deixa sobra e conta como visto', () => {
    const r = registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 30, terminou: true })
    expect(r).toEqual({ concluido: true, concluidoMin: 30, sobraMin: 0, pendenteMin: 0, contaComoVisto: true })
  })

  it('registrar o previsto inteiro conclui e conta como visto, mesmo sem marcar "terminei"', () => {
    const r = registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 60, terminou: false })
    expect(r.concluido).toBe(true)
    expect(r.sobraMin).toBe(0)
    expect(r.contaComoVisto).toBe(true)
  })

  it('a sobra mínima vem de parâmetro', () => {
    expect(registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 50, terminou: false, sobraMinima: 10 }).sobraMin).toBe(10)
  })

  it('EX-22: reforço de 30 min, registra 20 → continua pendente com 10 min', () => {
    const r = registrarParcial({ kind: 'reinforcement', previstoMin: 30, feitoMin: 20, terminou: false })
    expect(r).toEqual({ concluido: false, concluidoMin: 20, sobraMin: 0, pendenteMin: 10, contaComoVisto: false })
  })

  it('reforço registrado por inteiro (ou além) conclui', () => {
    expect(registrarParcial({ kind: 'reinforcement', previstoMin: 30, feitoMin: 40, terminou: false }).concluido).toBe(true)
  })

  it('tempo maior que o previsto não cria sobra negativa', () => {
    const r = registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 90, terminou: false })
    expect(r.sobraMin).toBe(0)
    expect(r.concluidoMin).toBe(90)
  })

  it('tempo zero ou negativo é recusado', () => {
    expect(() => registrarParcial({ kind: 'activity', previstoMin: 60, feitoMin: 0, terminou: false })).toThrow()
  })
})

describe('SPEC 6.16 — matérias do planejamento', () => {
  const todas = [
    { id: 'informatica', w: 0.3, nivel: 2 }, // 0,375
    { id: 'contabilidade', w: 0.2, nivel: 1 }, // 0,300
    { id: 'portugues', w: 0.15, nivel: 3 }, // 0,150
    { id: 'direito', w: 0.35, nivel: 3 }, // 0,350
    { id: 'estatistica', w: 0.1, nivel: 3 }, // 0,100
    { id: 'rlm', w: 0.1, nivel: 3 } // 0,100
  ]

  it('EX-23: "começar com 4" sugere as 4 de maior s(d)', () => {
    expect(sugerirDisciplinas(todas, 4).map((d) => d.id)).toEqual(['informatica', 'direito', 'contabilidade', 'portugues'])
  })

  it('empate em s(d) desempata por peso e depois por id', () => {
    expect(sugerirDisciplinas(todas, 6).map((d) => d.id).slice(4)).toEqual(['estatistica', 'rlm'])
  })

  it('N maior que o total devolve todas; N ≤ 0 devolve nenhuma', () => {
    expect(sugerirDisciplinas(todas, 20)).toHaveLength(6)
    expect(sugerirDisciplinas(todas, 0)).toEqual([])
  })

  it('a distribuição de blocos roda só sobre as disciplinas ativas', () => {
    const ativas = sugerirDisciplinas(todas, 4)
    const meta = gerarMeta(base({ disciplinas: ativas }))
    expect(Object.keys(meta.porDisciplina).sort()).toEqual(['contabilidade', 'direito', 'informatica', 'portugues'])
    expect(Object.values(meta.porDisciplina).reduce((a, x) => a + x, 0)).toBe(meta.n)
  })
})

describe('SPEC 6.17 — volta do ciclo', () => {
  it('EX-24: V = 1200 com s = 0,375; 0,300; 0,150; 0,350 → 390, 300, 150, 360', () => {
    const volta = calcularVolta(
      [
        { id: 'a', s: 0.375 },
        { id: 'b', s: 0.3 },
        { id: 'c', s: 0.15 },
        { id: 'd', s: 0.35 }
      ],
      1200
    )
    expect(Object.fromEntries(volta.map((v) => [v.id, v.minutos]))).toEqual({ a: 390, b: 300, c: 150, d: 360 })
  })

  it('a volta sai em ordem de s(d) decrescente', () => {
    const volta = calcularVolta([{ id: 'b', s: 0.1 }, { id: 'a', s: 0.5 }], 600)
    expect(volta.map((v) => v.id)).toEqual(['a', 'b'])
  })

  it('cada matéria recebe no mínimo 30 min', () => {
    const volta = calcularVolta([{ id: 'a', s: 0.99 }, { id: 'b', s: 0.01 }], 300)
    expect(volta.find((v) => v.id === 'b')!.minutos).toBe(30)
  })

  it('ajuste manual por matéria prevalece sobre o cálculo', () => {
    const volta = calcularVolta([{ id: 'a', s: 0.5 }, { id: 'b', s: 0.5 }], 600, { a: 90 })
    expect(volta.find((v) => v.id === 'a')!.minutos).toBe(90)
  })

  it('sem disciplinas ou sem tempo, a volta é vazia', () => {
    expect(calcularVolta([], 600)).toEqual([])
    expect(calcularVolta([{ id: 'a', s: 1 }], 0)).toEqual([])
  })

  it('a sequência intercala as matérias na proporção do tempo (Inf · Cont · Inf)', () => {
    const seq = montarSequenciaVolta([{ id: 'inf', minutos: 120 }, { id: 'cont', minutos: 60 }])
    expect(seq.map((s) => [s.disciplinaId, s.previstoMin])).toEqual([['inf', 60], ['cont', 60], ['inf', 60]])
  })

  it('as sessões têm no máximo 60 min e somam o tempo da volta', () => {
    const seq = montarSequenciaVolta([{ id: 'a', minutos: 390 }, { id: 'b', minutos: 150 }])
    expect(seq.every((s) => s.previstoMin <= 60 && s.previstoMin > 0)).toBe(true)
    expect(seq.filter((s) => s.disciplinaId === 'a').reduce((t, s) => t + s.previstoMin, 0)).toBe(390)
    expect(seq.filter((s) => s.disciplinaId === 'b').reduce((t, s) => t + s.previstoMin, 0)).toBe(150)
  })

  it('a sessão de 30 min de uma matéria fica para o fim da sua fila', () => {
    const seq = montarSequenciaVolta([{ id: 'a', minutos: 150 }])
    expect(seq.map((s) => s.previstoMin)).toEqual([60, 60, 30])
  })
})

const sessao = (disciplinaId: string, previstoMin = 60): SessaoCiclo => ({ disciplinaId, previstoMin, feitoMin: 0, concluida: false })

describe('SPEC 6.17 — registro no ciclo', () => {
  const volta = () => [sessao('inf'), sessao('cont'), sessao('inf'), sessao('port')]

  it('EX-25: registra Inf 60 → a próxima é Cont 60', () => {
    const { sessoes } = registrarNoCiclo(volta(), 'inf', 60, false)
    expect(proximaSessaoCiclo(sessoes)).toMatchObject({ disciplinaId: 'cont', previstoMin: 60 })
  })

  it('EX-25: Cont 45 com "parei no meio" → a próxima é Cont 15; Port fora da ordem não muda a próxima', () => {
    let { sessoes } = registrarNoCiclo(volta(), 'inf', 60, false)
    ;({ sessoes } = registrarNoCiclo(sessoes, 'cont', 45, false))
    expect(proximaSessaoCiclo(sessoes)).toMatchObject({ disciplinaId: 'cont', previstoMin: 60, feitoMin: 45 })
    ;({ sessoes } = registrarNoCiclo(sessoes, 'port', 60, false))
    expect(sessoes[3]!.concluida).toBe(true)
    expect(proximaSessaoCiclo(sessoes)).toMatchObject({ disciplinaId: 'cont', feitoMin: 45 })
  })

  it('"terminei" fecha a sessão mesmo com menos tempo e passa à seguinte', () => {
    const { sessoes } = registrarNoCiclo(volta(), 'inf', 40, true)
    expect(sessoes[0]).toMatchObject({ concluida: true, feitoMin: 40 })
    expect(proximaSessaoCiclo(sessoes)!.disciplinaId).toBe('cont')
  })

  it('tempo além da sessão transborda para a próxima sessão da mesma matéria', () => {
    const { sessoes } = registrarNoCiclo(volta(), 'inf', 90, false)
    expect(sessoes[0]).toMatchObject({ concluida: true, feitoMin: 60 })
    expect(sessoes[2]).toMatchObject({ concluida: false, feitoMin: 30 })
  })

  it('tempo sem sessão pendente da matéria vira excedente (conta na volta seguinte)', () => {
    const r = registrarNoCiclo([{ ...sessao('inf'), concluida: true, feitoMin: 60 }], 'inf', 25, false)
    expect(r.excedenteMin).toBe(25)
  })

  it('volta fechada: sem próxima sessão', () => {
    let s = volta()
    for (const d of ['inf', 'cont', 'inf', 'port']) s = registrarNoCiclo(s, d, 60, false).sessoes
    expect(proximaSessaoCiclo(s)).toBeNull()
  })

  it('não altera a lista recebida', () => {
    const original = volta()
    registrarNoCiclo(original, 'inf', 60, false)
    expect(original[0]!.feitoMin).toBe(0)
  })
})

describe('SPEC 6.17 — projeção do ciclo na Semana', () => {
  it('enche cada dia com sessões inteiras, na ordem da sequência', () => {
    const dias = projetarCiclo([sessao('a'), sessao('b'), sessao('c'), sessao('d')], [120, 120], [])
    expect(dias.map((d) => d.map((x) => x.disciplinaId))).toEqual([['a', 'b'], ['c', 'd']])
  })

  it('sobra de 30 min ou mais vira sessão parcial; menos que isso fica vazia', () => {
    const dias = projetarCiclo([sessao('a'), sessao('b')], [90, 20], [])
    expect(dias[0]!.map((x) => x.minutos)).toEqual([60, 30])
    expect(dias[1]).toEqual([])
  })

  it('o resto da sessão parcial continua no dia seguinte', () => {
    const dias = projetarCiclo([sessao('a'), sessao('b')], [90, 60], [])
    expect(dias[1]!.map((x) => [x.disciplinaId, x.minutos])).toEqual([['b', 30]])
  })

  it('acabou a volta: continua com a volta seguinte, marcando a virada', () => {
    const dias = projetarCiclo([sessao('a')], [60, 120], [sessao('x'), sessao('y')])
    expect(dias[1]!.map((s) => [s.disciplinaId, s.voltaNova])).toEqual([['x', true], ['y', true]])
  })

  it('sem volta seguinte, os dias que sobram ficam vazios', () => {
    expect(projetarCiclo([sessao('a')], [60, 60], [])[1]).toEqual([])
  })

  it('cada sessão projetada leva o índice da sessão de origem (para ligar ao card)', () => {
    const dias = projetarCiclo([sessao('a'), sessao('b')], [90, 60], [])
    expect(dias[0]!.map((x) => x.indice)).toEqual([0, 1])
    expect(dias[1]!.map((x) => x.indice)).toEqual([1])
  })

  it('sessões já feitas ou parcialmente feitas entram só com o saldo', () => {
    const feita = { ...sessao('a'), concluida: true, feitoMin: 60 }
    const parcial = { ...sessao('b'), feitoMin: 45 }
    const dias = projetarCiclo([feita, parcial], [120], [])
    expect(dias[0]!.map((x) => [x.disciplinaId, x.minutos])).toEqual([['b', 15]])
  })
})

const topico = (id: string, ordem: number, extra: Partial<TopicoMeta> = {}): TopicoMeta => ({
  id,
  disciplinaId: 'contabilidade',
  ordem,
  leiSeca: false,
  prereqs: [],
  teoriaConcluidaEm: null,
  revisaoEm: null,
  temBateria: false,
  infracao: false,
  ...extra
})

describe('SPEC 6.18 — conteúdo escolhido pelo Mentor', () => {
  it('EX-26: Escrituração (alta), DRE (alta, exige Escrituração) e Balanço (média) → Escrituração, DRE, Balanço', () => {
    const ts = [
      topico('balanco', 2, { incidencia: 'media' }),
      topico('dre', 3, { incidencia: 'alta', prereqs: ['escrituracao'] }),
      topico('escrituracao', 1, { incidencia: 'alta' })
    ]
    expect(ordenarTopicosMentor(ts).map((t) => t.id)).toEqual(['escrituracao', 'dre', 'balanco'])
  })

  it('incidência manda: alta antes de média antes de baixa; sem dado conta como média', () => {
    const ts = [topico('b', 1, { incidencia: 'baixa' }), topico('s', 2), topico('a', 3, { incidencia: 'alta' }), topico('m', 4, { incidencia: 'media' })]
    expect(ordenarTopicosMentor(ts).map((t) => t.id)).toEqual(['a', 's', 'm', 'b'])
  })

  it('introdutório: o pré-requisito de um tópico importante vem antes dele', () => {
    const ts = [topico('dre', 1, { incidencia: 'alta', prereqs: ['base'] }), topico('balanco', 2, { incidencia: 'media' }), topico('base', 3, { incidencia: 'baixa' })]
    expect(ordenarTopicosMentor(ts).map((t) => t.id)).toEqual(['base', 'dre', 'balanco'])
  })

  it('necessário: o que já foi visto fica depois do que ainda não foi', () => {
    const ts = [topico('visto', 1, { incidencia: 'alta', teoriaConcluidaEm: '2026-12-01' }), topico('novo', 2, { incidencia: 'baixa' })]
    expect(ordenarTopicosMentor(ts).map((t) => t.id)).toEqual(['novo', 'visto'])
  })

  it('pré-requisito já visto não é puxado de novo', () => {
    const ts = [topico('base', 1, { incidencia: 'baixa', teoriaConcluidaEm: '2026-12-01' }), topico('dre', 2, { incidencia: 'alta', prereqs: ['base'] })]
    expect(ordenarTopicosMentor(ts).map((t) => t.id)).toEqual(['dre', 'base'])
  })

  it('empate de incidência segue a ordem do edital', () => {
    const ts = [topico('b', 2, { incidencia: 'alta' }), topico('a', 1, { incidencia: 'alta' })]
    expect(ordenarTopicosMentor(ts).map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('ciclo de pré-requisitos não trava a ordenação', () => {
    const ts = [topico('x', 1, { prereqs: ['y'] }), topico('y', 2, { prereqs: ['x'] })]
    expect(ordenarTopicosMentor(ts)).toHaveLength(2)
  })
})

const base = (extra: Partial<EntradaMeta> = {}): EntradaMeta => ({
  semanaInicio: '2026-12-14',
  aPartirDe: '2026-12-14',
  disponibilidade: [150, 150, 150, 150, 150, 270, 180],
  disciplinas: [{ id: 'contabilidade', w: 0.2, nivel: 1 }],
  reforcos: [],
  topicos: [],
  semanasDeUso: 1,
  ...extra
})

describe('SPEC 6.18 — gerarMeta com conteúdo', () => {
  const ts = [
    topico('balanco', 2, { incidencia: 'media' }),
    topico('dre', 3, { incidencia: 'alta', prereqs: ['escrituracao'] }),
    topico('escrituracao', 1, { incidencia: 'alta' })
  ]
  const estudos = (e: EntradaMeta) =>
    gerarMeta(e, PARAMETROS_PADRAO)
      .itens.filter((i) => i.kind === 'activity' && i.topicoId && i.activityType !== 'questoes')
      .map((i) => i.topicoId)

  it('Mentor: estuda pela prioridade de incidência, respeitando o pré-requisito', () => {
    expect(estudos(base({ topicos: ts, conteudo: 'mentor' })).slice(0, 3)).toEqual(['escrituracao', 'dre', 'balanco'])
  })

  it('Mentor: um tópico de incidência alta passa à frente de um de ordem anterior e incidência baixa', () => {
    const t2 = [topico('primeiro', 1, { incidencia: 'baixa' }), topico('campeao', 2, { incidencia: 'alta' })]
    expect(estudos(base({ topicos: t2, conteudo: 'mentor' }))[0]).toBe('campeao')
  })

  it('sem conteúdo informado, segue a ordem do edital (comportamento anterior)', () => {
    const t2 = [topico('primeiro', 1, { incidencia: 'baixa' }), topico('campeao', 2, { incidencia: 'alta' })]
    expect(estudos(base({ topicos: t2 }))[0]).toBe('primeiro')
  })

  it('Livre: blocos sem tópico, do tipo "livre"', () => {
    const meta = gerarMeta(base({ topicos: ts, conteudo: 'livre', semanasDeUso: 5 }))
    const blocos = meta.itens.filter((i) => i.kind === 'activity')
    expect(blocos.length).toBeGreaterThan(0)
    expect(blocos.every((i) => i.topicoId === null && i.activityType === 'livre')).toBe(true)
  })

  it('Livre: reforços com prazo continuam com tópico e entram antes', () => {
    const meta = gerarMeta(
      base({ conteudo: 'livre', reforcos: [{ id: 'r', disciplinaId: 'contabilidade', topicoId: 'dre', nivel: 'medio', duracaoMin: 30, expiresAt: '2026-12-16T02:00:00.000Z' }] })
    )
    expect(meta.itens.find((i) => i.kind === 'reinforcement')).toMatchObject({ topicoId: 'dre' })
  })

  it('Mentor: tópico em infração continua na frente', () => {
    const t2 = [...ts, topico('infrator', 9, { incidencia: 'baixa', infracao: true, teoriaConcluidaEm: '2026-12-01' })]
    const primeiro = gerarMeta(base({ topicos: t2, conteudo: 'mentor' })).itens.filter((i) => i.kind === 'activity')[0]!
    expect(primeiro).toMatchObject({ topicoId: 'infrator', activityType: 'questoes' })
  })
})

describe('SPEC 6.17/6.18 — fluxo de sessões de uma disciplina no ciclo', () => {
  const ts = [
    topico('balanco', 2, { incidencia: 'media' }),
    topico('dre', 3, { incidencia: 'alta', prereqs: ['escrituracao'] }),
    topico('escrituracao', 1, { incidencia: 'alta' })
  ]

  it('Mentor: cada tópico vira estudo e depois questões, na ordem de prioridade', () => {
    const f = fluxoDeSessoes(ts, 1, 'mentor', 6)
    expect(f.map((x) => [x.topicoId, x.activityType])).toEqual([
      ['escrituracao', 'teoria'], ['escrituracao', 'questoes'], ['dre', 'teoria'], ['dre', 'questoes'], ['balanco', 'teoria'], ['balanco', 'questoes']
    ])
  })

  it('Mentor: o tipo de estudo segue o nível e a lei seca (como na meta semanal)', () => {
    expect(tipoEstudo(false, 1)).toBe('teoria')
    expect(tipoEstudo(false, 3)).toBe('mapeamento')
    expect(tipoEstudo(true, 2)).toBe('lei_seca')
    expect(tipoEstudo(true, 1)).toBe('teoria')
  })

  it('Mentor: tópico já visto sem bateria entra só como questões; visto com bateria não entra', () => {
    const t = [topico('a', 1, { teoriaConcluidaEm: '2026-12-01' }), topico('b', 2, { teoriaConcluidaEm: '2026-12-01', temBateria: true }), topico('c', 3)]
    expect(fluxoDeSessoes(t, 1, 'mentor', 3).map((x) => [x.topicoId, x.activityType])).toEqual([['a', 'questoes'], ['c', 'teoria'], ['c', 'questoes']])
  })

  it('Mentor: acabando os tópicos, completa com questões da disciplina', () => {
    const f = fluxoDeSessoes([topico('a', 1)], 1, 'mentor', 4)
    expect(f.map((x) => [x.topicoId, x.activityType])).toEqual([['a', 'teoria'], ['a', 'questoes'], [null, 'questoes'], [null, 'questoes']])
  })

  it('Livre: sessões sem tópico, do tipo livre', () => {
    expect(fluxoDeSessoes(ts, 1, 'livre', 2)).toEqual([{ topicoId: null, activityType: 'livre' }, { topicoId: null, activityType: 'livre' }])
  })

  it('quantidade zero devolve lista vazia', () => {
    expect(fluxoDeSessoes(ts, 1, 'mentor', 0)).toEqual([])
  })

  it('extra sem assuntos: alterna estudo e questões, a partir do tipo pedido', () => {
    const tipos = (nivel: number, comecaPor?: 'estudo' | 'questoes') => fluxoDeSessoes([], nivel, 'mentor', 3, comecaPor).map((x) => [x.topicoId, x.activityType])
    expect(tipos(1, 'estudo')).toEqual([[null, 'teoria'], [null, 'questoes'], [null, 'teoria']])
    expect(tipos(3, 'questoes')).toEqual([[null, 'questoes'], [null, 'mapeamento'], [null, 'questoes']])
    // sem o pedido, a do edital continua só com questões
    expect(tipos(1)).toEqual([[null, 'questoes'], [null, 'questoes'], [null, 'questoes']])
  })

  it('com assuntos ou no Livre, o pedido de alternar não muda nada', () => {
    expect(fluxoDeSessoes(ts, 1, 'mentor', 8, 'estudo')).toEqual(fluxoDeSessoes(ts, 1, 'mentor', 8))
    expect(fluxoDeSessoes([], 1, 'livre', 2, 'estudo')).toEqual(fluxoDeSessoes([], 1, 'livre', 2))
  })
})

describe('SPEC 6.17 — a semana em modo Ciclo não gera blocos nem aprofundamento', () => {
  it('só os reforços são alocados', () => {
    const meta = gerarMeta(base({ modo: 'ciclo', disciplinas: [], reforcos: [{ id: 'r', disciplinaId: 'contabilidade', topicoId: null, nivel: 'leve', duracaoMin: 15, expiresAt: '2026-12-18T02:00:00.000Z' }] }))
    expect(meta.itens.map((i) => i.kind)).toEqual(['reinforcement'])
    expect(meta.bandeja).toEqual([])
  })
})

describe('SPEC 6.15 — tópico com continuação pendente não é agendado de novo', () => {
  it('a meta semanal não cria outro bloco de estudo para um tópico em andamento', () => {
    const t = [topico('a', 1, { emAndamento: true }), topico('b', 2)]
    const estudos = gerarMeta(base({ topicos: t, conteudo: 'mentor' })).itens.filter((i) => i.kind === 'activity' && i.topicoId && i.activityType !== 'questoes').map((i) => i.topicoId)
    expect(estudos).toEqual(['b'])
  })

  it('o fluxo do ciclo também pula o tópico em andamento', () => {
    const f = fluxoDeSessoes([topico('a', 1, { emAndamento: true }), topico('b', 2)], 1, 'mentor', 2)
    expect(f.map((x) => x.topicoId)).toEqual(['b', 'b'])
  })
})

describe('SPEC 6.15 — "por que este bloco"', () => {
  const m = (e: Partial<Parameters<typeof motivosDoBloco>[0]> = {}) =>
    motivosDoBloco({ kind: 'activity', activityType: 'teoria', incidencia: null, visto: false, infracao: false, abre: [], continuacao: false, ...e })

  it('estudo de tópico novo com incidência alta', () => {
    expect(m({ incidencia: 'alta' })).toEqual(['Incidência alta nos dossiês', 'Ainda não visto'])
  })

  it('incidência ajustada pela pessoa não é atribuída ao dossiê', () => {
    expect(m({ incidencia: 'alta', incidenciaOrigem: 'usuario' })).toEqual(['Incidência alta, ajustada por você', 'Ainda não visto'])
    expect(m({ incidencia: 'alta', incidenciaOrigem: 'dossie' })).toEqual(['Incidência alta nos dossiês', 'Ainda não visto'])
    expect(m()).toEqual(['Ainda não visto'])
  })

  it('mostra o que o tópico destrava', () => {
    expect(m({ incidencia: 'media', abre: ['DRE'] })).toEqual(['Incidência média nos dossiês', 'Ainda não visto', 'Abre DRE'])
  })

  it('questões de tópico já visto', () => {
    expect(m({ activityType: 'questoes', visto: true })).toEqual(['Fixar o que você já estudou'])
  })

  it('infração e continuação aparecem primeiro', () => {
    expect(m({ activityType: 'questoes', visto: true, infracao: true })[0]).toBe('Reforço vencido: questões obrigatórias')
    expect(m({ continuacao: true })[0]).toBe('Continuação do bloco anterior')
  })

  it('reforço e estudo livre', () => {
    expect(m({ kind: 'reinforcement', activityType: null })).toEqual(['Reforço com prazo'])
    expect(m({ activityType: 'livre' })).toEqual(['Estudo livre: você escolhe o assunto'])
  })
})

describe('SPEC 6.15 — estorno de sessão excluída ou editada', () => {
  const reforco = { kind: 'reinforcement', previstoMin: 30, feitoMin: 30, concluido: true, outrasMin: 0, antesMin: 30, depoisMin: 0, restamSessoes: false } as const

  it('EX-69: reforço concluído só pela sessão excluída volta a ficar aberto', () => {
    expect(estornarRegistro(reforco)).toEqual({ feitoMin: 0, reabre: true, conclui: false })
  })

  it('EX-71: registros de 20 e 10, editar o de 20 para 5 → reabre com 15 feitos', () => {
    expect(estornarRegistro({ ...reforco, outrasMin: 10, antesMin: 20, depoisMin: 5, restamSessoes: true })).toEqual({ feitoMin: 15, reabre: true, conclui: false })
  })

  it('reforço concluído por "Terminei" com menos tempo não reabre enquanto sobrar sessão', () => {
    expect(estornarRegistro({ ...reforco, feitoMin: 20, outrasMin: 10, antesMin: 10, restamSessoes: true }).reabre).toBe(false)
    expect(estornarRegistro({ ...reforco, feitoMin: 10, antesMin: 10 }).reabre).toBe(true)
  })

  it('sobra de tempo acima da duração: o que ainda cobre não reabre', () => {
    expect(estornarRegistro({ ...reforco, feitoMin: 45, outrasMin: 30, antesMin: 15, restamSessoes: true })).toEqual({ feitoMin: 30, reabre: false, conclui: false })
  })

  it('card de atividade só reabre sem nenhuma sessão', () => {
    const card = { ...reforco, kind: 'activity', previstoMin: 60, feitoMin: 60, antesMin: 40 } as const
    expect(estornarRegistro({ ...card, outrasMin: 20, restamSessoes: true })).toEqual({ feitoMin: 20, reabre: false, conclui: false })
    expect(estornarRegistro({ ...card, feitoMin: 40 })).toEqual({ feitoMin: 0, reabre: true, conclui: false })
  })

  it('Ciclo: o que transbordou para outras sessões não sai deste card de novo', () => {
    // bateria de 50 num card de 30 que já tinha 10: só 20 ficaram aqui
    const ciclo = { ...reforco, kind: 'activity', outrasMin: 10, antesMin: 50, restamSessoes: true } as const
    expect(estornarRegistro(ciclo).feitoMin).toBe(10)
    expect(estornarRegistro({ ...ciclo, depoisMin: 40 }).feitoMin).toBe(20)
  })

  it('pendente que passa a cobrir a duração é concluído; o que não cobre, não', () => {
    const aberto = { ...reforco, feitoMin: 10, concluido: false, antesMin: 10, restamSessoes: true } as const
    expect(estornarRegistro({ ...aberto, depoisMin: 30 })).toEqual({ feitoMin: 30, reabre: false, conclui: true })
    expect(estornarRegistro({ ...aberto, depoisMin: 25 })).toEqual({ feitoMin: 25, reabre: false, conclui: false })
  })
})
