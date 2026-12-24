// SPEC 6.32 — Google Agenda: o que o cronograma pede e as escolhas da pessoa. Quem fala com o Google é a página, na web.
import { diaDeEstudo, montarEventos, NOMES_ATIVIDADE, periodoDaAgenda, situacaoDaAgenda, type BlocoAgenda, type Evento, type KindItem, type OpcoesAgenda, type SituacaoAgenda, type TipoAtividade } from '@pf/core-engine'
import type { Banco } from './conexao'
import { cronogramaEm } from './cronograma'
import { horasDosCards } from './horarios'
import { gravarConfig, lerConfig } from './repositorios'

/** Ligada = tem `calendario`, o identificador da agenda no Google. `enviado`: até onde foi e o resumo de cada dia. */
export type ConfigAgenda = { calendario: string | null; opcoes: OpcoesAgenda; enviado: { em: string; ate: string; dias: Record<string, string> } | null }
/** `hoje`: o dia em que a lista foi montada; a comparação com o Google usa o mesmo, mesmo que o dia vire no meio do envio. */
export type AgendaDoBanco = { hoje: string; config: ConfigAgenda; situacao: SituacaoAgenda; eventos: Evento[]; semHorario: number; ate: string }

type Linha = {
  id: string; data: string; kind: KindItem; tipo: TipoAtividade | null; grupo: number | null; extra: number; status: string
  duracaoMin: number; disciplina: string | null; topico: string | null; marcada: number
}

const nomeDaParte = (l: Linha): string => (l.kind === 'reinforcement' ? 'Reforço' : l.kind === 'deepening' ? 'Aprofundamento' : NOMES_ATIVIDADE[l.tipo ?? 'questoes'])

function lerLinhas(b: Banco, de: string, ate: string): Linha[] {
  return b.raw
    .prepare(
      `select m.id, m.scheduled_date as data, m.kind, m.activity_type as tipo, m.grupo, m.extra, m.status, m.duration_min as duracaoMin, d.nome as disciplina, t.titulo as topico, m.revisao_marcada as marcada
         from meta_items m left join disciplines d on d.id = m.discipline_id left join topics t on t.id = m.topic_id
        where m.scheduled_date between ? and ? and m.status <> 'adiado' and m.baixa_por is null and m.volta is null
        order by m.scheduled_date, m.day_order, m.id`
    )
    .all(de, ate) as Linha[]
}

/** A agenda como o cronograma quer agora. Sem horários fixos não há evento nenhum, nem de revisão. */
export async function lerAgenda(b: Banco, endereco: string, agora: string): Promise<AgendaDoBanco> {
  const config = (await lerConfig(b)).agenda
  const hoje = diaDeEstudo(agora)
  const atual = await cronogramaEm(b, hoje)
  const fim = atual?.fim ?? hoje
  const { de, ate } = periodoDaAgenda(hoje, fim)
  const horas = await horasDosCards(b, de, ate, agora)

  const blocos: BlocoAgenda[] = []
  const revisoes: Parameters<typeof montarEventos>[0]['revisoes'] = []
  if (horas) {
    const linhas = lerLinhas(b, de, ate)
    for (const l of linhas.filter((x) => x.marcada)) revisoes.push({ chave: l.id, dia: l.data, disciplina: l.disciplina ?? 'Estudo', topico: l.topico, feita: l.status !== 'pendente' })

    const comHora = linhas
      .filter((l) => !l.marcada)
      // feito antes do dia: sai sozinho, e a outra parte do bloco continua
      .filter((l) => l.status === 'pendente' || l.data === hoje)
      .map((l) => ({ l, h: horas.cards.get(l.id) ?? null }))
      // o tempo do mentor cede o lugar: sem hora, não é um bloco que ficou de fora
      .filter(({ l, h }) => h || !l.extra)
      .sort((x, y) => (x.l.data === y.l.data ? (x.h?.ini ?? Infinity) - (y.h?.ini ?? Infinity) || 0 : x.l.data < y.l.data ? -1 : 1))
    let anterior: Linha | null = null
    for (const { l, h } of comHora) {
      const parte = { nome: nomeDaParte(l), min: h ? h.fim - h.ini : l.duracaoMin }
      const feito = l.status !== 'pendente'
      const ultimo = blocos.at(-1)
      const mesmo = ultimo && anterior && l.grupo !== null && anterior.grupo === l.grupo && ultimo.dia === l.data && ultimo.topico === l.topico && (h ? ultimo.horario?.fim === h.ini : !ultimo.horario)
      if (mesmo) {
        ultimo.partes.push(parte)
        ultimo.feito &&= feito
        if (h) ultimo.horario = { ini: ultimo.horario!.ini, fim: h.fim }
      } else blocos.push({ chave: l.id, dia: l.data, horario: h, feito, reforco: l.kind === 'reinforcement', disciplina: l.disciplina ?? 'Estudo', topico: l.topico, partes: [parte] })
      anterior = l
    }
  }

  const arenas = horas && atual ? [...horas.arena].map(([dia, horario]) => ({ dia, horario })) : []
  const { eventos, semHorario } = montarEventos({ hoje, fim, blocos, arenas, revisoes, opcoes: config.opcoes, endereco })
  const situacao = situacaoDaAgenda({ ligada: config.calendario !== null, temHora: horas !== null, enviado: config.enviado, desejados: eventos, hoje, fim })
  return { hoje, config, situacao, eventos, semHorario, ate }
}

/** Trocar de agenda ou desligar esquece o envio: ele falava da agenda anterior. */
export async function gravarAgenda(b: Banco, m: Partial<ConfigAgenda>): Promise<ConfigAgenda> {
  await b.transacao(async () => {
    const antes = (await lerConfig(b)).agenda
    const depois = { ...antes, ...m }
    if (depois.calendario === null || (depois.calendario !== antes.calendario && !m.enviado)) depois.enviado = null
    await gravarConfig(b, { agenda: depois })
  })
  return (await lerConfig(b)).agenda
}
