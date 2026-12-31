import { describe, expect, it } from 'vitest'
import { anotaBaterias, comBaterias, linhasDaMeta, apararPlacar, marcaDoRelogio, materiaDoCardTrocada, travaDeMateria, zeraORelogio, abreBateria, abrirDoCard, perguntaRemoverBateria, comEscolhas, legendaDoCronometro, ROTULO_DO_BOTAO, teclaDaTelaCheia, sinalDeFim, acionarVisto, pararParaRegistrar, novoBloco, destino, doCard, escolherTipo, espacoLigaRelogio, opcaoDoCrono, resumoDaBateria, resumoDasBaterias, reforcoDaTela, tipoDaTela, tipoInicial, trocarMateria, tempoNoBizu, cardDoCrono, comecarDoCard, comPlacar, estudoEmAndamento, planoDeConclusao, textoDoAndamento } from '../src/renderer/src/cronometro'
import { acionar, lerCronometro, mudarPlacar, somarBaterias } from '@pf/core-engine'
import { PREFERENCIAS_PADRAO } from '../src/renderer/src/preferencias-cronometro'
import { CRONOMETRO_VAZIO, type Cronometro } from '../src/renderer/src/estado'

// Desenho 2026-12-19, seção 6: o cronômetro também pede o tipo de estudo
const reforcos = [
  { itemId: 'r1', disciplinaId: 'a' },
  { itemId: 'r2', disciplinaId: 'a' },
  { itemId: 'r3', disciplinaId: 'b' }
]

describe('6 Cronômetro e tipo de estudo', () => {
  it('cronômetro salvo antes da atualização: o tipo sai da caixa de bateria', () => {
    expect(tipoInicial({ abrirBateria: false })).toBe('teoria')
    expect(tipoInicial({ abrirBateria: true })).toBe('questoes')
    expect(tipoInicial({ tipo: 'revisao', abrirBateria: true })).toBe('revisao')
  })
  it('Espaço continua ligando o relógio depois de clicar num tipo, mas não rouba a tecla de campos e botões', () => {
    expect(espacoLigaRelogio({ tagName: 'DIV' })).toBe(true)
    expect(espacoLigaRelogio({ tagName: 'INPUT', type: 'radio', checked: true })).toBe(true)
    expect(espacoLigaRelogio({ tagName: 'INPUT', type: 'radio', checked: false })).toBe(false)
    for (const e of [{ tagName: 'INPUT', type: 'checkbox', checked: true }, { tagName: 'INPUT', type: 'number' }, { tagName: 'SELECT' }, { tagName: 'BUTTON' }, { tagName: 'TEXTAREA' }]) expect(espacoLigaRelogio(e)).toBe(false)
  })
  it('com uma janela aberta por cima, Espaço não mexe no relógio', () => {
    expect(espacoLigaRelogio({ tagName: 'INPUT', type: 'radio', checked: true }, true)).toBe(false)
    expect(espacoLigaRelogio({ tagName: 'DIV' }, true)).toBe(false)
  })
  it('só Questões e Teste abrem a bateria', () => {
    expect(['questoes', 'teste'].map((t) => abreBateria(t as 'teste'))).toEqual([true, true])
    expect(['teoria', 'lei_seca', 'reforco', 'livre'].map((t) => abreBateria(t as 'livre'))).toEqual([false, false, false, false])
  })
  it('ao concluir: falta o reforço, bateria, reforço ou só o tempo', () => {
    expect(destino({ tipo: 'reforco', reforcoId: null, abrirBateria: true, misto: false })).toBe('falta_reforco')
    expect(destino({ tipo: 'reforco', reforcoId: 'r1', abrirBateria: true, misto: false })).toBe('bateria')
    expect(destino({ tipo: 'reforco', reforcoId: 'r1', abrirBateria: false, misto: false })).toBe('reforco')
    expect(destino({ tipo: 'teoria', reforcoId: null, abrirBateria: false, misto: false })).toBe('tempo')
    expect(destino({ tipo: 'teoria', reforcoId: null, abrirBateria: true, misto: false })).toBe('bateria')
  })
  it('trocar de matéria na tela de bateria não liga ao card nem chama de reforço', () => {
    const pre = { disciplinaId: 'a', metaItemId: 'm', tipo: 'reforco' as const }
    expect(reforcoDaTela(pre, 'b')).toBeNull()
    expect(reforcoDaTela(pre, 'a')).toBe('m')
    expect(reforcoDaTela(null, 'a')).toBeNull()
    expect(tipoDaTela(pre, 'b')).toBeUndefined()
    expect(tipoDaTela(pre, 'a')).toBe('reforco')
    expect(tipoDaTela({ disciplinaId: 'a', tipo: 'revisao' }, 'b')).toBe('revisao')
    expect(tipoDaTela({ disciplinaId: 'a' }, 'a')).toBeUndefined()
  })
  it('escolher o tipo marca a caixa e, no reforço, já escolhe o primeiro da matéria', () => {
    expect(escolherTipo('teste', 'a', reforcos)).toEqual({ tipo: 'teste', reforcoId: null, abrirBateria: true, misto: false })
    expect(escolherTipo('reforco', 'a', reforcos)).toEqual({ tipo: 'reforco', reforcoId: 'r1', abrirBateria: false, misto: false })
  })
  it('trocar de matéria nunca leva o reforço da outra', () => {
    const em = { tipo: 'reforco' as const, reforcoId: 'r1', abrirBateria: false, misto: false }
    expect(trocarMateria(em, 'b', reforcos)).toEqual({ disciplinaId: 'b', blocoId: null, revisaoId: null, tipo: 'reforco', reforcoId: 'r3', abrirBateria: false, misto: false })
    expect(trocarMateria(em, 'c', reforcos)).toEqual({ disciplinaId: 'c', blocoId: null, revisaoId: null, tipo: 'questoes', reforcoId: null, abrirBateria: true, misto: false })
    expect(trocarMateria({ tipo: 'lei_seca', reforcoId: null, abrirBateria: true, misto: false }, 'c', reforcos)).toEqual({ disciplinaId: 'c', blocoId: null, revisaoId: null, tipo: 'lei_seca', reforcoId: null, abrirBateria: true, misto: false })
  })
  it('vindo de um card, o tipo é o do card', () => {
    expect(doCard({ id: 'm1', kind: 'reinforcement', activityType: null })).toEqual({ tipo: 'reforco', reforcoId: 'm1', abrirBateria: false, misto: false })
    expect(doCard({ id: 'm2', kind: 'activity', activityType: 'lei_seca' })).toEqual({ tipo: 'lei_seca', reforcoId: null, abrirBateria: false, misto: false })
    expect(doCard({ id: 'm3', kind: 'activity', activityType: 'sos' })).toEqual({ tipo: 'questoes', reforcoId: null, abrirBateria: true, misto: false })
    expect(doCard({ id: 'm4', kind: 'deepening', activityType: null })).toEqual({ tipo: 'questoes', reforcoId: null, abrirBateria: true, misto: false })
  })
})

