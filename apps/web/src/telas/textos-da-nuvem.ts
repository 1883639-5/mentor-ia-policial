// SPEC 6.28 — o que as páginas inteiras da nuvem mostram (prévia nuvem, 2a a 4d). Sem React.
import type { EstudoDeUmLado, Perfil, SoDeUmLado } from '@pf/database/web'
import { horas, quandoFoi } from '../../../desktop/src/renderer/src/formato'
import { ehVaga, VAGAS } from '../worker/vagas'

export { quandoFoi }

// só os perfil.json: `@pf/servicos/perfis` traria os editais junto, e estas telas abrem sem internet
const PERFIS = Object.values(import.meta.glob('../../../../data/perfis/*/perfil.json', { eager: true, import: 'default' }) as Record<string, Perfil>)

/** Todos os que podem ter algo na nuvem: os do app e as vagas da pessoa. */
export const CONCURSOS: string[] = [...PERFIS.map((p) => p.id), ...VAGAS]

/** "PF · Agente"; o da pessoa, pelo nome que ela deu. */
export function nomeDoConcurso(id: string, nomes: Record<string, string> = {}): string {
  const p = PERFIS.find((x) => x.id === id)
  return p ? `${p.sigla} · ${p.cargo}` : (nomes[id] ?? (ehVaga(id) ? 'Concurso seu' : id))
}

/** Os dois lados não têm o mesmo concurso na vaga. null no nome: excluído daquele lado. */
export function choqueDeVaga(aqui: string | null | undefined, nuvem: string | null | undefined): string | null {
  if (aqui === nuvem) return null
  const nome = aqui ?? nuvem
  if (!aqui || !nuvem) return `${nome} foi excluído em um aparelho e continuou em uso no outro, sem internet entre um e outro. Escolha qual vale.`
  return `Sem internet entre um aparelho e outro, cada um ficou com um concurso seu diferente no mesmo lugar: ${aqui} e ${nuvem}. Só um pode ficar.`
}

const ESTUDOS_NA_LISTA = 8
/** Livre, sem tipo e desconhecido são só "estudo". */
const TIPOS_DE_ESTUDO: Record<string, string> = {
  teoria: 'teoria',
  revisao: 'revisão',
  mapeamento: 'mapeamento',
  lei_seca: 'lei seca',
  questoes: 'questões',
  teste: 'teste',
  sos: 'SOS',
  reforco: 'reforço'
}

const contagem = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`

function oQueFoi({ tipo, questoes, minutos, tipoDeEstudo }: EstudoDeUmLado): string {
  if (tipo === 'tempo') return `${horas(minutos)} de ${TIPOS_DE_ESTUDO[tipoDeEstudo ?? ''] ?? 'estudo'}`
  return `${tipo === 'simulado' ? 'Simulado' : 'Bateria'} de ${contagem(questoes!, 'questão', 'questões')}`
}

/** `titulo` vazio: linha de contagem, sem matéria. */
export type LinhaDoLado = { titulo: string; detalhe: string }

/** "Só deste lado": os estudos, do mais novo para o mais antigo, e o que mais mudou. */
export function linhasDoLado(so: SoDeUmLado, agora: string): LinhaDoLado[] {
  const estudos = so.estudos.slice(0, ESTUDOS_NA_LISTA).map((e) => ({ titulo: e.titulo, detalhe: `${oQueFoi(e)} · ${quandoFoi(e.em, agora).replace(', às ', ', ')}` }))
  const sobram = so.estudos.length - estudos.length
  const resto = [
    sobram > 0 && `e mais ${sobram}`,
    so.flashcards > 0 && contagem(so.flashcards, 'flashcard respondido', 'flashcards respondidos'),
    so.erros > 0 && contagem(so.erros, 'erro no caderno', 'erros no caderno'),
    so.revisoes > 0 && contagem(so.revisoes, 'revisão marcada', 'revisões marcadas'),
    so.extras > 0 && contagem(so.extras, 'matéria extra', 'matérias extras'),
    so.assuntosDeExtras > 0 && contagem(so.assuntosDeExtras, 'assunto de matéria extra', 'assuntos de matérias extras'),
    so.extrasExcluidas > 0 && contagem(so.extrasExcluidas, 'matéria extra excluída', 'matérias extras excluídas'),
    so.marcas > 0 && contagem(so.marcas, 'assunto com a situação marcada', 'assuntos com a situação marcada'),
    so.assuntosAcrescentados > 0 && contagem(so.assuntosAcrescentados, 'assunto acrescentado no edital', 'assuntos acrescentados no edital'),
    so.assuntosExcluidos > 0 && contagem(so.assuntosExcluidos, 'assunto excluído do edital', 'assuntos excluídos do edital'),
    so.bizus.length > 0 && `${contagem(so.bizus.length, 'Bizu alterado', 'Bizus alterados')}: ${so.bizus.join(', ')}`
  ].filter((x): x is string => !!x)
  const linhas = [...estudos, ...resto.map((detalhe) => ({ titulo: '', detalhe }))]
  // o que foi apagado aqui não deixa marca: só aparece do outro lado
  return linhas.length ? linhas : [{ titulo: '', detalhe: 'Nada a mais deste lado. Mudou só a configuração, ou algo foi excluído.' }]
}
