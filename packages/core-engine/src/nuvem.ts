// Nuvem dos registros na web (SPEC 6.28). Regras puras: quem chama lê a nuvem, sabe o estado deste computador e informa o "agora".
// A versão da nuvem decide quem é mais novo; o relógio dos computadores só serve para a vez e para os prazos do envio.

/** Quem está com o app aberto renova a vez neste intervalo. */
export const RENOVAR_VEZ_MS = 180_000
/** Sem sinal por mais que isto, a vez fica livre. */
export const VEZ_VENCE_MS = 600_000
/** `quieto`: espera depois da última mudança; `maximo`: com uso contínuo; `intervalo`: o mínimo entre dois envios. */
export const ENVIO = { quieto: 20_000, maximo: 300_000, intervalo: 180_000 }
/** Bytes por parte: um documento do Firestore aceita 1 MiB. */
export const PARTE_MAX = 921_600
export const PARTES_MAX = 20

const CONJUNTOS = ['a', 'b', 'c'] as const
export type Conjunto = (typeof CONJUNTOS)[number]
/** Instantes em ISO, UTC. `migracao` é o nome da última aplicada; `nome` é o computador ("Chrome no Windows"). */
export type CopiaNaNuvem = {
  versao: number
  conjunto: Conjunto
  partes: number
  sha256: string
  migracao: string
  alteradoEm: string
  salvoEm: string
  nome: string
}
export type ConcursoNaNuvem = { atual: CopiaNaNuvem; guardada: CopiaNaNuvem | null; guardadaEm: string | null }
export type Vez = { aparelho: string; nome: string; desde: string; vistoEm: string }
export type RegistroNaNuvem = { vez: Vez | null; ultimo: string; concursos: Record<string, ConcursoNaNuvem> }

export type EstadoLocal = {
  /** versão da nuvem de onde este banco partiu */
  base: number | null
  /** há mudança da pessoa por enviar */
  sujo: boolean
  alteradoEm: string | null
  /** só cresce, a cada mudança da pessoa */
  mudancas: number
  /** o próximo envio guarda o que está na nuvem (Começar de novo) */
  guardarAnterior: boolean
  /** último pacote exportado e ainda não confirmado: é como se reconhece um envio que valeu e cuja resposta se perdeu */
  enviando: { sha256: string; mudancas: number } | null
}

export type DecisaoDoConcurso = 'nada' | 'enviar' | 'baixar' | 'escolher' | 'app-antigo'

/** `local` nulo: este computador não tem o banco. `nuvem` nula: o servidor confirmou que não há cópia (falha de rede não passa por aqui). */
export function decidirConcurso(local: EstadoLocal | null, nuvem: CopiaNaNuvem | null, migracaoDoApp: string): DecisaoDoConcurso {
  if (nuvem && nuvem.migracao > migracaoDoApp) return 'app-antigo'
  if (!nuvem) return local && (local.sujo || local.base !== null) ? 'enviar' : 'nada'
  if (!local) return 'baixar'
  if (local.base === nuvem.versao) return local.sujo ? 'enviar' : 'nada'
  return local.sujo ? 'escolher' : 'baixar'
}

/** Data estragada dá NaN, que não cabe no prazo: vez livre. */
export function vezLivre(vez: Vez | null, aparelho: string, agora: string): boolean {
  return !vez || vez.aparelho === aparelho || !(Date.parse(agora) - Date.parse(vez.vistoEm) <= VEZ_VENCE_MS)
}

/** `primeira` e `ultima`: a primeira e a última mudança ainda não enviadas. */
export function quandoEnviar(m: { primeira: string; ultima: string; envioAnterior: string | null }): string {
  const pelaMudanca = Math.min(Date.parse(m.ultima) + ENVIO.quieto, Date.parse(m.primeira) + ENVIO.maximo)
  const peloIntervalo = m.envioAnterior === null ? 0 : Date.parse(m.envioAnterior) + ENVIO.intervalo
  return new Date(Math.max(pelaMudanca, peloIntervalo)).toISOString()
}

const ocupado = (c: ConcursoNaNuvem | null, conjunto: Conjunto): boolean =>
  c !== null && (c.atual.conjunto === conjunto || c.guardada?.conjunto === conjunto)

/** Um conjunto é o atual, outro é a cópia guardada: sempre sobra um. */
export function conjuntoLivre(c: ConcursoNaNuvem | null): Conjunto {
  return CONJUNTOS.find((x) => !ocupado(c, x))!
}

/** null: a nuvem não está mais como quem envia pensava (versão ou conjunto). */
export function publicar(
  c: ConcursoNaNuvem | null,
  nova: Omit<CopiaNaNuvem, 'versao'>,
  o: { base: number | null; guardarAnterior: boolean; agora: string }
): ConcursoNaNuvem | null {
  // apagada à mão no console: segue da versão daqui, para nenhum outro computador confundir com a que ele tem
  if (!c) return { atual: { ...nova, versao: (o.base ?? 0) + 1 }, guardada: null, guardadaEm: null }
  if (c.atual.versao !== o.base || ocupado(c, nova.conjunto)) return null
  const guardado = o.guardarAnterior ? { guardada: c.atual, guardadaEm: o.agora } : { guardada: c.guardada, guardadaEm: c.guardadaEm }
  return { atual: { ...nova, versao: c.atual.versao + 1 }, ...guardado }
}

/** O lado não escolhido vira a cópia guardada; a atual não muda. `versao: 0` porque ela nunca foi a atual. */
export function guardarOutra(c: ConcursoNaNuvem, copia: Omit<CopiaNaNuvem, 'versao'>, agora: string): ConcursoNaNuvem | null {
  return ocupado(c, copia.conjunto) ? null : { atual: c.atual, guardada: { ...copia, versao: 0 }, guardadaEm: agora }
}

/** Troca as duas; chamar de novo desfaz. */
export function voltarParaGuardada(c: ConcursoNaNuvem, agora: string): ConcursoNaNuvem | null {
  return c.guardada && { atual: { ...c.guardada, versao: c.atual.versao + 1 }, guardada: c.atual, guardadaEm: agora }
}