describe('6.30 Cronômetro aberto a partir de um card', () => {
  const base = { disciplinaId: 'a', arquivo: null, abrirBateria: true, tipo: 'questoes', reforcoId: null } as Cronometro
  const prefs = { ...PREFERENCIAS_PADRAO, modo: 'regressivo' as const }
  const card = { id: 'm1', kind: 'activity', activityType: 'lei_seca', disciplinaId: 'b' }
  const parado = novoBloco(base, prefs)

  it('EX-129', () => {
    const c = abrirDoCard(parado, card, 40, prefs)
    expect(c).toMatchObject({ tempoMin: 40, blocoMin: 40, disciplinaId: 'b', tipo: 'lei_seca' })
    expect(lerCronometro(c, 0)).toMatchObject({ situacao: 'parado', mostradorSeg: 2400 })
    expect(prefs.tempoMin).toBe(60)
  })
  it('faltando menos de 5 min, vale o que falta', () => {
    expect(abrirDoCard(parado, card, 3, prefs).tempoMin).toBe(3)
  })
  it('com um bloco em andamento, modo e tempos não mudam', () => {
    const andando = acionar(parado, 1000)
    const c = abrirDoCard(andando, card, 10, { ...prefs, modo: 'livre' })
    expect(c).toMatchObject({ modo: 'regressivo', tempoMin: 60, acumuladoMs: 0, correndoDesde: 1000, disciplinaId: 'b', tipo: 'lei_seca' })
  })
  it('no Livre em andamento, o alvo passa a ser o que falta do card', () => {
    const andando = acionar(novoBloco(base, PREFERENCIAS_PADRAO), 1000)
    expect(abrirDoCard(andando, card, 10, PREFERENCIAS_PADRAO).alvoMin).toBe(10)
  })
  it('bloco novo zera o tempo e o card, e mantém as escolhas', () => {
    const c = novoBloco(abrirDoCard(parado, card, 40, prefs), PREFERENCIAS_PADRAO)
    expect(c).toMatchObject({ modo: 'livre', alvoMin: 60, tempoMin: 60, blocoMin: null, iniciadaEm: null, disciplinaId: 'b', tipo: 'lei_seca' })
  })
})

