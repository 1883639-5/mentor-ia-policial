/** 6.40: a situação de um assunto, pelo que foi registrado e pelo que a pessoa marcou. */
export const SITUACOES = ['nao_iniciado', 'iniciado', 'finalizado'] as const
export type SituacaoTopico = (typeof SITUACOES)[number]
export type MarcaSituacao = { situacao: SituacaoTopico; em: string }
/** `teorias`: instantes de Teoria ou Mapeamento concluídos; `registros`: de qualquer estudo no assunto */
export type EvidenciaAssunto = { teorias: string[]; registros: string[] }
export type SituacaoAssunto = { situacao: SituacaoTopico; automatica: SituacaoTopico; marcada: boolean; vistoEm: string | null }

const automatico = (teorias: string[], registros: string[]): SituacaoTopico =>
  teorias.length ? 'finalizado' : registros.length ? 'iniciado' : 'nao_iniciado'

const nivel = (s: SituacaoTopico): number => SITUACOES.indexOf(s)

const ultimo = (instantes: string[]): string | null => instantes.reduce<string | null>((m, i) => (m === null || i > m ? i : m), null)

/** Vale a marca até a pessoa estudar de novo: só o que é posterior a ela pode passar na frente. */
export function situacaoDoAssunto(ev: EvidenciaAssunto, marca: MarcaSituacao | null): SituacaoAssunto {
  const automatica = automatico(ev.teorias, ev.registros)
  if (!marca) return { situacao: automatica, automatica, marcada: false, vistoEm: ultimo(ev.teorias) }
  const teorias = ev.teorias.filter((i) => i > marca.em)
  const depois = automatico(teorias, ev.registros.filter((i) => i > marca.em))
  const situacao = nivel(depois) > nivel(marca.situacao) ? depois : marca.situacao
  // marcado Finalizado confirma o que já havia; nos outros casos o estudo antigo não conta
  const vistoEm = situacao !== 'finalizado' ? null : (ultimo(marca.situacao === 'finalizado' ? ev.teorias : teorias) ?? marca.em)
  return { situacao, automatica, marcada: situacao === marca.situacao && situacao !== automatica, vistoEm }
}

/** O que gravar quando a pessoa escolhe; null limpa a marca (escolheu o que o app já diz). */
export function marcaAoEscolher(ev: EvidenciaAssunto, escolhida: SituacaoTopico, agora: string): MarcaSituacao | null {
  return situacaoDoAssunto(ev, null).situacao === escolhida ? null : { situacao: escolhida, em: agora }
}

/** As opções de uma lista de assuntos: o atual, se foi excluído, continua escolhível. */
export function assuntosParaEscolher(
  ativos: { id: string; titulo: string }[],
  excluidos: { id: string; titulo: string }[],
  atualId: string | null
): { id: string; titulo: string }[] {
  const atual = excluidos.find((t) => t.id === atualId)
  return atual ? [...ativos, { id: atual.id, titulo: `${atual.titulo} (excluído)` }] : ativos
}
