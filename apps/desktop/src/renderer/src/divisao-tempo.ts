// SPEC 6.16 e 6.17 — o que se digita e o que aparece na divisão do tempo entre as matérias. Sem React.
import { ajustarParte, porcentagens, type Partes } from '@pf/core-engine'
import { horas } from './formato'

export type Unidade = 'pct' | 'sessoes' | 'horas' | 'blocos'
/** Ciclo: passos de meia hora. Cronograma: passos de um bloco. */
export type Conta = { modo: 'ciclo' | 'cronograma'; blocoMin: number; maximo?: number; linhas: { id: string; nome: string; s: number; /** matéria fora do edital */ extra?: boolean }[] }

/** 168h por volta: o limite do que o banco aceita. */
const MAXIMO_PASSOS = 336

export const unidadesDe = (modo: Conta['modo']): Unidade[] => (modo === 'ciclo' ? ['pct', 'sessoes', 'horas'] : ['pct', 'blocos'])

export function unidadeSalva(modo: Conta['modo'], salva: string | null): Unidade {
  return unidadesDe(modo).find((u) => u === salva) ?? 'pct'
}

export function sessoesDe(passos: number, blocoMin: number): number {
  return Math.ceil((passos * 30) / blocoMin)
}

const passosDasSessoes = (n: number, blocoMin: number) => Math.max(1, Math.floor((n * blocoMin) / 30))
const valor = (p: Partes, id: string) => p.valores[id] ?? 0
const total = (c: Conta, p: Partes) => c.linhas.reduce((a, l) => a + valor(p, l.id), 0)

/** A porcentagem de cada matéria, somando 100. */
export function percentuais(c: Conta, p: Partes): Record<string, number> {
  const v = porcentagens(c.linhas.map((l) => valor(p, l.id)))
  return Object.fromEntries(c.linhas.map((l, i) => [l.id, v[i]!]))
}

export type Grupo = 'edital' | 'extras'
const doGrupo = (c: Conta, g: Grupo) => c.linhas.filter((l) => !!l.extra === (g === 'extras'))

/** A porcentagem do edital e a das extras, tiradas do total de cada grupo: somar as das linhas, já arredondadas, erra. */
export function porcentagensDosGrupos(c: Conta, p: Partes): Record<Grupo, number> {
  const [edital, extras] = porcentagens([doGrupo(c, 'edital'), doGrupo(c, 'extras')].map((linhas) => linhas.reduce((a, l) => a + valor(p, l.id), 0)))
  return { edital: edital!, extras: extras! }
}

/** O rodapé da tabela: o total numa unidade, de todas as linhas ou só de um grupo. */
export function somaNaUnidade(c: Conta, p: Partes, u: Unidade, grupo?: Grupo): string {
  const linhas = grupo ? doGrupo(c, grupo) : c.linhas
  const soma = (f: (id: string) => number) => linhas.reduce((a, l) => a + f(l.id), 0)
  if (u === 'pct') {
    if (grupo) return `${porcentagensDosGrupos(c, p)[grupo]}%`
    const pcts = percentuais(c, p)
    return `${soma((id) => pcts[id] ?? 0)}%`
  }
  if (u === 'horas') return horas(soma((id) => valor(p, id)) * 30)
  if (u === 'blocos') return blocos(soma((id) => valor(p, id)))
  const n = soma((id) => sessoesDe(valor(p, id), c.blocoMin))
  return `${n} ${n === 1 ? 'sessão' : 'sessões'}`
}

/** No Ciclo em % e sempre no Cronograma o total não muda: para um ganhar, as outras cedem. */
const totalFixo = (c: Conta, u: Unidade) => c.modo === 'cronograma' || u === 'pct'
const minimoDe = (c: Conta, p: Partes): 0 | 1 => (c.modo === 'ciclo' || total(c, p) >= c.linhas.length ? 1 : 0)
/** O máximo por matéria só vale quando o total cabe nele. */
const maximoDe = (c: Conta, p: Partes) => (c.maximo !== undefined && total(c, p) <= c.maximo * c.linhas.length ? c.maximo : undefined)

/** `id` passa a ter `passos`, dentro dos limites. Sem mudança, devolve o próprio `p`. */
function aplicar(c: Conta, p: Partes, id: string, u: Unidade, passos: number): Partes {
  let novo: Partes
  if (totalFixo(c, u)) {
    const maximo = maximoDe(c, p)
    novo = ajustarParte({ itens: c.linhas, partes: p, id, passos, minimo: minimoDe(c, p), ...(maximo === undefined ? {} : { maximo }) })
  } else {
    const n = Math.max(1, Math.min(MAXIMO_PASSOS, passos))
    novo = { valores: { ...p.valores, [id]: n }, ajustadas: [...p.ajustadas.filter((x) => x !== id), id] }
  }
  // só muda no sentido pedido: o mínimo não faz um − aumentar
  return Math.sign(novo.valores[id]! - valor(p, id)) === Math.sign(passos - valor(p, id)) && novo.valores[id] !== valor(p, id) ? novo : p
}