describe('6.30 legenda e botão do cronômetro', () => {
  const base = novoBloco({ disciplinaId: 'a', abrirBateria: true, tipo: 'questoes', reforcoId: null } as Cronometro, PREFERENCIAS_PADRAO)
  const MIN = 60_000
  const de = (extra: Partial<Cronometro>, agora: number): string => {
    const c = { ...base, iniciadaEm: '2026-12-23T11:00:00.000Z', ...extra }
    const t = legendaDoCronometro(c, lerCronometro(c, agora))
    return t.forte ? `**${t.forte}**${t.resto}` : t.resto
  }
  const parado = { iniciadaEm: null }

  it('Livre', () => {
    expect(de({ correndoDesde: 0 }, 1476 * 1000)).toBe('de 1:00:00 · faltam 35:24')
    expect(de({ correndoDesde: 0 }, 75 * MIN)).toBe('**alvo cumprido** · +15:00')
    expect(de({ alvoMin: null, correndoDesde: 0 }, 75 * MIN)).toBe('sem alvo')
  })
  it('Regressivo', () => {
    expect(de({ modo: 'regressivo', ...parado }, 0)).toBe('o tempo desce até 00:00 e para')
    expect(de({ modo: 'regressivo', correndoDesde: 0 }, 24 * MIN + 30_000)).toBe('24 min estudados de 1h00')
    expect(de({ modo: 'regressivo', correndoDesde: 0 }, 90 * MIN)).toBe('**Tempo encerrado** · 1h00 estudados')
  })
  it('Pomodoro', () => {
    expect(de({ modo: 'pomodoro', ...parado }, 0)).toBe('25 min de estudo, 5 de descanso')
    expect(de({ modo: 'pomodoro', acumuladoMs: 25 * MIN, rodada: 2, correndoDesde: 0 }, 24 * MIN)).toBe('**Estudo** · 2º pomodoro · 49 min estudados')
    expect(de({ modo: 'pomodoro', correndoDesde: 0 }, 27 * MIN)).toBe('**Descanso** · 25 min estudados')
    expect(de({ modo: 'pomodoro', correndoDesde: 0 }, 40 * MIN)).toBe('**Descanso encerrado** · 25 min estudados')
    expect(de({ modo: 'pomodoro', correndoDesde: 0, blocoMin: 60 }, 27 * MIN)).toBe('**Descanso** · 25 de 60 min do bloco')
  })
  it('o texto do botão principal', () => {
    expect(ROTULO_DO_BOTAO).toEqual({ parado: 'Iniciar', estudando: 'Pausar', pausado: 'Continuar', encerrado: 'Concluir bloco', descansando: 'Voltar ao estudo', esperando: 'Voltar ao estudo' })
  })
})

describe('6.30 mudar o modo ou um campo antes de iniciar', () => {
  const base = { disciplinaId: 'a', arquivo: 'x.pdf', abrirBateria: true, tipo: 'questoes', reforcoId: null, blocoMin: null, iniciadaEm: null } as Cronometro

  it('recomeça o bloco com a escolha nova, sem largar o PDF', () => {
    expect(comEscolhas(base, PREFERENCIAS_PADRAO, { modo: 'pomodoro' })).toMatchObject({ modo: 'pomodoro', estudoMin: 25, alvoMin: 60, arquivo: 'x.pdf' })
  })
  it('vindo de um card, o tempo do card continua', () => {
    const doCartao = abrirDoCard(base, { id: 'm1', kind: 'activity', activityType: 'teoria', disciplinaId: 'b' }, 40, PREFERENCIAS_PADRAO)
    expect(comEscolhas(doCartao, PREFERENCIAS_PADRAO, { modo: 'regressivo' })).toMatchObject({ modo: 'regressivo', tempoMin: 40, alvoMin: 40, blocoMin: 40 })
    expect(comEscolhas(doCartao, PREFERENCIAS_PADRAO, { tempoMin: 30 })).toMatchObject({ tempoMin: 30, alvoMin: 40 })
  })
})

describe('6.30 teclado na tela cheia', () => {
  it('Espaço faz o do botão, menos concluir; Esc e F saem', () => {
    expect(teclaDaTelaCheia('Space', 'estudando')).toBe('acionar')
    expect(teclaDaTelaCheia('Space', 'descansando')).toBe('acionar')
    expect(teclaDaTelaCheia('Space', 'encerrado')).toBeNull()
    expect(teclaDaTelaCheia('Escape', 'estudando')).toBe('sair')
    expect(teclaDaTelaCheia('KeyF', 'encerrado')).toBe('sair')
    expect(teclaDaTelaCheia('KeyA', 'estudando')).toBeNull()
  })
})

