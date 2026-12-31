// Decisões do cronômetro ligadas ao tipo de estudo (desenho 2026-12-19, seção 6), sem React, para testar.
import { acionar, andamentoDaMeta, apararCausas, cobreOBloco, lerCronometro, NOMES_LINHA, pausarEstudo, ritmoPorQuestao, somarBaterias, TIPOS_CRONOMETRO, TIPOS_MANUAIS, type BateriaAnotada, type LeituraCronometro, type ModoCronometro, type SituacaoCronometro, type TipoSessao } from '@pf/core-engine'
import { horas, relogio } from './formato'
import type { Cronometro, PreBateria } from './estado'
import type { PreferenciasCronometro } from './preferencias-cronometro'

/** 6.42: o que a grade de tipos oferece. "Teoria + questões" é uma forma de lançar, e não um tipo que se grave. */
export type OpcaoDeTipo = TipoSessao | 'misto'

const comMisto = (tipos: TipoSessao[]): OpcaoDeTipo[] => tipos.flatMap<OpcaoDeTipo>((t) => (t === 'teoria' ? [t, 'misto'] : [t]))
export const OPCOES_MANUAIS: OpcaoDeTipo[] = comMisto(TIPOS_MANUAIS)
export const OPCOES_CRONOMETRO: OpcaoDeTipo[] = comMisto(TIPOS_CRONOMETRO)
export const nomeDaOpcao = (o: OpcaoDeTipo): string => (o === 'misto' ? 'Teoria + questões' : NOMES_LINHA[o])

/** `misto`: 6.42, teoria + questões (o tipo do relógio é Teoria, e o fim sempre abre o registro). */
export type EscolhaDoCrono = { tipo: TipoSessao; reforcoId: string | null; abrirBateria: boolean; misto: boolean }
type Reforcos = { itemId: string; disciplinaId: string }[]

/** Cronômetro salvo antes de existir o tipo: vale o que a caixa de bateria dizia. */
export const tipoInicial = (salvo: { tipo?: TipoSessao; abrirBateria: boolean }): TipoSessao => salvo.tipo ?? (salvo.abrirBateria ? 'questoes' : 'teoria')

export const abreBateria = (tipo: TipoSessao): boolean => tipo === 'questoes' || tipo === 'teste'

/** 6.42 e 6.45: os tipos que anotam baterias durante o estudo e aceitam meta de questões. */
export const anotaBaterias = (c: { tipo: TipoSessao; misto: boolean }): boolean => c.misto || c.tipo === 'questoes'

/** Para onde vai o tempo ao concluir o bloco. */
export function destino(c: EscolhaDoCrono): 'bateria' | 'reforco' | 'tempo' | 'falta_reforco' {
  if (c.tipo === 'reforco' && !c.reforcoId) return 'falta_reforco'
  if (c.abrirBateria) return 'bateria'
  return c.tipo === 'reforco' ? 'reforco' : 'tempo'
}

export function escolherTipo(o: OpcaoDeTipo, disciplinaId: string, reforcos: Reforcos): EscolhaDoCrono {
  if (o === 'misto') return { tipo: 'teoria', misto: true, reforcoId: null, abrirBateria: true }
  const reforcoId = o === 'reforco' ? (reforcos.find((r) => r.disciplinaId === disciplinaId)?.itemId ?? null) : null
  return { tipo: o, misto: false, reforcoId, abrirBateria: abreBateria(o) }
}

export const opcaoDoCrono = (c: { tipo: TipoSessao; misto: boolean }): OpcaoDeTipo => (c.misto ? 'misto' : c.tipo)

const PADRAO: EscolhaDoCrono = { tipo: 'questoes', reforcoId: null, abrirBateria: true, misto: false }

/** O reforço é de uma matéria: na troca, vale o primeiro da nova, ou o tipo volta ao padrão. */
export function trocarMateria(c: EscolhaDoCrono, disciplinaId: string, reforcos: Reforcos): EscolhaDoCrono & { disciplinaId: string; blocoId: null; revisaoId: null } {
  if (c.tipo !== 'reforco') return { disciplinaId, blocoId: null, revisaoId: null, tipo: c.tipo, reforcoId: null, abrirBateria: c.abrirBateria, misto: c.misto }
  const novo = escolherTipo('reforco', disciplinaId, reforcos)
  return { disciplinaId, blocoId: null, revisaoId: null, ...(novo.reforcoId ? { ...novo, abrirBateria: c.abrirBateria } : PADRAO) }
}