const numero = (t: string) => Number(t.replace(',', '.'))
const comVirgula = (n: number) => String(n).replace('.', ',')
const blocos = (n: number) => `${n} ${n === 1 ? 'bloco' : 'blocos'}`

/** "40", "40%", "8h30", "8:30", "8,5", "30 min" → número na medida da unidade (horas em minutos); null = não é valor. */
function ler(u: Unidade, texto: string): number | null {
  const t = texto.trim().toLowerCase()
  if (u === 'sessoes' || u === 'blocos') return /^\d+$/.test(t) ? Number(t) : null
  if (u === 'pct') {
    const m = /^(\d+(?:[.,]\d+)?)\s*%?$/.exec(t)
    return m ? numero(m[1]!) : null
  }
  const minutos = /^(\d+)\s*min$/.exec(t)
  if (minutos) return Number(minutos[1])
  const relogio = /^(\d+)\s*[h:]\s*([0-5]?\d)?$/.exec(t)
  if (relogio) return Number(relogio[1]) * 60 + Number(relogio[2] ?? 0)
  return /^\d+(?:[.,]\d+)?$/.test(t) ? Math.round(numero(t) * 60) : null
}

function avisoDe(c: Conta, antes: Partes, depois: Partes, id: string, u: Unidade, pedido: number, passos: number): string | null {
  const final = valor(depois, id)
  if (passos > final) {
    if (!totalFixo(c, u)) return `O máximo é ${MAXIMO_PASSOS / 2}h por volta.`
    const nome = c.linhas.find((l) => l.id === id)?.nome ?? ''
    if (maximoDe(c, antes) === final) return `${nome} já está no máximo: 2 blocos por dia.`
    const teto = `O máximo aqui é ${percentuais(c, depois)[id]}%`
    if (minimoDe(c, antes) === 0) return `${teto}: são ${blocos(total(c, antes))} no período.`
    return `${teto}: cada uma das outras matérias fica com pelo menos ${c.modo === 'ciclo' ? '30 min' : '1 bloco'}.`
  }
  if ((u === 'sessoes' || u === 'blocos') && pedido < 1) return `O mínimo é ${c.modo === 'ciclo' ? '30 min' : '1 bloco'}.`
  if (passos < final && totalFixo(c, u) && (maximoDe(c, antes) ?? Infinity) * (c.linhas.length - 1) === total(c, antes) - final) {
    const nome = c.linhas.find((l) => l.id === id)?.nome ?? ''
    return `${nome} não desce daqui: as outras matérias já estão no máximo de 2 blocos por dia.`
  }
  if (u === 'pct') {
    const virou = percentuais(c, depois)[id]!
    if (virou === pedido) return null
    const anda = c.modo === 'ciclo' ? 'O tempo anda em meias horas' : 'O cronograma anda em blocos inteiros'
    const tempo = c.modo === 'ciclo' ? horas(final * 30) : blocos(final)
    return `${anda}: ${comVirgula(pedido)}% virou ${virou}% (${tempo}).`
  }
  if (u === 'horas' && final * 30 !== pedido) return `O tempo anda em meias horas: ficou ${horas(final * 30)}.`
  return null
}

export function mudar(c: Conta, p: Partes, id: string, u: Unidade, texto: string): { partes: Partes; aviso: string | null } {
  const nada = { partes: p, aviso: null }
  const pedido = ler(u, texto)
  if (pedido === null || (totalFixo(c, u) && c.linhas.length === 1)) return nada
  if (u === 'pct' && pedido === percentuais(c, p)[id]) return nada
  const passos = u === 'pct' ? Math.round((pedido * total(c, p)) / 100) : u === 'sessoes' ? passosDasSessoes(pedido, c.blocoMin) : u === 'horas' ? Math.round(pedido / 30) : pedido
  const partes = aplicar(c, p, id, u, passos)
  return { partes, aviso: avisoDe(c, p, partes, id, u, pedido, passos) }
}

export function andar(c: Conta, p: Partes, id: string, u: Unidade, sentido: 1 | -1): Partes {
  const passos = u === 'sessoes' ? passosDasSessoes(sessoesDe(valor(p, id), c.blocoMin) + sentido, c.blocoMin) : valor(p, id) + sentido
  return aplicar(c, p, id, u, passos)
}

export function pode(c: Conta, p: Partes, id: string, u: Unidade): { descer: boolean; subir: boolean } {
  return { descer: andar(c, p, id, u, -1) !== p, subir: andar(c, p, id, u, 1) !== p }
}