describe('6.30 sinal de fim', () => {
  const l = (situacao: 'encerrado' | 'descansando' | 'esperando' | 'pausado', desde: number | null) => ({ situacao, desde, estudadoMs: 0, mostradorSeg: 0, fracao: 0, rodada: 1 })
  const agora = 10_000_000
  it('toca na mudança, se o fim for recente', () => {
    expect(sinalDeFim('estudando', l('descansando', agora - 1000), agora)).toBe('descansando')
    expect(sinalDeFim('estudando', l('encerrado', agora - 60_000), agora)).toBe('encerrado')
    expect(sinalDeFim('descansando', l('esperando', agora - 90_000), agora)).toBe('esperando')
  })
  it('quem reabre muito depois não ouve som atrasado', () => {
    expect(sinalDeFim('estudando', l('descansando', agora - 3_600_000), agora)).toBeNull()
  })
  it('na primeira leitura, sem mudança ou numa pausa, não há sinal', () => {
    expect(sinalDeFim(null, l('encerrado', agora), agora)).toBeNull()
    expect(sinalDeFim('encerrado', l('encerrado', agora), agora)).toBeNull()
    expect(sinalDeFim('estudando', l('pausado', null), agora)).toBeNull()
  })
})

describe('6.30 achados da revisão', () => {
  const MIN = 60_000
  const pomodoro = acionar(novoBloco({ disciplinaId: 'a', abrirBateria: true, tipo: 'questoes', reforcoId: null } as Cronometro, { ...PREFERENCIAS_PADRAO, modo: 'pomodoro' }), 0)

  it('Pausar no instante em que o estudo acaba não começa outro estudo', () => {
    const c = acionarVisto(pomodoro, 'estudando', 25 * MIN + 100)
    expect(lerCronometro(c, 26 * MIN)).toMatchObject({ situacao: 'descansando', rodada: 1 })
  })
  it('o botão visto como Voltar ao estudo continua voltando', () => {
    expect(lerCronometro(acionarVisto(pomodoro, 'descansando', 27 * MIN), 28 * MIN)).toMatchObject({ situacao: 'estudando', rodada: 2 })
  })
  it('concluir no descanso para o relógio, e Continuar abre uma etapa inteira', () => {
    const c = pararParaRegistrar(pomodoro, 27 * MIN)
    expect(lerCronometro(c, 60 * MIN)).toMatchObject({ situacao: 'pausado', estudadoMs: 25 * MIN })
    expect(lerCronometro(acionar(c, 60 * MIN), 60 * MIN)).toMatchObject({ situacao: 'estudando', mostradorSeg: 1500 })
  })
  it('concluir no meio do estudo só pausa', () => {
    expect(pararParaRegistrar(pomodoro, 10 * MIN)).toMatchObject({ acumuladoMs: 10 * MIN, etapaMs: 10 * MIN, correndoDesde: null })
  })
})

describe('6.42 o cronômetro em "Teoria + questões"', () => {
  const base = { disciplinaId: 'a', arquivo: null, abrirBateria: true, tipo: 'questoes', reforcoId: null, misto: false, baterias: [] } as unknown as Cronometro
  const prefs = PREFERENCIAS_PADRAO
  const baterias = [
    { certas: 8, erradas: 2, brancos: 0, causas: {} },
    { certas: 9, erradas: 1, brancos: 0, causas: {} }
  ]
  const escolha = { tipo: 'teoria', misto: true, reforcoId: null, abrirBateria: true } as const
  const emMisto: Cronometro = { ...novoBloco(base, prefs), ...escolha, baterias, iniciadaEm: '2026-12-29T12:00:00.000Z' }

  it('escolher a opção vale como Teoria, abre a bateria no fim e é lembrada como mista', () => {
    expect(escolherTipo('misto', 'a', reforcos)).toEqual(escolha)
    expect(destino(escolherTipo('misto', 'a', reforcos))).toBe('bateria')
    expect(opcaoDoCrono(emMisto)).toBe('misto')
    expect(opcaoDoCrono({ tipo: 'teoria', misto: false })).toBe('teoria')
  })
  it('bloco novo mantém a opção e zera as baterias; trocar de matéria mantém as duas', () => {
    expect(novoBloco(emMisto, prefs)).toMatchObject({ misto: true, tipo: 'teoria', baterias: [] })
    expect({ ...emMisto, ...trocarMateria(emMisto, 'c', reforcos) }).toMatchObject({ disciplinaId: 'c', misto: true, tipo: 'teoria', baterias })
  })
  it('com baterias anotadas, abrir por um card de outra matéria muda só a matéria e o bloco', () => {
    const c = abrirDoCard(emMisto, { id: 'm1', kind: 'activity', activityType: 'questoes', disciplinaId: 'b' }, 30, prefs)
    expect(c).toEqual({ ...emMisto, disciplinaId: 'b', blocoId: 'm1' })
  })
  it('EX-347: um cronômetro salvo antes abre sem baterias (o vazio completa o que falta)', () => {
    expect(CRONOMETRO_VAZIO).toMatchObject({ misto: false, baterias: [] })
  })
  it('sem bateria anotada, o card manda no tipo', () => {
    const c = abrirDoCard({ ...emMisto, baterias: [] }, { id: 'm1', kind: 'activity', activityType: 'questoes', disciplinaId: 'b' }, 30, prefs)
    expect(c).toMatchObject({ tipo: 'questoes', misto: false })
  })
})

