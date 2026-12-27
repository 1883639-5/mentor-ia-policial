// SPEC 6.28 — o que as páginas inteiras da nuvem mostram (prévia nuvem, 2a a 4d). Sem React.
import type { EstudoDeUmLado, Perfil, SoDeUmLado } from '@pf/database/web'
import { horas, quandoFoi } from '../../../desktop/src/renderer/src/formato'

export { quandoFoi }

// só os perfil.json: `@pf/servicos/perfis` traria os editais junto, e estas telas abrem sem internet
const PERFIS = Object.values(import.meta.glob('../../../../data/perfis/*/perfil.json', { eager: true, import: 'default' }) as Record<string, Perfil>)

export const CONCURSOS: string[] = PERFIS.map((p) => p.id)

/** "PF · Agente" */
export function nomeDoConcurso(id: string): string {
  const p = PERFIS.find((x) => x.id === id)
  return p ? `${p.sigla} · ${p.cargo}` : id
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
    so.bizus.length > 0 && `${contagem(so.bizus.length, 'Bizu alterado', 'Bizus alterados')}: ${so.bizus.join(', ')}`
  ].filter((x): x is string => !!x)
  const linhas = [...estudos, ...resto.map((detalhe) => ({ titulo: '', detalhe }))]
  // o que foi apagado aqui não deixa marca: só aparece do outro lado
  return linhas.length ? linhas : [{ titulo: '', detalhe: 'Nada a mais deste lado. Mudou só a configuração, ou algo foi excluído.' }]
}