/** Cronômetro aberto a partir de um card: o tipo é o do card. */
export function doCard(card: { id: string; kind: string; activityType: string | null }): EscolhaDoCrono {
  if (card.kind === 'reinforcement') return { tipo: 'reforco', reforcoId: card.id, abrirBateria: false, misto: false }
  const tipo = TIPOS_CRONOMETRO.find((t) => t === card.activityType)
  return tipo ? { tipo, reforcoId: null, abrirBateria: abreBateria(tipo), misto: false } : PADRAO
}

/** Bloco novo: o tempo e as baterias anotadas vão embora; matéria, tipo, reforço e caixa da bateria ficam. */
export function novoBloco(c: Cronometro, p: PreferenciasCronometro): Cronometro {
  return {
    disciplinaId: c.disciplinaId,
    tipo: c.tipo,
    reforcoId: c.reforcoId,
    abrirBateria: c.abrirBateria,
    misto: c.misto,
    baterias: [],
    arquivo: null,
    modo: p.modo,
    alvoMin: p.alvoMin,
    tempoMin: p.tempoMin,
    estudoMin: p.estudoMin,
    descansoMin: p.descansoMin,
    metaQuestoes: p.metaQuestoes,
    blocoMin: null,
    blocoId: null,
    revisaoId: null,
    acumuladoMs: 0,
    etapaMs: 0,
    correndoDesde: null,
    descansoDesde: null,
    rodada: 1,
    iniciadaEm: null
  }
}

export type CardDoCrono = Parameters<typeof doCard>[0] & { disciplinaId: string; revisaoMarcada?: boolean }

/** Abrir o cronômetro por um card. Com um bloco em andamento, modo e tempos não mudam (o alvo do Livre, sim). */
export function abrirDoCard(c: Cronometro, card: CardDoCrono, faltaMin: number, p: PreferenciasCronometro): Cronometro {
  const falta = Math.max(1, faltaMin)
  // 6.38: o tempo vai para este bloco; reforço, revisão marcada e aprofundamento têm o próprio caminho
  const blocoId = card.kind === 'activity' && !card.revisaoMarcada ? card.id : null
  const revisaoId = card.kind === 'activity' && card.revisaoMarcada ? card.id : null
  // 6.42: com baterias anotadas o tipo fica; só mudam a matéria e o bloco
  if (c.baterias?.length) return { ...c, disciplinaId: card.disciplinaId, blocoId, revisaoId }
  const escolha = { disciplinaId: card.disciplinaId, blocoId, revisaoId, ...doCard(card) }
  if (c.iniciadaEm) return { ...c, ...escolha, ...(c.modo === 'livre' ? { alvoMin: falta } : {}) }
  return { ...novoBloco(c, p), ...escolha, alvoMin: falta, tempoMin: falta, blocoMin: falta }
}

type Pre = { disciplinaId: string; metaItemId?: string | null; tipo?: TipoSessao } | null

/** Na tela de bateria, o card só é ligado se a matéria continuar a mesma. */
export const reforcoDaTela = (pre: Pre, disciplinaId: string): string | null => (pre && pre.disciplinaId === disciplinaId ? (pre.metaItemId ?? null) : null)

/** O tipo vindo do cronômetro; "Reforço" não acompanha a troca de matéria. */
export const tipoDaTela = (pre: Pre, disciplinaId: string): TipoSessao | undefined => (pre?.tipo === 'reforco' && pre.disciplinaId !== disciplinaId ? undefined : pre?.tipo)

/** Espaço liga e pausa o relógio, menos quando a tecla é do próprio campo (o tipo já marcado não a usa) ou há uma janela por cima. */
export function espacoLigaRelogio(alvo: { tagName: string; type?: string; checked?: boolean }, janelaAberta = false): boolean {
  if (janelaAberta) return false
  if (alvo.tagName === 'INPUT') return alvo.type === 'radio' && alvo.checked === true
  return !['SELECT', 'TEXTAREA', 'BUTTON'].includes(alvo.tagName)
}

