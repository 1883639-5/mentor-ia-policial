// A mesma tela do Windows, com window.pf ligado ao Worker em vez do Electron.
import { StrictMode, Suspense, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { MIGRACOES } from '@pf/database/web'
import { App } from '../../desktop/src/renderer/src/App'
import { iniciarFormato } from '../../desktop/src/renderer/src/formato-tela'
import { gravarPendencias } from '../../desktop/src/renderer/src/pendencias'
import { sincronizarDossie } from './acesso/dossie'
import { criarColegas, type ColegasDaPagina } from './colegas/colegas'
import { pintarBarra } from './barra-da-janela'
import { criarControle } from './acesso/controle'
import { criarGoogle } from './agenda/google'
import { nuvemDoFirebase } from './acesso/firebase'
import { esteAparelho } from './nuvem/aparelho'
import { criarAppAberto, type AppAberto } from './nuvem/app-aberto'
import { criarCopiaLocal } from './nuvem/copia-local'
import { criarEnvioDoBaralho } from './nuvem/envio-do-baralho'
import { criarSincronizador } from './nuvem/sincronizador'
import { criarInstalacao } from './instalacao'
import { criarPonte, type ContaAberta, type OpcoesDaPonte, type Ponte } from './ponte'
import { Acesso } from './telas/Acesso'
import { AvisoDeAba } from './telas/AvisoDeAba'
import { carregarDepois } from './telas/carregar-depois'
import { Nuvem } from './telas/Nuvem'
import { AvisoDeRecado } from './telas/colegas/aviso'
import { ManterFicha } from './telas/colegas/meu-conteudo'
import { PrivacidadeDaConta } from './telas/Privacidade'
import { CONCURSOS } from './telas/textos-da-nuvem'
import { armazemIndexedDb } from './worker/armazem'
import './estilos-web.css'

// à parte: trazem os editais junto, e quase ninguém vai precisar delas
const DadosEstragados = carregarDepois(() => import('./telas/DadosEstragados'))
const Administracao = carregarDepois(() => import('./telas/administracao'))
const TelaColegas = carregarDepois(() => import('./telas/colegas'))

// antes da primeira tela: o formato decide como ela é desenhada (SPEC 4.18)
iniciarFormato(window, document.documentElement)

const raiz = createRoot(document.getElementById('root')!)
const mostrar = (tela: ReactNode): void => raiz.render(<StrictMode>{tela}</StrictMode>)
const recarregar = (): void => location.reload()

/** Mesmo jeito do erro de ProvedorPerfis: o banco não abriu, então não há tema nem telas. */
const naoAbriu = (mensagem: string): void =>
  mostrar(
    <p role="alert" className="m-0 p-8 text-sm text-al-tx">
      {mensagem} Recarregue a página para tentar de novo.
    </p>
  )
/** Antes de haver banco não há tema escolhido: vale o do sistema. */
function temaDoSistema(): void {
  document.documentElement.dataset.tema = matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
  delete document.documentElement.dataset.cor
}

function esperar(ms: number, fn: () => void): () => void {
  const timer = setTimeout(fn, ms)
  return () => clearTimeout(timer)
}
/** Só alguns navegadores contam; nos outros, baixa tudo. */
const poupandoDados = (): boolean => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** O app de uma conta, com Worker, ponte e sincronizador só dela. Fechar encerra o Worker, e com ele a trava de aba: nenhum Worker vê duas contas. */
function abrirApp({ marca, ...conta }: ContaAberta & { marca: string | null }, comServidor: boolean, aviso?: string): AppAberto {
  const worker = new Worker(new URL('./worker/index.ts', import.meta.url), { type: 'module', name: 'delogocon' })
  let ponte: Ponte
  const daConta = criarColegas({
    uid: conta.uid,
    nuvem: nuvem.colegas(conta.uid),
    memoria: localStorage,
    agora: () => new Date().toISOString(),
    visivel: () => document.visibilityState === 'visible',
    esperar(ms, fn) {
      const timer = setTimeout(fn, ms)
      return () => clearTimeout(timer)
    }
  })
  colegas = daConta
  const administracao = conta.administrador ? (
    <Suspense>
      <Administracao nuvem={nuvem} eu={conta.uid} sincronizar={() => sincronizarDossie(nuvem, ponte)} />
    </Suspense>
  ) : undefined

  const privacidade = <PrivacidadeDaConta quem={conta.administrador ? 'admin' : 'comum'} apagar={controle.apagar} />
  const telaColegas = (
    <Suspense>
      <TelaColegas />
    </Suspense>
  )
  const recado = (
    <>
      <ManterFicha />
      <AvisoDeRecado />
    </>
  )

  return criarAppAberto({
    uid: conta.uid,
    comServidor,
    aviso,
    conferirAcesso: controle.conferirDeNovo,
    criarPonte(daPagina) {
      ponte = criarPonte(worker, { conta, sair: controle.sair, nuvem: daPagina, instalacao, agenda: DA_AGENDA, leitura: nuvem.leitura, colegas: daConta.api })
      window.pf = ponte.api
      return ponte
    },
    criarSincronizador: (o) =>
      criarSincronizador({
        ...o,
        uid: conta.uid,
        depois: marca,
        aparelho: APARELHO,
        registros: nuvem.registros,
        migracaoDoApp: MIGRACOES.at(-1)!.nome,
        agora: () => new Date().toISOString(),
        esperar
      }),
    criarEnvio: (local) => criarEnvioDoBaralho({ uid: conta.uid, depois: marca, baralhos: nuvem.baralhos, local, poupar: poupandoDados, esperar }),
    sincronizarDossie: (p) => sincronizarDossie(nuvem, p),
    gravarPendencias,
    memoria: localStorage,
    sair: controle.sair,
    encerrarWorker: () => worker.terminate(),
    mostrar(t) {
      switch (t.tela) {
        case 'nada':
          return flushSync(() => raiz.render(null))
        case 'app':
          void daConta.comecar().catch(registrar)
          return mostrar(<App administracao={administracao} privacidade={privacidade} colegas={telaColegas} recado={recado} aviso={t.aviso} />)
        case 'outra-aba':
          return mostrar(<AvisoDeAba aoUsar={() => void t.usar()} naoSalvos={t.naoSalvos} />)
        case 'erro':
          return naoAbriu(t.mensagem)
        case 'nuvem':
          return mostrar(<Nuvem key={t.t.tela === 'escolher' ? t.t.concurso : t.t.tela} t={t.t} naoSalvos={t.naoSalvos} acoes={t.acoes} />)
        case 'estragado':
          return mostrar(
            <Suspense>
              <DadosEstragados
                perfil={t.perfil}
                nome={t.nome}
                salvoEm={t.salvoEm}
                faltaEnviar={t.faltaEnviar}
                aoTrazer={() => ponte.trazerDeNovo(t.perfil).then(recarregar)}
                aoTentar={recarregar}
                aoAbrirOutro={(outro) => ponte.abrirOutro(outro).then(recarregar)}
                aoRecomecar={() => ponte.recomecar(t.perfil).then(recarregar)}
              />
            </Suspense>
          )
      }
    }
  })
}

const registrar = (e: unknown): void => console.error(e)
let app: AppAberto | null = null
let colegas: ColegasDaPagina | null = null
/** O emulador fala com `scripts/agenda-de-mentira.mjs`. */
const GOOGLE_AGENDA = import.meta.env.MODE === 'emulador' ? 'http://127.0.0.1:9198' : 'https://www.googleapis.com/calendar/v3'
const DA_AGENDA: OpcoesDaPonte['agenda'] = {
  pedirChave: () => nuvem.chaveDaAgenda(),
  google: (chave, seguir) => criarGoogle({ base: GOOGLE_AGENDA, chave, seguir, pedir: (...a) => fetch(...a), esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)) }),
  // o Firebase serve o mesmo site em dois domínios: com um texto só, trocar de um para o outro não muda todos os eventos
  endereco: location.origin.replace(/\.firebaseapp\.com$/, '.web.app')
}
const APARELHO = esteAparelho(localStorage, navigator.userAgent, navigator.maxTouchPoints)