describe('6.42 o resumo das baterias anotadas', () => {
  const b = (certas: number, erradas: number, brancos = 0) => ({ certas, erradas, brancos, causas: {} })
  it('soma o estudo, no plural e no singular', () => {
    expect(resumoDasBaterias([b(8, 2), b(9, 1), b(7, 2, 1)])).toBe('3 baterias · 24 certas · 5 erradas · 1 em branco')
    expect(resumoDasBaterias([b(1, 1)])).toBe('1 bateria · 1 certa · 1 errada · 0 em branco')
    expect(resumoDasBaterias([])).toBe('Nenhuma bateria anotada')
  })
  it('antes de remover, pergunta qual bateria sai', () => {
    expect(perguntaRemoverBateria(1, b(8, 2))).toBe('Remover a 2ª bateria (8 certas · 2 erradas)?')
  })
  it('a linha de uma bateria só cita os brancos quando há', () => {
    expect(resumoDaBateria(b(8, 2))).toBe('8 certas · 2 erradas')
    expect(resumoDaBateria(b(7, 1, 1))).toBe('7 certas · 1 errada · 1 em branco')
  })
})

describe('EX-366: o tempo no Bizu', () => {
  const T = 1_800_000_000_000
  const min22 = { ...CRONOMETRO_VAZIO, disciplinaId: 'a', iniciadaEm: new Date(T).toISOString(), correndoDesde: T }
  const em = T + 1_337_000 // 22:17
  const ver = (c: Cronometro, t: number) => tempoNoBizu(c, lerCronometro(c, t))
  it('pausa em 22:17 e retoma dali', () => {
    expect(ver(min22, em)).toEqual({ tempo: '22:17', nome: null, botao: 'Pausar' })
    const pausado = acionarVisto(min22, 'estudando', em)
    expect(ver(pausado, em + 600_000)).toEqual({ tempo: '22:17', nome: 'pausado', botao: 'Continuar' })
    const segue = acionarVisto(pausado, 'pausado', em + 600_000)
    expect(ver(segue, em + 603_000)?.tempo).toBe('22:20')
  })
  it('sem bloco iniciado não aparece; encerrado não tem botão', () => {
    expect(ver(CRONOMETRO_VAZIO, T)).toBeNull()
    expect(ver({ ...min22, modo: 'regressivo', tempoMin: 20 }, em)).toMatchObject({ nome: 'tempo encerrado', botao: null })
  })
})

const T0 = 1_800_000_000_000
const P = PREFERENCIAS_PADRAO
const pt = { id: 'pt', kind: 'activity', activityType: 'teoria', disciplinaId: 'pt' }
const q = { id: 'q', kind: 'activity', activityType: 'questoes', disciplinaId: 'pt' }
const ref = { id: 'r1', kind: 'reinforcement', activityType: null, disciplinaId: 'pt' }
const cardDe = (id: string, previstoMin: number, feitoMin = 0) => ({ id, previstoMin, feitoMin, topicoId: null as string | null })
const teoria = comecarDoCard(CRONOMETRO_VAZIO, pt, 60, P, T0)

