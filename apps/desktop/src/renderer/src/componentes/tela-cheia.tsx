// O cronômetro na tela toda (SPEC 4.3 e 4.18): só o relógio e um botão.
import type { LeituraCronometro } from '@pf/core-engine'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { legendaDoCronometro, ROTULO_DO_BOTAO, teclaDaTelaCheia } from '../cronometro'
import type { Cronometro } from '../estado'
import type { Mostrador } from '../preferencias-cronometro'
import { entrouEmTelaCheia } from '../tela-cheia-aberta'
import { useVoltar } from '../voltar'
import { MostradorDoCronometro } from './mostrador'
import { Botao, cx } from './ui'

const ESPERA_DO_X_MS = 3000

export function TelaCheia({ crono, leitura, mostrador, materia, tipo, onAcionar, onConcluir, onSair, onBateria }: {
  crono: Cronometro
  leitura: LeituraCronometro
  mostrador: Mostrador
  materia: string
  tipo: string
  onAcionar(): void
  onConcluir(): void
  onSair(): void
  /** 6.42: só no estudo misto */
  onBateria?(): void
}) {
  const { situacao } = leitura
  const contando = situacao === 'estudando' || situacao === 'descansando'
  const camada = useRef<HTMLDivElement>(null)
  useEffect(entrouEmTelaCheia, [])
  const [parado, setParado] = useState(false)
  // o toque que só mostra o × não sai da tela cheia
  const tocouEscondido = useRef(false)
  const escondido = contando && parado
  const legenda = legendaDoCronometro(crono, leitura)
  const sair = useRef(onSair)
  sair.current = onSair

  useVoltar(true, onSair)

  // o foco vai para a camada, não para o botão: um Espaço a mais não aciona nem conclui
  useEffect(() => camada.current?.focus(), [])
  useEffect(() => {
    if (situacao === 'encerrado') camada.current?.focus()
  }, [situacao])

  // a tela cheia do navegador é pedida à página inteira, para os avisos continuarem à vista
  useEffect(() => {
    let entrou = document.fullscreenElement !== null
    const mudou = (): void => {
      if (document.fullscreenElement) entrou = true
      else if (entrou) sair.current()
    }
    document.addEventListener('fullscreenchange', mudou)
    // sem suporte (Safari do iPhone), a camada já cobre o app
    void document.documentElement.requestFullscreen?.()?.catch(() => undefined)
    return () => {
      document.removeEventListener('fullscreenchange', mudou)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    let espera = 0
    const mexeu = (): void => {
      setParado(false)
      window.clearTimeout(espera)
      espera = window.setTimeout(() => setParado(true), ESPERA_DO_X_MS)
    }
    mexeu()
    window.addEventListener('pointermove', mexeu)
    window.addEventListener('pointerdown', mexeu)
    return () => {
      window.clearTimeout(espera)
      window.removeEventListener('pointermove', mexeu)
      window.removeEventListener('pointerdown', mexeu)
    }
  }, [])

  // tela acesa enquanto o tempo corre; o navegador solta o pedido ao esconder a aba
  useEffect(() => {
    if (!contando || !navigator.wakeLock) return
    let vivo = true
    let trava: WakeLockSentinel | null = null
    const pedir = (): void => {
      if (document.visibilityState !== 'visible') return
      // recusa (bateria baixa, por exemplo) não quebra nada
      void navigator.wakeLock
        .request('screen')
        .then((t) => (vivo ? (trava = t) : void t.release()))
        .catch(() => undefined)
    }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', pedir)
      void trava?.release().catch(() => undefined)
    }
  }, [contando])

  useEffect(() => {
    const tecla = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // com a paleta (ou outra janela) por cima, ou num campo, a tecla não é do cronômetro
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName) || document.querySelectorAll('[role="dialog"]').length > 1) return
      // num botão focado, o Espaço é dele
      if (e.code === 'Space' && (e.target as HTMLElement).tagName === 'BUTTON') return
      const o = teclaDaTelaCheia(e.code, situacao)
      if (e.code === 'Space') e.preventDefault()
      // tecla segurada não abre e fecha, nem pausa e continua
      if (e.repeat) return
      if (o === 'sair') sair.current()
      else if (o === 'acionar') onAcionar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  /** Tab fica entre o botão e o ×. */
  const prender = (e: React.KeyboardEvent): void => {
    if (e.key !== 'Tab') return
    const botoes = [...camada.current!.querySelectorAll('button')]
    const i = botoes.indexOf(document.activeElement as HTMLButtonElement)
    e.preventDefault()
    botoes[i < 0 ? 0 : (i + 1) % botoes.length]?.focus()
  }

  return createPortal(
    <div ref={camada} role="dialog" aria-modal="true" aria-label="Cronômetro em tela cheia" tabIndex={-1} onKeyDown={prender} className="cheia fixed inset-0 z-[45] flex flex-col items-center justify-between bg-bg px-[18px] pt-[max(18px,env(safe-area-inset-top))] pb-[max(22px,env(safe-area-inset-bottom))] text-tx outline-none">
      <div className="min-h-[22px] px-12 text-center text-sm text-mu">
        <b className="text-tx">{materia}</b> · {tipo}
      </div>
      <MostradorDoCronometro mostrador={mostrador} leitura={leitura} modo={crono.modo} grande />
      <p className="num mt-1.5 mb-3.5 text-center text-[15px] text-mu">
        <b className="text-tx">{legenda.forte}</b>
        {legenda.resto}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <Botao
          key={situacao === 'encerrado' ? 'concluir' : 'acionar'}
          tamanho="lg"
          variante={situacao === 'estudando' ? 'secundario' : 'primario'}
          onClick={situacao === 'encerrado' ? onConcluir : onAcionar}
          className="h-auto min-w-[220px] px-[22px] py-3.5 text-base"
        >
          {ROTULO_DO_BOTAO[situacao]}
        </Botao>
        {onBateria && (
          <Botao key="bateria" tamanho="lg" onClick={onBateria} className="h-auto min-w-[140px] px-[22px] py-3.5 text-base">
            + Bateria
          </Botao>
        )}
      </div>
      <button
        type="button"
        aria-label="Sair da tela cheia"
        onPointerDown={() => (tocouEscondido.current = escondido)}
        onClick={() => {
          const soMostrou = tocouEscondido.current
          tocouEscondido.current = false
          if (!soMostrou) onSair()
        }}
        className={cx(
          'absolute top-[max(12px,env(safe-area-inset-top))] right-3 h-11 w-11 cursor-pointer border border-bd2 bg-sf text-xl leading-none text-tx transition-opacity focus-visible:opacity-100',
          escondido && 'opacity-0'
        )}
      >
        ×
      </button>
    </div>,
    document.body
  )
}
