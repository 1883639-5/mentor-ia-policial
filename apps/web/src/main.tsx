// A mesma tela do Windows, com window.pf ligado ao Worker em vez do Electron.
import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { App } from '../../desktop/src/renderer/src/App'
import { gravarPendencias } from '../../desktop/src/renderer/src/pendencias'
import { esperarNoMaximo, sincronizarDossie } from './acesso/dossie'
import { criarControle, type TelaDeAcesso } from './acesso/controle'
import { nuvemDoFirebase } from './acesso/firebase'
import { PESSOAS_DE_TESTE } from './acesso/pessoas-de-teste'
import { criarPonte, type ContaAberta, type Ponte } from './ponte'
import { AvisoDeAba } from './telas/AvisoDeAba'
import './estilos-web.css'

// à parte: traz os editais junto, e quase ninguém vai precisar dela
const DadosEstragados = lazy(() => import('./telas/DadosEstragados'))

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
/** Antes de haver banco não há tema escolhido: vale o do sistema. */
function temaDoSistema(): void {
  document.documentElement.dataset.tema = matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
  delete document.documentElement.dataset.cor
}

/** O app de uma conta, com Worker e ponte só dela. Fechar encerra o Worker, e com ele a trava de aba: nenhum Worker vê duas contas. */
type AppAberto = {
  ponte: Ponte
  abrir(tomar: boolean): Promise<void>
  /** O servidor confirmou o acesso: busca o dossiê publicado. */
  confirmado(): Promise<void>
  fechar(): Promise<string[]>
}
/** Quanto a abertura espera pelo dossiê publicado; passou disso, ele chega com o app já na tela. */
const ESPERA_DO_DOSSIE_MS = 3000

function abrirApp(conta: ContaAberta, comServidor: boolean): AppAberto {
  const worker = new Worker(new URL('./worker/index.ts', import.meta.url), { type: 'module', name: 'delogocon' })
  const ponte = criarPonte(worker, { conta, sair: () => controle.sair() })
  window.pf = ponte.api

  /** false depois de fechar: o que ainda estiver a caminho não mexe mais na tela */
  let viva = true
  let naTela = false
  /** false quando outra aba pede ou toma a vez, até abrir de novo aqui */
  let comAVez = false
  const sincronizar = (): Promise<void> => sincronizarDossie(nuvem, ponte)
  /** O que não deu para gravar ao perder a vez: fica no aviso até o app abrir de novo aqui. */
  let naoSalvos: string[] = []
  /** Ceder, perder a vez e fechar podem se cruzar: o mesmo texto entra uma vez só. */
  async function gravarOuGuardar(): Promise<void> {
    const perdidos = await gravarPendencias()
    naoSalvos = [...new Set([...naoSalvos, ...perdidos])]
  }
  const mostrarAvisoDeAba = (): void => {
    if (viva) mostrar(<AvisoDeAba aoUsar={() => void abrir(true)} naoSalvos={naoSalvos} />)
  }

  async function abrir(tomar: boolean): Promise<void> {
    try {
      const estado = await ponte.iniciar(tomar)
      if (!viva) return
      if (estado.fase === 'pronto') {
        comAVez = true
        // sem internet não há o que esperar: vale o dossiê guardado
        if (comServidor) await esperarNoMaximo(sincronizar(), ESPERA_DO_DOSSIE_MS)
        if (!viva || !comAVez) return
        naoSalvos = []
        naTela = true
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
      if (viva) naoAbriu(e as Error)
    }
  }

  let gravando: Promise<void> | null = null
  /** Grava o que falta, tira o app da tela e só então fecha o banco. Quem chega no meio espera a mesma gravação. */
  function gravarEFechar(): Promise<void> {
    gravando ??= (async () => {
      await gravarOuGuardar()
      naTela = false
      flushSync(() => raiz.render(null))
      await ponte.ociosa()
      // cada chamada já gravou a sua parte, ou avisou que não deu: uma falha aqui não perde nada que a tela tenha confirmado
      await ponte.encerrar().catch((e: unknown) => console.error(e))
    })().finally(() => (gravando = null))
    return gravando
  }

  // outra aba pediu a vez
  ponte.quando('pediram', () => {
    comAVez = false
    void gravarEFechar().then(mostrarAvisoDeAba)
  })
  // outra aba tomou a vez sem esperar: aqui já não se grava, só se mostra o que ficou por gravar
  ponte.quando('perdeu', () => {
    comAVez = false
    void gravarOuGuardar().then(() => {
      naTela = false
      mostrarAvisoDeAba()
    })
  })

  return {
    ponte,
    abrir,
    confirmado() {
      comServidor = true
      return sincronizar()
    },
    async fechar() {
      viva = false
      // sem o app na tela (aviso de aba, dados estragados, Worker que nem carregou) não há o que gravar
      if (naTela || gravando) await gravarEFechar()
      worker.terminate()
      return naoSalvos
    }
  }
}

let app: AppAberto | null = null

/** Provisório: as telas aprovadas na prévia entram na tarefa 7. */
function AcessoProvisorio({ t }: { t: TelaDeAcesso }) {
  const botao = 'rounded border border-current px-3 py-1'
  return (
    <main className="flex flex-col items-start gap-3 p-8 text-tx">
      <h1 className="m-0 text-xl">{t.tela}</h1>
      {t.tela === 'entrar' ? (
        <>
          {t.erro && <p role="alert">{t.erro}</p>}
          <button className={botao} onClick={() => void controle.entrar()}>
            Entrar com Google
          </button>
          {import.meta.env.MODE === 'emulador' &&
            PESSOAS_DE_TESTE.map((p) => (
              <button key={p.sub} className={botao} onClick={() => void controle.entrar(p)}>
                Entrar como {p.nome}
              </button>
            ))}
        </>
      ) : (
        <>
          <p>{t.pessoa.email}</p>
          <button className={botao} onClick={() => void controle.conferirDeNovo()}>
            Conferir de novo
          </button>
          <button className={botao} onClick={() => void controle.sair()}>
            Sair
          </button>
        </>
      )}
      {t.naoSalvos.length > 0 && <textarea readOnly rows={8} value={t.naoSalvos.join('\n\n')} />}
    </main>
  )
}

temaDoSistema()
const nuvem = await nuvemDoFirebase(CONFIGURACAO_DO_FIREBASE, { emulador: import.meta.env.MODE === 'emulador' })
const controle = criarControle({
  nuvem,
  memoria: localStorage,
  agora: () => new Date().toISOString(),
  async abrir(conta, confirmado) {
    app = abrirApp(conta, confirmado)
    await app.abrir(false)
  },
  async fechar() {
    const perdidos = (await app?.fechar()) ?? []
    app = null
    return perdidos
  },
  mostrar(t) {
    temaDoSistema()
    mostrar(<AcessoProvisorio t={t} />)
  },
  confirmado: () => void app?.confirmado()
})
const registrar = (e: unknown): void => console.error(e)

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  // se não der para gravar, o motor tenta de novo no próximo ciclo
  void app?.ponte.acordar().catch(registrar)
  void controle.tique().catch(registrar)
})
addEventListener('online', () => void controle.voltouInternet().catch(registrar))
setInterval(() => void controle.tique().catch(registrar), 60_000)

// pede para o navegador não apagar os dados sozinho; se negar, o app funciona igual
void navigator.storage?.persist?.().catch(() => undefined)

void controle.comecar().catch(registrar)