describe('EX-354 e B5: faltou tempo', () => {
  const plano = (min: number) => planoDeConclusao(teoria, min, 'mural', cardDe('pt', 60))
  it('56 de 60 grava; 54 pergunta', () => {
    expect(plano(56)).toEqual({ tipo: 'tempo' })
    expect(plano(54)).toEqual({ tipo: 'perguntar', minutos: 54, totalMin: 54, previstoMin: 60 })
  })
  it('soma o que já estava registrado', () => expect(planoDeConclusao(teoria, 20, 'mural', cardDe('pt', 60, 30))).toMatchObject({ tipo: 'perguntar', totalMin: 50 }))
  it('pelo Cronômetro não pergunta', () => expect(planoDeConclusao(teoria, 32, 'foco', cardDe('pt', 60))).toEqual({ tipo: 'tempo' }))
  it('card que sumiu grava como tempo', () => expect(planoDeConclusao(teoria, 32, 'mural', null)).toEqual({ tipo: 'tempo' }))
  it('menos de 1 minuto', () => expect(planoDeConclusao(teoria, 0, 'mural', null)).toMatchObject({ tipo: 'erro' }))
})
describe('EX-356 e EX-365: já há um estudo em andamento', () => {
  const placar = { certas: 14, erradas: 5, brancos: 1, causas: {} }
  const c = comPlacar(comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T0), placar)
  const em = T0 + 21 * 60_000
  it('conta minutos e questões; o próprio card não pergunta', () => {
    expect(estudoEmAndamento(c, 'pt', em)).toEqual({ minutos: 21, questoes: 20 })
    expect(estudoEmAndamento(c, 'q', em)).toBeNull()
    expect(estudoEmAndamento(teoria, 'x', T0 + 20_000)).toBeNull()
  })
  it('descartar e começar: nada passa para o novo', () => {
    const novo = comecarDoCard(c, pt, 60, P, em)
    expect(novo).toMatchObject({ disciplinaId: 'pt', blocoId: 'pt', baterias: [], acumuladoMs: 0, correndoDesde: em, blocoMin: 60 })
  })
  it('placar zerado não guarda bateria', () => expect(comPlacar(c, { certas: 0, erradas: 0, brancos: 0, causas: {} }).baterias).toEqual([]))
})
describe('EX-357 e EX-363: questões', () => {
  const placar = { certas: 14, erradas: 5, brancos: 1, causas: { desconhecimento: 2 } }
  const c = comPlacar(comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T0), placar)
  it('do Mural vai com o card ligado e volta', () => {
    const r = planoDeConclusao(c, 21, 'mural', { ...cardDe('q', 45), topicoId: 't1' })
    expect(r).toMatchObject({ tipo: 'bateria', pre: { duracaoMin: 21, source: 'cronometro', tipo: 'questoes', metaItemId: 'q', topicoId: 't1', placar, voltarAoMural: true } })
    expect(r).not.toHaveProperty('pre.blocoId', 'q')
  })
  it('do Cronômetro leva o placar e segue pela baixa', () => {
    const r = planoDeConclusao(c, 21, 'foco', cardDe('q', 45))
    expect(r).toMatchObject({ tipo: 'bateria', pre: { blocoId: 'q', placar } })
    expect(r).not.toHaveProperty('pre.metaItemId')
  })
  it('parar para registrar guarda o placar', () => expect(pararParaRegistrar(c, T0 + 60_000).baterias).toEqual([placar]))
})
it('EX-362: reforço não pergunta nem termina', () =>
  expect(planoDeConclusao(comecarDoCard(CRONOMETRO_VAZIO, ref, 60, P, T0), 20, 'mural', cardDe('r1', 60))).toEqual({ tipo: 'bloco', itemId: 'r1', terminou: false }))
it('revisão marcada conclui por qualquer porta', () => {
  const c = comecarDoCard(CRONOMETRO_VAZIO, { ...pt, id: 'rev', activityType: 'revisao', revisaoMarcada: true }, 30, P, T0)
  expect(cardDoCrono(c)).toBe('rev')
  expect(planoDeConclusao(c, 10, 'foco', cardDe('rev', 30))).toEqual({ tipo: 'bloco', itemId: 'rev', terminou: true })
})
it('reforço pelo Cronômetro mantém o bloco e o card de reforço, como antes', () => {
  const c = { ...comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T0), tipo: 'reforco' as const, reforcoId: 'r1', abrirBateria: true }
  expect(planoDeConclusao(c, 21, 'foco', { ...cardDe('r1', 60), topicoId: 't9' })).toMatchObject({ pre: { metaItemId: 'r1', topicoId: 't9', blocoId: 'q' } })
})
it('EX-365: a pergunta diz o que há no relógio', () => {
  expect(textoDoAndamento('Contabilidade', { minutos: 32, questoes: 0 }, 'Português')).toBe('Contabilidade está com 32 min. Esse tempo não passa para Português.')
  expect(textoDoAndamento('Contabilidade', { minutos: 21, questoes: 20 }, 'Português')).toBe('Contabilidade está com 21 min e 20 questões. Esse tempo não passa para Português.')
  expect(textoDoAndamento('Português', { minutos: 32, questoes: 0 }, 'Português')).toBe('Português está com 32 min. Esse tempo não passa para o outro bloco.')
})

