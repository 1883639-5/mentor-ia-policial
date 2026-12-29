// SPEC 6.25 — desafios do Coruja: candidatos pelos pontos fracos, sorteio, medida e blocos do mentor.
import { duracaoEmTexto } from './concurso'
import type { Formato } from './formato'
import { porNivel, type NivelMentor } from './mentor'
import { somarDias } from './tempo'

export const TIPOS_ANTIGOS = ['questoes', 'atencao', 'manha', 'reforcos', 'semana', 'arena', 'terreno'] as const
export const TIPOS_NOVOS = ['retorno', 'mira', 'marcha', 'ordem', 'pontocego', 'volume', 'varredura', 'ronda', 'memoria', 'prova', 'leitura', 'bandeira'] as const
export const TIPOS_DESAFIO = [...TIPOS_ANTIGOS, ...TIPOS_NOVOS, 'lendario'] as const
export type TipoDesafio = (typeof TIPOS_DESAFIO)[number]
/** os que respondem a uma queda: só eles entram na segunda vaga da semana */
export const TIPOS_DE_QUEDA: readonly TipoDesafio[] = ['retorno', 'mira', 'marcha', 'ordem']
export const IDS_LENDARIOS = ['alvorada-2027', 'folia-2027', 'tiradentes-2027', 'inverno-2027', 'setembro-2027', 'guarda-2027'] as const
export type IdLendario = (typeof IDS_LENDARIOS)[number]

export type Desafio = {
  /** tipo, ou tipo:disciplina — é o que o sorteio evita repetir */
  chave: string
  tipo: TipoDesafio
  nome: string
  texto: string
  porque: string
  /** nível do mentor quando o desafio nasceu: 1 fácil, 2 médio, 3 difícil; são as estrelas do brevê */
  dificuldade: 1 | 2 | 3
  alvo: number
  unidade: string
  /** acerto mínimo em fração, nos desafios de questões */
  acerto: number | null
  formato: Formato
  /** hora limite (SP), no Plantão da manhã */
  hora: number | null
  prazoDias: number
  extraMin: number
  disciplinaId: string | null
  /** Ponto cego: o assunto */
  topicoId?: string | null
  /** Varredura e Fincar bandeira: as matérias ou os assuntos fixados na oferta */
  ids?: string[]
  /** Varredura: minutos pedidos em cada matéria */
  porItemMin?: number
  /** Ordem de serviço: a fração dos blocos pedida */
  pct?: number
  lendario?: IdLendario
}

/** O texto da faixa do brevê, em maiúsculas; em `ordem` sai da dificuldade, que a ficha do colega também tem. */
export function faixaDoBreve(d: Pick<Desafio, 'tipo' | 'alvo' | 'unidade' | 'dificuldade'>): string {
  const i = (d.dificuldade ?? 2) - 1
  if (d.tipo === 'ordem') return `${[60, 75, 90][i]}% FEITO`
  if (d.tipo === 'marcha') return i === 2 ? 'RITMO +15%' : 'RITMO DE ANTES'
  return `${d.alvo} ${d.unidade}`.toUpperCase()
}

export type EntradaDesafios = {
  nivel: NivelMentor
  /** desempenho por matéria nos últimos 28 dias */
  materias: { id: string; nome: string; N: number; AL: number; regua: number; w: number; formato: Formato }[]
  /** erros por falta de atenção ou interpretação nos últimos 28 dias */
  descuidos: { id: string; nome: string; erros: number; total: number; formato: Formato }[]
  /** dias em que o primeiro estudo começou depois das 12h, de quantos */
  diasTarde: number
  diasMedidos: number
  reforcosAbertos: number
  diasEstudados14: number
  arenaVencidos: number
  topicosNovos: number
  /** os números dos 12 desafios novos; sem eles, só os 7 antigos */
  novos?: EntradaNovos
}

