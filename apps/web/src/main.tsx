// A mesma tela do Windows, com window.pf ligado ao Worker em vez do Electron.
import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { App } from '../../desktop/src/renderer/src/App'
import { criarPonte } from './ponte'
import { AvisoDeAba } from './telas/AvisoDeAba'
import './estilos-web.css'

// à parte: traz os editais junto, e quase ninguém vai precisar dela
const DadosEstragados = lazy(() => import('./telas/DadosEstragados'))

const ponte = criarPonte(new Worker(new URL('./worker/index.ts', import.meta.url), { type: 'module', name: 'delogocon' }))
window.pf = ponte.api

const raiz = createRoot(document.getElementById('root')!)
const mostrar = (tela: ReactNode): void => raiz.render(<StrictMode>{tela}</StrictMode>)
const recarregar = (): void => location.reload()

/** Mesmo jeito do erro de ProvedorPerfis: o banco não abriu, então não há tema nem telas. */
const naoAbriu = (e: Error): void =>
  mostrar(
    <p role="alert" className="m-0 p-8 text-sm text-al-tx">
      {e.message} Recarregue a página para tentar de novo.
    </p>
  )
const mostrarAvisoDeAba = (): void => mostrar(<AvisoDeAba aoUsar={() => void abrir(true)} />)

async function abrir(tomar: boolean): Promise<void> {
  try {
    const estado = await ponte.iniciar(tomar)
    if (estado.fase === 'pronto') mostrar(<App />)
    else if (estado.fase === 'outra-aba') mostrarAvisoDeAba()
    else {
      const { perfil } = estado
      mostrar(
        <Suspense>
          <DadosEstragados
            perfil={perfil}
            aoTentar={recarregar}
            aoAbrirOutro={(outro) => ponte.abrirOutro(outro).then(recarregar)}
            aoRecomecar={() => ponte.recomecar(perfil).then(recarregar)}
          />
        </Suspense>
      )
    }
  } catch (e) {
    naoAbriu(e as Error)
  }
}

/** Outra aba pediu a vez: tira o app da tela, o que faz a janela do Bizu gravar, e só então fecha o banco. */
async function ceder(): Promise<void> {
  flushSync(() => raiz.render(null))
  await ponte.ociosa()
  // se não der para gravar, não há mais tela para dizer; o banco fecha do mesmo jeito
  await ponte.encerrar().catch((e: unknown) => console.error(e))
  mostrarAvisoDeAba()
}
ponte.quando('pediram', () => void ceder())
ponte.quando('perdeu', mostrarAvisoDeAba)

document.addEventListener('visibilitychange', () => {
  // se não der para gravar, o motor tenta de novo no próximo ciclo
  if (document.visibilityState === 'visible') void ponte.acordar().catch((e: unknown) => console.error(e))
})

// pede para o navegador não apagar os dados sozinho; se negar, o app funciona igual
void navigator.storage?.persist?.().catch(() => undefined)

void abrir(false)
