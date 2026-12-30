// SPEC 6.43 — começar um card: o tempo de um bloco não passa para outro.
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { acionar, lerCronometro } from '@pf/core-engine'
import { abrirDoCard, cardDoCrono, comecarDoCard, estudoEmAndamento, novoBloco, textoDoAndamento, type CardDoCrono } from '../cronometro'
import { useEstado, type Cronometro } from '../estado'
import { horas } from '../formato'
import { useConcluirBloco } from './concluir-bloco'
import { materiaExcluida } from './extras/contas'
import { Modal } from './modal'
import { MATERIA_DO_CARD_EXCLUIDA } from './revisao-marcada'
import { prepararSom } from './sinal-de-fim'
import { TravaAviso } from './trava-aviso'
import { Botao } from './ui'

export type CardAComecar = CardDoCrono & { disciplina: string | null; faltaMin: number; trava?: string | null }

type Modo = 'comecar' | 'abrir'
type Pergunta = { card: CardAComecar; modo: Modo; minutos: number; questoes: number }

export function useComecarCard(aoComecar: (id: string) => void, aoGravar?: () => void): { comecar(card: CardAComecar): void; abrirNoCronometro(card: CardAComecar): void; janelas: ReactNode } {
  const { crono, setCrono, prefCrono, disciplinas, navegar, setPreBateria, avisar } = useEstado()
  const { concluir, janelas } = useConcluirBloco(aoGravar)
  const [trava, setTrava] = useState<CardAComecar | null>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)

  /** O card que já está no relógio segue com o tempo dele; qualquer outro começa do zero. */
  const seguir = (card: CardAComecar, modo: Modo): void => {
    // uma bateria deixada pela metade não volta com o placar antigo
    setPreBateria(null)
    if (modo === 'abrir') {
      setCrono((c) => abrirDoCard(cardDoCrono(c) === card.id ? c : novoBloco(c, prefCrono), card, card.faltaMin, prefCrono))
      return navegar('foco')
    }
    prepararSom()
    const agora = Date.now()
    setCrono((c: Cronometro) => {
      if (cardDoCrono(c) !== card.id) return comecarDoCard(c, card, card.faltaMin, prefCrono, agora)
      const { situacao } = lerCronometro(c, agora)
      return situacao === 'estudando' || situacao === 'encerrado' ? c : acionar(c, agora)
    })
    aoComecar(card.id)
  }

  const perguntarOuSeguir = (card: CardAComecar, modo: Modo): void => {
    const e = estudoEmAndamento(crono, card.id, Date.now())
    if (e) return setPergunta({ card, modo, ...e })
    seguir(card, modo)
  }

  const pedir = (card: CardAComecar, modo: Modo): void => {
    if (materiaExcluida(disciplinas, card.disciplinaId)) return avisar('erro', MATERIA_DO_CARD_EXCLUIDA)
    if (modo === 'comecar' && card.trava && cardDoCrono(crono) !== card.id) return setTrava(card)
    perguntarOuSeguir(card, modo)
  }

  const atual = disciplinas.find((d) => d.id === crono.disciplinaId)?.nome ?? 'O estudo em andamento'
  const oQue = pergunta && (pergunta.minutos ? `os ${horas(pergunta.minutos)}` : `as ${pergunta.questoes} questões`)

  return {
    comecar: (card) => pedir(card, 'comecar'),
    abrirNoCronometro: (card) => pedir(card, 'abrir'),
    janelas: (
      <>
        {trava &&
          // no body e acima do card, como no aviso de mover
          createPortal(
            <TravaAviso
              mensagem={trava.trava!}
              rotulos={{ confirmar: 'Começar mesmo assim', escolher: 'Cancelar' }}
              onConfirmar={() => {
                setTrava(null)
                perguntarOuSeguir(trava, 'comecar')
              }}
              onEscolher={() => setTrava(null)}
              className="fixed bottom-6 left-1/2 z-50 w-[min(560px,calc(100vw-24px))] -translate-x-1/2 shadow-sombra toque:bottom-[calc(var(--pe)+12px)]"
            />,
            document.body
          )}
        {pergunta && (
          <Modal titulo="Já há um estudo em andamento" onFechar={() => setPergunta(null)} largura={440} folha>
            <p className="num m-0 text-sm">{textoDoAndamento(atual, pergunta, pergunta.card.disciplina ?? 'o outro bloco')}</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2.5 celular:flex-col">
              <Botao
                onClick={() => {
                  setPergunta(null)
                  seguir(pergunta.card, pergunta.modo)
                }}
                className="toque:min-h-11"
              >
                Descartar {oQue} e começar
              </Botao>
              <Botao
                variante="primario"
                onClick={() => {
                  setPergunta(null)
                  void concluir('mural')
                }}
                className="toque:min-h-11"
              >
                Concluir {atual} antes
              </Botao>
            </div>
          </Modal>
        )}
        {janelas}
      </>
    )
  }
}