// antes de qualquer espera: o convite de instalar chega uma vez, às vezes ainda na tela de entrar
const instalacao = criarInstalacao(window)
pintarBarra(document)
temaDoSistema()
const nuvem = await nuvemDoFirebase(CONFIGURACAO_DO_FIREBASE, { emulador: import.meta.env.MODE === 'emulador' })
const controle = criarControle({
  nuvem,
  memoria: localStorage,
  agora: () => new Date().toISOString(),
  concursos: CONCURSOS,
  copia: criarCopiaLocal({ armazem: armazemIndexedDb(), memoria: localStorage }),
  async abrir(conta, confirmado, aviso) {
    app = abrirApp(conta, confirmado, aviso)
    await app.abrir()
  },
  prepararSaida: async () => (app ? app.prepararSaida() : false),
  async fechar(o) {
    colegas?.encerrar()
    colegas = null
    const perdidos = (await app?.fechar(o)) ?? []
    app = null
    return perdidos
  },
  mostrar(t) {
    temaDoSistema()
    mostrar(<Acesso key={t.tela} t={t} controle={controle} />)
  },
  confirmado: () => void app?.confirmado().catch(registrar)
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    void app?.escondeu().catch(registrar)
    return
  }
  // se não der para gravar, o motor tenta de novo no próximo ciclo
  void app?.voltou().catch(registrar)
  void colegas?.voltou().catch(registrar)
  void controle.tique().catch(registrar)
})
addEventListener('online', () => {
  void app?.voltou().catch(registrar)
  void colegas?.voltou().catch(registrar)
  void controle.voltouInternet().catch(registrar)
})
setInterval(() => void controle.tique().catch(registrar), 60_000)

// pede para o navegador não apagar os dados sozinho; se negar, o app funciona igual
void navigator.storage?.persist?.().catch(() => undefined)

void controle.comecar().catch(registrar)
