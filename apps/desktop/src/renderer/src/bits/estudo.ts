// SPEC 6.47: o que o cronômetro em bits escreve e o brasão de cada concurso. Sem React nem canvas, para testar.
import { somarBaterias, type BateriaAnotada, type SituacaoCronometro } from '@pf/core-engine'
import linhasDosBrasoes from './brasoes.json'

export type BateriaEmPontos = { numero: string; certas: number; erradas: number; brancos: number; placar: string }
export type EstudoEmBits = {
  /** sob a matéria: o tipo e a meta, ou a situação quando o estudo parou */
  linha: string
  /** as três últimas, da mais antiga para a mais nova */
  ultimas: BateriaEmPontos[]
  total: string[]
}

const PAROU: Partial<Record<SituacaoCronometro, string>> = { pausado: 'Pausado', descansando: 'Descanso', esperando: 'Fim do descanso', encerrado: 'Tempo encerrado' }
const NA_LISTA = 3
const contar = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`

export function estudoEmBits(situacao: SituacaoCronometro, tipo: string, baterias: BateriaAnotada[], meta?: string): EstudoEmBits {
  const s = somarBaterias(baterias)
  const antes = Math.max(0, baterias.length - NA_LISTA)
  return {
    linha: PAROU[situacao] ?? (meta ? `${tipo} · ${meta}` : tipo),
    ultimas: baterias.slice(antes).map(({ certas, erradas, brancos }, i) => ({
      numero: String(antes + i + 1).padStart(2, '0'),
      certas,
      erradas,
      brancos,
      placar: `${certas} C  ${erradas} E${brancos ? `  ${brancos} B` : ''}`
    })),
    total: baterias.length ? [contar(baterias.length, 'bateria', 'baterias'), contar(s.certas, 'certa', 'certas'), contar(s.erradas, 'errada', 'erradas') + (s.brancos ? ` · ${s.brancos} em branco` : '')] : []
  }
}

/** Os enfeites do canto, como nos wallpapers: a sigla, ela em hexadecimal e a coordenada da sede. */
const SEDES: Record<string, { sigla: string; onde: string }> = {
  'pf-agente': { sigla: 'PF', onde: '15°47′S 47°52′W' },
  prf: { sigla: 'PRF', onde: '15°47′S 47°52′W' },
  'pmpr-cadete': { sigla: 'PMPR', onde: '25°25′S 49°16′W' },
  'pcpr-delegado': { sigla: 'PCPR', onde: '25°25′S 49°16′W' },
  neutro: { sigla: 'DelogoCon', onde: '' }
}

/** `tom` de 1 (escuro) a 5 (claro), como na arte original. */
export type PontoDoBrasao = { x: number; y: number; tom: number }
export type BrasaoEmPontos = { id: string; sistema: string; hex: string; onde: string; largura: number; altura: number; pontos: PontoDoBrasao[] }

const LINHAS: Record<string, string[]> = linhasDosBrasoes
const prontos = new Map<string, BrasaoEmPontos>()

/** O concurso criado pela pessoa não tem brasão: fica com o emblema do app. */
export function brasaoEmPontos(concurso: string): BrasaoEmPontos {
  const id = Object.hasOwn(LINHAS, concurso) ? concurso : 'neutro'
  const pronto = prontos.get(id)
  if (pronto) return pronto
  const linhas = LINHAS[id]!
  const pontos = linhas.flatMap((l, y) => [...l].map((c, x) => ({ x, y, tom: Number(c) })).filter((p) => p.tom > 0))
  const { sigla, onde } = SEDES[id]!
  const hex = sigla.length > 4 ? '' : [...sigla].map((c) => `0x${c.charCodeAt(0).toString(16).toUpperCase()}`).join(' ')
  const b = { id, sistema: `${sigla.toLowerCase()}.sys`, hex, onde, largura: linhas[0]!.length, altura: linhas.length, pontos }
  prontos.set(id, b)
  return b
}
