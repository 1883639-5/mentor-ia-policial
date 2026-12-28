// Backup em arquivo (SPEC 6.35): o cabeçalho do arquivo e o que fazer com cada concurso dele. Puro: sem I/O.
import { compararVersoes } from './atualizacoes'

export const FORMATO_BACKUP = 1

/** `ate`: o último dia estudado (AAAA-MM-DD). */
export type ResumoDoBackup = { dias: number; questoes: number; ate: string | null }
/** `identidade`: só dos concursos da pessoa. `tamanho` e `sha256` são do banco comprimido. */
export type ConcursoNoBackup = { id: string; nome: string; identidade: string | null; resumo: ResumoDoBackup; tamanho: number; sha256: string }
/** `conta`: um código da conta de onde o arquivo saiu; não diz quem é a pessoa. */
export type CabecalhoDoBackup = { formato: number; versao: string; feitoEm: string; conta: string; concursos: ConcursoNoBackup[] }

/** `resumo` nulo: há um banco aqui, mas ele não abre. */
export type ConcursoAqui = { id: string; nome: string; identidade: string | null; resumo: ResumoDoBackup | null }
/** `destino` nulo: não dá para carregar, e `motivo` diz por quê. `estaAqui`: há o que trocar. */
export type LinhaDoBackup = {
  id: string
  nome: string
  destino: string | null
  motivo: 'sem-vaga' | 'desconhecido' | null
  estaAqui: boolean
  agora: ResumoDoBackup | null
  noBackup: ResumoDoBackup
}

const simples = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()

/** A vaga muda de um aparelho para outro; o cargo e a instituição, não. */
export const identidadeDoConcurso = (cargo: string, instituicao: string): string => `${simples(cargo)}|${simples(instituicao)}`

const eTexto = (x: unknown): x is string => typeof x === 'string'
const eContagem = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0

function serve(x: unknown): x is ConcursoNoBackup {
  const c = x as Partial<ConcursoNoBackup> | null
  const r = c?.resumo
  return (
    !!c &&
    !!r &&
    eTexto(c.id) &&
    eTexto(c.nome) &&
    (c.identidade === null || eTexto(c.identidade)) &&
    eContagem(c.tamanho) &&
    eTexto(c.sha256) &&
    eContagem(r.dias) &&
    eContagem(r.questoes) &&
    (r.ate === null || (eTexto(r.ate) && /^\d{4}-\d{2}-\d{2}$/.test(r.ate)))
  )
}

/** null: não é o cabeçalho de um backup. O formato e a versão são olhados antes do resto, que pode ter mudado. */
export function lerCabecalhoDoBackup(x: unknown, versaoDoApp: string): CabecalhoDoBackup | 'versao-nova' | null {
  const c = x as Partial<CabecalhoDoBackup> | null
  if (!c || !eContagem(c.formato)) return null
  if (c.formato > FORMATO_BACKUP) return 'versao-nova'
  if (!eTexto(c.versao) || !/^\d+\.\d+\.\d+$/.test(c.versao)) return null
  if (compararVersoes(c.versao, versaoDoApp) > 0) return 'versao-nova'
  if (!eTexto(c.feitoEm) || Number.isNaN(Date.parse(c.feitoEm)) || !eTexto(c.conta)) return null
  if (!Array.isArray(c.concursos) || !c.concursos.length || !c.concursos.every(serve)) return null
  return new Set(c.concursos.map((k) => k.id)).size === c.concursos.length ? (c as CabecalhoDoBackup) : null
}

/** `livres`: as vagas sem concurso, na ordem. `ficam`: os daqui que o arquivo não troca. */
export function planejarBackup(o: { cabecalho: CabecalhoDoBackup; aqui: ConcursoAqui[]; doApp: string[]; livres: string[] }): { linhas: LinhaDoBackup[]; ficam: string[] } {
  const { concursos } = o.cabecalho
  const destino = new Map<string, string>()
  const usados = new Set<string>()
  const por = (id: string, onde: string | undefined): void => {
    if (onde === undefined || destino.has(id) || usados.has(onde)) return
    destino.set(id, onde)
    usados.add(onde)
  }
  const daPessoa = concursos.filter((c) => c.identidade !== null)
  for (const c of concursos) if (c.identidade === null && o.doApp.includes(c.id)) por(c.id, c.id)
  // o da mesma vaga primeiro: com dois de nome igual, cada um acha o seu
  for (const c of daPessoa) por(c.id, o.aqui.find((a) => a.id === c.id && a.identidade === c.identidade)?.id)
  for (const c of daPessoa) por(c.id, o.aqui.find((a) => a.identidade === c.identidade && !usados.has(a.id))?.id)
  for (const c of daPessoa) por(c.id, o.livres.find((v) => !usados.has(v)))

  const linhas = concursos.map((c): LinhaDoBackup => {
    const onde = destino.get(c.id) ?? null
    const este = o.aqui.find((a) => a.id === onde)
    const motivo = onde !== null ? null : c.identidade === null ? 'desconhecido' : 'sem-vaga'
    return { id: c.id, nome: c.nome, destino: onde, motivo, estaAqui: este !== undefined, agora: este?.resumo ?? null, noBackup: c.resumo }
  })
  return { linhas, ficam: o.aqui.filter((a) => !usados.has(a.id)).map((a) => a.nome) }
}