const plural = (n: number, um: string): string => `${n} ${um}${n === 1 ? '' : 's'}`

/** "1 hora, 1 minuto e 1 segundo", para quem ouve a tela. */
export function tempoFalado(seg: number): string {
  const partes = [
    [Math.floor(seg / 3600), 'hora'],
    [Math.floor((seg % 3600) / 60), 'minuto'],
    [seg % 60, 'segundo']
  ] as const
  const ditas = partes.filter(([n]) => n > 0).map(([n, nome]) => plural(n, nome))
  if (ditas.length === 0) return '0 segundos'
  const ultima = ditas.pop()!
  return ditas.length ? `${ditas.join(', ')} e ${ultima}` : ultima
}

export function rotuloDoMostrador(l: LeituraCronometro, modo: ModoCronometro): string {
  if (l.situacao === 'encerrado') return 'Tempo encerrado'
  if (l.situacao === 'esperando') return 'Descanso encerrado'
  if (l.situacao === 'descansando') return `Descanso, faltam ${tempoFalado(l.mostradorSeg)}`
  return modo === 'livre' ? tempoFalado(l.mostradorSeg) : `Faltam ${tempoFalado(l.mostradorSeg)}`
}

/** Os grupos de algarismos: [mm, ss], com a hora na frente quando existe. */
export function partesDoRelogio(seg: number): string[] {
  const dois = (n: number): string => String(n).padStart(2, '0')
  const horasCheias = Math.floor(seg / 3600)
  const resto = [dois(Math.floor((seg % 3600) / 60)), dois(seg % 60)]
  return horasCheias ? [String(horasCheias), ...resto] : resto
}

/** Antes de iniciar, mudar o modo ou um campo recomeça o bloco; o tempo de um card continua. */
export function comEscolhas(c: Cronometro, p: PreferenciasCronometro, mudanca: Partial<PreferenciasCronometro>): Cronometro {
  const n = { ...novoBloco(c, { ...p, ...mudanca }), arquivo: c.arquivo }
  if (c.blocoMin === null) return n
  return { ...n, blocoMin: c.blocoMin, blocoId: c.blocoId, revisaoId: c.revisaoId, alvoMin: 'alvoMin' in mudanca ? n.alvoMin : c.alvoMin, tempoMin: 'tempoMin' in mudanca ? n.tempoMin : c.tempoMin }
}

export const ROTULO_DO_BOTAO: Record<SituacaoCronometro, string> = {
  parado: 'Iniciar',
  estudando: 'Pausar',
  pausado: 'Continuar',
  encerrado: 'Concluir bloco',
  descansando: 'Voltar ao estudo',
  esperando: 'Voltar ao estudo'
}

/** 4.8: o tempo no cabeçalho do Bizu. null = sem bloco iniciado; `botao` null = tempo encerrado; `nome` null = contando. */
export function tempoNoBizu(c: Cronometro, l: LeituraCronometro): { tempo: string; nome: 'pausado' | 'descanso' | 'tempo encerrado' | null; botao: string | null } | null {
  if (!c.iniciadaEm) return null
  const s = l.situacao
  const nome = s === 'estudando' ? null : s === 'encerrado' ? 'tempo encerrado' : s === 'descansando' || s === 'esperando' ? 'descanso' : 'pausado'
  return { tempo: relogio(l.mostradorSeg), nome, botao: s === 'encerrado' ? null : ROTULO_DO_BOTAO[s] }
}

