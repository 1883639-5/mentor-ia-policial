// Matérias extras (desenho de 2026-12-26): o que a janela lista, o que o Resumo avisa e o que o Edital, a janela
// de excluir, o assistente e o Histórico dizem delas. Sem React.
import { chaveDoNome, type Partes } from '@pf/core-engine'
import type { CatalogoVisao, ExclusaoExtra } from '../../../../shared/canais'
import { porcentagensDosGrupos, type Conta } from '../../divisao-tempo'
import { horas } from '../../formato'

export type Fontes = CatalogoVisao[number]['materias'][number]['fontes']
export type LinhaDaBusca = { nome: string; fora: 'já está no seu edital' | 'já acrescentada' | null; fontes: Fontes }

export type Busca = {
  /** fora do catálogo: as marcadas agora e, quando procuradas, as que já são extras */
  digitadas: LinhaDaBusca[]
  areas: { nome: string; materias: LinhaDaBusca[] }[]
  /** o nome a oferecer em "Adicionar …"; null quando não cabe oferecer */
  oferecer: string | null
  /** o digitado é uma matéria do edital que o catálogo chama de outro jeito (ou não tem): o nome dela */
  noEdital: string | null
}

/** `extras`: os nomes já acrescentados. `digitadas`: os nomes marcados que não são do catálogo. `edital`: os das matérias do edital. */
export function buscarMaterias(catalogo: CatalogoVisao, busca: string, extras: string[], digitadas: string[], edital: string[] = []): Busca {
  const q = chaveDoNome(busca)
  const casa = (nome: string) => chaveDoNome(nome).includes(q)
  const acrescentadas = new Set(extras.map(chaveDoNome))
  const doCatalogo = new Set(catalogo.flatMap((a) => a.materias.map((m) => chaveDoNome(m.nome))))
  const fora = [
    ...digitadas.filter(casa).map((nome): LinhaDaBusca => ({ nome, fora: null, fontes: [] })),
    ...(q ? extras.filter((n) => casa(n) && !doCatalogo.has(chaveDoNome(n))) : []).map((nome): LinhaDaBusca => ({ nome, fora: 'já acrescentada', fontes: [] }))
  ]
  const areas = catalogo.flatMap((a) => {
    const materias = a.materias
      .filter((m) => casa(m.nome))
      .map((m): LinhaDaBusca => ({ nome: m.nome, fora: m.noEdital ? 'já está no seu edital' : acrescentadas.has(chaveDoNome(m.nome)) ? 'já acrescentada' : null, fontes: m.fontes }))
    return materias.length ? [{ nome: a.nome, materias }] : []
  })
  const existe = doCatalogo.has(q) || acrescentadas.has(q) || digitadas.some((n) => chaveDoNome(n) === q)
  const noEdital = doCatalogo.has(q) ? null : (edital.find((n) => chaveDoNome(n) === q) ?? null)
  return { digitadas: fora, areas, oferecer: q.length > 1 && !existe && !noEdital ? busca.replace(/\s+/g, ' ').trim() : null, noEdital }
}

/**
 * "Você pediu N% para as extras…": o resultado anda em blocos inteiros (ou meias horas) e pode não dar o pedido.
 * Nada a dizer quando a pessoa já ajustou alguma linha, ou quando o plano é só de um dos dois grupos.
 */
export function avisoDaFatia(conta: Conta, partes: Partes, fatia: number): string | null {
  const extras = conta.linhas.filter((l) => l.extra)
  if (partes.ajustadas.length || !extras.length || extras.length === conta.linhas.length) return null
  const ficou = porcentagensDosGrupos(conta, partes).extras
  if (ficou === fatia) return null
  return `Você pediu ${fatia}% para as extras. ${conta.modo === 'ciclo' ? 'O ciclo anda de meia em meia hora' : 'O cronograma anda em blocos inteiros'}, e ficaram ${ficou}%.`
}

// ───────────────────────── Edital ─────────────────────────

const de = (n: number, um: string, muitos: string): string => `${n} ${n === 1 ? um : muitos}`

export function avisoDeAcrescentadas(nomes: string[]): string {
  const uma = nomes.length === 1
  return `${uma ? `${nomes[0]} foi acrescentada.` : `${nomes.length} matérias foram acrescentadas.`} O cronograma de agora não muda: ${uma ? 'ela entra' : 'elas entram'} no próximo planejamento.`
}

/** Vazio quando não havia nada na lista colada. */
export function avisoDosAssuntos({ entraram, repetidos }: { entraram: number; repetidos: number }, materia: string): string {
  if (!entraram && !repetidos) return ''
  const fora = repetidos ? `; ${de(repetidos, 'repetido ficou', 'repetidos ficaram')} de fora` : ''
  return `${de(entraram, 'assunto entrou', 'assuntos entraram')} em ${materia}${fora}.`
}

export function avisoDaExclusao(nome: string, blocos: number, ciclo: boolean): string {
  const livres = blocos && !ciclo ? ` ${de(blocos, 'bloco ficou livre', 'blocos ficaram livres')} no cronograma.` : ''
  return `${nome} foi excluída.${livres}`
}

