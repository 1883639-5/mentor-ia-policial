// A mesma tela do Windows, com window.pf ligado ao Worker em vez do Electron.
import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { App } from '../../desktop/src/renderer/src/App'
import { gravarPendencias } from '../../desktop/src/renderer/src/pendencias'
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
/** O que não deu para gravar ao perder a vez: fica no aviso até o app abrir de novo aqui. */
let naoSalvos: string[] = []
/** As duas perdas podem se cruzar (cedendo devagar, a outra aba toma): o mesmo texto entra uma vez só. */
async function gravarOuGuardar(): Promise<void> {
  const perdidos = await gravarPendencias()
  naoSalvos = [...new Set([...naoSalvos, ...perdidos])]
}
const mostrarAvisoDeAba = (): void => mostrar(<AvisoDeAba aoUsar={() => void abrir(true)} naoSalvos={naoSalvos} />)

async function abrir(tomar: boolean): Promise<void> {
  try {
    const estado = await ponte.iniciar(tomar)
    if (estado.fase === 'pronto') {
      naoSalvos = []
      mostrar(<App />)
    } else if (estado.fase === 'outra-aba') mostrarAvisoDeAba()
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

/** Outra aba pediu a vez: grava o que falta, tira o app da tela e só então fecha o banco. */
async function ceder(): Promise<void> {
  await gravarOuGuardar()
  flushSync(() => raiz.render(null))
  await ponte.ociosa()
  // cada chamada já gravou a sua parte, ou avisou que não deu: uma falha aqui não perde nada que a tela tenha confirmado
  await ponte.encerrar().catch((e: unknown) => console.error(e))
  mostrarAvisoDeAba()
}
ponte.quando('pediram', () => void ceder())
/** Outra aba tomou a vez sem esperar: aqui já não se grava, só se mostra o que ficou por gravar. */
async function perder(): Promise<void> {
  await gravarOuGuardar()
  mostrarAvisoDeAba()
}
ponte.quando('perdeu', () => void perder())

document.addEventListener('visibilitychange', () => {
  // se não der para gravar, o motor tenta de novo no próximo ciclo
  if (document.visibilityState === 'visible') void ponte.acordar().catch((e: unknown) => console.error(e))
})

// pede para o navegador não apagar os dados sozinho; se negar, o app funciona igual
void navigator.storage?.persist?.().catch(() => undefined)

void abrir(false)
