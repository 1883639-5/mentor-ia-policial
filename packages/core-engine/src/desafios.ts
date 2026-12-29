// SPEC 6.25 — desafios do Coruja: candidatos pelos pontos fracos, sorteio, medida e blocos do mentor.
import type { Formato } from './formato'
import { porNivel, type NivelMentor } from './mentor'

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
}
export type Candidato = { desafio: Desafio; peso: number }

const MIN_QUESTOES = 10
const MIN_DESCUIDOS = 3
const pct = (x: number) => `${Math.round(x * 100)}%`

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
  return r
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