/** A linha embaixo do mostrador: `forte` vai em negrito. */
export function legendaDoCronometro(c: Cronometro, l: LeituraCronometro): { forte: string; resto: string } {
  const so = (resto: string) => ({ forte: '', resto })
  const estudado = horas(Math.floor(l.estudadoMs / 60_000))
  if (c.modo === 'livre') {
    if (c.alvoMin === null) return so('sem alvo')
    const alvo = c.alvoMin * 60
    const seg = Math.floor(l.estudadoMs / 1000)
    if (seg >= alvo && l.situacao !== 'parado') return { forte: 'alvo cumprido', resto: ` · +${relogio(seg - alvo)}` }
    return so(`de ${relogio(alvo)} · faltam ${relogio(alvo - seg)}`)
  }
  if (c.modo === 'regressivo') {
    if (l.situacao === 'parado') return so('o tempo desce até 00:00 e para')
    if (l.situacao === 'encerrado') return { forte: 'Tempo encerrado', resto: ` · ${estudado} estudados` }
    return so(`${estudado} estudados de ${horas(c.tempoMin)}`)
  }
  if (l.situacao === 'parado') return so(`${c.estudoMin} min de estudo, ${c.descansoMin} de descanso`)
  const total = c.blocoMin === null ? `${estudado} estudados` : `${Math.floor(l.estudadoMs / 60_000)} de ${c.blocoMin} min do bloco`
  if (l.situacao === 'descansando') return { forte: 'Descanso', resto: ` · ${total}` }
  if (l.situacao === 'esperando') return { forte: 'Descanso encerrado', resto: ` · ${total}` }
  return { forte: 'Estudo', resto: ` · ${l.rodada}º pomodoro · ${total}` }
}

/** Na tela cheia há um botão só: o Espaço faz o mesmo que ele, menos concluir, para um toque sem querer não encerrar o bloco. */
export function teclaDaTelaCheia(code: string, situacao: SituacaoCronometro): 'acionar' | 'sair' | null {
  if (code === 'Escape' || code === 'KeyF') return 'sair'
  return code === 'Space' && situacao !== 'encerrado' ? 'acionar' : null
}

/**
 * O botão principal faz o que estava escrito nele quando a pessoa tocou: a tela pode estar um passo atrás do relógio,
 * e um "Pausar" dado no instante em que o estudo acaba não pode começar outro estudo.
 */
export const acionarVisto = (c: Cronometro, visto: SituacaoCronometro, agora: number): Cronometro => (visto === 'estudando' ? pausarEstudo(c, agora) : acionar(c, agora))

/** Concluir para ir à bateria: nada continua correndo. Um descanso acaba ali, e "Continuar" abre uma etapa inteira. */
export function pararParaRegistrar(c: Cronometro, agora: number): Cronometro {
  const parado = pausarEstudo(c, agora)
  const { situacao } = lerCronometro(parado, agora)
  return situacao === 'descansando' || situacao === 'esperando' ? { ...parado, descansoDesde: null, etapaMs: 0 } : parado
}

/** Cobre o atraso de até um minuto que o navegador impõe a uma aba escondida. */
const SINAL_VALE_MS = 90_000

/** Há sinal quando uma etapa acabou de terminar; quem reabre o app depois não ouve som atrasado. */
export function sinalDeFim(antes: SituacaoCronometro | null, l: LeituraCronometro, agora: number): 'encerrado' | 'descansando' | 'esperando' | null {
  const s = l.situacao
  if (antes === null || antes === s || l.desde === null || agora - l.desde > SINAL_VALE_MS) return null
  return s === 'encerrado' || s === 'descansando' || s === 'esperando' ? s : null
}