describe('6.43: o pedido de bateria só vale com o relógio como ficou', () => {
  const t1 = T0 + 180_000
  const parado = pararParaRegistrar(comPlacar(comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T0), { certas: 3, erradas: 0, brancos: 0, causas: {} }), t1)
  const marca = marcaDoRelogio(parado)
  it('sem mexer, a marca é a mesma; modo e arquivo não contam', () => {
    expect(marcaDoRelogio({ ...parado })).toBe(marca)
    expect(marcaDoRelogio({ ...parado, arquivo: null, alvoMin: 99 })).toBe(marca)
  })
  it.each<[string, Cronometro]>([
    ['continuar', acionar(parado, t1 + 1000)],
    ['continuar e pausar de novo', pararParaRegistrar(acionar(parado, t1 + 1000), t1 + 61_000)],
    ['zerar', novoBloco(parado, P)],
    ['mudar o placar', comPlacar(parado, { certas: 4, erradas: 0, brancos: 0, causas: {} })],
    ['trocar o tipo', { ...parado, ...escolherTipo('teoria', 'pt', []) }],
    ['trocar a matéria', { ...parado, ...trocarMateria(parado, 'outra', []) }],
    ['desligar a caixa', { ...parado, abrirBateria: false }]
  ])('%s muda a marca', (_, c) => expect(marcaDoRelogio(c)).not.toBe(marca))
  it('salvar só zera o relógio de onde o pedido veio', () => {
    const pre = { source: 'cronometro' as const, iniciadaEm: parado.iniciadaEm! }
    expect(zeraORelogio(parado, pre)).toBe(true)
    expect(zeraORelogio(comecarDoCard(CRONOMETRO_VAZIO, pt, 60, P, t1), pre)).toBe(false)
    expect(zeraORelogio(parado, { ...pre, source: 'manual' })).toBe(false)
  })
})

describe('6.43: revisão marcada com o tipo trocado no Cronômetro', () => {
  const rv = { id: 'rv', kind: 'activity', activityType: 'revisao', disciplinaId: 'a', revisaoMarcada: true }
  const c = comecarDoCard(CRONOMETRO_VAZIO, rv, 20, P, T0)
  const com = (o: Parameters<typeof escolherTipo>[0]) => ({ ...c, ...escolherTipo(o, 'a', reforcos) })
  const cardRv = { id: 'rv', previstoMin: 20, feitoMin: 0, topicoId: 't1' }
  it('trocou para Reforço: o tempo vai para o reforço, e a revisão fica pendente', () => {
    expect(planoDeConclusao(com('reforco'), 15, 'foco', { ...cardRv, id: 'r1' })).toEqual({ tipo: 'bloco', itemId: 'r1', terminou: false })
  })
  it.each(['questoes', 'teste'] as const)('%s: a bateria fica ligada à revisão e a conclui', (tipo) => {
    expect(planoDeConclusao(com(tipo), 15, 'foco', cardRv)).toMatchObject({ tipo: 'bateria', pre: { metaItemId: 'rv', topicoId: 't1' } })
  })
  it('Teoria + questões: leva a revisão para concluir depois de salvar', () => {
    expect(planoDeConclusao(com('misto'), 15, 'foco', cardRv)).toMatchObject({ tipo: 'bateria', pre: { misto: true, revisaoId: 'rv' } })
  })
  it('revisão que não existe mais não é ligada', () => {
    expect(planoDeConclusao(com('questoes'), 15, 'foco', null)).not.toHaveProperty('pre.metaItemId')
    expect(planoDeConclusao(com('misto'), 15, 'foco', null)).not.toHaveProperty('pre.revisaoId')
  })
})

describe('6.43: a matéria do card que está no relógio', () => {
  const c = comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T0)
  it('com o bloco iniciado, não troca, e diz por quê', () => {
    expect(travaDeMateria(c, 'q')).toBe('Este card está no cronômetro: o tempo não passa para outra matéria. Conclua ou zere para trocar.')
    expect(travaDeMateria(c, 'outro')).toBeNull()
    expect(travaDeMateria(CRONOMETRO_VAZIO, 'q')).toBeNull()
  })
  it('sem ter iniciado, o relógio acompanha a matéria nova do card', () => {
    const aberto = abrirDoCard(CRONOMETRO_VAZIO, q, 45, P)
    expect(materiaDoCardTrocada(aberto, 'q', 'nova').disciplinaId).toBe('nova')
    expect(materiaDoCardTrocada(aberto, 'outro', 'nova')).toBe(aberto)
    expect(materiaDoCardTrocada(c, 'q', 'nova')).toBe(c)
  })
})