export type EntradaNovos = {
  /** diasParado: dias completos sem registro antes de hoje; estudouAntes: dias com 30 min nos 14 que terminam no último registro */
  retorno: { diasParado: number; estudouAntes: number }
  /** matérias com 10+ questões nas duas janelas de 28 dias; acertos em fração */
  quedas: { id: string; nome: string; formato: Formato; antes: number; agora: number }[]
  /** minutos */
  ritmo: { semana: number; media: number; diasDeUso: number }
  /** null no Ciclo */
  blocos: { atrasados: number; proximos: number } | null
  errosPorAssunto: { topicoId: string; disciplinaId: string; titulo: string; erros: number; formato: Formato }[]
  tempo14: { total: number; questoes: number }
  /** vazia com menos de 14 dias de uso */
  paradas: { id: string; nome: string }[]
  revisoes: { atrasadas: number; ateOFim: number }
  cards14: { respondidos: number; certos: number }
  /** semNenhum: nunca lançou um simulado, e diasSem conta desde o começo do uso */
  simulado: { diasSem: number; editalVisto: number; semNenhum?: boolean }
  paginas: { semana: number; anterior: number }
  /** assuntos Iniciados há 14 dias ou mais */
  abertos: string[]
}
export type Candidato = { desafio: Desafio; peso: number }