// 6.42: as baterias anotadas durante o estudo
const contar = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`
export const resumoDaBateria = (b: BateriaAnotada): string =>
  [contar(b.certas, 'certa', 'certas'), contar(b.erradas, 'errada', 'erradas'), ...(b.brancos ? [`${b.brancos} em branco`] : [])].join(' · ')
export const perguntaRemoverBateria = (i: number, b: BateriaAnotada): string => `Remover a ${i + 1}ª bateria (${resumoDaBateria(b)})?`
export function resumoDasBaterias(l: BateriaAnotada[]): string {
  if (l.length === 0) return 'Nenhuma bateria anotada'
  const s = somarBaterias(l)
  return [contar(l.length, 'bateria', 'baterias'), contar(s.certas, 'certa', 'certas'), contar(s.erradas, 'errada', 'erradas'), `${s.brancos} em branco`].join(' · ')
}

const minSeg = (seg: number): string => {
  const min = Math.floor(seg / 60)
  const s = seg % 60
  return !min ? `${s} s` : s ? `${min} min ${String(s).padStart(2, '0')} s` : `${min} min`
}

/** 6.45: a meta de questões como a tela a mostra; null = sem meta neste estudo. */
export function linhasDaMeta(c: Cronometro, estudadoSeg: number): { texto: string; resto: string; ritmo: string; feitas: number; meta: number; cumprida: boolean } | null {
  const m = anotaBaterias(c) ? andamentoDaMeta(c.baterias, c.metaQuestoes) : null
  if (!m) return null
  const tempoMin = c.modo === 'livre' ? c.alvoMin : c.modo === 'regressivo' ? c.tempoMin : null
  const feito = ritmoPorQuestao(estudadoSeg, m.feitas)
  const pedido = tempoMin ? ritmoPorQuestao(tempoMin * 60, m.meta) : null
  return {
    texto: `${m.feitas} de ${contar(m.meta, 'questão', 'questões')}`,
    resto: !m.cumprida ? `${m.faltam === 1 ? 'Falta' : 'Faltam'} ${m.faltam}` : m.passou ? `Meta cumprida · +${m.passou}` : 'Meta cumprida',
    ritmo: [...(feito === null ? [] : [`Ritmo: ${minSeg(feito)} por questão.`]), ...(pedido === null ? [] : [`A meta pede ${minSeg(pedido)}${feito === null ? ' por questão' : ''}.`])].join(' '),
    feitas: m.feitas,
    meta: m.meta,
    cumprida: m.cumprida
  }
}

/** 6.43: o card que está no relógio. Sem bloco iniciado, nenhum. */
export const cardDoCrono = (c: Cronometro): string | null => (c.iniciadaEm ? (c.blocoId ?? c.revisaoId ?? (c.tipo === 'reforco' ? c.reforcoId : null)) : null)

/** 6.43: "Começar" num card. Sempre do zero e já correndo. */
export const comecarDoCard = (c: Cronometro, card: CardDoCrono, faltaMin: number, p: PreferenciasCronometro, agora: number): Cronometro =>
  acionar(abrirDoCard(novoBloco(c, p), card, faltaMin, p), agora)

/** O que se perderia ao começar outro card. null = nada a perguntar (também quando é o card que já está no relógio). */
export function estudoEmAndamento(c: Cronometro, cardId: string | null, agora: number): { minutos: number; questoes: number } | null {
  if (!c.iniciadaEm || (cardId !== null && cardDoCrono(c) === cardId)) return null
  const { certas, erradas, brancos } = somarBaterias(c.baterias)
  const minutos = Math.round(lerCronometro(c, agora).estudadoMs / 60_000)
  const questoes = certas + erradas + brancos
  return minutos || questoes ? { minutos, questoes } : null
}

/** O placar anotado no card do Mural; tudo zero apaga. Com motivo marcado, espera o número final. */
export const comPlacar = (c: Cronometro, b: BateriaAnotada): Cronometro => ({ ...c, baterias: b.certas + b.erradas + b.brancos === 0 && !Object.values(b.causas).some(Boolean) ? [] : [b] })

/** 6.45: a lista de baterias do estudo. Com alguma anotada, o fim passa pelo registro de bateria. */
export const comBaterias = (c: Cronometro, baterias: BateriaAnotada[]): Cronometro => ({ ...c, baterias, abrirBateria: c.abrirBateria || baterias.length > 0 })

/** Ao sair do campo: os motivos que passam das erradas saem. Uma lista de baterias não é juntada. */
export const apararPlacar = (c: Cronometro): Cronometro => (c.misto || c.baterias.length !== 1 ? c : comPlacar(c, apararCausas(somarBaterias(c.baterias))))

/** 6.43: o que, mudando no relógio, deixa velho o pedido de bateria que saiu dele. */
export const marcaDoRelogio = (c: Cronometro): string =>
  JSON.stringify([c.iniciadaEm, c.acumuladoMs, c.correndoDesde, c.descansoDesde, c.disciplinaId, c.tipo, c.misto, c.reforcoId, c.abrirBateria, c.blocoId, c.revisaoId, c.baterias])

/** Depois de salvar a bateria: só zera o relógio de onde o pedido veio. */
export const zeraORelogio = (c: Cronometro, pre: { source: PreBateria['source']; iniciadaEm: string }): boolean => pre.source === 'cronometro' && c.iniciadaEm === pre.iniciadaEm

/** 6.43: a matéria do card que está no relógio não troca. */
export const travaDeMateria = (c: Cronometro, itemId: string): string | null =>
  cardDoCrono(c) === itemId ? 'Este card está no cronômetro: o tempo não passa para outra matéria. Conclua ou zere para trocar.' : null

/** Card aberto no cronômetro e ainda não iniciado: o relógio acompanha a matéria nova. */
export const materiaDoCardTrocada = (c: Cronometro, itemId: string, disciplinaId: string): Cronometro =>
  !c.iniciadaEm && (c.blocoId === itemId || c.revisaoId === itemId) ? { ...c, disciplinaId } : c

export type CardParaConcluir = { id: string; previstoMin: number; feitoMin: number; topicoId: string | null }
export type Conclusao =
  | { tipo: 'erro'; texto: string }
  | { tipo: 'bateria'; pre: PreBateria }
  | { tipo: 'perguntar'; minutos: number; totalMin: number; previstoMin: number }
  | { tipo: 'bloco'; itemId: string; terminou: boolean }
  | { tipo: 'tempo' }

/** 6.43: o que "Concluir" faz, do Cronômetro ou do Mural. `card` é o que está no relógio; null se ele não existe mais. */
export function planoDeConclusao(c: Cronometro, minutos: number, porta: 'foco' | 'mural', card: CardParaConcluir | null): Conclusao {
  if (minutos < 1) return { tipo: 'erro', texto: 'Menos de 1 minuto: nada a registrar. Use "Zerar" para descartar.' }
  const para = destino(c)
  if (para === 'falta_reforco') return { tipo: 'erro', texto: 'Escolha o reforço antes de concluir o bloco.' }
  if (para === 'bateria') {
    const base = { disciplinaId: c.disciplinaId, duracaoMin: minutos, iniciadaEm: c.iniciadaEm!, source: 'cronometro' as const, ...(porta === 'mural' ? { voltarAoMural: true } : {}) }
    const placar = c.baterias.length ? apararCausas(somarBaterias(c.baterias)) : undefined
    // a revisão marcada conclui com o estudo, por qualquer porta (6.4); trocado o tipo para Reforço, ela fica
    const revisao = c.tipo !== 'reforco' && card ? c.revisaoId : null
    if (c.misto) return { tipo: 'bateria', pre: { ...base, misto: true, placar: placar ?? somarBaterias([]), blocoId: c.blocoId ?? null, ...(revisao ? { revisaoId: revisao } : {}) } }
    // no Mural a bateria fica ligada ao card e o conclui; pelo Cronômetro o bloco segue pela baixa
    const ligado = c.tipo === 'reforco' ? c.reforcoId : (revisao ?? (porta === 'mural' && card && card.id === cardDoCrono(c) ? card.id : null))
    return {
      tipo: 'bateria',
      pre: { ...base, tipo: c.tipo, ...(placar ? { placar } : {}), ...(ligado ? { metaItemId: ligado, topicoId: card?.id === ligado ? card.topicoId : null } : {}), ...(porta === 'mural' && ligado ? {} : { blocoId: c.blocoId ?? null }) }
    }
  }
  if (para === 'reforco') return { tipo: 'bloco', itemId: c.reforcoId!, terminou: false }
  if (c.revisaoId && card) return { tipo: 'bloco', itemId: c.revisaoId, terminou: true }
  if (porta === 'mural' && c.blocoId && card && !cobreOBloco(card.previstoMin, card.feitoMin + minutos)) return { tipo: 'perguntar', minutos, totalMin: card.feitoMin + minutos, previstoMin: card.previstoMin }
  return { tipo: 'tempo' }
}

/** 6.43: a pergunta antes de começar outro card. */
export function textoDoAndamento(atual: string, e: { minutos: number; questoes: number }, novo: string): string {
  const questoes = e.questoes ? ` e ${contar(e.questoes, 'questão', 'questões')}` : ''
  return `${atual} está com ${horas(e.minutos)}${questoes}. Esse tempo não passa para ${atual === novo ? 'o outro bloco' : novo}.`
}