describe('6.43: os motivos só são aparados no número final', () => {
  const cinco = { certas: 0, erradas: 5, brancos: 0, causas: { desconhecimento: 4 } }
  const c = comPlacar(comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T0), cinco)
  it('digitar não perde motivo; ao sair do campo, apara', () => {
    const um = comPlacar(c, mudarPlacar(somarBaterias(c.baterias), 'erradas', 1))
    expect(um.baterias[0]!.causas).toEqual({ desconhecimento: 4 })
    expect(apararPlacar(um).baterias[0]!.causas).toEqual({ desconhecimento: 1 })
  })
  it('campo vazio no meio da digitação não apaga os motivos', () => {
    const vazio = comPlacar(c, mudarPlacar(somarBaterias(c.baterias), 'erradas', 0))
    expect(vazio.baterias).toHaveLength(1)
    expect(apararPlacar(vazio).baterias).toEqual([])
  })
  it('concluir leva o placar aparado', () => {
    const um = comPlacar(c, mudarPlacar(somarBaterias(c.baterias), 'erradas', 1))
    expect(planoDeConclusao(um, 10, 'foco', cardDe('q', 45))).toMatchObject({ pre: { placar: { erradas: 1, causas: { desconhecimento: 1 } } } })
  })
})

describe('6.45: baterias e meta no tipo Questões', () => {
  const b = (certas: number, erradas: number, brancos = 0) => ({ certas, erradas, brancos, causas: {} })
  const questoes: Cronometro = { ...CRONOMETRO_VAZIO, disciplinaId: 'a', iniciadaEm: '2026-12-31T12:00:00.000Z', acumuladoMs: 1_800_000, tipo: 'questoes', abrirBateria: true, misto: false }

  it('EX-377 Questões e Teoria + questões anotam baterias; Teste e os outros, não', () => {
    expect(anotaBaterias(questoes)).toBe(true)
    expect(anotaBaterias({ ...questoes, tipo: 'teoria', misto: true })).toBe(true)
    for (const tipo of ['teste', 'teoria', 'revisao', 'reforco'] as const) expect(anotaBaterias({ ...questoes, tipo })).toBe(false)
  })
  it('EX-377 ao concluir, as baterias vão somadas para um registro só de Questões', () => {
    const c = comBaterias(questoes, [b(8, 2), b(9, 1), b(7, 2, 1)])
    const plano = planoDeConclusao(c, 30, 'foco', null)
    expect(plano).toMatchObject({ tipo: 'bateria', pre: { tipo: 'questoes', duracaoMin: 30, placar: { certas: 24, erradas: 5, brancos: 1 } } })
    expect(plano).not.toHaveProperty('pre.misto')
  })
  it('anotar liga o registro de bateria; o placar do card não junta a lista', () => {
    const c = comBaterias({ ...questoes, abrirBateria: false }, [b(8, 2), b(9, 1)])
    expect(c.abrirBateria).toBe(true)
    expect(apararPlacar(c).baterias).toHaveLength(2)
  })
  it('a meta escolhida entra no bloco novo e nas escolhas antes de iniciar', () => {
    const p = { ...PREFERENCIAS_PADRAO, metaQuestoes: 30 }
    expect(novoBloco(questoes, p).metaQuestoes).toBe(30)
    expect(comEscolhas(novoBloco(questoes, p), p, { metaQuestoes: null }).metaQuestoes).toBeNull()
  })
  it('EX-374 a EX-376 as linhas da meta', () => {
    const c: Cronometro = { ...questoes, modo: 'livre', alvoMin: 30, metaQuestoes: 30 }
    expect(linhasDaMeta({ ...c, baterias: [b(16, 2)] }, 18 * 60 + 36)).toMatchObject({ texto: '18 de 30 questões', resto: 'Faltam 12', ritmo: 'Ritmo: 1 min 02 s por questão. A meta pede 1 min.', cumprida: false })
    expect(linhasDaMeta({ ...c, baterias: [b(30, 5)] }, 1800)).toMatchObject({ texto: '35 de 30 questões', resto: 'Meta cumprida · +5', cumprida: true })
    expect(linhasDaMeta({ ...c, alvoMin: null, baterias: [b(10, 0)] }, 450)!.ritmo).toBe('Ritmo: 45 s por questão.')
    expect(linhasDaMeta({ ...c, baterias: [] }, 60)!.ritmo).toBe('A meta pede 1 min por questão.')
    expect(linhasDaMeta({ ...c, metaQuestoes: 1, baterias: [] }, 60)!.texto).toBe('0 de 1 questão')
    expect(linhasDaMeta({ ...c, metaQuestoes: null }, 60)).toBeNull()
    expect(linhasDaMeta({ ...c, tipo: 'teoria' }, 60)).toBeNull()
  })
})
