// Subir edital: textos das telas (prévia subir-edital). Sem React, para os testes.
import { contasDoEdital, LIMITES_EDITAL, type AssuntoDaPessoa, type CargoLido, type ContasDoEdital, type EditalDaPessoa, type MateriaDaPessoa } from '@pf/core-engine'
import type { FalhaDaLeitura, ResumoDaExclusao } from '../../../../shared/canais'
import { horas } from '../../formato'

/** `outro`: escolher outro PDF. `o-mesmo`: escolher de novo o PDF do rascunho. `de-novo`: repetir o passo. `entendi`: só fecha o aviso. */
export type AcaoDoAviso = 'outro' | 'o-mesmo' | 'de-novo' | 'entendi'
export type AvisoDaLeitura = { titulo: string; texto: string; acoes: AcaoDoAviso[] }

export const NOME_DA_ACAO: Record<AcaoDoAviso, string> = { outro: 'Escolher outro PDF', 'o-mesmo': 'Escolher o PDF', 'de-novo': 'Tentar de novo', entendi: 'Entendi' }

const AVISOS: Record<FalhaDaLeitura, AvisoDaLeitura> = {
  'cota-do-dia': {
    titulo: 'A leitura de editais esgotou por hoje',
    texto: 'A leitura de hoje acabou. Tente de novo amanhã. O que você já leu está guardado. O limite grátis do Google é dividido entre todas as pessoas do app.',
    acoes: ['entendi']
  },
  'sem-internet': { titulo: 'Sem internet', texto: 'A leitura precisa de conexão. O resto do app continua funcionando.', acoes: ['de-novo'] },
  ocupado: { titulo: 'O Google está ocupado agora', texto: 'Muita gente está usando o Gemini neste momento. Espere alguns minutos e tente de novo. O que você já leu está guardado.', acoes: ['de-novo'] },
  incompleta: { titulo: 'A leitura veio incompleta', texto: 'Pedi de novo o que faltava, e não veio. Nenhum concurso foi criado.', acoes: ['outro', 'de-novo'] },
  'sem-conteudo': {
    titulo: 'Não achei o conteúdo programático',
    texto: 'Este PDF pode ser só uma retificação ou um aviso. Procure o edital de abertura no site da banca.',
    acoes: ['outro']
  },
  'nao-e-pdf': { titulo: 'Não consegui abrir este arquivo', texto: 'Ele não é um PDF ou está com defeito. Baixe o edital de novo no site da banca.', acoes: ['outro'] },
  'com-senha': { titulo: 'Este PDF tem senha', texto: 'Abra o arquivo, salve uma cópia sem senha e escolha essa cópia.', acoes: ['outro'] },
  grande: {
    titulo: 'Este PDF é grande demais',
    texto: `Ele passa de ${LIMITES_EDITAL.paginas} páginas, ou é uma imagem com mais de ${LIMITES_EDITAL.pdfMb} MB. Procure no site da banca uma versão menor ou com texto.`,
    acoes: ['outro']
  },
  'sem-arquivo': { titulo: 'Preciso do PDF de novo', texto: 'A página foi recarregada, e o arquivo não fica guardado. Escolha o mesmo PDF para continuar de onde parou.', acoes: ['o-mesmo'] },
  'outro-arquivo': { titulo: 'Este não é o mesmo PDF', texto: 'O texto dele é diferente do que já foi lido. Escolha o mesmo arquivo de antes.', acoes: ['o-mesmo'] }
}
export const avisoDaFalha = (f: FalhaDaLeitura): AvisoDaLeitura => AVISOS[f]

export const LIMITE_DE_CONCURSOS: AvisoDaLeitura = {
  titulo: `Você já criou ${LIMITES_EDITAL.concursos} concursos`,
  texto: 'É o limite por conta. Para subir outro edital, exclua um dos seus.',
  acoes: ['entendi']
}