/** O que a janela de excluir lista em "Sai" e em "Fica". Sem registro (`apaga`), nada fica. */
export function listasDaExclusao(e: ExclusaoExtra, { ciclo, naVolta }: { ciclo: boolean; naVolta: boolean }): { sai: string[]; fica: string[] } {
  const doPlano = ciclo && naVolta ? 'As sessões dela na volta do ciclo.' : !ciclo && e.blocos ? `${de(e.blocos, 'bloco pendente', 'blocos pendentes')} do cronograma. O tempo fica livre até você refazer.` : 'A matéria, do planejamento e das listas.'
  const sai = [doPlano, 'Os reforços abertos e as revisões marcadas dela.']
  if (e.apaga) return { sai: [...sai, e.assuntos ? `${de(e.assuntos, 'assunto, apagado', 'assuntos, apagados')} de vez.` : 'A matéria é apagada de vez: nada foi registrado nela.'], fica: [] }
  if (e.cards) sai.push(`${de(e.cards, 'card', 'cards')} dela, da fila da Arena.`)
  const feito = [e.minutos && `${horas(e.minutos)} de estudo`, e.erros && de(e.erros, 'erro', 'erros'), e.bizus && de(e.bizus, 'Bizu', 'Bizus')].filter((x): x is string => !!x)
  const juntos = feito.length > 1 ? `${feito.slice(0, -1).join(', ')} e ${feito.at(-1)}` : feito[0]
  // só os lugares que guardam algo: Histórico e Painéis sempre; o caderno com erros; Bizus com Bizus
  const lugares = ['no Histórico', 'nos Painéis', ...(e.erros ? ['no caderno de erros'] : []), ...(e.bizus ? ['em Bizus'] : [])]
  const onde = lugares.length > 2 ? `${lugares.slice(0, -1).join(', ')} e ${lugares.at(-1)}` : lugares.join(' e ')
  return { sai, fica: [...(juntos ? [`${juntos}, ${onde}.`] : []), 'Se você acrescentar a mesma matéria de novo, ela volta com os assuntos.'] }
}

// ───────────────────────── depois de excluída ─────────────────────────

/** A matéria que um card, o cronômetro ou um registro guarda e já não está na lista. Com a lista por carregar, não. */
export const materiaExcluida = (disciplinas: { id: string }[], id: string | null | undefined): boolean => !!id && disciplinas.length > 0 && !disciplinas.some((d) => d.id === id)

/** Sob o nome no cronômetro. O bloco reservado das extras não aparece em tela nenhuma. */
export const rotuloDoBloco = (d: { bloco: string; extra: boolean }): string => (d.extra ? 'Matéria extra' : `Bloco ${d.bloco}`)

/** Quem recebe o foco quando um item sai da lista: o seguinte; no último, o anterior. */
export function vizinhoDe(ids: string[], id: string): string | null {
  const i = ids.indexOf(id)
  return i < 0 ? null : (ids[i + 1] ?? ids[i - 1] ?? null)
}

/** Tempo desta matéria que ainda vai virar registro: no relógio, andando ou parado, ou à espera da bateria. Zerado, nenhum. */
export function tempoPorRegistrar(
  id: string,
  crono: { disciplinaId: string; iniciadaEm: string | null },
  preBateria: { disciplinaId: string; source: string; iniciadaEm: string } | null
): boolean {
  if (!crono.iniciadaEm) return false
  // a bateria pendente só conta enquanto for a deste mesmo tempo: zerado, ela fica para trás
  return crono.disciplinaId === id || (preBateria?.disciplinaId === id && preBateria.source === 'cronometro' && preBateria.iniciadaEm === crono.iniciadaEm)
}

// ───────────────────────── outras telas ─────────────────────────

/**
 * O que o assistente traz marcado: as matérias do planejamento em uso (ou, sem um, a sugestão do edital) e todas as extras,
 * porque o Edital promete que a acrescentada entra no próximo planejamento. A lista não traz as excluídas.
 */
export function marcadasAoAbrir(disciplinas: { id: string; extra: boolean }[], doPlano: string[] | null, sugeridas: string[]): string[] {
  const base = doPlano ?? sugeridas
  return [...base, ...disciplinas.filter((d) => d.extra && !base.includes(d.id)).map((d) => d.id)]
}

/** Um `<select>` cujo valor não está na lista mostra a primeira opção: a matéria (ou o assunto) do registro entra como opção. */
export function comAOpcaoDoRegistro(opcoes: { id: string; nome: string }[], id: string | null | undefined, nome: string | null | undefined): { id: string; nome: string }[] {
  return id && !opcoes.some((o) => o.id === id) ? [...opcoes, { id, nome: nome ?? '' }] : opcoes
}

type MateriaDoCaderno = { id: string; nome: string; topicos: { id: string; titulo: string }[] }

/** As matérias com erro anotado, na ordem do edital. A excluída não está nele: entra no fim, com os assuntos dos erros. */
export function materiasComErro(edital: MateriaDoCaderno[], erros: { disciplinaId: string; disciplina: string; topicoId: string | null; topico: string | null }[]): MateriaDoCaderno[] {
  const fora = new Map<string, MateriaDoCaderno>()
  for (const e of erros) {
    if (edital.some((d) => d.id === e.disciplinaId)) continue
    const m = fora.get(e.disciplinaId) ?? { id: e.disciplinaId, nome: e.disciplina, topicos: [] }
    if (e.topicoId && !m.topicos.some((t) => t.id === e.topicoId)) m.topicos.push({ id: e.topicoId, titulo: e.topico ?? '' })
    fora.set(m.id, m)
  }
  return [...edital.filter((d) => erros.some((e) => e.disciplinaId === d.id)), ...fora.values()]
}

/** O assunto trazido do card, se ainda está na lista já carregada: excluído nesse meio-tempo, o registro seria recusado. */
export const oAssuntoOuNenhum = (topicos: { id: string }[], id: string): string => (topicos.some((t) => t.id === id) ? id : '')
