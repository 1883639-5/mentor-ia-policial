// A mesma tela do Windows, com window.pf ligado ao Worker em vez do Electron.
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '../../desktop/src/renderer/src/App'
import { criarPonte } from './ponte'
import './estilos-web.css'

const ponte = criarPonte(new Worker(new URL('./worker/index.ts', import.meta.url), { type: 'module', name: 'delogocon' }))
window.pf = ponte.api

const raiz = createRoot(document.getElementById('root')!)
const mostrar = (tela: ReactNode): void => raiz.render(<StrictMode>{tela}</StrictMode>)
/** Mesmo jeito do erro de ProvedorPerfis: o banco não abriu, então não há tema nem telas. */
const naoAbriu = (motivo: string): void =>
  mostrar(
    <p role="alert" className="m-0 p-8 text-sm text-al-tx">
      {motivo} Recarregue a página para tentar de novo.
    </p>
  )

// pede para o navegador não apagar os dados sozinho; se negar, o app funciona igual
void navigator.storage?.persist?.().catch(() => undefined)

ponte.iniciar().then(
  (estado) => {
    // as telas de outra aba e de dados estragados entram na Tarefa 6
    if (estado.fase !== 'pronto') return naoAbriu('Não consegui abrir os dados deste concurso.')
    mostrar(<App />)
    document.addEventListener('visibilitychange', () => {
      // se não der para gravar, o motor tenta de novo no próximo ciclo
      if (document.visibilityState === 'visible') void ponte.acordar().catch((e: unknown) => console.error(e))
    })
  },
  (e: Error) => naoAbriu(e.message)
)