export const contar = (n: number, um: string, mais: string): string => `${n} ${n === 1 ? um : mais}`
export const pagina = (n: number): string => `p. ${n}`
/** Fora do trecho entre a primeira e a última matéria, o texto pode ser de outra parte do edital: o app não tem como dizer se faltou algo ali. */
export function avisoDasPontas(materias: MateriaDaPessoa[]): string | null {
  const [primeira, ultima] = [materias[0], materias.at(-1)]
  if (!primeira || !ultima) return null
  const onde = (p: number | null | undefined) => (p ? ` (página ${p})` : '')
  const antes = onde(primeira.assuntos[0]?.pagina)
  const depois = onde(ultima.assuntos.at(-1)?.pagina)
  const falta =
    primeira === ultima && !antes && !depois
      ? `antes ou depois dos assuntos de ${primeira.nome}`
      : `antes de ${primeira.nome}${antes} ou depois do último assunto de ${ultima.nome}${depois}`
  return `O app não percebe se faltou algo ${falta}. Compare com o PDF.`
}
export const paraConferir = (n: number): string => `${contar(n, 'item', 'itens')} para conferir`
export const detalheDoArquivo = (paginas: number): string => contar(paginas, 'página', 'páginas')

/** A do quadro de provas e a do começo do conteúdo. */
export function paginasDoCargo(c: CargoLido): string {
  const unicas = [...new Set([c.paginasDoQuadroDeProvas[0], c.paginasDoConteudo[0]].filter((p) => p !== undefined))]
  return unicas.length ? `p. ${unicas.join(' e ')}` : ''
}

export function motivoDoAssunto(a: AssuntoDaPessoa): string {
  if (a.pagina === null) return 'não encontrei no PDF'
  return a.motivo === 'cortado' ? `parece cortado: no PDF, página ${a.pagina}, o texto continua` : `não encontrei na página ${a.pagina}`
}

/** Matéria sem número no edital: de onde sai o peso dela no plano. */
export function planoDaMateria(id: string, c: ContasDoEdital): string {
  if (c.problemas.length > 0) return 'confira a soma das questões'
  return c.total === null ? 'o plano dá o mesmo peso a todas' : `o plano usa ${c.plano[id]}`
}

/** Questões de uma matéria nas telas Edital e Concurso: o número do edital ou, sem ele, o que o plano faz. */
export function questoesDaMateria(e: EditalDaPessoa, id: string): { valor: number | null; nota: string | null } {
  const valor = e.blocos.flatMap((b) => b.materias).find((m) => m.id === id)?.questoes.valor ?? null
  return { valor, nota: valor === null ? planoDaMateria(id, contasDoEdital(e)) : null }
}

/** O total do bloco no edital, ou a soma das matérias se todas estão informadas; null quando seria só conta do app. */
export function itensDoBloco(e: EditalDaPessoa, id: string): number | null {
  const b = e.blocos.find((x) => x.id === id)
  if (!b || b.questoes.valor !== null) return b?.questoes.valor ?? null
  const doBloco = b.materias.map((m) => m.questoes.valor)
  return doBloco.length > 0 && doBloco.every((v) => v !== null) ? doBloco.reduce((s, v) => s + v, 0) : null
}

/** `cronometro`: há tempo correndo ou pausado que ainda não virou registro. */
export function listaDaExclusao(r: ResumoDaExclusao, materias: number, cronometro: boolean): string[] {
  const juntos = (...itens: [number, string][]) => itens.filter(([n]) => n > 0).map(([, t]) => t).join(' e ')
  return [
    `o edital, com ${contar(materias, 'matéria', 'matérias')}`,
    'o planejamento e o cronograma',
    juntos([r.minutos, `${horas(r.minutos)} de estudo`], [r.questoes, contar(r.questoes, 'questão', 'questões')]),
    juntos([r.erros, contar(r.erros, 'erro do caderno', 'erros do caderno')]),
    juntos([r.simulados, contar(r.simulados, 'simulado', 'simulados')]),
    juntos([r.cards, contar(r.cards, 'card da Arena', 'cards da Arena')], [r.bizus, contar(r.bizus, 'Bizu', 'Bizus')]),
    cronometro ? 'o tempo do cronômetro que ainda não foi registrado' : ''
  ].filter(Boolean)
}

export const quantosCriados = (n: number): string => (n ? `Suba o edital · ${n} de ${LIMITES_EDITAL.concursos} criados` : 'Suba o edital')
