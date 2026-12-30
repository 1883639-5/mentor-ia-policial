// SPEC 6.43 — "Concluir" numa peça só, para o Cronômetro e o Mural.
import { useRef, useState, type ReactNode } from 'react'
import { diaDeEstudo, lerCronometro } from '@pf/core-engine'
import { pf } from '../api'
import { tempoRegistrado } from '../baixa-textos'
import { cardDoCrono, novoBloco, pararParaRegistrar, planoDeConclusao, type CardParaConcluir, type Conclusao } from '../cronometro'
import { useEstado, type Cronometro } from '../estado'
import { horas } from '../formato'
import { useBaixa } from './baixa'
import { materiaExcluida } from './extras/contas'
import { JanelaRevisoes } from './marcar-revisoes'
import { Modal } from './modal'
import { Botao } from './ui'

type Pergunta = { c: Cronometro; card: CardParaConcluir; minutos: number; totalMin: number; previstoMin: number }
type Gravacao = Extract<Conclusao, { tipo: 'bloco' | 'tempo' }>

/** O card que está no relógio. null se não há, se sumiu ou se já foi concluído por outro caminho. */
async function cardNoRelogio(c: Cronometro): Promise<CardParaConcluir | null> {
  const id = c.tipo === 'reforco' ? c.reforcoId : cardDoCrono(c)
  if (!id) return null
  try {
    const d = await pf('blocoDetalhe', id)
    return d.item.status === 'concluido' ? null : { id, previstoMin: d.item.duracaoMin, feitoMin: d.registradoMin, topicoId: d.item.topicoId }
  } catch {
    return null
  }
}

/**
 * `concluir` devolve true quando o estudo saiu do relógio (gravado, ou levado para a tela de bateria);
 * false quando nada foi gravado: erro, ou a pergunta "Faltou tempo" ainda aberta.
 */
export function useConcluirBloco(aoGravar?: () => void): { concluir(porta: 'foco' | 'mural'): Promise<boolean>; registrarSemPerguntar(): Promise<boolean>; janelas: ReactNode } {
  const { crono, setCrono, prefCrono, disciplinas, navegar, setPreBateria, avisar, recarregar } = useEstado()
  const { avisarEstudo } = useBaixa()
  // 6.4: o que acabou de ser gravado, para marcar as revisões
  const [revisar, setRevisar] = useState<Omit<Parameters<typeof JanelaRevisoes>[0], 'onFechar'> | null>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  // um segundo toque enquanto o primeiro grava criaria outra sessão
  const ocupado = useRef(false)
  const nomeDe = (id: string): string => disciplinas.find((d) => d.id === id)?.nome ?? ''

  const umaDeCadaVez = async (f: () => Promise<boolean>): Promise<boolean> => {
    if (ocupado.current) return false
    ocupado.current = true
    try {
      return await f()
    } finally {
      ocupado.current = false
    }
  }

  const gravar = async (c: Cronometro, plano: Gravacao, minutos: number, card: CardParaConcluir | null): Promise<boolean> => {
    const iniciadaEm = c.iniciadaEm!
    const gravado = { disciplina: nomeDe(c.disciplinaId), disciplinaId: c.disciplinaId, tipo: c.tipo, minutos, diaEstudo: diaDeEstudo(iniciadaEm) }
    try {
      if (plano.tipo === 'bloco') {
        const r = await pf('blocoRegistrar', { itemId: plano.itemId, minutos, terminou: plano.terminou, iniciadaEm, source: 'cronometro' })
        const onde = c.tipo === 'reforco' ? 'no reforço' : c.revisaoId ? 'na revisão' : 'no bloco'
        const fim = r.concluido ? ` ${c.tipo === 'reforco' ? 'Reforço concluído' : c.revisaoId ? 'Revisão concluída' : 'Bloco concluído'}.` : ` Faltam ${r.pendenteMin} min.`
        avisar('ok', `${horas(minutos)} ${onde} de ${nomeDe(c.disciplinaId)}.${fim}`)
        setRevisar({ ...gravado, sessaoId: r.sessaoId, topicoId: card?.topicoId ?? null })
        // o próximo bloco não herda o reforço: volta ao padrão
        setCrono((x) => novoBloco(c.tipo === 'reforco' ? { ...x, tipo: 'questoes', reforcoId: null, abrirBateria: true } : x, prefCrono))
      } else {
        const s = await pf('tempoRegistrar', { disciplinaId: c.disciplinaId, duracaoMin: minutos, iniciadaEm, tipo: c.tipo, blocoId: c.blocoId ?? null })
        avisarEstudo(tempoRegistrado(nomeDe(c.disciplinaId), minutos), s.baixa)
        setRevisar({ ...gravado, sessaoId: s.id, topicoId: null, baixa: s.baixa })
        setCrono((x) => novoBloco(x, prefCrono))
      }
      await recarregar()
      aoGravar?.()
      return true
    } catch (e) {
      // o tempo continua no cronômetro: a pessoa escolhe outro reforço ou outro tipo
      avisar('erro', (e as Error).message)
      aoGravar?.()
      return false
    }
  }

  const rodar = (porta: 'foco' | 'mural', perguntar: boolean): Promise<boolean> =>
    umaDeCadaVez(async () => {
      const c = crono
      if (!c.iniciadaEm) return false
      if (materiaExcluida(disciplinas, c.disciplinaId)) {
        avisar('erro', 'Escolha outra matéria antes de concluir o bloco.')
        return false
      }
      const minutos = Math.round(lerCronometro(c, Date.now()).estudadoMs / 60_000)
      const card = await cardNoRelogio(c)
      const plano = planoDeConclusao(c, minutos, porta, card)
      if (plano.tipo === 'erro') {
        avisar('erro', plano.texto)
        return false
      }
      if (plano.tipo === 'bateria') {
        setPreBateria(plano.pre)
        setCrono((x) => pararParaRegistrar(x, Date.now()))
        navegar('bateria')
        return true
      }
      if (plano.tipo === 'perguntar') {
        if (!perguntar) return gravar(c, { tipo: 'tempo' }, minutos, card)
        setPergunta({ c, card: card!, minutos, totalMin: plano.totalMin, previstoMin: plano.previstoMin })
        return false
      }
      return gravar(c, plano, minutos, card)
    })

  const responder = (terminou: boolean): void => {
    const p = pergunta
    if (!p) return
    void umaDeCadaVez(async () => {
      setPergunta(null)
      return gravar(p.c, terminou ? { tipo: 'bloco', itemId: p.c.blocoId!, terminou: true } : { tipo: 'tempo' }, p.minutos, p.card)
    })
  }

  return {
    concluir: (porta) => rodar(porta, true),
    registrarSemPerguntar: () => rodar('mural', false),
    janelas: (
      <>
        {pergunta && (
          <Modal titulo="Faltou tempo" onFechar={() => setPergunta(null)} largura={420} folha>
            <p className="num m-0 text-sm">
              Você estudou {pergunta.totalMin} de {pergunta.previstoMin} min{pergunta.totalMin > pergunta.minutos ? ', contando o que já estava registrado' : ''}.
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2.5 celular:flex-col">
              <Botao onClick={() => responder(false)} className="toque:min-h-11">
                Continuar depois
              </Botao>
              <Botao variante="primario" onClick={() => responder(true)} className="toque:min-h-11">
                Terminei o conteúdo
              </Botao>
            </div>
          </Modal>
        )}
        {revisar && <JanelaRevisoes {...revisar} onFechar={() => setRevisar(null)} />}
      </>
    )
  }
}