const MIN_QUESTOES = 10
const MIN_DESCUIDOS = 3
const pct = (x: number) => `${Math.round(x * 100)}%`
const centesimos = (x: number) => Math.round(x * 100) / 100
/** folga para a conta em fração não perder o caso exato (0,71 − 0,61; 0,7 × 30) */
const EPS = 1e-9
const emLista = (nomes: string[]) => (nomes.length < 2 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`)

export function candidatosDesafio(e: EntradaDesafios): Candidato[] {
  const n = <T>(a: T, b: T, c: T): T => porNivel(e.nivel, [a, b, c])
  const base = { dificuldade: n<1 | 2 | 3>(1, 2, 3), acerto: null, hora: null, extraMin: 0, disciplinaId: null, formato: 'ce' as Formato, prazoDias: 7 }
  const r: Candidato[] = []

  const questoes = (tipo: 'questoes' | 'atencao', m: { id: string; nome: string; formato: Formato }, alvo: number, dias: number, acertoCe: number, extraMin: number): Omit<Desafio, 'nome' | 'porque'> => {
    const acerto = Math.round((acertoCe + (m.formato === 'me' ? 0.1 : 0)) * 100) / 100
    return { ...base, chave: `${tipo}:${m.id}`, tipo, texto: `${alvo} questões de ${m.nome} em ${dias} dias, com ${pct(acerto)} ${m.formato === 'me' ? 'de acerto' : 'líquido'}`, alvo, unidade: 'questões', acerto, formato: m.formato, prazoDias: dias, extraMin, disciplinaId: m.id }
  }

  const fracas = e.materias.filter((m) => m.N >= MIN_QUESTOES && m.AL < m.regua).sort((a, b) => (b.regua - b.AL) * b.w - (a.regua - a.AL) * a.w)
  fracas.slice(0, 3).forEach((m, i) =>
    r.push({
      peso: 4 - i,
      desafio: { ...questoes('questoes', m, n(30, 45, 60), n(7, 5, 4), n(0.5, 0.6, 0.65), n(0, 40, 70)), nome: 'Acerto de contas', porque: `${m.nome} está em ${pct(m.AL)} ${m.formato === 'me' ? 'de acerto' : 'líquido'} nos últimos 28 dias${i === 0 && fracas.length > 1 ? ', a que mais pesa contra você' : ''}.` }
    })
  )

  const descuido = [...e.descuidos].filter((d) => d.erros >= MIN_DESCUIDOS).sort((a, b) => b.erros - a.erros)[0]
  if (descuido)
    r.push({ peso: 2, desafio: { ...questoes('atencao', descuido, n(25, 40, 60), n(6, 5, 4), n(0.5, 0.6, 0.7), n(0, 30, 60)), nome: 'Olho vivo', porque: `${descuido.erros} dos seus ${descuido.total} erros em ${descuido.nome} foram de atenção ou leitura, não de conteúdo.` } })

  if (e.diasMedidos >= 3 && e.diasTarde * 2 >= e.diasMedidos) {
    const [alvo, hora] = [n(3, 4, 5), n(10, 9, 8)]
    r.push({ peso: 2, desafio: { ...base, chave: 'manha', tipo: 'manha', nome: 'Plantão da manhã', texto: `${alvo} dias com o primeiro bloco feito até as ${hora}h`, porque: 'Seu primeiro estudo do dia tem saído depois do meio-dia.', alvo, unidade: 'dias', hora } })
  }

  if (e.reforcosAbertos >= 2) {
    const alvo = Math.min(e.reforcosAbertos, n(2, 3, 4))
    r.push({ peso: 3, desafio: { ...base, chave: 'reforcos', tipo: 'reforcos', nome: 'Sem dever nada', texto: `${alvo} reforços feitos no prazo em 7 dias`, porque: `Você tem ${e.reforcosAbertos} reforços abertos.`, alvo, unidade: 'reforços' } })
  }

  if (e.diasEstudados14 < 10) {
    const alvo = n(5, 6, 7)
    r.push({ peso: 2, desafio: { ...base, chave: 'semana', tipo: 'semana', nome: 'Semana cheia', texto: `${alvo} dias com 30 minutos ou mais, em 7`, porque: `Nas últimas duas semanas você estudou em ${e.diasEstudados14} de 14 dias.`, alvo, unidade: 'dias' } })
  }

  if (e.arenaVencidos >= 40) {
    const alvo = n(100, 200, 300)
    r.push({ peso: 2, desafio: { ...base, chave: 'arena', tipo: 'arena', nome: 'Baralho em dia', texto: `${alvo} cards revisados na Arena em 7 dias`, porque: `${e.arenaVencidos} cards estão vencidos na Arena.`, alvo, unidade: 'cards' } })
  }

  const novos = n(3, 4, 6)
  if (e.topicosNovos >= novos)
    r.push({ peso: 1, desafio: { ...base, chave: 'terreno', tipo: 'terreno', nome: 'Terreno novo', texto: `${novos} tópicos novos do edital em 7 dias`, porque: `${e.topicosNovos} tópicos do edital ainda não foram abertos.`, alvo: novos, unidade: 'tópicos' } })
  if (e.novos) r.push(...candidatosNovos(e.novos, n, base))
  return r
}

type Base = Pick<Desafio, 'dificuldade' | 'acerto' | 'hora' | 'extraMin' | 'disciplinaId' | 'formato' | 'prazoDias'>

/** Os 12 de SPEC 6.25. Metas em [fácil, médio, difícil]; nenhum soma tempo do mentor. */
function candidatosNovos(e: EntradaNovos, n: <T>(a: T, b: T, c: T) => T, base: Base): Candidato[] {
  const r: Candidato[] = []
  const entra = (d: Pick<Desafio, 'tipo' | 'nome' | 'texto' | 'porque' | 'alvo' | 'unidade'> & Partial<Desafio>, peso = 2) => r.push({ peso, desafio: { ...base, chave: d.tipo, ...d } })

  if (e.retorno.diasParado >= 4 && e.retorno.estudouAntes >= 4) {
    const alvo = n(2, 3, 4)
    entra({ tipo: 'retorno', nome: 'Rota de volta', texto: `${alvo} dias seguidos com 30 min, em até 7 dias`, porque: `Você ficou ${e.retorno.diasParado} dias parado. Não precisa compensar nada: só voltar.`, alvo, unidade: 'dias' })
  }

  const queda = e.quedas.filter((q) => q.antes - q.agora >= 0.1 - EPS).sort((a, b) => b.antes - b.agora - (a.antes - a.agora))[0]
  if (queda) {
    const antes = centesimos(queda.antes)
    const acerto = n(centesimos(antes - 0.05), antes, Math.min(centesimos(antes + 0.05), 0.95))
    const [alvo, prazoDias] = [n(30, 45, 60), n(7, 7, 6)]
    const meta = n(`a até 5 pontos de ${pct(antes)}`, `de volta a ${pct(antes)}`, `com ${pct(acerto)}`)
    entra({ tipo: 'mira', chave: `mira:${queda.id}`, nome: 'Zerar a mira', texto: `${alvo} questões de ${queda.nome} em ${prazoDias} dias, ${meta}`, porque: `${queda.nome} foi de ${pct(queda.antes)} para ${pct(queda.agora)}. Hora de ajustar a pontaria.`, alvo, unidade: 'questões', acerto, formato: queda.formato, prazoDias, disciplinaId: queda.id }, 3)
  }

  const { semana, media, diasDeUso } = e.ritmo
  if (diasDeUso >= 35 && media >= 120 && semana <= media * 0.7 + EPS) {
    const alvo = Math.round((media * n(0.9, 1, 1.15)) / 30) * 30
    entra({ tipo: 'marcha', nome: 'Marcha forçada', texto: `${duracaoEmTexto(alvo)} de estudo em 7 dias`, porque: `Sua média era ${duracaoEmTexto(Math.round(media))} por semana; a última teve ${duracaoEmTexto(semana)}.`, alvo, unidade: 'min' })
  }

  if (e.blocos && e.blocos.atrasados >= 3 && e.blocos.proximos >= 3) {
    const fracao = n(0.6, 0.75, 0.9)
    entra({ tipo: 'ordem', nome: 'Ordem de serviço', texto: `Cumprir ${pct(fracao)} dos blocos dos próximos 7 dias`, porque: `${e.blocos.atrasados} blocos ficaram para trás na semana. O plano só funciona cumprido.`, alvo: Math.ceil(e.blocos.proximos * fracao - EPS), unidade: 'blocos', pct: fracao })
  }

  const cego = e.errosPorAssunto.filter((a) => a.erros >= 3).sort((a, b) => b.erros - a.erros)[0]
  if (cego) {
    const [alvo, prazoDias] = [n(15, 20, 30), n(7, 6, 5)]
    const acerto = centesimos(n(0.5, 0.6, 0.7) + (cego.formato === 'me' ? 0.1 : 0))
    entra({ tipo: 'pontocego', chave: `pontocego:${cego.topicoId}`, nome: 'Ponto cego', texto: `${alvo} questões de ${cego.titulo} em ${prazoDias} dias, com ${pct(acerto)} ${cego.formato === 'me' ? 'de acerto' : 'líquido'}`, porque: `${cego.titulo} já aparece ${cego.erros} vezes no seu caderno. Escolha o assunto ao registrar.`, alvo, unidade: 'questões', acerto, formato: cego.formato, prazoDias, disciplinaId: cego.disciplinaId, topicoId: cego.topicoId })
  }

  const { total, questoes } = e.tempo14
  if (total >= 300 && questoes < total * 0.25) {
    const alvo = n(80, 150, 250)
    entra({ tipo: 'volume', nome: 'Volume de fogo', texto: `${alvo} questões em 10 dias, de qualquer matéria`, porque: `Só ${Math.floor((questoes / total) * 100)}% do seu tempo foi em questões. A prova cobra o resto.`, alvo, unidade: 'questões', prazoDias: 10 })
  }

  if (e.paradas.length >= 3) {
    const alvo = Math.min(n(2, 3, 4), e.paradas.length)
    const porItemMin = n(30, 30, 45)
    entra({ tipo: 'varredura', nome: 'Varredura', texto: `Estudar ${alvo} das matérias paradas, ${porItemMin} min cada, em 7 dias`, porque: `${emLista(e.paradas.slice(0, 3).map((p) => p.nome))} estão paradas há 14 dias ou mais.`, alvo, unidade: 'matérias', porItemMin, ids: e.paradas.map((p) => p.id) })
  }

  if (e.revisoes.atrasadas >= 3) {
    const alvo = Math.min(n(3, 5, 7), e.revisoes.ateOFim)
    entra({ tipo: 'ronda', nome: 'Ronda das revisões', texto: `Concluir ${alvo} revisões marcadas em 7 dias`, porque: `${e.revisoes.atrasadas} revisões passaram da data. O que não se revê, se perde.`, alvo, unidade: 'revisões' })
  }

  const { respondidos, certos } = e.cards14
  if (respondidos >= 30 && certos < respondidos * 0.7 - EPS) {
    const alvo = n(50, 100, 150)
    const acerto = n(0.7, 0.8, 0.85)
    entra({ tipo: 'memoria', nome: 'Memória de serviço', texto: `${alvo} cards revistos em 7 dias, com ${pct(acerto)} de acerto`, porque: `Você acertou ${Math.floor((certos / respondidos) * 100)}% dos cards nas últimas duas semanas.`, alvo, unidade: 'cards', acerto })
  }

  const { diasSem, editalVisto, semNenhum } = e.simulado
  if (diasSem >= 30 && editalVisto >= 0.2 - EPS) {
    const prazoDias = n(14, 10, 7)
    entra({ tipo: 'prova', nome: 'Prova de fogo', texto: `1 simulado lançado em até ${prazoDias} dias`, porque: semNenhum ? `Você estuda há ${diasSem} dias e ainda não lançou um simulado.` : `Faz ${diasSem} dias do seu último simulado.`, alvo: 1, unidade: 'simulado', prazoDias })
  }

  const { semana: lidas, anterior } = e.paginas
  if (anterior >= 30 && lidas <= anterior * 0.7 + EPS) {
    const alvo = n(60, 120, 200)
    entra({ tipo: 'leitura', nome: 'Marcha de leitura', texto: `${alvo} páginas em 7 dias`, porque: `Foram ${lidas} páginas nesta semana, contra ${anterior} na anterior.`, alvo, unidade: 'páginas' })
  }

  if (e.abertos.length >= 3) {
    const alvo = Math.min(n(1, 2, 4), e.abertos.length)
    const unidade = alvo === 1 ? 'assunto' : 'assuntos'
    entra({ tipo: 'bandeira', nome: 'Fincar bandeira', texto: `Finalizar ${alvo} ${unidade} ${alvo === 1 ? 'iniciado' : 'iniciados'} em 10 dias`, porque: `${e.abertos.length} assuntos estão abertos há mais de duas semanas.`, alvo, unidade, prazoDias: 10, ids: e.abertos })
  }
  return r
}

/** `semana`: oferta do domingo, ou a segunda da semana por uma queda; `lendario` não conta nas duas. */
export const VAGAS = ['semana', 'queda', 'lendario'] as const
export type Vaga = (typeof VAGAS)[number]

const DESCANSO_SEMANAS = 3

/** As chaves oferecidas nas 3 semanas anteriores à informada; `semana` é o domingo ISO. */
export function emDescanso(ofertas: { chave: string; semana: string }[], semana: string): Set<string> {
  const desde = somarDias(semana, -7 * DESCANSO_SEMANAS)
  return new Set(ofertas.filter((o) => o.semana >= desde && o.semana < semana).map((o) => o.chave))
}

const PESO_DA_QUEDA: Partial<Record<TipoDesafio, number>> = { retorno: 4, mira: 3, marcha: 2, ordem: 2 }

/** Quem entra no sorteio de cada vaga: no Modo Atraso, só a Rota de volta, pela vaga da queda. */
export function candidatosDaVaga(cs: Candidato[], vaga: 'semana' | 'queda', o: { modoAtraso: boolean; fora: Set<string> }): Candidato[] {
  const livres = cs.filter((c) => !o.fora.has(c.desafio.chave))
  if (vaga === 'semana') return o.modoAtraso ? [] : livres
  return livres.filter((c) => (o.modoAtraso ? c.desafio.tipo === 'retorno' : TIPOS_DE_QUEDA.includes(c.desafio.tipo))).map((c) => ({ ...c, peso: PESO_DA_QUEDA[c.desafio.tipo]! }))
}

/** FNV-1a: um número de 0 a 1 que só depende do texto. */
function acaso(semente: string): number {
  let h = 2166136261
  for (let i = 0; i < semente.length; i++) h = Math.imul(h ^ semente.charCodeAt(i), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 2246822519)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

/** Sorteio ponderado e repetível; evita a chave informada quando há outra opção. */
export function sortearDesafio(candidatos: Candidato[], semente: string, evitar: string | null): Desafio | null {
  const outros = candidatos.filter((c) => c.desafio.chave !== evitar)
  const lista = outros.length ? outros : candidatos
  let x = acaso(semente) * lista.reduce((s, c) => s + c.peso, 0)
  for (const c of lista) if ((x -= c.peso) < 0) return c.desafio
  return lista.at(-1)?.desafio ?? null
}

export type MedidaDesafio = { feito: number; acerto: number | null }
export function avaliarDesafio(d: Pick<Desafio, 'alvo' | 'acerto'>, m: MedidaDesafio): { feito: number; alvo: number; cumprido: boolean } {
  return { feito: m.feito, alvo: d.alvo, cumprido: m.feito >= d.alvo && (d.acerto === null || (m.acerto !== null && m.acerto >= d.acerto - 1e-9)) }
}

export const BLOCO_DESAFIO_MAX = 40
export const BLOCO_DESAFIO_MIN = 15

/** Blocos do mentor em dias diferentes, dentro do que resta do teto. `datas`: do aceite até o menor entre prazo, sábado e fim do cronograma. */
export function blocosDoDesafio(e: { extraMin: number; restante: number; datas: string[]; minutosPorDia: number[] }): { data: string; duracaoMin: number }[] {
  const total = Math.min(e.extraMin, e.restante)
  if (total < BLOCO_DESAFIO_MIN) return []
  const dias = e.datas.filter((_, i) => (e.minutosPorDia[i] ?? 0) > 0)
  const n = Math.min(Math.ceil(total / BLOCO_DESAFIO_MAX), dias.length)
  if (n === 0) return []
  const cada = Math.min(BLOCO_DESAFIO_MAX, Math.floor(total / n))
  const passo = dias.length / n
  return Array.from({ length: n }, (_, i) => ({ data: dias[Math.floor(i * passo)]!, duracaoMin: cada }))
}
